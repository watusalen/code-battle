import { GameError } from '../core/errors';
import type { BrainIdentity, BrainTransport, HostReply, RobotCommand, TurnInput } from './protocol';

interface Waiting {
  readonly id: number | 'load';
  readonly resolve: (reply: HostReply) => void;
  readonly reject: (error: Error) => void;
  readonly timer: ReturnType<typeof setTimeout>;
}

export const LOAD_TIMEOUT_MS = 4000;
export const TURN_TIMEOUT_MS = 500;
/** A decision slower than this is a "slow turn"; too many of them and the robot is shut down, so nobody drags the battle down. */
export const SLOW_TURN_MS = 120;
export const MAX_SLOW_TURNS = 5;
const MAX_MESSAGE_LENGTH = 300;

/** Starts the Web Worker that will run one robot. */
export function launchWorkerTransport(): BrainTransport {
  const worker = new Worker(new URL('./robotWorker.ts', import.meta.url), { type: 'module' });
  return {
    post: (request) => worker.postMessage(request),
    onReply: (handler) => {
      worker.onmessage = (event: MessageEvent<HostReply>) => handler(event.data);
      worker.onerror = (event) => handler({ type: 'failed', message: event.message || 'O robô não pôde ser carregado.' });
    },
    terminate: () => worker.terminate(),
  };
}

/**
 * The page's handle on a robot that thinks somewhere else. It asks one question at a time and
 * refuses to wait forever: a robot that takes too long (an endless loop) is terminated.
 */
export class RobotBrain {
  private transport: BrainTransport | null = null;
  private loading: Promise<BrainIdentity> | null = null;
  private waiting: Waiting | null = null;
  private failure: string | null = null;
  private nextTurnId = 1;
  private slowTurns = 0;

  /** The transport is launched only when the brain is first used, so robots that never fight cost nothing. */
  public constructor(
    private readonly launch: () => BrainTransport,
    private readonly code: string,
  ) {}

  /** Loads the robot's code and tells who it is. Rejects when the code cannot even be loaded. */
  public identify(): Promise<BrainIdentity> {
    this.loading ??= this.start();
    return this.loading;
  }

  /** Asks the robot what it does this turn, given what it can see. */
  public async decide(input: TurnInput): Promise<readonly RobotCommand[]> {
    await this.identify();
    const id = this.nextTurnId++;
    const startedAt = Date.now();
    const reply = await this.ask(id, TURN_TIMEOUT_MS, () => this.transport?.post({ type: 'turn', id, input }));
    if (reply.type !== 'commands' || reply.id !== id) throw this.fail('O robô respondeu algo inesperado.');
    if (Date.now() - startedAt > SLOW_TURN_MS && ++this.slowTurns > MAX_SLOW_TURNS) {
      throw this.fail(`O robô demorou mais de ${SLOW_TURN_MS} ms para decidir em mais de ${MAX_SLOW_TURNS} turnos.`);
    }
    return reply.commands;
  }

  public dispose(): void {
    this.fail('O robô foi desligado.');
  }

  private async start(): Promise<BrainIdentity> {
    if (this.failure) throw new GameError(this.failure);
    this.transport = this.launch();
    this.transport.onReply((reply) => this.receive(reply));
    const reply = await this.ask('load', LOAD_TIMEOUT_MS, () => this.transport?.post({ type: 'load', code: this.code }));
    if (reply.type !== 'loaded') throw this.fail('O robô respondeu algo inesperado.');
    return reply.identity;
  }

  private ask(id: Waiting['id'], timeoutMs: number, send: () => void): Promise<HostReply> {
    if (this.failure) return Promise.reject(new GameError(this.failure));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(this.fail(`O robô demorou mais de ${timeoutMs} ms para responder (um laço que nunca termina?).`));
      }, timeoutMs);
      this.waiting = { id, resolve, reject, timer };
      send();
    });
  }

  private receive(reply: HostReply): void {
    const waiting = this.waiting;
    if (!waiting) return;
    if (reply.type === 'failed') {
      waiting.reject(this.fail(String(reply.message).slice(0, MAX_MESSAGE_LENGTH)));
      return;
    }
    clearTimeout(waiting.timer);
    this.waiting = null;
    waiting.resolve(reply);
  }

  /** From the first failure on the brain is dead: its worker is terminated and every question is refused. */
  private fail(message: string): GameError {
    this.failure ??= message;
    this.transport?.terminate();
    this.transport = null;
    if (this.waiting) {
      clearTimeout(this.waiting.timer);
      const { reject } = this.waiting;
      this.waiting = null;
      reject(new GameError(this.failure));
    }
    return new GameError(this.failure);
  }
}
