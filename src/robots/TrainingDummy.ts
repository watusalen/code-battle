import { Robot } from '../core/Robot';

/** Does nothing on its turn: the motionless target used to try out robots and in the tests. */
export class TrainingDummy extends Robot {
  public override getName(): string {
    return 'Boneco';
  }

  public override getColor(): string {
    return '#868e96';
  }

  public override getStrategy(): string {
    return 'Fica parado e apanha.';
  }

  protected override executeTurn(): void {
    this.setStatus('Parado');
  }
}
