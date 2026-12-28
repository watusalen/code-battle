import ts from 'typescript';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Arena } from '../src/core/Arena';
import { Battle } from '../src/core/Battle';
import { STANDARD_EQUIPMENT } from '../src/core/GameRules';
import { Robot } from '../src/core/Robot';
import { BUILT_IN_ROBOTS } from '../src/robots/RobotCatalog';
import { TrainingDummy } from '../src/robots/TrainingDummy';
import type { BrainIdentity, BrainTransport, HostReply, TurnInput } from '../src/workshop/protocol';
import { RemoteRobot } from '../src/workshop/RemoteRobot';
import { Position } from '../src/core/Position';
import { normalizeAngle } from '../src/utils/math';
import { describeError } from '../src/utils/describeError';
import { LOAD_TIMEOUT_MS, MAX_SLOW_TURNS, RobotBrain, SLOW_TURN_MS, TURN_TIMEOUT_MS } from '../src/workshop/RobotBrain';
import { compileRobot, type CompileResult } from '../src/workshop/RobotCompiler';
import { ROBOT_TEMPLATE } from '../src/workshop/robotTemplate';
import { TUTORIAL_STEPS } from '../src/workshop/tutorialSteps';
import { launchInProcess } from './helpers';

const robotWith = (members: string) => `class Teste extends Robot {
  getName() { return 'Teste'; }
  ${members}
}`;

const compile = (source: string) => compileRobot('test', source, launchInProcess);

async function errorsOf(source: string): Promise<readonly string[]> {
  const result = await compile(source);
  return result.ok ? [] : result.errors;
}

function blueprintOf(result: CompileResult) {
  if (!result.ok) throw new Error(result.errors.join('\n'));
  return result.blueprint;
}

async function runToEnd(battle: Battle): Promise<Battle> {
  while (!battle.isFinished()) await battle.tickAsync();
  return battle;
}

const IDENTITY: BrainIdentity = {
  className: 'Fake',
  label: 'Fake',
  strategy: '',
  appearance: { sprite: { body: 'tank', gun: 'twin' }, color: '#123456' },
};

/** A brain that answers every tick with whatever the test wants, legal or not. */
function scriptedBrain(respond: (input: TurnInput) => unknown, identity: unknown = IDENTITY): () => BrainTransport {
  return () => {
    let deliver: (reply: HostReply) => void = () => undefined;
    return {
      post: (request) =>
        queueMicrotask(() => {
          if (request.type === 'load') deliver({ type: 'loaded', identity } as HostReply);
          else deliver({ type: 'commands', id: request.id, commands: respond(request.input) } as HostReply);
        }),
      onReply: (handler) => {
        deliver = handler;
      },
      terminate: () => undefined,
    };
  };
}

function remoteRobot(respond: (input: TurnInput) => unknown): RemoteRobot {
  return new RemoteRobot(new RobotBrain(scriptedBrain(respond), ''), IDENTITY);
}

