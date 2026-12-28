import type { RadarContact } from '../components/Radar';
import { Weapon } from '../components/Weapon';
import { TrainingDummy } from './TrainingDummy';

/** Stands still like the dummy, but shoots weakly at whoever it sees: it makes a new robot show how it reacts to being hit. */
export class SparringDummy extends TrainingDummy {
  public override run(): void {
    this.turnGunRight(360);
  }

  public override onScannedRobot(enemy: RadarContact): void {
    this.aimAt(enemy.position);
    this.fire(Weapon.MIN_POWER);
  }
}
