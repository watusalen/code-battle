import { GameError } from '../core/errors';
import { Robot, type RobotCommand } from '../core/Robot';
import type { RobotSprite } from '../core/RobotSprite';
import { describeError } from '../utils/describeError';
import { MAX_COMMANDS_PER_TICK, type BrainIdentity } from './protocol';
import type { RobotBrain } from './RobotBrain';

function numberOf(command: { readonly value: unknown }): number {
  if (typeof command.value !== 'number' || !Number.isFinite(command.value)) {
    throw new GameError('O robô enviou um comando com valor inválido.');
  }
  return command.value;
}

/**
 * The robot the Battle sees for a class written in the editor. Its body is here, under the
 * normal rules; its behaviour runs in a Web Worker (the brain). Each tick it tells the brain what has
 * just happened and then carries out the commands that came back, through the very same
 * perform() every robot uses, so the limits are enforced here and not trusted to the worker.
 */
export class RemoteRobot extends Robot {
  #commands: readonly RobotCommand[] = [];
  #failure: string | null = null;
  readonly #brain: RobotBrain;
  readonly #identity: BrainIdentity;

  public constructor(brain: RobotBrain, identity: BrainIdentity, callsign?: string) {
    super(callsign);
    this.#brain = brain;
    this.#identity = identity;
  }

  public override getName(): string {
    return this.#identity.label;
  }

  public override getColor(): string {
    return this.#identity.appearance?.color;
  }

  public override getSprite(): RobotSprite {
    return this.#identity.appearance?.sprite;
  }

  public override getStrategy(): string {
    return this.#identity.strategy;
  }

  public override thinksOffPage(): boolean {
    return true;
  }

  public override prepareDecision(): Promise<void> {
    const input = {
      self: this.captureState(),
      events: this.getEvents(),
      arenaSize: this.getArenaSize(),
    };
    return this.#brain.decide(input).then(
      (commands) => {
        this.#commands = commands;
      },
      (error: unknown) => {
        this.#failure = error instanceof Error ? error.message : describeError(error);
      },
    );
  }

  public override dispose(): void {
    this.#brain.dispose();
  }

  /** Nothing to decide here: the student's run() is in the worker. */
  public override run(): void {}

  /** A failure of the brain surfaces here, while it acts, where the Battle shuts the robot down. */
  protected override live(): void {
    if (this.#failure) throw new GameError(this.#failure);
    if (!Array.isArray(this.#commands)) throw new GameError('O robô enviou uma resposta inválida.');
    if (this.#commands.length > MAX_COMMANDS_PER_TICK) throw new GameError('O robô enviou comandos demais de uma vez.');
    for (const command of this.#commands) this.perform(RemoteRobot.#check(command));
    this.#commands = [];
  }

  static #check(command: RobotCommand): RobotCommand {
    switch (command?.type) {
      case 'move':
      case 'turn':
      case 'gun':
      case 'fire':
        return { type: command.type, value: numberOf(command) };
      case 'status':
        return { type: 'status', text: String(command.text) };
      default:
        throw new GameError('O robô enviou um comando desconhecido.');
    }
  }
}
