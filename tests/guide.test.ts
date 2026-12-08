import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { Position } from '../src/core/Position';
import { Robot } from '../src/core/Robot';
import { allExamples, asRobotFile, GUIDE, type Example } from '../src/ui/Docs/guide';
import type { HostReply } from '../src/workshop/protocol';
import { compileRobot } from '../src/workshop/RobotCompiler';
import { launchInProcess } from './helpers';

const compile = (code: string) => compileRobot('guide', code, launchInProcess);
const byKind = (...kinds: Example['kind'][]) => allExamples().filter((example) => kinds.includes(example.kind));

/** Plays one turn of the robot with no enemy on the radar, through the same host a Web Worker runs. */
async function playWithEmptyRadar(code: string): Promise<HostReply> {
  const transport = launchInProcess();
  const replies: HostReply[] = [];
  const next = () => new Promise<HostReply>((resolve) => replies.length > 0 ? resolve(replies.shift() as HostReply) : transport.onReply((reply) => resolve(reply)));
  transport.onReply((reply) => replies.push(reply));
  // The worker receives JavaScript: the page transpiles the student's TypeScript before sending it.
  const javascript = ts.transpileModule(code, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
  transport.post({ type: 'load', code: javascript });
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(replies.map((reply) => reply.type)).toEqual(['loaded']);
  replies.length = 0;

  const input = { self: { health: 100, energy: 100, x: 0, y: 0, heading: 0, aimAngle: 0, weaponCooldown: 0, collided: false }, enemies: [], bullets: [], arenaSize: 720 };
  transport.post({ type: 'turn', id: 1, input });
  const reply = await Promise.race([next(), new Promise<HostReply>((resolve) => setTimeout(() => resolve({ type: 'failed', message: 'sem resposta' }), 500))]);
  transport.terminate();
  return reply;
}

describe('the robot guide', () => {
  it('has examples, and every correct one compiles and survives the trial against the dummy', async () => {
    const good = byKind('turn', 'members', 'class');
    expect(good.length).toBeGreaterThan(20);

    for (const example of good) {
      const result = await compile(asRobotFile(example));
      expect(result.ok, `${example.code}\n${result.ok ? '' : result.errors.join('\n')}`).toBe(true);
    }
  });

  it('shows wrong examples that really are wrong, in the way the text says', async () => {
    const [noCheck] = byKind('crash-alone');
    const [badPower] = byKind('crash-trial');

    expect((await compile(asRobotFile(noCheck))).ok).toBe(true);
    const reply = await playWithEmptyRadar(asRobotFile(noCheck));
    expect(reply).toMatchObject({ type: 'failed' });
    expect((reply as { message: string }).message).toContain('undefined');

    const trial = await compile(asRobotFile(badPower));
    expect(trial.ok).toBe(false);
    expect(trial.ok ? '' : trial.errors[0]).toContain('99');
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

  it('explains every public sensor and action a robot can use', () => {
    const explained = new Set(
      GUIDE.flatMap((section) => section.blocks.flatMap((block) => (block.type === 'api' && block.owner === 'Robot' ? block.items.map((item) => /^([A-Za-z]+)\(/.exec(item.signature)?.[1]) : []))),
    );
    const mustExplain = [
      'getNearestEnemy', 'getWeakestEnemy', 'getEnemies', 'findIncomingBullet', 'getIncomingBullets', 'getHealth', 'getEnergy', 'getPosition', 'getHeading',
      'getAimAngle', 'getSpeed', 'getMaxSpeed', 'canFire', 'hasCollided', 'getArenaSize', 'getTurnCount', 'move', 'turn', 'turnToward', 'aimAt', 'aimToward',
      'fire', 'setStatus', 'searchForEnemies', 'retreatFrom', 'strafeAround', 'evade', 'predictPosition', 'drive', 'findOpenHeading',
    ];
    expect(mustExplain.filter((name) => !explained.has(name))).toEqual([]);
  });
});
