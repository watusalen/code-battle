/** The starting point for a new robot in the editor. It compiles and fights as it is. */
export const ROBOT_TEMPLATE = `class MeuRobo extends Robot {
  getName(): string {
    return 'Meu Robô';
  }

  getColor(): string {
    return '#ffd43b';
  }

  getSprite(): RobotSprite {
    return { body: 'bolota', gun: 'twin' };
  }

  getStrategy(): string {
    return 'Anda procurando, mira em quem vê e atira.';
  }

  run(): void {
    this.setStatus('Procurando');
    this.turnGunRight(360);
    this.ahead(80);
    this.turnRight(45);
  }

  onScannedRobot(enemy: RadarContact): void {
    this.setStatus('Atacando ' + enemy.label);
    this.aimAt(enemy.position);
    this.fire(2);
  }

  onHitWall(wall: WallContact): void {
    this.turnTo(wall.bearing + 180);
    this.ahead(80);
  }
}
`;

const CLASS_NAME = /class\s+([A-Za-z_$][\w$]*)/g;
const GET_NAME = /getName\s*\(\s*\)[^{]*\{\s*return\s*(['"`])(.*?)\1/gs;

/**
 * A new robot starting from the template, but with a class name and a name that none of the existing robots
 * uses ("MeuRobo" and "Meu Robô", then "MeuRobo2" and "Meu Robô 2", and so on).
 */
export function newRobotSource(existingSources: readonly string[]): string {
  const classes = new Set<string>();
  const names = new Set<string>();
  for (const source of existingSources) {
    for (const match of source.matchAll(CLASS_NAME)) classes.add(match[1]);
    for (const match of source.matchAll(GET_NAME)) names.add(match[2].trim().toLocaleLowerCase('pt-BR'));
  }

  let number = 1;
  const classNameFor = (n: number) => (n === 1 ? 'MeuRobo' : `MeuRobo${n}`);
  const nameFor = (n: number) => (n === 1 ? 'Meu Robô' : `Meu Robô ${n}`);
  while (classes.has(classNameFor(number)) || names.has(nameFor(number).toLocaleLowerCase('pt-BR'))) number++;

  return ROBOT_TEMPLATE.replace('class MeuRobo extends', `class ${classNameFor(number)} extends`).replace("return 'Meu Robô';", `return '${nameFor(number)}';`);
}
