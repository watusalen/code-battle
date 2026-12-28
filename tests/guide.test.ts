import { describe, expect, it } from 'vitest';
import { Position } from '../src/core/Position';
import { Robot } from '../src/core/Robot';
import { allExamples, asRobotFile, GUIDE, type Example } from '../src/ui/Docs/guide';
import { ROBOT_TEMPLATE } from '../src/workshop/robotTemplate';
import { TUTORIAL_STEPS } from '../src/workshop/tutorialSteps';
import { compileRobot } from '../src/workshop/RobotCompiler';
import { launchInProcess } from './helpers';

const compile = (code: string) => compileRobot('guide', code, launchInProcess);
const byKind = (...kinds: Example['kind'][]) => allExamples().filter((example) => kinds.includes(example.kind));

describe('the robot guide', () => {
  it('has examples, and every correct one compiles and survives the trial against the dummy', async () => {
    const good = byKind('run', 'scan', 'members', 'class');
    expect(good.length).toBeGreaterThan(20);

    for (const example of good) {
      const result = await compile(asRobotFile(example));
      expect(result.ok, `${example.code}\n${result.ok ? '' : result.errors.join('\n')}`).toBe(true);
    }
  });

  it('shows wrong examples that really are wrong, in the way the text says', async () => {
    const reasons = await Promise.all(
      byKind('crash').map(async (example) => {
        const result = await compile(asRobotFile(example));
        return result.ok ? 'passou' : result.errors[0];
      }),
    );
    expect(reasons).toEqual([expect.stringContaining('while (true)'), expect.stringContaining('99')]);
  });

  it('only explains methods that exist', () => {
    const robotMethods = new Set(Object.getOwnPropertyNames(Robot.prototype));
    const positionMethods = new Set(Object.getOwnPropertyNames(Position.prototype));
    const missing: string[] = [];

    for (const section of GUIDE) {
      for (const block of section.blocks) {
        if (block.type !== 'api') continue;
        const known = block.owner === 'Robot' ? robotMethods : positionMethods;
        for (const item of block.items) {
          const name = /^([A-Za-z]+)\(/.exec(item.signature)?.[1];
          if (name && !known.has(name)) missing.push(`${block.owner}.${name}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it('never makes the student think in turns', () => {
    const copy = JSON.stringify([GUIDE, TUTORIAL_STEPS, ROBOT_TEMPLATE]);
    expect(copy.match(/\bturnos?\b/gi)).toBeNull();
  });

  it('explains every public sensor and action a robot can use', () => {
    const explained = new Set(
      GUIDE.flatMap((section) => section.blocks.flatMap((block) => (block.type === 'api' && block.owner === 'Robot' ? block.items.map((item) => /^([A-Za-z]+)\(/.exec(item.signature)?.[1]) : []))),
    );
    const mustExplain = [
      'ahead', 'back', 'turnRight', 'turnLeft', 'turnTo', 'turnGunRight', 'turnGunLeft', 'turnGunTo', 'aimAt', 'fire', 'setStatus',
      'onScannedRobot', 'onHitByBullet', 'onHitWall', 'onHitRobot', 'onBulletHit', 'onBulletMissed', 'onRobotDeath',
      'getHealth', 'getEnergy', 'getPosition', 'getHeading', 'getAimAngle', 'getSpeed', 'canFire', 'getArenaSize', 'getTime',
      'retreatFrom', 'strafeAround', 'evade', 'predictPosition', 'drive', 'findOpenHeading',
    ];
    expect(mustExplain.filter((name) => !explained.has(name))).toEqual([]);
  });
});
