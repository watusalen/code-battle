import type { Arena } from '../core/Arena';
import type { Bullet } from '../core/Bullet';
import type { Position } from '../core/Position';
import { Robot } from '../core/Robot';

export interface BulletHit {
  readonly bullet: Bullet;
  readonly target: Robot;
}

/**
 * Detects everything that touches (bullets vs robots, robots vs walls, robots vs robots) and
 * separates what overlaps. It reports what happened; the Battle decides how much damage that is.
 * Costs per tick, with R robots (max 8) and B bullets (a few dozen): O(B·R) + O(R²). Both tiny.
 */
export class CollisionSystem {
  /** `authority` is what lets this system push the robots of one battle around. */
  public constructor(private readonly authority: object) {}

  /** Finds the first robot each bullet ran into this tick and deactivates that bullet. */
  public findBulletHits(bullets: readonly Bullet[], robots: readonly Robot[]): BulletHit[] {
    const hits: BulletHit[] = [];
    for (const bullet of bullets) {
      const target = this.firstRobotHitBy(bullet, robots);
      if (!target) continue;
      bullet.deactivate();
      hits.push({ bullet, target });
    }
    return hits;
  }

  /** Pushes robots back inside the arena. Returns the ones that hit a wall. */
  public resolveWallCollisions(robots: readonly Robot[], arena: Arena): Robot[] {
    return robots.filter((robot) => {
      if (arena.contains(robot.getPosition(), Robot.RADIUS)) return false;
      robot.resolveCollision(this.authority, arena.clamp(robot.getPosition(), Robot.RADIUS));
      return true;
    });
  }

  /** Separates overlapping robots. Returns each pair that rammed. */
  public resolveRobotCollisions(robots: readonly Robot[]): [Robot, Robot][] {
    const pairs: [Robot, Robot][] = [];
    for (let first = 0; first < robots.length; first++) {
      for (let second = first + 1; second < robots.length; second++) {
        const a = robots[first];
        const b = robots[second];
        const overlap = Robot.RADIUS * 2 - a.getPosition().distanceTo(b.getPosition());
        if (overlap <= 0) continue;
        this.pushApart(a, b, overlap);
        pairs.push([a, b]);
      }
    }
    return pairs;
  }

  private firstRobotHitBy(bullet: Bullet, robots: readonly Robot[]): Robot | undefined {
    const start = bullet.getPreviousPosition();
    const end = bullet.getPosition();
    return robots
      .filter((robot) => robot.getId() !== bullet.getOwnerId())
      .filter((robot) => CollisionSystem.distanceToSegment(robot.getPosition(), start, end) <= Robot.RADIUS)
      .sort((a, b) => start.distanceTo(a.getPosition()) - start.distanceTo(b.getPosition()))[0];
  }

  private pushApart(a: Robot, b: Robot, overlap: number): void {
    const angle = a.getPosition().angleTo(b.getPosition());
    a.resolveCollision(this.authority, a.getPosition().translate(angle + 180, overlap / 2));
    b.resolveCollision(this.authority, b.getPosition().translate(angle, overlap / 2));
  }

  private static distanceToSegment(point: Position, start: Position, end: Position): number {
    const segmentX = end.x - start.x;
    const segmentY = end.y - start.y;
    const lengthSquared = segmentX * segmentX + segmentY * segmentY;
    if (lengthSquared === 0) return point.distanceTo(start);
    const projection = ((point.x - start.x) * segmentX + (point.y - start.y) * segmentY) / lengthSquared;
    const t = Math.min(1, Math.max(0, projection));
    return Math.hypot(point.x - (start.x + segmentX * t), point.y - (start.y + segmentY * t));
  }
}
