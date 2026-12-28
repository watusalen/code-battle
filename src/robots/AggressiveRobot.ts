import type { RadarContact } from '../components/Radar';
import { Weapon } from '../components/Weapon';
import { Robot } from '../core/Robot';
import type { WallContact } from '../core/RobotEvents';
import type { RobotSprite } from '../core/RobotSprite';

/** Charges the nearest enemy and never stops shooting, whatever it costs. */
export class AggressiveRobot extends Robot {
  private static readonly POINT_BLANK_DISTANCE = 170;
  /** Short steps: the robot looks at the enemy again after each one. */
  private static readonly CHARGE_STEP = 27;
  private static readonly STANDARD_POWER = 2;
  private static readonly WEAVE_ANGLE = 30;

  private weaveSide = 1;

  public override getName(): string {
    return 'Agressivo';
  }

  public override getColor(): string {
    return '#ff4d6d';
  }

  public override getSprite(): RobotSprite {
    return { body: 'tank', gun: 'blaster' };
  }

  public override getStrategy(): string {
    return 'Avança em zigue-zague contra o inimigo mais próximo e atira sempre que a arma permite, mesmo muito ferido.';
  }

  public override run(): void {
    this.setStatus('Procurando inimigos');
    this.turnGunRight(360);
    this.ahead(80);
    this.turnRight(45);
  }

  public override onScannedRobot(enemy: RadarContact): void {
    this.setStatus(`Avançando contra ${enemy.label}`);
    const pointBlank = enemy.distance < AggressiveRobot.POINT_BLANK_DISTANCE;
    this.aimAt(enemy.position);
    this.fire(pointBlank ? Weapon.MAX_POWER : AggressiveRobot.STANDARD_POWER);
    this.drive(enemy.bearing + (pointBlank ? 0 : this.nextWeave()), AggressiveRobot.CHARGE_STEP);
  }

  public override onHitRobot(enemy: RadarContact): void {
    this.setStatus(`Colado em ${enemy.label}`);
    this.aimAt(enemy.position);
    this.fire(Weapon.MAX_POWER);
  }

  public override onHitWall(wall: WallContact): void {
    this.turnTo(wall.bearing + 180);
    this.ahead(60);
  }

  /** Zigzags while closing the distance, so long-range shots are harder to land. */
  private nextWeave(): number {
    this.weaveSide = -this.weaveSide;
    return AggressiveRobot.WEAVE_ANGLE * this.weaveSide;
  }
}
