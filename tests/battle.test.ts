import { describe, expect, it } from 'vitest';
import { Arena } from '../src/core/Arena';
import { Battle } from '../src/core/Battle';
import { Bullet } from '../src/core/Bullet';
import type { RadarContact } from '../src/components/Radar';
import { STANDARD_EQUIPMENT, TICKS_PER_SECOND } from '../src/core/GameRules';
import { InvalidBattleSetupError } from '../src/core/errors';
import { Position } from '../src/core/Position';
import { Robot } from '../src/core/Robot';
import { CollisionSystem } from '../src/engine/CollisionSystem';
import { Simulation } from '../src/engine/Simulation';
import { AggressiveRobot } from '../src/robots/AggressiveRobot';
import { BUILT_IN_ROBOTS, createRobots, DEFAULT_ROSTER } from '../src/robots/RobotCatalog';
import { SniperRobot } from '../src/robots/SniperRobot';
import { TrainingDummy } from '../src/robots/TrainingDummy';
import { analyzeBattle } from '../src/ui/BattleResults/analysis';
import { AUTHORITY, deployAt, ScriptedRobot } from './helpers';

function runToEnd(battle: Battle): Battle {
  while (!battle.isFinished()) battle.tick();
  return battle;
}

function fullBattle(seed: number): Battle {
  return runToEnd(new Battle(new Arena(), createRobots(BUILT_IN_ROBOTS, DEFAULT_ROSTER), { seed }));
}

describe('battle setup', () => {
  it('rejects fewer than two robots, duplicates and destroyed robots', () => {
    const arena = new Arena();
    const robot = new AggressiveRobot();
    const wreck = new SniperRobot();
    wreck.receiveDamage(100);

    expect(() => new Battle(arena, [robot])).toThrow(InvalidBattleSetupError);
    expect(() => new Battle(arena, [robot, robot])).toThrow(InvalidBattleSetupError);
    expect(() => new Battle(arena, [robot, wreck])).toThrow(InvalidBattleSetupError);
    expect(() => new Battle(arena, [robot, new SniperRobot()], { maxTicks: 0 })).toThrow(InvalidBattleSetupError);
  });

  it('rejects an arena that is too small', () => {
    expect(() => new Arena(50)).toThrow(InvalidBattleSetupError);
  });

  it('deploys every robot inside the arena without overlap', () => {
    const arena = new Arena();
    const battle = new Battle(arena, createRobots(BUILT_IN_ROBOTS, { aggressive: 2, defensive: 2, sniper: 2, balanced: 2 }));
    const robots = battle.getRobots();
    for (const robot of robots) expect(arena.contains(robot.getPosition(), Robot.RADIUS)).toBe(true);
    for (const a of robots) {
      for (const b of robots) {
        if (a !== b) expect(a.getPosition().distanceTo(b.getPosition())).toBeGreaterThan(Robot.RADIUS * 2);
      }
    }
  });
});

