import type { IDetectable } from '../interfaces/IDetectable';
import { TICKS_PER_SECOND } from './GameRules';
import type { Position } from './Position';

/** A projectile flying in a straight line until it hits a robot or leaves the arena. */
export class Bullet implements IDetectable {
  private static nextId = 1;

  private readonly id: number;
  private position: Position;
  private previousPosition: Position;
  private active: boolean = true;

  public constructor(
    private readonly ownerId: number,
    origin: Position,
    private readonly heading: number,
    private readonly speed: number,
    private readonly damage: number,
  ) {
    this.id = Bullet.nextId++;
    this.position = origin;
    this.previousPosition = origin;
  }

  public advance(): void {
    this.previousPosition = this.position;
    this.position = this.position.translate(this.heading, this.speed);
  }

  public deactivate(): void {
    this.active = false;
  }

  public isActive(): boolean {
    return this.active;
  }

  public getOwnerId(): number {
    return this.ownerId;
  }

  public getDamage(): number {
    return this.damage;
  }

  /** Where the bullet was one tick ago: collisions test the whole segment so fast bullets cannot tunnel. */
  public getPreviousPosition(): Position {
    return this.previousPosition;
  }

  public getId(): number {
    return this.id;
  }

  public getLabel(): string {
    return 'Bala';
  }

  public getPosition(): Position {
    return this.position;
  }

  public getHeading(): number {
    return this.heading;
  }

  public getSpeed(): number {
    return this.speed * TICKS_PER_SECOND;
  }

  public getStrength(): number {
    return this.damage;
  }
}
