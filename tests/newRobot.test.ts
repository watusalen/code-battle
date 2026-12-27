import { describe, expect, it } from 'vitest';
import { explainSyntaxError } from '../src/workshop/diagnostics';
import { findRepeatedNames, type ReportableRobot } from '../src/workshop/importReport';
import { newRobotSource, ROBOT_TEMPLATE } from '../src/workshop/robotTemplate';

describe('newRobotSource', () => {
  it('is the plain template when there is no robot yet', () => {
    expect(newRobotSource([])).toBe(ROBOT_TEMPLATE);
  });

  it('numbers the class and the name when the template is already taken, until both are free', () => {
    const first = newRobotSource([]);
    const second = newRobotSource([first]);
    const third = newRobotSource([first, second]);

    expect(second).toContain('class MeuRobo2 extends');
    expect(second).toContain("return 'Meu Robô 2';");
    expect(third).toContain('class MeuRobo3 extends');
    expect(third).toContain("return 'Meu Robô 3';");
  });

  it('skips a number whose name is taken even if the class has another name', () => {
    const renamedClass = ROBOT_TEMPLATE.replace('class MeuRobo ', 'class Outro ');

    expect(newRobotSource([renamedClass])).toContain("return 'Meu Robô 2';");
  });

  it('never produces a name that another robot already has', () => {
    const sources: string[] = [];
    for (let i = 0; i < 4; i++) sources.push(newRobotSource(sources));
    const robots: ReportableRobot[] = sources.map((source, index) => ({
      id: String(index),
      source,
      result: { ok: true, blueprint: { preview: { label: /return '([^']+)'/.exec(source)![1] } } },
    }));

    expect(findRepeatedNames(robots).size).toBe(0);
  });
});

describe('explainSyntaxError', () => {
  it('turns "X expected" into a sentence in Portuguese that names what is missing', () => {
    expect(explainSyntaxError(1005, "'}' expected.")).toContain('faltou "}"');
  });

  it('explains the common codes and prefixes the rest', () => {
    expect(explainSyntaxError(1002, 'Unterminated string literal.')).toContain('aspas');
    expect(explainSyntaxError(9999, 'Something odd.')).toBe('Erro de sintaxe: Something odd.');
  });
});
