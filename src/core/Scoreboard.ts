import { GameError } from './errors';

export interface RobotStats {
  readonly shotsFired: number;
  readonly hits: number;
  readonly damageDealt: number;
  readonly damageTaken: number;
  readonly kills: number;
  /** Tick on which the robot was destroyed, or null while it is alive. */
  readonly destroyedAtTick: number | null;
}

type MutableStats = { -readonly [Key in keyof RobotStats]: RobotStats[Key] };

/** Records what actually happened in a battle. Results are computed from this, never invented. */
export class Scoreboard {
  private readonly stats = new Map<number, MutableStats>();

  public register(robotId: number): void {
    this.stats.set(robotId, { shotsFired: 0, hits: 0, damageDealt: 0, damageTaken: 0, kills: 0, destroyedAtTick: null });
  }

  public recordShot(robotId: number): void {
    this.entry(robotId).shotsFired++;
  }

  public recordHit(shooterId: number): void {
    this.entry(shooterId).hits++;
  }

  public recordDamage(attackerId: number, victimId: number, amount: number): void {
    this.entry(attackerId).damageDealt += amount;
    this.entry(victimId).damageTaken += amount;
  }

  public recordSelfDamage(robotId: number, amount: number): void {
    this.entry(robotId).damageTaken += amount;
  }

  public recordKill(robotId: number): void {
    this.entry(robotId).kills++;
  }

  public recordDestroyed(robotId: number, tick: number): void {
    this.entry(robotId).destroyedAtTick = tick;
  }

  public getStats(robotId: number): RobotStats {
    return { ...this.entry(robotId) };
  }

  private entry(robotId: number): MutableStats {
    const entry = this.stats.get(robotId);
    if (!entry) throw new GameError(`O robô ${robotId} não está registrado no placar.`);
    return entry;
  }
}