describe('battle simulation', () => {
  it('runs a four-robot battle to a winner computed from the final state', () => {
    const battle = fullBattle(7);
    const survivors = battle.getRobots().filter((robot) => robot.isAlive());
    const winner = battle.getWinner();

    expect(battle.getEndReason()).toBe('elimination');
    expect(survivors.length).toBeLessThanOrEqual(1);
    expect(winner).toBe(survivors[0] ?? null);
    if (winner) expect(battle.getRanking()[0].robot).toBe(winner);
  });

  it('keeps the statistics consistent with what happened', () => {
    const battle = fullBattle(11);
    const ranking = battle.getRanking();
    const dealt = ranking.reduce((sum, entry) => sum + entry.stats.damageDealt, 0);
    const lost = battle.getRobots().reduce((sum, robot) => sum + (Robot.MAX_HEALTH - robot.getHealth()), 0);
    const taken = ranking.reduce((sum, entry) => sum + entry.stats.damageTaken, 0);

    expect(ranking.map((entry) => entry.place)).toEqual([1, 2, 3, 4]);
    for (const entry of ranking) {
      expect(entry.stats.hits).toBeLessThanOrEqual(entry.stats.shotsFired);
      expect(entry.robot.isAlive()).toBe(entry.stats.destroyedAtTick === null);
      expect(entry.survivalTicks).toBeLessThanOrEqual(battle.getTick());
    }
    expect(ranking.reduce((sum, entry) => sum + entry.stats.shotsFired, 0)).toBeGreaterThan(0);
    // Every point of health lost is accounted for: dealt by an enemy or self-inflicted on a wall.
    expect(taken).toBeCloseTo(lost);
    expect(dealt).toBeLessThanOrEqual(taken + 1e-9);
    for (const entry of ranking) {
      expect(entry.stats.damageTaken).toBeCloseTo(Robot.MAX_HEALTH - entry.robot.getHealth());
    }
  });

  it('is deterministic for a seed and different across seeds', () => {
    const signature = (battle: Battle) =>
      battle.getRanking().map((entry) => `${entry.robot.getName()}:${entry.robot.getHealth().toFixed(2)}:${entry.survivalTicks}`).join('|');
    expect(signature(fullBattle(3))).toBe(signature(fullBattle(3)));
    expect(new Set([1, 2, 3, 4, 5, 6].map((seed) => signature(fullBattle(seed)))).size).toBeGreaterThan(1);
  });

  it('ends by timeout with the healthiest robot on top when nobody fights', () => {
    const strong = new TrainingDummy('Strong');
    const weak = new TrainingDummy('Weak');
    weak.receiveDamage(30);
    const battle = runToEnd(new Battle(new Arena(), [weak, strong], { maxTicks: 20 }));

    expect(battle.getTick()).toBe(20);
    expect(battle.getEndReason()).toBe('timeout');
    expect(battle.getWinner()).toBe(strong);
    expect(battle.getStats(strong).shotsFired).toBe(0);
  });

  it('declares a draw when the time runs out with the leaders perfectly tied', () => {
    const battle = runToEnd(new Battle(new Arena(), [new TrainingDummy('A'), new TrainingDummy('B')], { maxTicks: 10 }));
    const insights = analyzeBattle(battle.getRanking(), battle.getEndReason(), true);

    expect(battle.getWinner()).toBeNull();
    expect(insights[0]).toContain('empate');
    expect(insights.join(' ')).not.toContain('também venceu');
  });

  it('accounts for every point of health lost, robot by robot, across many battles', () => {
    for (const seed of [21, 22, 23, 24, 25, 26, 27, 28]) {
      const battle = fullBattle(seed);
      for (const robot of battle.getRobots()) {
        expect(battle.getStats(robot).damageTaken).toBeCloseTo(Robot.MAX_HEALTH - robot.getHealth());
      }
    }
  });

  it('shuts down a robot whose code throws and lets the others keep fighting', () => {
    const broken = new ScriptedRobot(() => {
      throw new TypeError('enemy is undefined');
    });
    const battle = new Battle(new Arena(), [broken, new TrainingDummy('A'), new TrainingDummy('B')], { maxTicks: 5 });

    battle.tick();
    const events = battle.drainEvents();

    expect(broken.isAlive()).toBe(false);
    expect(events).toContainEqual(expect.objectContaining({ type: 'malfunction', robotId: broken.getId(), message: 'TypeError: enemy is undefined' }));
    expect(events).toContainEqual(expect.objectContaining({ type: 'destroyed', robotId: broken.getId() }));
    expect(battle.getStats(broken).damageTaken).toBe(Robot.MAX_HEALTH);
    expect(battle.isFinished()).toBe(false);
  });

  it('survives a robot that throws something that is not even an Error', () => {
    const weird = new ScriptedRobot(() => {
      throw Object.create(null);
    });
    const battle = new Battle(new Arena(), [weird, new TrainingDummy('A'), new TrainingDummy('B')], { maxTicks: 5 });

    expect(() => battle.tick()).not.toThrow();
    expect(battle.drainEvents()).toContainEqual(expect.objectContaining({ type: 'malfunction', message: 'erro desconhecido' }));
  });

  it('blames the right robot when a name cannot be read during another robot\'s radar scan', () => {
    class Ghost extends TrainingDummy {
      private armed = false;
      public override getName(): string {
        if (this.armed) throw new Error('gotcha');
        return 'Ghost';
      }
      public override run(): void {
        this.armed = true;
      }
    }
    const battle = new Battle(new Arena(), [new Ghost(), new SniperRobot(), new AggressiveRobot()], { maxTicks: 30 });
    for (let tick = 0; tick < 5; tick++) battle.tick();

    expect(battle.drainEvents().filter((event) => event.type === 'malfunction')).toEqual([]);
  });

  it('never ticks past the end and reports events once', () => {
    const battle = fullBattle(5);
    const finalTick = battle.getTick();
    const events = battle.drainEvents();
    battle.tick();

    expect(battle.getTick()).toBe(finalTick);
    expect(events.filter((event) => event.type === 'finished')).toHaveLength(1);
    expect(events.filter((event) => event.type === 'destroyed').length).toBeGreaterThanOrEqual(3);
    expect(battle.drainEvents()).toHaveLength(0);
  });

  it('explains the result using the recorded statistics', () => {
    const battle = fullBattle(7);
    const insights = analyzeBattle(battle.getRanking(), battle.getEndReason(), battle.getWinner() === null);
    const winner = battle.getWinner();
    expect(insights.length).toBeGreaterThanOrEqual(3);
    if (winner) expect(insights[0]).toContain(winner.getLabel());
  });
});

