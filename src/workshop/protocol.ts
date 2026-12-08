import type { RobotState } from '../core/Robot';
import type { RobotAppearance } from '../core/RobotSprite';

/** A robot that asks for more actions than this in one turn is shut down: the rest would be silently lost. */
export const MAX_COMMANDS_PER_TURN = 100;

/** Something the radar saw, flattened to plain numbers so it can cross to the worker. */
export interface ContactData {
  readonly id: number;
  readonly label: string;
  readonly x: number;
  readonly y: number;
  readonly heading: number;
  readonly speed: number;
  readonly strength: number;
}

/** Everything a robot is allowed to know when it decides its turn. */
export interface TurnInput {
  readonly self: RobotState;
  readonly enemies: readonly ContactData[];
  readonly bullets: readonly ContactData[];
  /** The length of a side of the arena. It is a square centered on (0, 0). */
  readonly arenaSize: number;
}

/**
 * The only things a robot in a worker can ask the game to do. The game replays them on the
 * real robot, where the usual limits (speed, cooldown, energy) apply.
 */
export type RobotCommand =
  | { readonly type: 'move' | 'turn' | 'aim' | 'fire'; readonly value: number }
  | { readonly type: 'status'; readonly text: string };

export interface BrainIdentity {
  readonly className: string;
  readonly label: string;
  readonly strategy: string;
  readonly appearance: RobotAppearance;
}

export type HostRequest = { readonly type: 'load'; readonly code: string } | { readonly type: 'turn'; readonly id: number; readonly input: TurnInput };

export type HostReply =
  | { readonly type: 'loaded'; readonly identity: BrainIdentity }
  | { readonly type: 'commands'; readonly id: number; readonly commands: readonly RobotCommand[] }
  | { readonly type: 'failed'; readonly message: string };

/** How the page talks to wherever the robot's code runs (a Web Worker in the app, a direct call in the tests). */
export interface BrainTransport {
  post(request: HostRequest): void;
  onReply(handler: (reply: HostReply) => void): void;
  terminate(): void;
}
