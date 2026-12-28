import type { Battle, BattleEvent } from '../core/Battle';
import type { Bullet } from '../core/Bullet';
import type { Position } from '../core/Position';
import { Robot } from '../core/Robot';
import { formatDecimal } from '../utils/format';
import { healthTone } from '../utils/health';
import { toRadians } from '../utils/math';
import { ParticleSystem } from './ParticleSystem';
import { drawRobotSprite } from './SpriteRenderer';

type EffectKind = 'muzzle' | 'hit' | 'explosion';

interface Effect {
  readonly kind: EffectKind;
  readonly position: Position;
  readonly color: string;
  readonly durationMs: number;
  readonly text?: string;
  ageMs: number;
}

const EFFECT_DURATION_MS: Record<EffectKind, number> = { muzzle: 90, hit: 520, explosion: 1100 };

/** '#rrggbb' with an alpha, for gradients that fade to nothing in the same colour. */
function withAlpha(hex: string, alpha: number): string {
  const [red, green, blue] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}
const FALLBACK_COLOR = '#868e96';
/** Ink used on the light arena for everything that is not a robot colour. */
const INK = '#1d2433';
const DISPLAY_FONT = 'Fredoka, Nunito, ui-sans-serif, system-ui, sans-serif';
const EXPLOSION_SHARDS = 14;
const SMOKE_COLOR = '#7b869e';
const WRECK_COLOR = '#495057';
const ROBOT_SHADOW = 'rgba(27, 35, 51, 0.18)';
const FLOOR_LIGHT = '#fffbf0';
const FLOOR_DARK = '#f8f0da';
const TILE_SIZE = 60;
const HEALTH_COLORS = { good: '#1fb58f', mid: '#ffcf33', low: '#ff5a5f' } as const;
const SPARK_COLOR = '#f59f00';
/** Below this health a robot visibly smokes. */
const SMOKING_HEALTH = 40;
const SMOKE_PUFFS_PER_SECOND = 14;
const TRACK_SPACING = 7;
const TRACK_LIFE_MS = 1500;
const BULLET_TRAIL_SECONDS = 1 / 6;

/** A tread mark left on the floor where a robot really drove. */
interface TrackMark {
  readonly position: Position;
  readonly heading: number;
  ageMs: number;
}

/**
 * Draws the current state of a Battle on a canvas.
 * It only READS the battle: every shape on screen comes from a real robot, bullet or battle event.
 */
export class BattlefieldRenderer {
  private effects: Effect[] = [];
  /** Distance from the center to each wall, for the frame being drawn. */
  private half = 0;
  private readonly particles = new ParticleSystem();
  private tracks: TrackMark[] = [];
  private readonly lastTrackAt = new Map<number, Position>();

  public constructor(private readonly context: CanvasRenderingContext2D) {}

  /** Turns battle events (shot, hit, destroyed) into short-lived visual effects. */
  public addEvents(events: readonly BattleEvent[], robots: readonly Robot[]): void {
    const colors = BattlefieldRenderer.colorsById(robots);
    for (const event of events) {
      if (event.type === 'shot') {
        this.spawn('muzzle', event.position, colors.get(event.robotId));
      } else if (event.type === 'hit') {
        const color = colors.get(event.targetId) ?? FALLBACK_COLOR;
        this.spawn('hit', event.position, colors.get(event.shooterId), `-${formatDecimal(event.damage, 1)}`);
        this.particles.emit({ position: event.position, color: SPARK_COLOR, count: 4, speed: 200, lifeMs: 260, size: 2.2 });
        this.particles.emit({ position: event.position, color, count: 6, speed: 150, lifeMs: 420, size: 3 });
      } else if (event.type === 'destroyed') {
        const color = colors.get(event.robotId) ?? FALLBACK_COLOR;
        this.spawn('explosion', event.position, color);
        this.particles.emit({ position: event.position, color, count: 34, speed: 330, lifeMs: 1000, size: 4.5 });
        this.particles.emit({ position: event.position, color: '#ffa94d', count: 26, speed: 240, lifeMs: 700, size: 4 });
        this.particles.emit({ position: event.position, color: SMOKE_COLOR, count: 18, speed: 90, lifeMs: 1700, size: 9, grows: true });
      }
    }
  }

