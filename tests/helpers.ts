import { Arena } from '../src/core/Arena';
import { Position } from '../src/core/Position';
import type { Robot } from '../src/core/Robot';
import { TrainingDummy } from '../src/robots/TrainingDummy';
import { createBrainHost } from '../src/workshop/brainHost';
import type { BrainTransport, HostReply } from '../src/workshop/protocol';

/** The tests play the part of the Battle: this is the key they deploy and drive robots with. */
export const AUTHORITY: object = {};

export function deployAt<T extends Robot>(robot: T, x: number, y: number): T {
  robot.deploy(AUTHORITY, new Arena(), new Position(x, y), 0);
  return robot;
}

/** Places a robot facing east with a motionless dummy `distance` units in front of it. */
export function faceOff<T extends Robot>(robot: T, distance: number): { robot: T; dummy: TrainingDummy } {
  const dummy = new TrainingDummy();
  deployAt(robot, -200, 0);
  deployAt(dummy, -200 + distance, 0);
  return { robot, dummy };
}

/** Gives the robot its turn the same way the Battle does and returns how many bullets were fired. */
export function runTurns(robot: Robot, enemy: Robot, turns: number): number {
  let shots = 0;
  for (let turn = 0; turn < turns; turn++) shots += robot.takeTurn(AUTHORITY, [enemy], []).length;
  return shots;
}

/** A robot whose turn is whatever the test says: the only way to call move/turn/fire legitimately. */
export class ScriptedRobot extends TrainingDummy {
  public constructor(private readonly script: (self: ScriptedRobot) => void) {
    super('Scripted');
  }

  protected override executeTurn(): void {
    this.script(this);
  }
}

/** Deploys a scripted robot at the center, (0, 0), facing east and runs one turn with the given script. */
export function playTurn(script: (self: ScriptedRobot) => void): { robot: ScriptedRobot; bullets: number } {
  const robot = deployAt(new ScriptedRobot(script), 0, 0);
  return { robot, bullets: robot.takeTurn(AUTHORITY, [], []).length };
}

/**
 * Runs the worker's side of the protocol in the same process, with the same asynchronous
 * message passing. Tests exercise everything but the Web Worker itself.
 */
export function launchInProcess(): BrainTransport {
  let deliver: (reply: HostReply) => void = () => undefined;
  let alive = true;
  const host = createBrainHost((reply) => queueMicrotask(() => alive && deliver(reply)));
  return {
    post: (request) => queueMicrotask(() => alive && host(request)),
    onReply: (handler) => {
      deliver = handler;
    },
    terminate: () => {
      alive = false;
    },
  };
}
