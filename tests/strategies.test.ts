import { describe, expect, it } from 'vitest';
import type { Robot } from '../src/core/Robot';
import { AggressiveRobot } from '../src/robots/AggressiveRobot';
import { BalancedRobot } from '../src/robots/BalancedRobot';
import { DefensiveRobot } from '../src/robots/DefensiveRobot';
import { BUILT_IN_ROBOTS } from '../src/robots/RobotCatalog';
import { SniperRobot } from '../src/robots/SniperRobot';
import { AUTHORITY, faceOff, runTurns } from './helpers';

const TURNS = 30;

function distanceChange(robot: Robot, startDistance: number): number {
  const { dummy } = faceOff(robot, startDistance);
  runTurns(robot, dummy, TURNS);
  return robot.getPosition().distanceTo(dummy.getPosition()) - startDistance;
}

describe('polymorphism: the same executeTurn() call, different behaviour', () => {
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
      const shots = runTurns(robot, dummy, TURNS);
      return `${robot.getPosition().x.toFixed(1)},${robot.getPosition().y.toFixed(1)}|${shots}|${robot.getStatus()}`;
    });
    expect(new Set(outcomes).size).toBe(BUILT_IN_ROBOTS.length);
  });

  it('DefensiveRobot conserves energy while AggressiveRobot burns through it', () => {
    const aggressive = faceOff(new AggressiveRobot(), 250);
    const defensive = faceOff(new DefensiveRobot(), 250);
    runTurns(aggressive.robot, aggressive.dummy, 300);
    runTurns(defensive.robot, defensive.dummy, 300);

    expect(aggressive.robot.getEnergy()).toBeLessThan(40);
    expect(defensive.robot.getEnergy()).toBeGreaterThan(aggressive.robot.getEnergy() + 30);
  });

  it.each(BUILT_IN_ROBOTS)('$className searches when the radar is empty', ({ create }) => {
    const { robot } = faceOff(create(), 100);
    robot.takeTurn(AUTHORITY, [], []);
    expect(robot.getStatus()).toBe('Procurando inimigos');
  });
});
