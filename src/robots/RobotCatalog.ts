import type { Robot } from '../core/Robot';
import type { RobotAppearance } from '../core/RobotSprite';
import { AggressiveRobot } from './AggressiveRobot';
import { BalancedRobot } from './BalancedRobot';
import { DefensiveRobot } from './DefensiveRobot';
import { SniperRobot } from './SniperRobot';

export interface RobotPreview {
  readonly label: string;
  readonly strategy: string;
  readonly appearance: RobotAppearance;
}

/** A way to build robots of one kind. Built-in classes and classes written in the editor look the same here. */
export interface RobotBlueprint {
  readonly id: string;
  readonly className: string;
  readonly builtIn: boolean;
  /** What the lists show, so nobody has to build a robot just to read its name. */
  readonly preview: RobotPreview;
  readonly create: (callsign?: string) => Robot;
}

/** How many robots of each blueprint (by id) enter the battle. */
export type Roster = Readonly<Record<string, number>>;

function builtIn(id: string, className: string, create: (callsign?: string) => Robot): RobotBlueprint {
  const sample = create();
  const preview = { label: sample.getLabel(), strategy: sample.getDescription(), appearance: sample.getAppearance() };
  return { id, className, builtIn: true, preview, create };
}

/**
 * The robots that come with the game. Whoever needs a robot asks the blueprint to create one
 * and receives it as a plain `Robot`: no `if (kind === ...)` anywhere.
 */
export const BUILT_IN_ROBOTS: readonly RobotBlueprint[] = [
  builtIn('aggressive', 'AggressiveRobot', (callsign) => new AggressiveRobot(callsign)),
  builtIn('defensive', 'DefensiveRobot', (callsign) => new DefensiveRobot(callsign)),
  builtIn('sniper', 'SniperRobot', (callsign) => new SniperRobot(callsign)),
  builtIn('balanced', 'BalancedRobot', (callsign) => new BalancedRobot(callsign)),
];

export const DEFAULT_ROSTER: Roster = { aggressive: 1, defensive: 1, sniper: 1, balanced: 1 };

/** Builds the robots for a roster, numbering the callsigns when a blueprint appears more than once. */
export function createRobots(catalog: readonly RobotBlueprint[], roster: Roster): Robot[] {
  return catalog.flatMap((blueprint) => {
    const count = roster[blueprint.id] ?? 0;
    if (count === 1) return [blueprint.create()];
    return Array.from({ length: count }, (_, index) => blueprint.create(`${blueprint.preview.label} ${index + 1}`));
  });
}
