import { describe, expect, it } from 'vitest';
import { explainSyntaxError } from '../src/workshop/diagnostics';
import { compileRobot } from '../src/workshop/RobotCompiler';
import { newRobotSource, ROBOT_TEMPLATE } from '../src/workshop/robotTemplate';
import { launchInProcess } from './helpers';

describe('newRobotSource', () => {
  it('is the plain template when there is no robot yet', () => {
    expect(newRobotSource([])).toBe(ROBOT_TEMPLATE);
  });

  it('numbers the class until it is free', () => {
    const sources: string[] = [];
    for (let i = 0; i < 3; i++) sources.push(newRobotSource(sources));
    expect(sources.map((source) => /class (\w+)/.exec(source)?.[1])).toEqual(['MeuRobo', 'MeuRobo2', 'MeuRobo3']);
  });

  it('is named after its class: changing the class is all it takes', async () => {
    for (const [className, label] of [['MeuRobo', 'Meu Robo'], ['TrovaoAzul2', 'Trovao Azul 2'], ['Trovão', 'Trovão'], ['ABCRobo', 'ABC Robo']]) {
      const result = await compileRobot('x', ROBOT_TEMPLATE.replace('MeuRobo', className), launchInProcess);
      expect(result.ok && [result.blueprint.className, result.blueprint.preview.label]).toEqual([className, label]);
    }
  });

  it('still lets a robot choose another name with getName()', async () => {
    const result = await compileRobot('x', ROBOT_TEMPLATE.replace('  getColor()', "  getName(): string {\n    return 'Pingo d\\'Água';\n  }\n\n  getColor()"), launchInProcess);
    expect(result.ok && result.blueprint.preview.label).toBe("Pingo d'Água");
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