describe('collisions', () => {
  const collisions = new CollisionSystem(AUTHORITY);
  const place = deployAt;

  it('detects a fast bullet that would otherwise jump over a robot', () => {
    const target = place(new TrainingDummy(), 100, 0);
    const bullet = new Bullet(999, new Position(50, 0), 0, 100, 10);
    bullet.advance();

    const hits = collisions.findBulletHits([bullet], [target]);

    expect(hits).toHaveLength(1);
    expect(hits[0].target).toBe(target);
    expect(bullet.isActive()).toBe(false);
  });

  it('never lets a bullet hit the robot that fired it', () => {
    const shooter = place(new TrainingDummy(), 100, 0);
    const bullet = new Bullet(shooter.getId(), new Position(100, 0), 0, 5, 10);
    expect(collisions.findBulletHits([bullet], [shooter])).toHaveLength(0);
  });

  it('pushes a robot back inside the walls', () => {
    const arena = new Arena();
    const wall = arena.getHalfSize();
    const robot = place(new TrainingDummy(), -wall + 5, 0);
    const upperRight = place(new TrainingDummy(), wall + 40, -wall - 40);

    expect(collisions.resolveWallCollisions([robot, upperRight], arena)).toEqual([robot, upperRight]);
    expect(robot.getPosition()).toEqual(new Position(-wall + Robot.RADIUS, 0));
    expect(upperRight.getPosition()).toEqual(new Position(wall - Robot.RADIUS, -wall + Robot.RADIUS));
  });

  it('separates overlapping robots', () => {
    const a = place(new TrainingDummy(), 0, 0);
    const b = place(new TrainingDummy(), 10, 0);

    expect(collisions.resolveRobotCollisions([a, b])).toHaveLength(1);
    expect(a.getPosition().distanceTo(b.getPosition())).toBeCloseTo(Robot.RADIUS * 2);
  });
});

describe('Simulation', () => {
  const twoDummies = () => new Simulation(new Battle(new Arena(), [new TrainingDummy(), new TrainingDummy()], { maxTicks: 50 }));
  const tickMs = 1000 / Simulation.TICKS_PER_SECOND;

  it('only advances while running and respects the speed', async () => {
    const simulation = twoDummies();
    expect(await simulation.advance(1000)).toBe(0);

    simulation.start();
    expect(await simulation.advance(tickMs * 3)).toBe(3);

    simulation.setSpeed(2);
    expect(await simulation.advance(tickMs * 3)).toBe(6);

    simulation.pause();
    expect(simulation.getState()).toBe('paused');
    expect(await simulation.advance(1000)).toBe(0);
  });

  it('ignores a call made while the previous batch of ticks is still running', async () => {
    const simulation = twoDummies();
    simulation.start();
    const [first, second] = await Promise.all([simulation.advance(tickMs * 4), simulation.advance(tickMs * 4)]);
    expect([first, second]).toEqual([4, 0]);
  });

  it('finishes together with the battle', async () => {
    const simulation = twoDummies();
    simulation.start();
    await simulation.advance(tickMs * 50);
    expect(simulation.getState()).toBe('finished');
    expect(simulation.getBattle().getTick()).toBe(50);
  });

  it('rejects unsupported speeds', () => {
    expect(() => twoDummies().setSpeed(3)).toThrow(RangeError);
  });
});

