import type { RadarContact } from '../components/Radar';
import { Weapon } from '../components/Weapon';
import { Robot } from '../core/Robot';
import type { BulletContact } from '../core/RobotEvents';
import type { RobotSprite } from '../core/RobotSprite';

/** Stays far away, stands still and lands carefully predicted full-power shots. */
export class SniperRobot extends Robot {
  private static readonly MINIMUM_RANGE = 260;
  private static readonly STEP = 27;
  private static readonly RELOCATION_DISTANCE = 60;

  public override getName(): string {
    return 'Atirador';
  }

  public override getColor(): string {
    return '#b197fc';
  }

  public override getSprite(): RobotSprite {
    return { body: 'mecha', gun: 'rifle' };
  }

  public override getStrategy(): string {
    return 'Fica parado longe da briga e só dispara com potência máxima, mirando onde o alvo vai estar. Quando é atingido, muda de posição.';
  }

  public override run(): void {
    this.setStatus('Procurando inimigos');
    this.turnGunRight(360);
  }

  public override onScannedRobot(enemy: RadarContact): void {
    this.setStatus(`Mirando em ${enemy.label}`);
    this.aimAt(this.predictPosition(enemy));
    this.fire(Weapon.MAX_POWER);

    if (enemy.distance < SniperRobot.MINIMUM_RANGE) {
      this.setStatus(`Indo para longe de ${enemy.label}`);
      this.retreatFrom(enemy, SniperRobot.STEP);
    }
  }

  public override onHitByBullet(bullet: BulletContact): void {
    this.setStatus('Mudando de posição');
    this.evade(bullet, SniperRobot.RELOCATION_DISTANCE);
  }
}
