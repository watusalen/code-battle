/** Anything that can fire projectiles. */
export interface IShootable {
  canFire(power: number): boolean;
  /** Returns true when a shot actually left the barrel. */
  fire(power: number): boolean;
}
