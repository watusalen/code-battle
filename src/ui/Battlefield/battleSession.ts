import { Arena } from '../../core/Arena';
import { Battle, type BattleEvent } from '../../core/Battle';
import { GameError } from '../../core/errors';
import { formatDecimal } from '../../utils/format';
import type { Robot } from '../../core/Robot';
import { describeError } from '../../utils/describeError';
import type { RobotAppearance } from '../../core/RobotSprite';
import type { RobotStats } from '../../core/Scoreboard';
import { Simulation, type SimulationState } from '../../engine/Simulation';
import { createRobots, type RobotBlueprint, type Roster } from '../../robots/RobotCatalog';

export type SessionResult = { readonly simulation: Simulation; readonly error: null } | { readonly simulation: null; readonly error: string };

export interface RobotSnapshot {
  readonly id: number;
  readonly label: string;
  readonly appearance: RobotAppearance;
  readonly strategy: string;
  readonly status: string;
  readonly health: number;
  readonly energy: number;
  readonly alive: boolean;
  readonly stats: RobotStats;
}

export interface BattleSnapshot {
  readonly state: SimulationState;
  readonly speed: number;
  readonly tick: number;
  readonly robots: readonly RobotSnapshot[];
}

/** Builds a battle for the roster. Setup problems come back as the message of the exception thrown. */
export function createSession(catalog: readonly RobotBlueprint[], roster: Roster, seed: number): SessionResult {
  try {
    const battle = new Battle(new Arena(), createRobots(catalog, roster), { seed });
    return { simulation: new Simulation(battle), error: null };
  } catch (error) {
    // Building the robots runs code written by students (their constructors): any failure is a setup error.
    return { simulation: null, error: error instanceof GameError ? error.message : describeError(error) };
  }
}

/** Copies what the side panels need, read through the robots' public methods only. */
export function takeSnapshot(simulation: Simulation): BattleSnapshot {
  const battle = simulation.getBattle();
  return {
    state: simulation.getState(),
    speed: simulation.getSpeed(),
    tick: battle.getTick(),
    robots: battle.getRobots().map((robot) => ({
      id: robot.getId(),
      label: robot.getLabel(),
      appearance: robot.getAppearance(),
      strategy: robot.getDescription(),
      status: robot.getStatus(),
      health: robot.getHealth(),
      energy: robot.getEnergy(),
      alive: robot.isAlive(),
      stats: battle.getStats(robot),
    })),
  };
}

export function formatSeconds(ticks: number): string {
  return `${formatDecimal(ticks / Simulation.TICKS_PER_SECOND, 1)}s`;
}

/** Turns the events worth reading into battle-log lines. */
export function describeEvents(events: readonly BattleEvent[], robots: readonly Robot[]): string[] {
  const labels = new Map(robots.map((robot) => [robot.getId(), robot.getLabel()]));
  const name = (id: number) => labels.get(id) ?? 'Desconhecido';

  return events.flatMap((event) => {
    const time = formatSeconds(event.tick);
    if (event.type === 'hit') return [`${time}  ${name(event.shooterId)} acertou ${name(event.targetId)} (-${formatDecimal(event.damage, 1)})`];
    if (event.type === 'destroyed') return [`${time}  ${name(event.robotId)} foi destruído`];
    if (event.type === 'malfunction') return [`${time}  ${name(event.robotId)} travou: ${event.message}`];
    if (event.type === 'finished') {
      const outcome = event.winnerId === null ? 'empate' : `${name(event.winnerId)} venceu`;
      return [`${time}  Fim da batalha: ${outcome}`];
    }
    return [];
  });
}
