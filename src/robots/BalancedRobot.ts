import type { RadarContact } from '../components/Radar';
import { Weapon } from '../components/Weapon';
import { Robot } from '../core/Robot';
import type { BulletContact, WallContact } from '../core/RobotEvents';
import type { RobotSprite } from '../core/RobotSprite';

/** Switches between attack and defence depending on who is healthier and how far the enemy is. */
export class BalancedRobot extends Robot {
  private static readonly ENGAGE_DISTANCE = 200;
  private static readonly RETREAT_DISTANCE = 320;
  private static readonly CONFIDENT_HEALTH = 50;
  private static readonly LONG_RANGE = 400;
  private static readonly STEP = 27;
  private static readonly DODGE_DISTANCE = 70;

  public override getName(): string {
    return 'Equilibrado';
  }

  public override getColor(): string {
    return '#51cf66';
  }

  public override getSprite(): RobotSprite {
    return { body: 'tank', gun: 'twin' };
  }

  public override getStrategy(): string {
    return 'Ataca enquanto está mais saudável que o alvo e passa a desviar e recuar quando não está.';
  }

  public override run(): void {
    this.setStatus('Procurando inimigos');
    this.turnGunRight(360);
    this.ahead(80);
    this.turnRight(50);
  }

  public override onScannedRobot(enemy: RadarContact): void {
    this.aimAt(this.predictPosition(enemy));
    this.fire(BalancedRobot.powerFor(enemy.distance));

    if (this.hasAdvantageOver(enemy)) {
      this.attack(enemy);
    } else {
      this.defend(enemy);
    }
  }

  public override onHitByBullet(bullet: BulletContact): void {
    if (this.getHealth() > BalancedRobot.CONFIDENT_HEALTH) return;
    this.setStatus('Defensivo: saindo da linha de tiro');
    this.evade(bullet, BalancedRobot.DODGE_DISTANCE);
  }

  public override onHitWall(wall: WallContact): void {
    this.turnTo(wall.bearing + 180);
    this.ahead(60);
  }

  private hasAdvantageOver(enemy: RadarContact): boolean {
    return this.getHealth() >= enemy.strength || this.getHealth() > BalancedRobot.CONFIDENT_HEALTH;
  }

  private attack(enemy: RadarContact): void {
    if (enemy.distance > BalancedRobot.ENGAGE_DISTANCE) {
      this.setStatus(`Ofensivo: aproximando de ${enemy.label}`);
      this.drive(enemy.bearing, BalancedRobot.STEP);
    } else {
      this.setStatus(`Ofensivo: cercando ${enemy.label}`);
      this.strafeAround(enemy, BalancedRobot.STEP);
    }
  }

  private defend(enemy: RadarContact): void {
    if (enemy.distance < BalancedRobot.RETREAT_DISTANCE) {
      this.setStatus(`Defensivo: recuando de ${enemy.label}`);
      this.retreatFrom(enemy, BalancedRobot.STEP);
    } else {
      this.setStatus(`Defensivo: mantendo distância de ${enemy.label}`);
      this.strafeAround(enemy, BalancedRobot.STEP);
    }
  }

  /** Closer targets are easier to hit, so they are worth more energy. */
  private static powerFor(distance: number): number {
    if (distance < BalancedRobot.ENGAGE_DISTANCE) return Weapon.MAX_POWER;
    if (distance < BalancedRobot.LONG_RANGE) return 2;
    return 1;
  }
}
