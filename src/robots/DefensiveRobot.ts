import type { RadarContact } from '../components/Radar';
import { Weapon } from '../components/Weapon';
import { Robot } from '../core/Robot';
import type { RobotSprite } from '../core/RobotSprite';

/** Survival first: dodges bullets, keeps its distance and only spends energy on good shots. */
export class DefensiveRobot extends Robot {
  private static readonly SAFE_DISTANCE = 300;
  private static readonly CORNERED_DISTANCE = 150;
  private static readonly ENERGY_RESERVE = 35;
  private static readonly ECONOMY_POWER = 1.5;
  private static readonly PATROL_SPEED_RATIO = 0.6;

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
    return 'Desvia das balas, recua de quem chega perto e poupa energia, atirando só com a mira alinhada.';
  }

  protected override executeTurn(): void {
    const threat = this.getNearestEnemy();
    const bullet = this.findIncomingBullet();

    if (bullet) {
      this.setStatus('Desviando de um tiro');
      this.evade(bullet);
    } else if (!threat) {
      this.searchForEnemies();
    } else if (threat.distance < DefensiveRobot.SAFE_DISTANCE) {
      this.setStatus(`Recuando de ${threat.label}`);
      this.retreatFrom(threat);
    } else {
      this.setStatus(`Mantendo distância de ${threat.label}`);
      this.strafeAround(threat, this.getMaxSpeed() * DefensiveRobot.PATROL_SPEED_RATIO);
    }

    if (threat) this.shootWhenWorthIt(threat);
  }

  private shootWhenWorthIt(threat: RadarContact): void {
    if (!this.aimAt(this.predictPosition(threat))) return;

    if (threat.distance < DefensiveRobot.CORNERED_DISTANCE) {
      this.fire(Weapon.MAX_POWER);
    } else if (this.getEnergy() > DefensiveRobot.ENERGY_RESERVE) {
      this.fire(DefensiveRobot.ECONOMY_POWER);
    }
  }
}
