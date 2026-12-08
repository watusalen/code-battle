import type { Position } from '../core/Position';
import { toRadians } from '../utils/math';

interface Particle {
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  ageMs: number;
  readonly lifeMs: number;
  readonly size: number;
  readonly color: string;
  /** Smoke grows and drifts; sparks shrink and fly. */
  readonly grows: boolean;
}

export interface Burst {
  readonly position: Position;
  readonly color: string;
  readonly count: number;
  /** Pixels per second. */
  readonly speed: number;
  readonly lifeMs: number;
  readonly size: number;
  /** Center and width of the emission cone, in degrees. Defaults to all directions. */
  readonly direction?: number;
  readonly spread?: number;
  readonly grows?: boolean;
}

const MAX_PARTICLES = 700;
const DRAG_PER_SECOND = 2.2;

/**
 * Purely visual: short-lived dots that make real battle events (shots, hits, explosions) readable.
 * The scatter is random, but a burst only ever exists because the battle reported something.
 * Update and draw are O(p) for p live particles, capped at MAX_PARTICLES.
 */
export class ParticleSystem {
  private particles: Particle[] = [];

  public emit(burst: Burst): void {
    const room = MAX_PARTICLES - this.particles.length;
    for (let index = 0; index < Math.min(burst.count, room); index++) {
      const angle = toRadians((burst.direction ?? 0) + (Math.random() - 0.5) * (burst.spread ?? 360));
      const speed = burst.speed * (0.35 + Math.random() * 0.65);
      this.particles.push({
        x: burst.position.x,
        y: burst.position.y,
        velocityX: Math.cos(angle) * speed,
        velocityY: Math.sin(angle) * speed,
        ageMs: 0,
        lifeMs: burst.lifeMs * (0.6 + Math.random() * 0.4),
        size: burst.size * (0.6 + Math.random() * 0.6),
        color: burst.color,
        grows: burst.grows ?? false,
      });
    }
  }

  public update(elapsedMs: number): void {
    const seconds = elapsedMs / 1000;
    const drag = Math.max(0, 1 - DRAG_PER_SECOND * seconds);
    for (const particle of this.particles) {
      particle.ageMs += elapsedMs;
      particle.x += particle.velocityX * seconds;
      particle.y += particle.velocityY * seconds;
      particle.velocityX *= drag;
      particle.velocityY *= drag;
    }
    this.particles = this.particles.filter((particle) => particle.ageMs < particle.lifeMs);
  }

  public draw(context: CanvasRenderingContext2D): void {
    context.save();
    for (const particle of this.particles) {
      const progress = particle.ageMs / particle.lifeMs;
      const radius = particle.grows ? particle.size * (0.6 + progress * 1.6) : particle.size * (1 - progress * 0.7);
      context.globalAlpha = (1 - progress) * (particle.grows ? 0.45 : 1);
      context.fillStyle = particle.color;
      context.beginPath();
      context.arc(particle.x, particle.y, radius, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }
}
