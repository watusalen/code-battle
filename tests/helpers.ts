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

/** Lets the robot live for some ticks the same way the Battle does and returns how many bullets were fired. */
export function runTicks(robot: Robot, enemies: readonly Robot[], ticks: number): number {
  let shots = 0;
  for (let tick = 0; tick < ticks; tick++) shots += robot.takeTurn(AUTHORITY, enemies).length;
  return shots;
}

/** A robot whose run() is whatever the test says: the only way to ask for actions legitimately. */
export class ScriptedRobot extends TrainingDummy {
  public constructor(private readonly script: (self: ScriptedRobot) => void) {
    super('Scripted');
  }

  public override run(): void {
    this.script(this);
  }
}

/** Deploys a scripted robot at the center, (0, 0), facing east and lets it live for one tick with the given run(). */
export function playTurn(script: (self: ScriptedRobot) => void): { robot: ScriptedRobot; bullets: number } {
  const robot = deployAt(new ScriptedRobot(script), 0, 0);
  return { robot, bullets: robot.takeTurn(AUTHORITY, []).length };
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