  public render(battle: Battle, elapsedMs: number, scale: number, selectedRobotId: number | null): void {
    const arena = battle.getArena();
    const context = this.context;
    // The arena is centered on (0, 0): shift the origin to the middle of the canvas.
    const half = arena.getHalfSize();
    this.half = half;
    context.setTransform(scale, 0, 0, scale, half * scale, half * scale);
    this.drawArena(arena.getSize());

    const robots = battle.getRobots();
    const colors = BattlefieldRenderer.colorsById(robots);
    this.updateTracks(robots, elapsedMs);
    this.emitDamageSmoke(robots, elapsedMs);
    this.particles.update(elapsedMs);

    this.drawTracks();
    for (const robot of robots) if (!robot.isAlive()) this.drawWreck(robot);
    for (const robot of robots) if (robot.isAlive() && robot.getId() === selectedRobotId) this.drawRadar(robot);
    for (const bullet of battle.getBullets()) this.drawBullet(bullet, colors.get(bullet.getOwnerId()) ?? FALLBACK_COLOR);
    for (const robot of robots) if (robot.isAlive()) this.drawRobot(robot, robot.getId() === selectedRobotId);
    // Names and bars go last, so no sprite ever covers the label of the robot drawn before it.
    for (const robot of robots) if (robot.isAlive()) this.drawRobotHud(robot);
    this.particles.draw(context);
    this.drawEffects(elapsedMs);
  }

  /** Drops a tread mark every few pixels a robot actually travelled, and ages the old ones. */
  private updateTracks(robots: readonly Robot[], elapsedMs: number): void {
    for (const mark of this.tracks) mark.ageMs += elapsedMs;
    this.tracks = this.tracks.filter((mark) => mark.ageMs < TRACK_LIFE_MS);

    for (const robot of robots) {
      if (!robot.isAlive()) continue;
      const position = robot.getPosition();
      const last = this.lastTrackAt.get(robot.getId());
      if (last && last.distanceTo(position) < TRACK_SPACING) continue;
      this.lastTrackAt.set(robot.getId(), position);
      if (last) this.tracks.push({ position, heading: robot.getHeading(), ageMs: 0 });
    }
  }

  /** Badly damaged robots smoke: the lower the health, the thicker the smoke. */
  private emitDamageSmoke(robots: readonly Robot[], elapsedMs: number): void {
    for (const robot of robots) {
      const health = robot.getHealth();
      if (health === 0 || health >= SMOKING_HEALTH) continue;
      const puffsDue = (1 - health / SMOKING_HEALTH) * SMOKE_PUFFS_PER_SECOND * (elapsedMs / 1000);
      if (Math.random() >= puffsDue) continue;
      this.particles.emit({ position: robot.getPosition(), color: health < SMOKING_HEALTH / 2 ? '#495057' : SMOKE_COLOR, count: 1, speed: 35, lifeMs: 900, size: 6, grows: true });
    }
  }

  private drawTracks(): void {
    const context = this.context;
    context.save();
    context.fillStyle = INK;
    for (const mark of this.tracks) {
      context.globalAlpha = 0.14 * (1 - mark.ageMs / TRACK_LIFE_MS);
      context.save();
      context.translate(mark.position.x, mark.position.y);
      context.rotate(toRadians(mark.heading));
      context.fillRect(-2, -Robot.RADIUS + 1, 4, 6);
      context.fillRect(-2, Robot.RADIUS - 7, 4, 6);
      context.restore();
    }
    context.restore();
  }

  private static colorsById(robots: readonly Robot[]): Map<number, string> {
    return new Map(robots.map((robot) => [robot.getId(), robot.getAppearance().color]));
  }

  private spawn(kind: EffectKind, position: Position, color: string = FALLBACK_COLOR, text?: string): void {
    this.effects.push({ kind, position, color, text, durationMs: EFFECT_DURATION_MS[kind], ageMs: 0 });
  }

