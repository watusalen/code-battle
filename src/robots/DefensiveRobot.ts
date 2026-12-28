import type { RadarContact } from '../components/Radar';
import { Weapon } from '../components/Weapon';
import { Robot } from '../core/Robot';
import type { BulletContact, WallContact } from '../core/RobotEvents';
import type { RobotSprite } from '../core/RobotSprite';

/** Survival first: leaves the line of fire, keeps its distance and only spends energy on good shots. */
export class DefensiveRobot extends Robot {
  private static readonly SAFE_DISTANCE = 300;
  private static readonly CORNERED_DISTANCE = 150;
  private static readonly ENERGY_RESERVE = 35;
  private static readonly ECONOMY_POWER = 1.5;
  private static readonly STEP = 27;
  private static readonly DODGE_DISTANCE = 70;

  public override getName(): string {
    return 'Defensivo';
  }

  public override getColor(): string {
    return '#4dabf7';
  }

  public override getSprite(): RobotSprite {
    return { body: 'bolota', gun: 'cannon' };
  }

  public override getStrategy(): string {
    return 'Sai da linha de tiro quando é atingido, recua de quem chega perto e poupa energia.';
  }

  public override run(): void {
    this.setStatus('Procurando inimigos');
    this.turnGunRight(360);
    this.ahead(60);
    this.turnRight(60);
  }

  public override onScannedRobot(enemy: RadarContact): void {
    this.aimAt(this.predictPosition(enemy));
    this.shootWhenWorthIt(enemy.distance);

    if (enemy.distance < DefensiveRobot.SAFE_DISTANCE) {
      this.setStatus(`Recuando de ${enemy.label}`);
      this.retreatFrom(enemy, DefensiveRobot.STEP);
    } else {
      this.setStatus(`Mantendo distância de ${enemy.label}`);
      this.strafeAround(enemy, DefensiveRobot.STEP);
    }
  }

  public override onHitByBullet(bullet: BulletContact): void {
    this.setStatus('Saindo da linha de tiro');
    this.evade(bullet, DefensiveRobot.DODGE_DISTANCE);
  }

  public override onHitWall(wall: WallContact): void {
    this.turnTo(wall.bearing + 180);
    this.ahead(60);
  }

  private shootWhenWorthIt(distance: number): void {
    if (distance < DefensiveRobot.CORNERED_DISTANCE) {
      this.fire(Weapon.MAX_POWER);
    } else if (this.getEnergy() > DefensiveRobot.ENERGY_RESERVE) {
      this.fire(DefensiveRobot.ECONOMY_POWER);
    }
  }
}
