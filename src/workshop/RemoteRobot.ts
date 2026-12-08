import type { RadarContact } from '../components/Radar';
import { GameError } from '../core/errors';
import { Robot } from '../core/Robot';
import type { RobotSprite } from '../core/RobotSprite';
import { describeError } from '../utils/describeError';
import { MAX_COMMANDS_PER_TURN, type BrainIdentity, type ContactData, type RobotCommand } from './protocol';
import type { RobotBrain } from './RobotBrain';


function toData(contact: RadarContact): ContactData {
  return {
    id: contact.id,
    label: contact.label,
    x: contact.position.x,
    y: contact.position.y,
    heading: contact.heading,
    speed: contact.speed,
    strength: contact.strength,
  };
}

function numberOf(command: { readonly value: unknown }): number {
  if (typeof command.value !== 'number' || !Number.isFinite(command.value)) {
    throw new GameError('O robô enviou um comando com valor inválido.');
  }
  return command.value;
}

/**
 * The robot the Battle sees for a class written in the editor. Its body is here, under the
 * normal rules; its strategy runs in a Web Worker (the brain). Each turn it sends the brain what
 * its sensors show and then carries out the commands that came back, through the very same
 * move/turn/fire every robot uses, so the limits are enforced here and not trusted to the worker.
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
      enemies: this.getEnemies().map(toData),
      bullets: this.getIncomingBullets().map(toData),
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

  /** A failure of the brain surfaces here, inside the turn, where the Battle shuts the robot down. */
  protected override executeTurn(): void {
    if (this.#failure) throw new GameError(this.#failure);
    if (!Array.isArray(this.#commands)) throw new GameError('O robô enviou uma resposta inválida.');
    if (this.#commands.length > MAX_COMMANDS_PER_TURN) {
      throw new GameError(`O robô pediu ações demais em um turno (o máximo é ${MAX_COMMANDS_PER_TURN}).`);
    }
    for (const command of this.#commands) this.#carryOut(command);
    this.#commands = [];
  }

  #carryOut(command: RobotCommand): void {
    switch (command?.type) {
      case 'move':
        return this.move(numberOf(command));
      case 'turn':
        return this.turn(numberOf(command));
      case 'aim':
        return void this.aimToward(numberOf(command));
      case 'fire':
        return void this.fire(numberOf(command));
      case 'status':
        return this.setStatus(command.text);
      default:
        throw new GameError('O robô enviou um comando desconhecido.');
    }
  }
}
