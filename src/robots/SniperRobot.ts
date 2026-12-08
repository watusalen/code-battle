import { Weapon } from '../components/Weapon';
import { Robot } from '../core/Robot';
import type { RobotSprite } from '../core/RobotSprite';

/** Stays far away, stands still and lands carefully predicted full-power shots. */
export class SniperRobot extends Robot {
  private static readonly MINIMUM_RANGE = 260;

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
    return 'Fica parado longe da briga, acompanha o inimigo mais fraco e só dispara com potência máxima, mirando onde o alvo vai estar.';
  }

  protected override executeTurn(): void {
    const nearest = this.getNearestEnemy();
    const weakest = this.getWeakestEnemy();
    if (!nearest || !weakest) {
      this.searchForEnemies();
      return;
    }

    const tooClose = nearest.distance < SniperRobot.MINIMUM_RANGE;
    const target = tooClose ? nearest : weakest;
    if (tooClose) {
      this.setStatus(`Reposicionando para longe de ${nearest.label}`);
      this.retreatFrom(nearest);
    } else {
      this.setStatus(`Em posição, mirando em ${target.label}`);
    }

    if (this.aimAt(this.predictPosition(target))) {
      this.fire(Weapon.MAX_POWER);
    }
  }
}
