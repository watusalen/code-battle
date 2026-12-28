import { describe, expect, it } from 'vitest';
import { Robot } from '../src/core/Robot';
import { CONTACT_FIELDS, REACTIONS, ROBOT_METHODS, suggestMembers } from '../src/ui/Workshop/robotApi';
import { classNameFor, renameRobot, robotName } from '../src/workshop/renameRobot';
import { compileRobot, findSyntaxProblems } from '../src/workshop/RobotCompiler';
import { newRobotSource } from '../src/workshop/robotTemplate';
import { launchInProcess } from './helpers';

const labels = (before: string, source = before) => suggestMembers(before, source)?.options.map((option) => option.label) ?? null;

describe('editor suggestions', () => {
  it('knows the methods of the guide, and only methods that exist', () => {
    expect(ROBOT_METHODS.length).toBeGreaterThan(20);
    expect(ROBOT_METHODS.filter((method) => !(method.label in Robot.prototype))).toEqual([]);
    expect(ROBOT_METHODS.find((method) => method.label === 'strafeAround')?.insert).toBe('strafeAround(${contato}, ${distância})');
    expect(REACTIONS.filter((reaction) => !(reaction.label in Robot.prototype))).toEqual([]);
    expect(REACTIONS.find((reaction) => reaction.label === 'onHitWall')?.insert).toBe('onHitWall(wall: WallContact): void {\n\t${}\n}');
    expect(labels('this.')).not.toContain('onHitWall');
    expect(CONTACT_FIELDS.map((field) => field.label)).toContain('position');
  });

  it('offers what belongs to each thing after the dot', () => {
    expect(labels('this.')).toContain('aimAt');
    expect(labels('onScannedRobot(enemy: RadarContact): void {\nenemy.')).toContain('bearing');
    expect(labels('onScannedRobot(alvo) {\nalvo.')).toContain('distance');
    expect(labels('onHitWall(parede) {\nparede.')).toEqual(['bearing']);
    expect(labels('onHitByBullet(bullet: BulletContact): void {\nbullet.')).toContain('damage');
    expect(labels('onScannedRobot(enemy: RadarContact): void {\nenemy.position.')).toContain('distanceTo');
    expect(labels('const eu = this.getPosition();\neu.')).toContain('x');
    expect(suggestMembers('this.ai', 'this.ai')?.typed).toBe('ai');
  });

  it('includes what the student wrote, and stays silent when it does not know', () => {
    const source = 'class A extends Robot {\n  private tiros = 0;\n  private atirar(alvo: X): void {\n    if (true) {\n    }\n  }\n';
    const own = labels('this.', source) ?? [];
    expect(own).toEqual(expect.arrayContaining(['tiros', 'atirar']));
    expect(own).not.toContain('if');
    expect(labels('coisa.')).toBeNull();
    expect(labels('const a = 0.')).toBeNull();
  });
});

describe('syntax problems for the editor', () => {
  it('says where the mistake is', async () => {
    expect(await findSyntaxProblems(newRobotSource([]))).toEqual([]);
    const source = 'class A extends Robot {\n  x = ;\n}';
    const [problem] = await findSyntaxProblems(source);
    expect(problem.line).toBe(2);
    expect(problem.from).toBe(source.indexOf(';'));
  });
});

describe('renaming a robot', () => {
  it('turns a name into a valid class name', () => {
    expect(classNameFor('Trovão azul')).toBe('TrovaoAzul');
    expect(classNameFor('007')).toBe('Robo007');
    expect(classNameFor('Robot')).toBe('RoboRobot');
    expect(classNameFor('★')).toBe('Robo');
  });

  it('changes the shown name and the class, and the robot still works', async () => {
    const { source, shownNameChanged } = renameRobot(newRobotSource([]), "Pingo d'Água");
    expect(shownNameChanged).toBe(true);
    expect(robotName(source)).toBe("Pingo d'Água");
    const result = await compileRobot('x', source, launchInProcess);
    expect(result.ok && [result.blueprint.className, result.blueprint.preview.label]).toEqual(['PingoDAgua', "Pingo d'Água"]);
  });

  it('leaves comments, texts and other classes alone', () => {
    const source = "// MeuRobo é bom\nclass Raio {}\nclass MeuRobo extends Robot {\n  static n = MeuRobo.length;\n  getName(): string { return 'MeuRobo'; }\n  a = 'MeuRobo';\n}";
    const renamed = renameRobot(source, 'Raio').source;
    expect(renamed).toBe("// MeuRobo é bom\nclass Raio {}\nclass Raio2 extends Robot {\n  static n = Raio2.length;\n  getName(): string { return 'Raio'; }\n  a = 'MeuRobo';\n}");
  });

  it('says when the shown name comes from other code', () => {
    const renamed = renameRobot('class A extends Robot {\n  getName(): string { return this.nome; }\n}', 'Novo');
    expect(renamed).toEqual({ source: 'class Novo extends Robot {\n  getName(): string { return this.nome; }\n}', shownNameChanged: false });
  });
});