  private drawArena(size: number): void {
    const context = this.context;
    const half = size / 2;

    // Floor: cream tiles in two tones, like a lab floor.
    context.fillStyle = FLOOR_LIGHT;
    context.fillRect(-half, -half, size, size);
    context.fillStyle = FLOOR_DARK;
    const tiles = Math.ceil(size / TILE_SIZE);
    for (let row = 0; row < tiles; row++) {
      for (let column = 0; column < tiles; column++) {
        if ((row + column) % 2 === 0) continue;
        context.fillRect(-half + column * TILE_SIZE, -half + row * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      }
    }

    // A ring in the middle, without any text: just somewhere for the eye to rest.
    context.strokeStyle = 'rgba(29, 36, 51, 0.12)';
    context.lineWidth = 3;
    context.setLineDash([10, 8]);
    context.beginPath();
    context.arc(0, 0, 46, 0, Math.PI * 2);
    context.stroke();
    context.setLineDash([]);

    this.drawWallTape(half);

    // The wall itself (half of the stroke is clipped), so it stays visible in full screen.
    context.strokeStyle = INK;
    context.lineWidth = 6;
    context.strokeRect(-half, -half, size, size);
  }

  /** Hazard tape along the walls: it marks the strip where a robot takes damage by touching them. */
  private drawWallTape(half: number): void {
    const context = this.context;
    const size = half * 2;
    const width = Robot.RADIUS;
    context.save();
    context.beginPath();
    context.rect(-half, -half, size, size);
    context.rect(-half + width, -half + width, size - width * 2, size - width * 2);
    context.clip('evenodd');
    context.fillStyle = 'rgba(255, 207, 51, 0.5)';
    context.fillRect(-half, -half, size, size);
    context.strokeStyle = 'rgba(29, 36, 51, 0.22)';
    context.lineWidth = 5;
    context.beginPath();
    for (let offset = -size; offset < size; offset += 18) {
      context.moveTo(-half + offset, -half);
      context.lineTo(-half + offset + size, half);
    }
    context.stroke();
    context.restore();
  }

  private drawRadar(robot: Robot): void {
    const context = this.context;
    const { x, y } = robot.getPosition();
    context.save();
    const { radarRange, radarArc } = robot.getLoadout();
    const aim = robot.getAimAngle();
    context.fillStyle = robot.getAppearance().color;
    context.strokeStyle = robot.getAppearance().color;
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(x, y);
    context.arc(x, y, radarRange, toRadians(aim - radarArc / 2), toRadians(aim + radarArc / 2));
    context.closePath();
    context.globalAlpha = 0.14;
    context.fill();
    context.globalAlpha = 0.5;
    context.setLineDash([6, 8]);
    context.stroke();
    context.restore();
  }

  private drawBullet(bullet: Bullet, color: string): void {
    const context = this.context;
    const head = bullet.getPosition();
    const tail = head.translate(bullet.getHeading(), -bullet.getSpeed() * BULLET_TRAIL_SECONDS);
    const fade = context.createLinearGradient(tail.x, tail.y, head.x, head.y);
    fade.addColorStop(0, withAlpha(color, 0));
    fade.addColorStop(1, color);
    context.save();
    context.strokeStyle = fade;
    context.lineCap = 'round';
    context.lineWidth = 1.5 + bullet.getDamage() / 4;
    context.beginPath();
    context.moveTo(tail.x, tail.y);
    context.lineTo(head.x, head.y);
    context.stroke();
    context.fillStyle = color;
    context.strokeStyle = INK;
    context.lineWidth = 1;
    context.beginPath();
    context.arc(head.x, head.y, 2.6, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    context.restore();
  }

  private drawRobot(robot: Robot, selected: boolean): void {
    const context = this.context;
    const { x, y } = robot.getPosition();

    context.save();
    context.translate(x, y);
    if (selected) {
      context.strokeStyle = INK;
      context.setLineDash([5, 4]);
      context.lineWidth = 1.5;
      context.beginPath();
      context.arc(0, 0, Robot.RADIUS + 9, 0, Math.PI * 2);
      context.stroke();
      context.setLineDash([]);
    }
    // One plain disc, not the canvas shadow: that one is blurred again for every shape of the sprite, and a full arena crawls.
    context.fillStyle = ROBOT_SHADOW;
    context.beginPath();
    context.arc(0, 3, Robot.RADIUS + 1, 0, Math.PI * 2);
    context.fill();
    drawRobotSprite(context, robot.getAppearance(), robot.getHeading(), robot.getAimAngle());
    context.restore();
  }

  private drawRobotHud(robot: Robot): void {
    const context = this.context;
    const { x, y } = robot.getPosition();
    const barWidth = 54;
    const left = x - barWidth / 2;
    // Near the top wall the label would fall outside the arena: put it below the robot instead.
    const above = y - Robot.RADIUS - 22;
    const top = above - 14 < -this.half ? y + Robot.RADIUS + 10 : above;
    const healthRatio = robot.getHealth() / Robot.MAX_HEALTH;
    const energyRatio = robot.getEnergy() / Robot.MAX_ENERGY;

    context.fillStyle = '#ffffff';
    context.strokeStyle = INK;
    context.lineWidth = 1.5;
    context.beginPath();
    context.roundRect(left, top, barWidth, 8, 4);
    context.fill();
    context.save();
    context.clip();
    context.fillStyle = HEALTH_COLORS[healthTone(healthRatio)];
    context.fillRect(left, top, barWidth * healthRatio, 8);
    context.restore();
    context.beginPath();
    context.roundRect(left, top, barWidth, 8, 4);
    context.stroke();
    context.fillStyle = '#2f7bff';
    context.fillRect(left + 2, top + 10, (barWidth - 4) * energyRatio, 2.5);

    context.font = `600 12px ${DISPLAY_FONT}`;
    context.textAlign = 'center';
    context.lineJoin = 'round';
    context.lineWidth = 3;
    context.strokeStyle = '#ffffff';
    context.strokeText(robot.getLabel(), x, top - 5);
    context.fillStyle = INK;
    context.fillText(robot.getLabel(), x, top - 5);
  }

  /** What is left of a destroyed robot: its own sprite, burnt and faded. */
  private drawWreck(robot: Robot): void {
    const context = this.context;
    const { x, y } = robot.getPosition();
    context.save();
    context.translate(x, y);
    context.globalAlpha = 0.45;
    drawRobotSprite(context, { sprite: robot.getAppearance().sprite, color: WRECK_COLOR }, robot.getHeading(), robot.getAimAngle());
    context.restore();
  }

  private drawEffects(elapsedMs: number): void {
    for (const effect of this.effects) effect.ageMs += elapsedMs;
    this.effects = this.effects.filter((effect) => effect.ageMs < effect.durationMs);
    for (const effect of this.effects) {
      const progress = effect.ageMs / effect.durationMs;
      if (effect.kind === 'muzzle') this.drawMuzzleFlash(effect, progress);
      else if (effect.kind === 'hit') this.drawHit(effect, progress);
      else this.drawExplosion(effect, progress);
    }
  }

  private drawMuzzleFlash(effect: Effect, progress: number): void {
    const context = this.context;
    context.save();
    context.globalAlpha = 0.9 * (1 - progress);
    context.fillStyle = '#fff3b0';
    context.beginPath();
    context.arc(effect.position.x, effect.position.y, 3 + progress * 4, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  private drawHit(effect: Effect, progress: number): void {
    const context = this.context;
    const { x, y } = effect.position;
    context.save();
    context.globalAlpha = 1 - progress;
    context.strokeStyle = effect.color;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(x, y, 5 + progress * 16, 0, Math.PI * 2);
    context.stroke();
    if (effect.text) {
      context.font = '700 12px ui-sans-serif, system-ui, sans-serif';
      context.textAlign = 'center';
      context.fillStyle = INK;
      context.fillText(effect.text, x, y - 12 - progress * 18);
    }
    context.restore();
  }

  private drawExplosion(effect: Effect, progress: number): void {
    const context = this.context;
    const { x, y } = effect.position;
    context.save();
    context.globalAlpha = 1 - progress;
    context.fillStyle = progress < 0.25 ? '#ffd43b' : '#ff922b';
    context.beginPath();
    context.arc(x, y, 10 + progress * 34, 0, Math.PI * 2);
    context.fill();

    context.strokeStyle = effect.color;
    context.lineWidth = 3;
    context.beginPath();
    context.arc(x, y, 14 + progress * 70, 0, Math.PI * 2);
    context.stroke();

    context.fillStyle = effect.color;
    for (let shard = 0; shard < EXPLOSION_SHARDS; shard++) {
      const angle = (360 / EXPLOSION_SHARDS) * shard + (shard % 2) * 9;
      const reach = (40 + (shard % 3) * 22) * progress;
      const point = effect.position.translate(angle, reach);
      context.fillRect(point.x - 2, point.y - 2, 4, 4);
    }
    context.restore();
  }
}
