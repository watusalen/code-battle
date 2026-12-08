import type { Position } from '../core/Position';

/** Anything that drives around the arena under its own power. */
export interface IMovable {
  /** Moves along the current heading. Negative distances drive in reverse. */
  move(distance: number): void;
  /** Rotates the heading. Positive values turn clockwise. */
  turn(degrees: number): void;
  getPosition(): Position;
  getHeading(): number;
}
