import { describe, expect, it } from 'vitest';
import { Arena } from '../src/core/Arena';
import { Battle } from '../src/core/Battle';
import { Robot } from '../src/core/Robot';
import { AggressiveRobot } from '../src/robots/AggressiveRobot';
import { BalancedRobot } from '../src/robots/BalancedRobot';
import { DefensiveRobot } from '../src/robots/DefensiveRobot';
import { BUILT_IN_ROBOTS } from '../src/robots/RobotCatalog';
import { SniperRobot } from '../src/robots/SniperRobot';
import { TrainingDummy } from '../src/robots/TrainingDummy';
import { AUTHORITY, faceOff, runTicks } from './helpers';

const TICKS = 45;

function distanceChange(robot: Robot, startDistance: number): number {
  const { dummy } = faceOff(robot, startDistance);
  runTicks(robot, [dummy], TICKS);
  return robot.getPosition().distanceTo(dummy.getPosition()) - startDistance;
}

describe('polymorphism: the same calls, different behaviour', () => {
  it('AggressiveRobot closes in on a distant enemy', () => {
    expect(distanceChange(new AggressiveRobot(), 350)).toBeLessThan(-100);
  });

  it('DefensiveRobot retreats from a close enemy', () => {
    expect(distanceChange(new DefensiveRobot(), 150)).toBeGreaterThan(50);
  });

  it('SniperRobot holds its position at long range and retreats when crowded', () => {
    expect(distanceChange(new SniperRobot(), 450)).toBe(0);
    expect(distanceChange(new SniperRobot(), 120)).toBeGreaterThan(30);
  });

  it('BalancedRobot attacks when healthier and falls back when weaker', () => {
    expect(distanceChange(new BalancedRobot(), 350)).toBeLessThan(-50);

    const hurt = new BalancedRobot();
    hurt.receiveDamage(70);
    expect(distanceChange(hurt, 200)).toBeGreaterThan(30);
  });

  it('produces a different outcome for every subclass in the same situation', () => {
    const outcomes = BUILT_IN_ROBOTS.map(({ create }) => {
      const { robot, dummy } = faceOff(create(), 250);
      const shots = runTicks(robot, [dummy], TICKS);
      return `${robot.getPosition().x.toFixed(1)},${robot.getPosition().y.toFixed(1)}|${shots}|${robot.getStatus()}`;
    });
    expect(new Set(outcomes).size).toBe(BUILT_IN_ROBOTS.length);
  });

  it('DefensiveRobot conserves energy while AggressiveRobot burns through it', () => {
    // Real battles, so that robots cannot drive through each other.
    const energyRate = (create: () => Robot): number => {
      let spent = 0;
      for (let seed = 1; seed <= 10; seed++) {
        const robot = create();
        const battle = new Battle(new Arena(), [robot, new TrainingDummy()], { seed });
        while (!battle.isFinished()) battle.tick();
        spent += (Robot.MAX_ENERGY - robot.getEnergy()) / battle.getTick();
      }
      return spent;
    };
    expect(energyRate(() => new AggressiveRobot())).toBeGreaterThan(energyRate(() => new DefensiveRobot()) * 1.5);
  });

  it.each(BUILT_IN_ROBOTS)('$className searches when the radar is empty', ({ create }) => {
    const { robot } = faceOff(create(), 100);
    robot.takeTurn(AUTHORITY, []);
    expect(robot.getStatus()).toBe('Procurando inimigos');
  });
});