describe('the arena', () => {
  it('is a square centered on (0, 0)', () => {
    const arena = new Arena(600);

    expect(arena.getSize()).toBe(600);
    expect(arena.getCenter()).toEqual(new Position(0, 0));
    expect(arena.contains(new Position(300, -300))).toBe(true);
    expect(arena.contains(new Position(300.5, 0))).toBe(false);
    expect(arena.contains(new Position(0, -301))).toBe(false);
    expect(arena.contains(new Position(290, 0), 20)).toBe(false);
    expect(arena.clamp(new Position(900, -900), 18)).toEqual(new Position(282, -282));
  });

  it('draws the starting spots at random, inside the walls and apart from each other', () => {
    const arena = new Arena();
    const gap = Robot.RADIUS * 2 + 4;
    const spread = (seed: number) => {
      const robots = [new TrainingDummy('A'), new TrainingDummy('B'), new TrainingDummy('C'), new TrainingDummy('D')];
      return new Battle(arena, robots, { seed }).getRobots().map((robot) => `${robot.getPosition().x.toFixed(2)},${robot.getPosition().y.toFixed(2)},${robot.getHeading().toFixed(2)}`);
    };

    expect(spread(7)).toEqual(spread(7));
    expect(spread(7)).not.toEqual(spread(8));

    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const robots = [new TrainingDummy('A'), new TrainingDummy('B'), new TrainingDummy('C'), new TrainingDummy('D')];
      const placed = new Battle(arena, robots, { seed }).getRobots();
      for (const robot of placed) {
        expect(arena.contains(robot.getPosition(), Robot.RADIUS * 2)).toBe(true);
        for (const other of placed) if (other !== robot) expect(robot.getPosition().distanceTo(other.getPosition())).toBeGreaterThanOrEqual(gap);
      }
    }
  });

  it('does not always start the robots facing the middle', () => {
    const headings = new Set<number>();
    const toCenter: boolean[] = [];
    for (let seed = 1; seed <= 6; seed++) {
      const battle = new Battle(new Arena(), [new TrainingDummy('A'), new TrainingDummy('B')], { seed });
      for (const robot of battle.getRobots()) {
        headings.add(Math.round(robot.getHeading()));
        toCenter.push(Math.abs(robot.getHeading() - robot.getPosition().angleTo(new Position(0, 0))) < 1);
      }
    }
    expect(headings.size).toBeGreaterThan(6);
    expect(toCenter.filter(Boolean).length).toBeLessThan(toCenter.length);
  });

  it('takes as many robots as you want, as long as there are two, and keeps them all apart and inside', () => {
    const crowd = Array.from({ length: 120 }, (_, index) => new TrainingDummy(`R${index}`));
    const arena = new Arena();
    const battle = new Battle(arena, crowd, { seed: 3 });
    const placed = battle.getRobots();

    expect(placed).toHaveLength(120);
    for (const robot of placed) expect(arena.contains(robot.getPosition(), Robot.RADIUS)).toBe(true);
    let closest = Infinity;
    for (let first = 0; first < placed.length; first++) {
      for (let second = first + 1; second < placed.length; second++) closest = Math.min(closest, placed[first].getPosition().distanceTo(placed[second].getPosition()));
    }
    expect(closest).toBeGreaterThanOrEqual(Robot.RADIUS * 2);
    expect(() => battle.tick()).not.toThrow();
    expect(() => new Battle(arena, [new TrainingDummy('Sozinho')])).toThrow(InvalidBattleSetupError);
  });

  it('rejects a side that is too small', () => {
    expect(() => new Arena(50)).toThrow(InvalidBattleSetupError);
  });
});

describe('fairness: the position in the list gives no advantage', () => {
  class Spy extends TrainingDummy {
    public readonly seen: Array<{ label: string; speed: number }> = [];

    public constructor(
      label: string,
      private readonly direction: number,
    ) {
      super(label);
    }

    public override run(): void {
      this.turnGunRight(360);
      this.ahead(1000 * this.direction);
    }

    public override onScannedRobot({ label, speed }: RadarContact): void {
      if (this.getTime() > 0.05) this.seen.push({ label, speed });
    }
  }

  it('shows every robot the real speed of all the others, whoever plays first', () => {
    const fullSpeed = STANDARD_EQUIPMENT.movement.maxSpeed * TICKS_PER_SECOND;
    const directions: Record<string, number> = { A: 1, B: -1, C: 0 };
    let checked = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const spies = Object.entries(directions).map(([label, direction]) => new Spy(label, direction));
      const battle = new Battle(new Arena(), spies, { seed, maxTicks: 10 });
      for (let tick = 0; tick < 6; tick++) battle.tick();
      // Robots that touched something stopped: only the free ones are at full speed.
      if (battle.getRobots().some((robot) => robot.getHealth() < Robot.MAX_HEALTH)) continue;

      for (const { label, speed } of spies.flatMap((spy) => spy.seen)) {
        expect(speed).toBeCloseTo(directions[label] * fullSpeed);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(10);
  });
});
