import type { RadarContact } from '../components/Radar';
import { Weapon } from '../components/Weapon';
import { Robot } from '../core/Robot';
import type { RobotSprite } from '../core/RobotSprite';

/** Switches between attack and defence depending on who is healthier and how far the enemy is. */
export class BalancedRobot extends Robot {
  private static readonly ENGAGE_DISTANCE = 200;
  private static readonly RETREAT_DISTANCE = 320;
  private static readonly CONFIDENT_HEALTH = 50;
  private static readonly LONG_RANGE = 400;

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

  protected override executeTurn(): void {
    const target = this.getNearestEnemy();
    if (!target) {
      this.searchForEnemies();
      return;
    }

    const hasAdvantage = this.getHealth() >= target.strength || this.getHealth() > BalancedRobot.CONFIDENT_HEALTH;
    if (hasAdvantage) {
      this.attack(target);
    } else {
      this.defend(target);
    }

    if (this.aimAt(this.predictPosition(target))) {
      this.fire(BalancedRobot.powerFor(target.distance));
    }
  }

  private attack(target: RadarContact): void {
    if (target.distance > BalancedRobot.ENGAGE_DISTANCE) {
      this.setStatus(`Ofensivo: aproximando de ${target.label}`);
      this.turnToward(target.bearing);
      this.move(this.getMaxSpeed());
    } else {
      this.setStatus(`Ofensivo: cercando ${target.label}`);
      this.strafeAround(target, this.getMaxSpeed());
    }
  }

  private defend(target: RadarContact): void {
    const bullet = this.findIncomingBullet();
    if (bullet) {
      this.setStatus('Defensivo: desviando');
      this.evade(bullet);
    } else if (target.distance < BalancedRobot.RETREAT_DISTANCE) {
      this.setStatus(`Defensivo: recuando de ${target.label}`);
      this.retreatFrom(target);
    } else {
      this.setStatus(`Defensivo: mantendo distância de ${target.label}`);
      this.strafeAround(target, this.getMaxSpeed());
    }
  }

  /** Closer targets are easier to hit, so they are worth more energy. */
  private static powerFor(distance: number): number {
    if (distance < BalancedRobot.ENGAGE_DISTANCE) return Weapon.MAX_POWER;
    if (distance < BalancedRobot.LONG_RANGE) return 2;
    return 1;
  }
}