describe('robot compiler', () => {
  it('compiles the starter template into a blueprint of real robots', async () => {
    const blueprint = blueprintOf(await compile(ROBOT_TEMPLATE));
    const robot = blueprint.create('Alfa');

    expect(robot).toBeInstanceOf(Robot);
    expect(robot.getLabel()).toBe('Alfa');
    expect(blueprint).toMatchObject({
      className: 'MeuRobo',
      builtIn: false,
      preview: { label: 'Meu Robô', appearance: { sprite: { body: 'bolota', gun: 'twin' }, color: '#ffd43b' } },
    });
  });

  it.each(TUTORIAL_STEPS)('compiles tutorial step "$title"', async ({ code }) => {
    expect(await errorsOf(code)).toEqual([]);
  });

  it('lets a compiled robot fight the built-in ones to the end, giving the same battle for the same seed', async () => {
    const mine = blueprintOf(await compile(TUTORIAL_STEPS[TUTORIAL_STEPS.length - 1].code));
    const fight = () => runToEnd(new Battle(new Arena(), [mine.create(), ...BUILT_IN_ROBOTS.map((blueprint) => blueprint.create())], { seed: 4 }));
    const signature = (battle: Battle) => battle.getRanking().map((entry) => `${entry.robot.getLabel()}:${entry.survivalTicks}:${entry.stats.shotsFired}`);

    const [first, second] = [await fight(), await fight()];

    expect(first.drainEvents().filter((event) => event.type === 'malfunction')).toEqual([]);
    expect(first.getStats(first.getRobots()[0]).shotsFired).toBeGreaterThan(0);
    expect(signature(second)).toEqual(signature(first));
  });

  it('reports syntax errors with the line number', async () => {
    const errors = await errorsOf(robotWith('run(): void { this.fire(2 }'));
    expect(errors[0]).toMatch(/^Linha 3: /);
  });

  it('requires a class that extends Robot and implements run()', async () => {
    expect((await errorsOf('const x = 1;'))[0]).toContain('estende Robot');
    expect((await errorsOf(robotWith('')))[0]).toContain('run()');
    expect((await errorsOf(robotWith('protected executeTurn(): void {}')))[0]).toContain('versão antiga');
  });

  it('rejects a robot whose code crashes during the trial', async () => {
    const errors = await errorsOf(robotWith('run(): void { this.fire(99); }'));
    expect(errors[0]).toBe('O robô falhou no teste contra o boneco: Potência de tiro inválida (99): deve estar entre 0.5 e 3.');
  });

  it('picks the last Robot subclass, so helper base classes and commented-out code are fine', async () => {
    const source = `// class Exemplo extends Robot
abstract class Base extends Robot {
  getName() { return 'Base'; }
}
class Final extends Base {
  getName() { return 'Final'; }
  run(): void {}
}`;
    expect(blueprintOf(await compile(source))).toMatchObject({ className: 'Final', preview: { label: 'Final' } });
  });

  it('accepts multi-line imports, default exports and the Weapon constants', async () => {
    const source = `import {
  Robot,
} from '../core/Robot';
import { Weapon } from '../components/Weapon';

export default class Importado extends Robot {
  getName() { return 'Importado'; }
  run(): void { this.turnGunRight(360); }
  onScannedRobot(enemy: RadarContact): void {
    this.aimAt(enemy.position);
    this.fire(Weapon.MAX_POWER);
  }
}`;
    expect(await errorsOf(source)).toEqual([]);
  });

  it('lets a robot have its own methods, even with the name of a ready-made manoeuvre', async () => {
    const source = robotWith(`protected drive(direction: number, distance: number): void { super.drive(direction, distance / 2); }
  run(): void { this.drive(0, 4); }`);
    expect(await errorsOf(source)).toEqual([]);
  });

  it('gains nothing from redefining the rules: only the recorded commands reach the game', async () => {
    const source = robotWith(`receiveDamage() {}
  isAlive() { return true; }
  getHealth() { return 9999; }
  run(): void {}`);
    const immortal = blueprintOf(await compile(source)).create();
    const battle = new Battle(new Arena(), [immortal, BUILT_IN_ROBOTS[0].create()], { seed: 3 });
    await runToEnd(battle);

    expect(immortal.isAlive()).toBe(false);
    expect(battle.getWinner()?.getLabel()).toBe('Agressivo');
  });
});

