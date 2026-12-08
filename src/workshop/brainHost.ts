import { Weapon } from '../components/Weapon';
import { Arena } from '../core/Arena';
import { GameError } from '../core/errors';
import { Position } from '../core/Position';
import { Robot } from '../core/Robot';
import type { IDetectable } from '../interfaces/IDetectable';
import { describeError } from '../utils/describeError';
import { MAX_COMMANDS_PER_TURN, type ContactData, type HostReply, type HostRequest, type RobotCommand, type TurnInput } from './protocol';

type RobotConstructor = new () => Robot;

const CLASS_NAMES = /\bclass\s+([A-Za-z_$][\w$]*)/g;
const MAX_CLASS_NAME_LENGTH = 40;

/** The commands of the turn being played. Robots written by students add to it through RecordingRobot. */
let recorded: RobotCommand[] = [];

/**
 * The `Robot` that student code actually extends inside the worker: a real Robot (so every sensor
 * and manoeuvre behaves exactly as documented) that also writes down each basic action.
 * Only that list of actions goes back to the game.
 */
function record(command: RobotCommand): void {
  if (recorded.length >= MAX_COMMANDS_PER_TURN) {
    throw new GameError(`O robô pediu ações demais em um turno (o máximo é ${MAX_COMMANDS_PER_TURN}).`);
  }
  recorded.push(command);
}

abstract class RecordingRobot extends Robot {
  public override move(distance: number): void {
    record({ type: 'move', value: distance });
    super.move(distance);
  }

  public override turn(degrees: number): void {
    record({ type: 'turn', value: degrees });
    super.turn(degrees);
  }

  public override fire(power: number): boolean {
    const fired = super.fire(power);
    if (fired) record({ type: 'fire', value: power });
    return fired;
  }

  protected override aimToward(angle: number): number {
    record({ type: 'aim', value: angle });
    return super.aimToward(angle);
  }

  protected override setStatus(status: string): void {
    record({ type: 'status', text: String(status).slice(0, 60) });
    super.setStatus(status);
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
  if (typeof (robotClass.prototype as unknown as Record<string, unknown>).executeTurn !== 'function') {
    throw new GameError('Implemente o método executeTurn(): é nele que o robô decide o que fazer a cada turno.');
  }
  return robotClass;
}

function toDetectable(contact: ContactData): IDetectable {
  const position = new Position(contact.x, contact.y);
  return {
    getId: () => contact.id,
    getLabel: () => contact.label,
    getPosition: () => position,
    getHeading: () => contact.heading,
    getSpeed: () => contact.speed,
    getStrength: () => contact.strength,
  };
}

/**
 * The worker's side of the conversation. It keeps a copy of the robot, brings it up to date with
 * the state the game sends each turn, lets the student's executeTurn() run on it and answers with
 * the actions that were recorded.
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
    // Order matters: the copy takes the real state first (position after any collision, energy, cooldown),
    // and only then looks at the radar contacts, so distances and bearings are measured from the real spot.
    robot.startTurn(authority);
    robot.restore(authority, input.self);
    robot.sense(authority, input.enemies.map(toDetectable), input.bullets.map(toDetectable));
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
