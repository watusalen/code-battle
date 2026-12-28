import type { Position } from '../core/Position';

/** Anything that drives around the arena under its own power. */
export interface IMovable {
  /** Drives along the current heading. Negative distances drive in reverse. */
  ahead(distance: number): void;
  back(distance: number): void;
  /** Clockwise on the screen. */
  turnRight(degrees: number): void;
  turnLeft(degrees: number): void;
  getPosition(): Position;
  getHeading(): number;
}
