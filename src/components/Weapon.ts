import { Bullet } from '../core/Bullet';
import { GameError, InvalidFirePowerError, InvalidRobotConfigurationError } from '../core/errors';
import type { Position } from '../core/Position';
import { clamp, normalizeAngle } from '../utils/math';

export interface WeaponConfig {
  readonly name: string;
  /** Damage dealt per unit of fire power. */
  readonly damagePerPower: number;
  /** Distance a bullet travels per tick. */
  readonly bulletSpeed: number;
  /** Ticks the weapon needs to cool down after a shot. */
  readonly cooldownTicks: number;
  /** Energy drained from the robot per unit of fire power. */
  readonly energyPerPower: number;
  /** Maximum turret rotation per tick, in degrees. */
  readonly turnRate: number;
}

/**
 * Component: a turret that aims independently of the robot body,
 * needs time to cool down and turns fire power into Bullets.
 */
export class Weapon {
  public static readonly MIN_POWER = 0.5;
  public static readonly MAX_POWER = 3;

  private aimAngle: number = 0;
  private cooldownRemaining: number = 0;
  private aimBudget: number = 0;

  public constructor(private readonly config: WeaponConfig) {
    const numbers = [config.damagePerPower, config.bulletSpeed, config.cooldownTicks, config.energyPerPower, config.turnRate];
    if (numbers.some((value) => !(value > 0))) {
      throw new InvalidRobotConfigurationError(`A arma "${config.name}" precisa de atributos positivos.`);
    }
  }

  public beginTurn(): void {
    this.cooldownRemaining = Math.max(0, this.cooldownRemaining - 1);
    this.aimBudget = this.config.turnRate;
  }

  public pointAt(angle: number): void {
    this.aimAngle = normalizeAngle(angle);
  }

  /** Puts the weapon in a known state (used to mirror a robot that lives somewhere else). */
  public restore(aimAngle: number, cooldownRemaining: number): void {
    this.aimAngle = normalizeAngle(aimAngle);
    this.cooldownRemaining = Math.max(0, cooldownRemaining);
  }

  /** Rotates the turret toward an angle and returns how many degrees are still missing. */
  public aimToward(targetAngle: number): number {
    const missing = normalizeAngle(targetAngle - this.aimAngle);
    const step = clamp(missing, -this.aimBudget, this.aimBudget);
    this.aimBudget -= Math.abs(step);
    this.aimAngle = normalizeAngle(this.aimAngle + step);
    return Math.abs(missing - step);
  }

  public isReady(): boolean {
    return this.cooldownRemaining === 0;
  }

  public energyCost(power: number): number {
    Weapon.validatePower(power);
    return power * this.config.energyPerPower;
  }

  public fire(ownerId: number, muzzle: Position, power: number): Bullet {
    Weapon.validatePower(power);
    if (!this.isReady()) {
      throw new GameError(`${this.config.name} ainda está recarregando.`);
    }
    this.cooldownRemaining = this.config.cooldownTicks;
    return new Bullet(ownerId, muzzle, this.aimAngle, this.config.bulletSpeed, power * this.config.damagePerPower);
  }

  public static isValidPower(power: number): boolean {
    return power >= Weapon.MIN_POWER && power <= Weapon.MAX_POWER;
  }

  private static validatePower(power: number): void {
    if (!Weapon.isValidPower(power)) {
      throw new InvalidFirePowerError(power, Weapon.MIN_POWER, Weapon.MAX_POWER);
    }
  }

  public getAimAngle(): number {
    return this.aimAngle;
  }

  public getCooldownRemaining(): number {
    return this.cooldownRemaining;
  }

  public getConfig(): WeaponConfig {
    return this.config;
  }
}

// Robots written in the editor can see this class (for its constants): it must stay as it is.
Object.freeze(Weapon.prototype);
Object.freeze(Weapon);
