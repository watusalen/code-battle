import type { RadarContact } from '../components/Radar';
import { Weapon } from '../components/Weapon';
import { Arena } from '../core/Arena';
import { GameError } from '../core/errors';
import { Position } from '../core/Position';
import { Robot, type RobotCommand } from '../core/Robot';
import type { RobotEvent } from '../core/RobotEvents';
import { CLASS_NAME } from '../utils/className';
import { describeError } from '../utils/describeError';
import type { HostReply, HostRequest, TurnInput } from './protocol';

type RobotConstructor = new () => Robot;

const CLASS_NAMES = new RegExp(`\\bclass\\s+(${CLASS_NAME})`, 'gu');
const MAX_CLASS_NAME_LENGTH = 40;

/** What the robot did in the tick being played. Robots written by students add to it through RecordingRobot. */
let recorded: RobotCommand[] = [];

/**
 * The `Robot` that student code actually extends inside the worker: a real Robot (so every action
 * and manoeuvre behaves exactly as documented) that also writes down each small thing it does.
 * Only that list goes back to the game.
 */
abstract class RecordingRobot extends Robot {
  protected override perform(command: RobotCommand): void {
    super.perform(command);
    recorded.push(command);
  }
}

/** What a robot file can use. Any `import` in the file resolves to this same bag. */
const API = Object.freeze({ Robot: RecordingRobot, Weapon });

/** Runs the file and returns the last class in it that extends Robot (so helper base classes are allowed). */
function findRobotClass(code: string): RobotConstructor {
  const names = [...new Set([...code.matchAll(CLASS_NAMES)].map((match) => match[1]))];
  const declared = names.map((name) => `typeof ${name} === 'undefined' ? undefined : ${name}`).join(', ');
  const moduleBag = { exports: {} as Record<string, unknown> };
  const run = new Function('Robot', 'Weapon', 'require', 'exports', 'module', `"use strict";\n${code}\nreturn [${declared}];`);
  const classes = run(RecordingRobot, Weapon, () => API, moduleBag.exports, moduleBag) as unknown[];

  const robotClass = [...classes, ...Object.values(moduleBag.exports)]
    .filter((candidate): candidate is RobotConstructor => typeof candidate === 'function' && candidate.prototype instanceof Robot)
    .pop();
  if (!robotClass) throw new GameError('Declare uma classe que estende Robot, por exemplo: class MeuRobo extends Robot { ... }');
  const members = robotClass.prototype as unknown as Record<string, unknown>;
  if (typeof members.run !== 'function') {
    throw new GameError(
      typeof members.executeTurn === 'function'
        ? 'Este robô é da versão antiga: o executeTurn() não existe mais. Escreva no run() o que ele faz normalmente e no onScannedRobot() o que faz ao ver um inimigo.'
        : 'Implemente o método run(): é nele que você escreve o que o robô faz normalmente.',
    );
  }
  return robotClass;
}

/** Positions lose their methods on the way to the worker: this gives them back. */
function revive(event: RobotEvent): RobotEvent {
  if (event.type !== 'scannedRobot' && event.type !== 'hitRobot') return event;
  const { x, y } = event.enemy.position;
  const enemy: RadarContact = Object.freeze({ ...event.enemy, position: new Position(x, y) });
  return { ...event, enemy };
}

/**
 * The worker's side of the conversation. It keeps a copy of the robot, brings it up to date with
 * the state the game sends each tick, lets the student's methods run on it and answers with
 * what the robot did.
 */
export function createBrainHost(reply: (message: HostReply) => void): (request: HostRequest) => void {
  const authority = {};
  let robot: Robot | null = null;
  let deployed = false;

  const playTurn = (input: TurnInput): RobotCommand[] => {
    if (!robot) throw new GameError('O robô ainda não foi carregado.');
    if (!deployed) {
      robot.deploy(authority, new Arena(input.arenaSize), new Position(input.self.x, input.self.y), input.self.heading);
      deployed = true;
    }
    // The copy takes the real state (position after any collision, energy, cooldown) before it reacts to anything.
    robot.startTurn(authority);
    robot.restore(authority, input.self);
    for (const event of input.events) robot.notify(authority, revive(event));
    recorded = [];
    robot.act(authority);
    return recorded;
  };

  return (request) => {
    try {
      if (request.type === 'turn') {
        reply({ type: 'commands', id: request.id, commands: playTurn(request.input) });
        return;
      }
      const robotClass = findRobotClass(request.code);
      robot = new robotClass();
      reply({
        type: 'loaded',
        identity: { className: String(robotClass.name).slice(0, MAX_CLASS_NAME_LENGTH), label: robot.getLabel(), strategy: robot.getDescription(), appearance: robot.getAppearance() },
      });
    } catch (error) {
      reply({ type: 'failed', message: describeError(error) });
    }
  };
}
