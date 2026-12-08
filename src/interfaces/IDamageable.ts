/** Anything that can lose health and be destroyed. Battle.inflict() only needs this contract to apply damage. */
export interface IDamageable {
  receiveDamage(amount: number): void;
  getHealth(): number;
  isAlive(): boolean;
}
