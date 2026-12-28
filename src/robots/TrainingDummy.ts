import { Robot } from '../core/Robot';

/** Never reacts to anything: the motionless target used to try out robots and in the tests. */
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

  public override run(): void {
    this.setStatus('Parado');
  }
}
