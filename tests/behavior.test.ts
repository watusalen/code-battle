import { describe, expect, it } from 'vitest';
import type { RadarContact } from '../src/components/Radar';
import { Arena } from '../src/core/Arena';
import { Battle } from '../src/core/Battle';
import { GameError } from '../src/core/errors';
import { Position } from '../src/core/Position';
import { Robot } from '../src/core/Robot';
import type { BulletContact, TargetContact, WallContact } from '../src/core/RobotEvents';
import { TrainingDummy } from '../src/robots/TrainingDummy';
import { AUTHORITY, deployAt, runTicks, ScriptedRobot } from './helpers';

const BULLET: BulletContact = { label: 'X', bearing: 180, heading: 0, damage: 1 };

/** Writes down every call it receives, and does what the test says. */
class Diary extends TrainingDummy {
  public readonly calls: string[] = [];
  public normally: () => void = () => undefined;
  public whenHit: () => void = () => undefined;
  public whenScanning: (enemy: RadarContact) => void = () => undefined;

  public override run(): void {
    this.calls.push('run');
    this.normally();
  }
  public override onScannedRobot(enemy: RadarContact): void {
    this.calls.push('scan');
    this.whenScanning(enemy);
  }
  public override onHitByBullet(): void {
    this.calls.push('hit');
    this.whenHit();
  }
  public override onHitWall(wall: WallContact): void {
    this.calls.push(`wall ${wall.bearing}`);
  }
  public override onHitRobot(enemy: RadarContact): void {
    this.calls.push(`bump ${enemy.label}`);
  }
  public override onBulletHit(target: TargetContact): void {
    this.calls.push(`target ${target.label} ${target.strength}`);
  }
  public override onBulletMissed(): void {
    this.calls.push('missed');
  }
  public override onRobotDeath(label: string): void {
    this.calls.push(`death ${label}`);
  }
}

describe('run(): what the robot normally does', () => {
  it('unfolds over time, body actions in order, and starts over when everything is done', () => {
    let runs = 0;
    const robot = deployAt(
      new ScriptedRobot((self) => {
        runs++;
        self.ahead(45);
        self.turnRight(90);
      }),
      0,
      0,
    );

    runTicks(robot, [], 10);
    expect(robot.getPosition().x).toBeCloseTo(45);
    expect(robot.getHeading()).toBe(0);
    runTicks(robot, [], 9);
    expect(robot.getHeading()).toBeCloseTo(90);
    expect(runs).toBe(1);
    runTicks(robot, [], 1);
    expect(runs).toBe(2);
  });

  it('lets the body and the gun work at the same time', () => {
    const robot = deployAt(new ScriptedRobot((self) => (self.ahead(45), self.turnGunRight(120))), 0, 0);
    runTicks(robot, [], 10);
    expect(robot.getPosition().x).toBeCloseTo(45);
    expect(robot.getAimAngle()).toBeCloseTo(120);
  });

  it('only fires after the aim that was asked before it is finished', () => {
    const robot = deployAt(new ScriptedRobot((self) => (self.aimAt(new Position(0, 200)), self.fire(1))), 0, 0);
    expect(runTicks(robot, [], 7)).toBe(0);
    expect(runTicks(robot, [], 1)).toBe(1);
    expect(robot.getAimAngle()).toBeCloseTo(90);
  });

  it('explains the two classic mistakes: an endless loop and something that is not a number', () => {
    const endless = deployAt(new ScriptedRobot((self) => { while (true) self.ahead(10); }), 0, 0);
    expect(() => runTicks(endless, [], 1)).toThrow('while (true)');
    for (const value of [Number.NaN, Infinity, undefined, '10']) {
      const confused = deployAt(new ScriptedRobot((self) => self.ahead(value as number)), 0, 0);
      expect(() => runTicks(confused, [], 1)).toThrow(GameError);
    }
  });
});