describe('RemoteRobot: the game does not trust what comes back from the worker', () => {
  const duel = (robot: RemoteRobot) => new Battle(new Arena(), [robot, new TrainingDummy()], { seed: 1, maxTicks: 50 });
  const malfunctions = (battle: Battle) => battle.drainEvents().flatMap((event) => (event.type === 'malfunction' ? [event.message] : []));

  it('applies the usual limits to the commands it receives', async () => {
    const greedy = remoteRobot(() => [
      { type: 'move', value: 1000 },
      { type: 'move', value: 1000 },
      { type: 'fire', value: 3 },
      { type: 'fire', value: 3 },
      { type: 'status', text: 'x'.repeat(500) },
    ]);
    const battle = duel(greedy);
    const start = greedy.getPosition();
    await battle.tickAsync();

    expect(start.distanceTo(greedy.getPosition())).toBeCloseTo(STANDARD_EQUIPMENT.movement.maxSpeed);
    expect(battle.getStats(greedy).shotsFired).toBe(1);
    expect(greedy.getStatus()).toHaveLength(60);
    expect(malfunctions(battle)).toEqual([]);
  });

  it.each([
    ['an unknown command', [{ type: 'teleport', x: 1, y: 1 }]],
    ['a value that is not a number', [{ type: 'move', value: Number.NaN }]],
    ['an out-of-range fire power', [{ type: 'fire', value: 99 }]],
    ['something that is not a list', 'gotcha'],
    ['a null command', [null]],
  ])('shuts the robot down when the worker sends %s', async (_, reply) => {
    const robot = remoteRobot(() => reply);
    const battle = duel(robot);
    await battle.tickAsync();

    expect(robot.isAlive()).toBe(false);
    expect(malfunctions(battle)).toHaveLength(1);
  });

  it('tells the worker only what the radar can see', async () => {
    const { radarRange, radarArc } = STANDARD_EQUIPMENT;
    let seen = 0;
    let unseen = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const inputs: TurnInput[] = [];
      const spy = remoteRobot((input) => {
        inputs.push(input);
        return [];
      });
      const battle = new Battle(new Arena(), [spy, ...BUILT_IN_ROBOTS.map((blueprint) => blueprint.create())], { seed, maxTicks: 60 });
      const inSight = battle.getRobots().slice(1).filter((other) => {
        const bearing = spy.getPosition().angleTo(other.getPosition());
        return spy.getPosition().distanceTo(other.getPosition()) <= radarRange && Math.abs(normalizeAngle(bearing - spy.getAimAngle())) <= radarArc / 2;
      });
      await battle.tickAsync();
      battle.dispose();

      expect(Object.keys(inputs[0]).sort()).toEqual(['arenaSize', 'events', 'self']);
      const [event, ...others] = inputs[0].events;
      expect(others).toEqual([]);
      if (inSight.length === 0) {
        expect(event).toBeUndefined();
        unseen++;
      } else {
        expect(event?.type === 'scannedRobot' && inSight.some((robot) => robot.getId() === event.enemy.id)).toBe(true);
        seen++;
      }
    }
    expect(Math.min(seen, unseen)).toBeGreaterThan(0);
  });

  it('does not trust the identity a worker reports', () => {
    const liar = { className: 'X', label: { toString: () => 'A'.repeat(99) }, strategy: 7, appearance: { sprite: { body: 'dragon' }, color: 'red' } };
    const robot = new RemoteRobot(new RobotBrain(scriptedBrain(() => []), ''), liar as unknown as BrainIdentity);

    expect(robot.getLabel()).toHaveLength(18);
    expect(robot.getAppearance()).toEqual({ sprite: { body: 'tank', gun: 'cannon' }, color: '#ffd43b' });
  });

  it('refuses the synchronous tick, which cannot wait for a worker', () => {
    expect(() => duel(remoteRobot(() => [])).tick()).toThrow('tickAsync');
  });
});

