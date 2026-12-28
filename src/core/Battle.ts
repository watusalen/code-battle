import { Radar } from '../components/Radar';
import { CollisionSystem } from '../engine/CollisionSystem';
import type { IDamageable } from '../interfaces/IDamageable';
import { describeError } from '../utils/describeError';
import { normalizeAngle } from '../utils/math';
import { SeededRandom } from '../utils/SeededRandom';
import type { Arena } from './Arena';
import type { Bullet } from './Bullet';
import { GameError, InvalidBattleSetupError } from './errors';
import type { Position } from './Position';
import { Robot } from './Robot';
import type { RobotEvent } from './RobotEvents';
import { Scoreboard, type RobotStats } from './Scoreboard';

export type BattleStatus = 'ready' | 'running' | 'finished';
export type EndReason = 'elimination' | 'timeout';

export interface BattleOptions {
  /** Same seed, same starting positions, same battle. */
  readonly seed?: number;
  readonly maxTicks?: number;
}

export type BattleEvent =
  | { readonly type: 'shot'; readonly tick: number; readonly robotId: number; readonly position: Position; readonly angle: number }
  | { readonly type: 'hit'; readonly tick: number; readonly shooterId: number; readonly targetId: number; readonly position: Position; readonly damage: number }
  | { readonly type: 'destroyed'; readonly tick: number; readonly robotId: number; readonly position: Position }
  | { readonly type: 'malfunction'; readonly tick: number; readonly robotId: number; readonly message: string }
  | { readonly type: 'finished'; readonly tick: number; readonly winnerId: number | null; readonly reason: EndReason };

export interface RankingEntry {
  readonly place: number;
  readonly robot: Robot;
  readonly stats: RobotStats;
  /** Ticks the robot stayed alive. */
  readonly survivalTicks: number;
}

/** One match: owns the robots, the bullets and the rules that advance them tick by tick. */
export class Battle {
  public static readonly MIN_ROBOTS = 2;
  public static readonly DEFAULT_MAX_TICKS = 5400;
  public static readonly WALL_DAMAGE = 0.5;
  public static readonly RAM_DAMAGE = 0.4;

  private readonly robots: readonly Robot[];
  private readonly scoreboard = new Scoreboard();
  /** The key to this battle's robots: only who holds it can deploy them, give them turns or push them. */
  private readonly authority: object = Object.freeze({});
  private readonly collisions = new CollisionSystem(this.authority);
  private readonly maxTicks: number;
  private bullets: Bullet[] = [];
  private events: BattleEvent[] = [];
  private tickCount: number = 0;
  private status: BattleStatus = 'ready';
  private endReason: EndReason | null = null;
  private waitingForDecisions: boolean = false;

  public constructor(
    private readonly arena: Arena,
    robots: readonly Robot[],
    options: BattleOptions = {},
  ) {
    Battle.validateSetup(robots);
    this.maxTicks = options.maxTicks ?? Battle.DEFAULT_MAX_TICKS;
    if (!(this.maxTicks > 0)) {
      throw new InvalidBattleSetupError('A batalha precisa de um limite de ticks positivo.');
    }
    this.robots = [...robots];
    this.deployRobots(new SeededRandom(options.seed ?? 1));
  }

  /** Advances the whole simulation by one step. Only for battles whose robots all decide on the spot. */
  public tick(): void {
    if (this.status === 'finished') return;
    if (this.robots.some((robot) => robot.isAlive() && robot.thinksOffPage())) {
      throw new GameError('Esta batalha tem robôs que decidem fora da página: use tickAsync().');
    }
    this.finishTick(this.beginTick());
  }

  /** Same step, waiting for the robots whose strategy runs in a Web Worker. */
  public async tickAsync(): Promise<void> {
    if (this.status === 'finished') return;
    if (this.waitingForDecisions) throw new GameError('O passo anterior da batalha ainda não terminou.');
    const living = this.beginTick();
    this.waitingForDecisions = true;
    try {
      await Promise.all(living.map((robot) => robot.prepareDecision()));
    } finally {
      this.waitingForDecisions = false;
    }
    this.finishTick(living);
  }

  /** Stops everything the robots keep running outside the page. Call it when the battle is thrown away. */
  public dispose(): void {
    for (const robot of this.robots) robot.dispose();
  }

  /** Every living robot looks at the arena as it is now, before anyone moves. */
  private beginTick(): Robot[] {
    this.status = 'running';
    this.tickCount++;
    const living = this.livingRobots();
    for (const robot of living) this.guarded(robot, () => robot.startTurn(this.authority));
    for (const robot of living) {
      if (robot.isAlive()) this.guarded(robot, () => robot.sense(this.authority, this.enemiesOf(robot)));
    }
    return living;
  }

