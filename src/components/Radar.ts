import { InvalidRobotConfigurationError } from '../core/errors';
import type { Position } from '../core/Position';
import type { IDetectable } from '../interfaces/IDetectable';

/**
 * A read-only snapshot of something the radar saw.
 * Robots receive these instead of references to their enemies,
 * so a strategy can never call receiveDamage() on another robot.
 */
export interface RadarContact {
  readonly id: number;
  readonly label: string;
  readonly position: Position;
  readonly heading: number;
  readonly speed: number;
  readonly strength: number;
  readonly distance: number;
  /** Absolute angle from the radar to the contact. */
  readonly bearing: number;
}

/** Component: detects anything IDetectable within range. */
export class Radar {
  public constructor(private readonly range: number) {
    if (!(range > 0)) {
      throw new InvalidRobotConfigurationError('O alcance do radar deve ser positivo.');
    }
  }

  /** Returns the contacts in range, nearest first. O(n log n) for n targets (n is a few dozen at most). */
  public scan(origin: Position, targets: readonly IDetectable[]): readonly RadarContact[] {
    const contacts = targets
      .map((target) => Radar.toContact(origin, target))
      .filter((contact) => contact.distance <= this.range)
      .sort((a, b) => a.distance - b.distance);
    return Object.freeze(contacts);
  }

  private static toContact(origin: Position, target: IDetectable): RadarContact {
    const position = target.getPosition();
    return Object.freeze({
      id: target.getId(),
      label: target.getLabel(),
      position,
      heading: target.getHeading(),
      speed: target.getSpeed(),
      strength: target.getStrength(),
      distance: origin.distanceTo(position),
      bearing: origin.angleTo(position),
    });
  }

  public getRange(): number {
    return this.range;
  }
}