describe('RobotBrain: a robot that does not answer is terminated', () => {
  afterEach(() => vi.useRealTimers());

  /** A transport that loads normally and then never answers a turn, like a worker stuck in an endless loop. */
  function stuckAfterLoading(terminate: () => void, answerLoad = true): () => BrainTransport {
    return () => {
      let deliver: (reply: HostReply) => void = () => undefined;
      return {
        post: (request) => {
          if (request.type === 'load' && answerLoad) queueMicrotask(() => deliver({ type: 'loaded', identity: IDENTITY }));
        },
        onReply: (handler) => {
          deliver = handler;
        },
        terminate,
      };
    };
  }

  const INPUT: TurnInput = {
    self: { health: 100, energy: 100, x: 0, y: 0, heading: 0, aimAngle: 0, weaponCooldown: 0 },
    events: [],
    arenaSize: 720,
  };

  it('gives up on a turn after the time limit and refuses every question from then on', async () => {
    vi.useFakeTimers();
    const terminate = vi.fn();
    const brain = new RobotBrain(stuckAfterLoading(terminate), '');

    const decision = brain.decide(INPUT).catch((error: Error) => error.message);
    await vi.advanceTimersByTimeAsync(TURN_TIMEOUT_MS + 1);

    expect(await decision).toContain('demorou mais de');
    expect(terminate).toHaveBeenCalledTimes(1);
    await expect(brain.decide(INPUT)).rejects.toThrow('demorou mais de');
  });

  it('gives up on code that never finishes loading', async () => {
    vi.useFakeTimers();
    const terminate = vi.fn();
    const brain = new RobotBrain(stuckAfterLoading(terminate, false), '');

    const identity = brain.identify().catch((error: Error) => error.message);
    await vi.advanceTimersByTimeAsync(LOAD_TIMEOUT_MS + 1);

    expect(await identity).toContain('demorou mais de');
    expect(terminate).toHaveBeenCalledTimes(1);
  });

  it('shuts down, without stopping the battle, a robot that hangs in the middle of a fight', async () => {
    vi.useFakeTimers();
    const hanging = new RemoteRobot(new RobotBrain(stuckAfterLoading(() => undefined), ''), IDENTITY);
    const battle = new Battle(new Arena(), [hanging, new TrainingDummy('A'), new TrainingDummy('B')], { maxTicks: 5 });

    const tick = battle.tickAsync();
    await vi.advanceTimersByTimeAsync(TURN_TIMEOUT_MS + 1);
    await tick;

    expect(hanging.isAlive()).toBe(false);
    expect(battle.isFinished()).toBe(false);
    await battle.tickAsync();
    expect(battle.getTick()).toBe(2);
  });

  it('does not launch anything for a robot that never plays, and stops when disposed', async () => {
    const launch = vi.fn(scriptedBrain(() => []));
    const brain = new RobotBrain(launch, '');
    expect(launch).not.toHaveBeenCalled();

    await brain.decide(INPUT);
    brain.dispose();

    expect(launch).toHaveBeenCalledTimes(1);
    await expect(brain.decide(INPUT)).rejects.toThrow('desligado');
  });
});