  private finishTick(living: readonly Robot[]): void {
    this.runRobotTurns(living);
    this.advanceBullets();
    this.resolveCollisions();
    this.registerDestroyedRobots();
    this.checkForEnd();
  }

  /**
   * Polymorphism at work: the Battle only knows it has `Robot`s.
   * act() is the same for all of them; the run() and the reactions it calls
   * are decided by each object's real class.
   */
  private runRobotTurns(living: readonly Robot[]): void {
    for (const robot of living) {
      if (robot.isAlive()) this.guarded(robot, () => this.launchBullets(robot, robot.act(this.authority)));
    }
  }

  private guarded(robot: Robot, step: () => void): void {
    try {
      step();
    } catch (error) {
      this.shutDown(robot, error);
    }
  }

  /**
   * A robot whose own code throws is out of the battle: the error is reported as an event
   * and the robot is destroyed, so one broken strategy cannot stop the match for the others.
   */
  private shutDown(robot: Robot, error: unknown): void {
    this.scoreboard.recordSelfDamage(robot.getId(), Battle.inflict(robot, robot.getHealth()));
    this.events.push({ type: 'malfunction', tick: this.tickCount, robotId: robot.getId(), message: describeError(error) });
  }

  public getArena(): Arena {
    return this.arena;
  }

  public getRobots(): readonly Robot[] {
    return this.robots;
  }

  public getBullets(): readonly Bullet[] {
    return this.bullets;
  }

  public getTick(): number {
    return this.tickCount;
  }

  public getStatus(): BattleStatus {
    return this.status;
  }

  public isFinished(): boolean {
    return this.status === 'finished';
  }

  public getEndReason(): EndReason | null {
    return this.endReason;
  }

  public getStats(robot: Robot): RobotStats {
    return this.scoreboard.getStats(robot.getId());
  }

  /** Hands over the events since the last call (used by the renderer and the battle log). */
  public drainEvents(): BattleEvent[] {
    const events = this.events;
    this.events = [];
    return events;
  }

  /** The last robot standing, or the healthiest one on a timeout. Null while running or on a draw. */
  public getWinner(): Robot | null {
    if (!this.isFinished()) return null;
    const [best, runnerUp] = this.getRanking();
    const tied = runnerUp.robot.isAlive() && Battle.compareEntries(best, runnerUp) === 0;
    return best.robot.isAlive() && !tied ? best.robot : null;
  }

  /** Survivors first (healthiest on top), then the destroyed ones from last to first to fall. */
  public getRanking(): RankingEntry[] {
    return this.robots
      .map((robot) => {
        const stats = this.getStats(robot);
        return { robot, stats, survivalTicks: stats.destroyedAtTick ?? this.tickCount };
      })
      .sort(Battle.compareEntries)
      .map((entry, index) => ({ ...entry, place: index + 1 }));
  }

  private static compareEntries(a: Omit<RankingEntry, 'place'>, b: Omit<RankingEntry, 'place'>): number {
    return (
      b.survivalTicks - a.survivalTicks ||
      b.robot.getHealth() - a.robot.getHealth() ||
      b.stats.damageDealt - a.stats.damageDealt
    );
  }

  private static validateSetup(robots: readonly Robot[]): void {
    if (robots.length < Battle.MIN_ROBOTS) {
      throw new InvalidBattleSetupError(`Uma batalha precisa de pelo menos ${Battle.MIN_ROBOTS} robôs, mas recebeu ${robots.length}.`);
    }
    if (new Set(robots).size !== robots.length) {
      throw new InvalidBattleSetupError('O mesmo robô (a mesma instância) não pode entrar duas vezes na batalha.');
    }
    if (robots.some((robot) => !robot.isAlive())) {
      throw new InvalidBattleSetupError('Robôs destruídos não podem entrar em uma batalha.');
    }
  }

  private deployRobots(random: SeededRandom): void {
    const spawns = this.arena.randomSpawnPoints(this.robots.length, random, Robot.RADIUS * 2 + 4);
    this.robots.forEach((robot, index) => {
      const heading = random.next() * 360 - 180;
      robot.deploy(this.authority, this.arena, spawns[index], heading);
      this.scoreboard.register(robot.getId());
    });
  }

  private livingRobots(): Robot[] {
    return this.robots.filter((robot) => robot.isAlive());
  }

  private enemiesOf(robot: Robot): Robot[] {
    return this.livingRobots().filter((other) => other !== robot);
  }

