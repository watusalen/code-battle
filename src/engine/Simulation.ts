import type { Battle } from '../core/Battle';
import { TICKS_PER_SECOND } from '../core/GameRules';

export type SimulationState = 'idle' | 'running' | 'paused' | 'finished';

/**
 * Turns real time into battle ticks.
 * It knows nothing about canvas or React: the UI just tells it how much time has passed.
 */
export class Simulation {
  public static readonly TICKS_PER_SECOND = TICKS_PER_SECOND;
  public static readonly SPEEDS: readonly number[] = [0.5, 1, 2, 4, 8];
  private static readonly TICK_MS = 1000 / Simulation.TICKS_PER_SECOND;
  /** Upper bound per frame, so a background tab does not fast-forward the whole battle on return. */
  private static readonly MAX_TICKS_PER_ADVANCE = 60;

  private state: SimulationState = 'idle';
  private speed: number = 1;
  private pendingMs: number = 0;
  private advancing: boolean = false;

  public constructor(private readonly battle: Battle) {}

  public start(): void {
    if (this.state === 'idle' || this.state === 'paused') this.state = 'running';
  }

  public pause(): void {
    if (this.state === 'running') this.state = 'paused';
  }

  public setSpeed(speed: number): void {
    if (!Simulation.SPEEDS.includes(speed)) {
      throw new RangeError(`Unsupported simulation speed: ${speed}.`);
    }
    this.speed = speed;
  }

  /**
   * Runs as many ticks as fit in the elapsed time and resolves with how many ran.
   * A tick may wait for robots that think in a Web Worker; calls made while one batch
   * is still running do nothing, so the battle slows down instead of piling up work.
   */
  public async advance(elapsedMs: number): Promise<number> {
    if (this.state !== 'running' || this.advancing || !(elapsedMs > 0)) return 0;

    this.pendingMs += elapsedMs * this.speed;
    const due = Math.min(Math.floor(this.pendingMs / Simulation.TICK_MS), Simulation.MAX_TICKS_PER_ADVANCE);
    this.pendingMs = Math.min(this.pendingMs - due * Simulation.TICK_MS, Simulation.TICK_MS);

    let ticks = 0;
    this.advancing = true;
    try {
      while (ticks < due && this.state === 'running' && !this.battle.isFinished()) {
        await this.battle.tickAsync();
        ticks++;
      }
    } finally {
      this.advancing = false;
    }
    if (this.battle.isFinished()) this.state = 'finished';
    return ticks;
  }

  public getState(): SimulationState {
    return this.state;
  }

  public getSpeed(): number {
    return this.speed;
  }

  public getBattle(): Battle {
    return this.battle;
  }
}
