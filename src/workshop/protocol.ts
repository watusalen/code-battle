import type { RobotCommand, RobotState } from '../core/Robot';
import type { RobotEvent } from '../core/RobotEvents';
import type { RobotAppearance } from '../core/RobotSprite';

export type { RobotCommand };

/** No robot needs this many small actions in one tick: whoever sends more is shut down. */
export const MAX_COMMANDS_PER_TICK = 200;

/** Everything a robot is allowed to know: how it is and what has just happened to it. */
export interface TurnInput {
  readonly self: RobotState;
  readonly events: readonly RobotEvent[];
  /** The length of a side of the arena. It is a square centered on (0, 0). */
  readonly arenaSize: number;
}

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
