import { clamp } from '../utils/math';
import { InvalidBattleSetupError } from './errors';
import { Position } from './Position';

/**
 * The battlefield: a square whose center is the point (0, 0).
 * x grows to the right and y grows downward, so the walls are at -size/2 and +size/2.
 * It knows its own limits and nothing about robots.
 */
export class Arena {
  public static readonly MIN_SIZE = 300;
  public static readonly DEFAULT_SIZE = 720;
  private static readonly SPAWN_MARGIN = 60;
  private static readonly PREFERRED_GAP = 140;
  private static readonly GAP_SHRINK = 0.85;
  private static readonly SPAWN_ATTEMPTS = 60;

  public constructor(private readonly size: number = Arena.DEFAULT_SIZE) {
    if (!(size >= Arena.MIN_SIZE)) {
      throw new InvalidBattleSetupError(`A arena deve ter pelo menos ${Arena.MIN_SIZE} de lado.`);
    }
  }

  /** The length of a side. */
  public getSize(): number {
    return this.size;
  }

  /** Distance from the center to each wall. */
  public getHalfSize(): number {
    return this.size / 2;
  }

  public getCenter(): Position {
    return new Position(0, 0);
  }

  /** True when the point is inside the walls, keeping `margin` away from them. */
  public contains(position: Position, margin: number = 0): boolean {
    const limit = this.getHalfSize() - margin;
    return Math.abs(position.x) <= limit && Math.abs(position.y) <= limit;
  }

  /** Returns the closest point that respects the walls. */
  public clamp(position: Position, margin: number = 0): Position {
    const limit = this.getHalfSize() - margin;
    return new Position(clamp(position.x, -limit, limit), clamp(position.y, -limit, limit));
  }

  /** The absolute angle, from a point, to the wall closest to it. */
  public directionOfNearestWall({ x, y }: Position): number {
    if (Math.abs(x) >= Math.abs(y)) return x >= 0 ? 0 : 180;
    return y >= 0 ? 90 : -90;
  }

  /**
   * Random starting points, away from the walls and from each other. The positions come from the
   * generator it is given, so a seeded generator gives the same points again.
   * Robots are kept apart by a comfortable gap while there is room; with a crowd the gap shrinks,
   * never below `minGap`, and if even that is impossible the points just overlap (collisions then separate them).
   */
  public randomSpawnPoints(count: number, random: { next(): number }, minGap: number): Position[] {
    const limit = this.getHalfSize() - Arena.SPAWN_MARGIN;
    const point = () => new Position((random.next() * 2 - 1) * limit, (random.next() * 2 - 1) * limit);
    const points: Position[] = [];
    let gap = Math.max(minGap, Arena.PREFERRED_GAP);

    while (points.length < count) {
      let chosen: Position | null = null;
      let candidate = point();
      for (let attempt = 0; attempt < Arena.SPAWN_ATTEMPTS && !chosen; attempt++) {
        candidate = point();
        if (points.every((other) => other.distanceTo(candidate) >= gap)) chosen = candidate;
      }
      if (chosen) points.push(chosen);
      else if (gap > minGap) gap = Math.max(minGap, gap * Arena.GAP_SHRINK);
      else points.push(candidate);
    }
    return points;
  }
}
