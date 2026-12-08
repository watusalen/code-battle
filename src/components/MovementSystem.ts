import { InvalidRobotConfigurationError } from '../core/errors';
import { Position } from '../core/Position';
import type { IMovable } from '../interfaces/IMovable';
import { clamp, normalizeAngle } from '../utils/math';

export interface MovementConfig {
  /** Maximum distance per tick. */
  readonly maxSpeed: number;
  /** Maximum body rotation per tick, in degrees. */
  readonly maxTurnRate: number;
}

/**
 * Component: owns where a robot is and how fast it may move.
 * A per-turn budget enforces the speed limits: calling move() many times in the
 * same turn gets a robot no further (and Robot.takeTurn() is the only way to start a turn).
 */
export class MovementSystem implements IMovable {
  private position: Position = new Position(0, 0);
  private heading: number = 0;
  private moveBudget: number = 0;
  private turnBudget: number = 0;
  private distanceThisTurn: number = 0;
  private distanceLastTurn: number = 0;

  public constructor(private readonly config: MovementConfig) {
    if (!(config.maxSpeed > 0) || !(config.maxTurnRate > 0)) {
      throw new InvalidRobotConfigurationError('Velocidade e taxa de giro devem ser positivas.');
    }
  }

  public placeAt(position: Position, heading: number): void {
    this.position = position;
    this.heading = normalizeAngle(heading);
  }

  public beginTurn(): void {
    this.moveBudget = this.config.maxSpeed;
    this.turnBudget = this.config.maxTurnRate;
    this.distanceLastTurn = this.distanceThisTurn;
    this.distanceThisTurn = 0;
  }

  public move(distance: number): void {
    const step = clamp(distance, -this.moveBudget, this.moveBudget);
    this.moveBudget -= Math.abs(step);
    this.distanceThisTurn += step;
    this.position = this.position.translate(this.heading, step);
  }

  public turn(degrees: number): void {
    const step = clamp(degrees, -this.turnBudget, this.turnBudget);
    this.turnBudget -= Math.abs(step);
    this.heading = normalizeAngle(this.heading + step);
  }

  /** Used when a collision pushes the robot somewhere it did not choose to go. */
  public relocate(position: Position): void {
    this.position = position;
  }

  public getPosition(): Position {
    return this.position;
  }

  public getHeading(): number {
    return this.heading;
  }

  /** Signed distance travelled in the previous turn: the same value for everybody during the whole tick. */
  public getSpeed(): number {
    return this.distanceLastTurn;
  }

  public getConfig(): MovementConfig {
    return this.config;
  }
}
