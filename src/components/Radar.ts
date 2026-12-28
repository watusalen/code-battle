import { InvalidRobotConfigurationError } from '../core/errors';
import type { Position } from '../core/Position';
import type { IDetectable } from '../interfaces/IDetectable';
import { normalizeAngle } from '../utils/math';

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
  /** Distance per second. Negative when it drives in reverse. */
  readonly speed: number;
  readonly strength: number;
  readonly distance: number;
  /** Absolute angle from the radar to the contact. */
  readonly bearing: number;
}

/** Component: detects anything IDetectable in front of it, within its range and its arc. */
export class Radar {
  public constructor(
    private readonly range: number,
    private readonly arc: number,
  ) {
    if (!(range > 0) || !(arc > 0)) {
      throw new InvalidRobotConfigurationError('O alcance e a abertura do radar devem ser positivos.');
    }
  }

  /** Returns what it sees looking toward `direction`, nearest first. O(n log n) for n targets (n is a few dozen at most). */
  public scan(origin: Position, direction: number, targets: readonly IDetectable[]): readonly RadarContact[] {
    const contacts = targets
      .map((target) => Radar.toContact(origin, target))
      .filter((contact) => contact.distance <= this.range && Math.abs(normalizeAngle(contact.bearing - direction)) <= this.arc / 2)
      .sort((a, b) => a.distance - b.distance);
    return Object.freeze(contacts);
  }

  public static toContact(origin: Position, target: IDetectable): RadarContact {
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

  public getArc(): number {
    return this.arc;
  }
}
