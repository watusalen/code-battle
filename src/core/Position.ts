import { toDegrees, toRadians } from '../utils/math';

/**
 * Immutable value object: a point in the arena.
 * Every "change" returns a new Position, so nobody can move a robot
 * by mutating a Position they were handed.
 */
export class Position {
  public constructor(
    public readonly x: number,
    public readonly y: number,
  ) {
    // Frozen for real, not just `readonly` for the compiler: robots written in the editor
    // receive these objects through the radar and must not be able to move anything with them.
    Object.freeze(this);
  }

  public distanceTo(other: Position): number {
    return Math.hypot(other.x - this.x, other.y - this.y);
  }

  /** Angle in degrees from this point to another (0 = east, 90 = south on screen). */
  public angleTo(other: Position): number {
    return toDegrees(Math.atan2(other.y - this.y, other.x - this.x));
  }

  public translate(angleDegrees: number, distance: number): Position {
    const radians = toRadians(angleDegrees);
    return new Position(this.x + Math.cos(radians) * distance, this.y + Math.sin(radians) * distance);
  }

  public equals(other: Position): boolean {
    return this.x === other.x && this.y === other.y;
  }
}

Object.freeze(Position.prototype);
Object.freeze(Position);