  private launchBullets(robot: Robot, bullets: readonly Bullet[]): void {
    for (const bullet of bullets) {
      this.bullets.push(bullet);
      this.scoreboard.recordShot(robot.getId());
      this.events.push({
        type: 'shot',
        tick: this.tickCount,
        robotId: robot.getId(),
        position: bullet.getPosition(),
        angle: bullet.getHeading(),
      });
    }
  }

  private advanceBullets(): void {
    for (const bullet of this.bullets) bullet.advance();
  }

  private resolveCollisions(): void {
    for (const { bullet, target } of this.collisions.findBulletHits(this.bullets, this.livingRobots())) {
      this.applyBulletHit(bullet, target);
    }
    this.bullets = this.bullets.filter((bullet) => {
      if (!bullet.isActive()) return false;
      if (this.arena.contains(bullet.getPosition())) return true;
      this.tell(this.robotById(bullet.getOwnerId()), { type: 'bulletMissed' });
      return false;
    });

    // Only robots that survived the bullets can still bump into things: wrecks are not obstacles.
    const survivors = this.livingRobots();
    for (const [a, b] of this.collisions.resolveRobotCollisions(survivors)) {
      this.applyRam(a, b);
      this.applyRam(b, a);
      this.tell(a, { type: 'hitRobot', enemy: Radar.toContact(a.getPosition(), b) });
      this.tell(b, { type: 'hitRobot', enemy: Radar.toContact(b.getPosition(), a) });
    }
    for (const robot of this.collisions.resolveWallCollisions(survivors, this.arena)) {
      this.scoreboard.recordSelfDamage(robot.getId(), Battle.inflict(robot, Battle.WALL_DAMAGE));
      this.tell(robot, { type: 'hitWall', wall: { bearing: this.arena.directionOfNearestWall(robot.getPosition()) } });
    }
  }

  private robotById(id: number): Robot | undefined {
    return this.robots.find((robot) => robot.getId() === id);
  }

  /** News for one robot, which reacts to it in the next tick. Destroyed robots hear nothing. */
  private tell(robot: Robot | undefined, event: RobotEvent): void {
    if (robot?.isAlive()) robot.notify(this.authority, event);
  }

  private applyRam(attacker: Robot, victim: Robot): void {
    if (!victim.isAlive()) return;
    this.scoreboard.recordDamage(attacker.getId(), victim.getId(), Battle.inflict(victim, Battle.RAM_DAMAGE));
    if (!victim.isAlive()) this.scoreboard.recordKill(attacker.getId());
  }

  /** Damages anything damageable and returns the health it actually lost. */
  private static inflict(target: IDamageable, amount: number): number {
    const healthBefore = target.getHealth();
    target.receiveDamage(amount);
    return healthBefore - target.getHealth();
  }

  private applyBulletHit(bullet: Bullet, target: Robot): void {
    if (!target.isAlive()) return;

    const damage = Battle.inflict(target, bullet.getDamage());
    const shooterId = bullet.getOwnerId();
    this.scoreboard.recordHit(shooterId);
    this.scoreboard.recordDamage(shooterId, target.getId(), damage);
    if (!target.isAlive()) this.scoreboard.recordKill(shooterId);
    this.events.push({
      type: 'hit',
      tick: this.tickCount,
      shooterId,
      targetId: target.getId(),
      position: bullet.getPosition(),
      damage,
    });

    const shooter = this.robotById(shooterId);
    const heading = bullet.getHeading();
    this.tell(target, { type: 'hitByBullet', bullet: { label: shooter?.getLabel() ?? '', bearing: normalizeAngle(heading + 180), heading, damage } });
    this.tell(shooter, { type: 'bulletHit', target: { label: target.getLabel(), damage, strength: target.getHealth() } });
  }

  private registerDestroyedRobots(): void {
    for (const robot of this.robots) {
      if (robot.isAlive() || this.getStats(robot).destroyedAtTick !== null) continue;
      this.scoreboard.recordDestroyed(robot.getId(), this.tickCount);
      robot.dispose();
      this.events.push({ type: 'destroyed', tick: this.tickCount, robotId: robot.getId(), position: robot.getPosition() });
      for (const other of this.robots) this.tell(other, { type: 'robotDeath', label: robot.getLabel() });
    }
  }

  private checkForEnd(): void {
    const eliminated = this.livingRobots().length <= 1;
    if (!eliminated && this.tickCount < this.maxTicks) return;

    this.status = 'finished';
    this.dispose();
    this.endReason = eliminated ? 'elimination' : 'timeout';
    this.events.push({
      type: 'finished',
      tick: this.tickCount,
      winnerId: this.getWinner()?.getId() ?? null,
      reason: this.endReason,
    });
  }
}