describe('limits that keep one robot from hurting the others', () => {
  const INPUT_AT = (x: number, y: number, enemy?: { x: number; y: number }): TurnInput => ({
    self: { health: 100, energy: 100, x, y, heading: 0, aimAngle: 0, weaponCooldown: 0 },
    events: enemy ? [{ type: 'scannedRobot', enemy: { id: 7, label: 'Alvo', position: new Position(enemy.x, enemy.y), heading: 0, speed: 0, strength: 100, distance: 100, bearing: 90 } }] : [],
    arenaSize: 720,
  });

  /** Sends transpiled code to a real brain host and returns the reply to each turn. */
  async function playHost(code: string, inputs: readonly TurnInput[]): Promise<HostReply[]> {
    const javascript = ts.transpileModule(code, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
    const transport = launchInProcess();
    const replies: HostReply[] = [];
    transport.onReply((reply) => replies.push(reply));
    transport.post({ type: 'load', code: javascript });
    await new Promise((resolve) => setTimeout(resolve, 10));
    inputs.forEach((input, index) => transport.post({ type: 'turn', id: index + 1, input }));
    await new Promise((resolve) => setTimeout(resolve, 10));
    transport.terminate();
    return replies.slice(1);
  }

  it('acts from where the robot really is, after a push from a wall or a collision', async () => {
    const code = robotWith(`run(): void {}
  onScannedRobot(enemy: RadarContact): void {
    this.setStatus('d=' + Math.round(this.getPosition().distanceTo(enemy.position)));
    this.turnGunTo(this.getPosition().angleTo(enemy.position));
  }`);
    // Second tick: the game moved the robot from (0, 0) to (100, 0) (a push); the enemy stands 100 below it.
    const replies = await playHost(code, [INPUT_AT(0, 0, { x: 0, y: 100 }), INPUT_AT(100, 0, { x: 100, y: 100 })]);

    const statuses = replies.map((reply) => (reply.type === 'commands' ? reply.commands.find((command) => command.type === 'status') : undefined));
    expect(statuses[0]).toEqual({ type: 'status', text: 'd=100' });
    expect(replies[1]).toMatchObject({ type: 'commands', commands: expect.arrayContaining([{ type: 'gun', value: STANDARD_EQUIPMENT.weapon.turnRate }]) });
  });

  it('refuses a robot that asks for more actions than the limit, instead of dropping them silently', async () => {
    const code = robotWith(`run(): void {
    while (true) this.ahead(100);
  }`);
    const [reply] = await playHost(code, [INPUT_AT(0, 0)]);

    expect(reply).toMatchObject({ type: 'failed' });
    expect((reply as { message: string }).message).toContain('ações demais');

    const flood = remoteRobot(() => Array.from({ length: 201 }, () => ({ type: 'status', text: 'x' })));
    const battle = new Battle(new Arena(), [flood, new TrainingDummy()], { seed: 1, maxTicks: 5 });
    await battle.tickAsync();
    expect(flood.isAlive()).toBe(false);
  });

  it('shows a short message however long the robot makes its error', () => {
    expect(describeError(new Error('x'.repeat(5_000_000))).length).toBeLessThanOrEqual(301);
    expect(describeError(Object.create(null))).toBe('erro desconhecido');
  });

  it('refuses code that tries to load more code with import()', async () => {
    const errors = await errorsOf(robotWith(`run(): void { import('https://example.com/x.js'); }`));
    expect(errors[0]).toContain('import()');
  });
});

describe('RobotBrain: slow robots are shut down', () => {
  afterEach(() => vi.useRealTimers());

  function slowTransport(delayMs: number): () => BrainTransport {
    return () => {
      let deliver: (reply: HostReply) => void = () => undefined;
      return {
        post: (request) => {
          if (request.type === 'load') queueMicrotask(() => deliver({ type: 'loaded', identity: IDENTITY }));
          else setTimeout(() => deliver({ type: 'commands', id: request.id, commands: [] }), delayMs);
        },
        onReply: (handler) => {
          deliver = handler;
        },
        terminate: () => undefined,
      };
    };
  }
  const INPUT: TurnInput = {
    self: { health: 100, energy: 100, x: 0, y: 0, heading: 0, aimAngle: 0, weaponCooldown: 0 },
    events: [],
    arenaSize: 720,
  };

  it('tolerates a few slow turns and then gives up on the robot', async () => {
    vi.useFakeTimers();
    const brain = new RobotBrain(slowTransport(SLOW_TURN_MS + 30), '');

    for (let turn = 1; turn <= MAX_SLOW_TURNS; turn++) {
      const decision = brain.decide(INPUT);
      await vi.advanceTimersByTimeAsync(SLOW_TURN_MS + 31);
      await expect(decision).resolves.toEqual([]);
    }
    const tooMany = brain.decide(INPUT).catch((error: Error) => error.message);
    await vi.advanceTimersByTimeAsync(SLOW_TURN_MS + 31);

    expect(await tooMany).toContain(`${MAX_SLOW_TURNS} vezes`);
  });

  it('never punishes a robot that answers quickly', async () => {
    const brain = new RobotBrain(scriptedBrain(() => []), '');
    for (let turn = 0; turn < MAX_SLOW_TURNS * 3; turn++) {
      await expect(brain.decide({ self: { health: 100, energy: 100, x: 0, y: 0, heading: 0, aimAngle: 0, weaponCooldown: 0 }, events: [], arenaSize: 720 })).resolves.toEqual([]);
    }
  });
});
