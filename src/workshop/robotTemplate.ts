import { CLASS_NAME } from '../utils/className';

/** The starting point for a new robot in the editor. It compiles and fights as it is. */
export const ROBOT_TEMPLATE = `class MeuRobo extends Robot {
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

const ROBOT_CLASS = new RegExp(`class\\s+(${CLASS_NAME})`, 'gu');

/** A new robot starting from the template, with a class name none of the others uses: MeuRobo, MeuRobo2... */
export function newRobotSource(existingSources: readonly string[]): string {
  const taken = new Set(existingSources.flatMap((source) => [...source.matchAll(ROBOT_CLASS)].map((match) => match[1])));
  let name = 'MeuRobo';
  for (let number = 2; taken.has(name); number++) name = `MeuRobo${number}`;
  return ROBOT_TEMPLATE.replace('class MeuRobo extends', `class ${name} extends`);
}