describe('reactions', () => {
  it('sees only what is in front of the gun, and only the nearest', () => {
    const robot = deployAt(new Diary(), 0, 0);
    const seen: string[] = [];
    robot.whenScanning = (enemy) => seen.push(enemy.label);
    const near = deployAt(new TrainingDummy('Perto'), 100, 0);
    const far = deployAt(new TrainingDummy('Longe'), 200, 0);
    const behind = deployAt(new TrainingDummy('Atrás'), -100, 0);

    runTicks(robot, [behind], 1);
    expect(seen).toEqual([]);
    runTicks(robot, [far, behind, near], 1);
    expect(seen).toEqual(['Perto']);
  });

  it('interrupts run(), and run() goes on from where it was', () => {
    const robot = deployAt(new Diary(), 0, 0);
    robot.normally = () => robot.ahead(90);
    robot.whenHit = () => robot.turnRight(20);
    runTicks(robot, [], 5);
    robot.notify(AUTHORITY, { type: 'hitByBullet', bullet: BULLET });
    runTicks(robot, [], 2);
    expect(robot.getPosition().x).toBeCloseTo(22.5);
    expect(robot.getHeading()).toBeCloseTo(20);
    runTicks(robot, [], 1);
    expect(robot.getPosition().distanceTo(new Position(22.5, 0))).toBeCloseTo(4.5);
    expect(robot.calls).toEqual(['run', 'hit']);
  });

  it('that use only the gun leave the body alone', () => {
    const robot = deployAt(new Diary(), 0, 0);
    robot.normally = () => robot.ahead(90);
    robot.whenScanning = (enemy) => robot.aimAt(enemy.position);
    runTicks(robot, [deployAt(new TrainingDummy(), 300, 0)], 10);
    expect(robot.getPosition().x).toBeCloseTo(45);
  });

  it('do not start again before they finish, and the more urgent one gets the body', () => {
    const robot = deployAt(new Diary(), 0, 0);
    const enemy = deployAt(new TrainingDummy(), 300, 0);
    robot.whenScanning = () => robot.ahead(45);
    robot.whenHit = () => robot.turnRight(30);

    runTicks(robot, [enemy], 5);
    expect(robot.calls.filter((call) => call === 'scan')).toHaveLength(1);
    robot.notify(AUTHORITY, { type: 'hitByBullet', bullet: BULLET });
    runTicks(robot, [enemy], 3);
    expect(robot.getPosition().x).toBeCloseTo(22.5);
    expect(robot.getHeading()).toBeCloseTo(30);
  });

  it('are called by a real battle: wall, bump, hit, target, miss and death', () => {
    const calls = new Set<string>();
    for (let seed = 1; seed <= 25; seed++) {
      const fighter = new Diary('Lutador');
      fighter.normally = () => (fighter.turnGunRight(360), fighter.ahead(200), fighter.turnRight(70));
      fighter.whenScanning = () => fighter.fire(3);
      const shooter = new Diary('Rival');
      shooter.normally = () => (shooter.turnGunRight(360), shooter.ahead(150), shooter.turnRight(50));
      shooter.whenScanning = () => shooter.fire(3);
      const battle = new Battle(new Arena(300), [fighter, shooter, new TrainingDummy('Boneco')], { seed });
      while (!battle.isFinished()) battle.tick();
      expect(battle.drainEvents().filter((event) => event.type === 'malfunction')).toEqual([]);
      for (const call of fighter.calls) calls.add(call.split(' ')[0]);
    }
    expect([...calls].sort()).toEqual(['bump', 'death', 'hit', 'missed', 'run', 'scan', 'target', 'wall']);
  });

  it('stop the movement at the wall and tell where the wall is', () => {
    const robot = new Diary();
    robot.normally = () => (robot.turnTo(0), robot.ahead(5000));
    const battle = new Battle(new Arena(300), [robot, new TrainingDummy()], { seed: 2, maxTicks: 400 });
    while (!battle.isFinished()) battle.tick();
    expect(robot.calls).toContain('wall 0');
    // The movement ended there, so run() started over: it did not keep pushing in silence.
    expect(robot.calls.filter((call) => call === 'run').length).toBeGreaterThan(1);
    expect(Robot.MAX_HEALTH).toBeGreaterThan(robot.getHealth());
  });
});
