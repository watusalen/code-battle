/** Anything that can fire projectiles. */
export interface IShootable {
  canFire(power: number): boolean;
  /** Fires where the gun points. Nothing happens while the gun is cooling down or without energy. */
  fire(power: number): void;
}
