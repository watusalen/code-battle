import type { Position } from '../core/Position';

/**
 * Anything a Radar can pick up. Robots and Bullets are unrelated classes,
 * yet the Radar treats both the same way because both honour this contract.
 */
export interface IDetectable {
  getId(): number;
  getLabel(): string;
  getPosition(): Position;
  getHeading(): number;
  /** Signed distance travelled per second along the heading. */
  getSpeed(): number;
  /** How much it matters: remaining health for a robot, damage carried for a bullet. */
  getStrength(): number;
}
