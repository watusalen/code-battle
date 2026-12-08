import { Weapon } from '../components/Weapon';
import { Robot } from '../core/Robot';
import type { RobotSprite } from '../core/RobotSprite';

/** Charges the nearest enemy and never stops shooting, whatever it costs. */
export class AggressiveRobot extends Robot {
  private static readonly POINT_BLANK_DISTANCE = 170;
  private static readonly RAMMING_DISTANCE = 45;
  private static readonly RAMMING_SPEED = 1;
  private static readonly STANDARD_POWER = 2;
  private static readonly WEAVE_ANGLE = 30;
  private static readonly WEAVE_TURNS = 20;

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

  protected override executeTurn(): void {
    const target = this.getNearestEnemy();
    if (!target) {
      this.searchForEnemies();
      return;
    }

    this.setStatus(`Avançando contra ${target.label}`);
    const pointBlank = target.distance < AggressiveRobot.POINT_BLANK_DISTANCE;
    const closeEnough = target.distance <= AggressiveRobot.RAMMING_DISTANCE;
    this.turnToward(target.bearing + (pointBlank ? 0 : this.weaveOffset()));
    this.move(closeEnough ? AggressiveRobot.RAMMING_SPEED : this.getMaxSpeed());

    const aligned = this.aimAt(target.position);
    if (aligned || pointBlank) {
      this.fire(pointBlank ? Weapon.MAX_POWER : AggressiveRobot.STANDARD_POWER);
    }
  }

  /** Zigzags while closing the distance, so long-range shots are harder to land. */
  private weaveOffset(): number {
    const side = Math.floor(this.getTurnCount() / AggressiveRobot.WEAVE_TURNS) % 2 === 0 ? 1 : -1;
    return AggressiveRobot.WEAVE_ANGLE * side;
  }
}
