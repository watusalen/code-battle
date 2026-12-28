/** The body and the gun work at the same time, each one following its own list of actions. */
export type Track = 'body' | 'gun';

/** working: used this moment and goes on; done: used this moment and finished; skipped: there was nothing to do. */
export type Progress = 'working' | 'done' | 'skipped';

export interface Action {
  readonly step: () => Progress;
  /** Takes no time (a shot): it can happen in the same moment in which the previous action finished. */
  readonly instant?: boolean;
  /** Changes where the robot is, so hitting something puts an end to it. */
  readonly moves?: boolean;
}

/** What one method of the robot (run() or a reaction) asked for and has not finished yet. */
interface Script {
  readonly name: string;
  readonly priority: number;
  readonly uses: Set<Track>;
  readonly pending: Record<Track, Action[]>;
}

/**
 * Component: turns the methods a robot writes into actions that unfold over time.
 * Each method leaves a script. While a script is unfinished it holds the parts it uses (body, gun or
 * both), and when two scripts want the same part the one with the higher priority gets it; the other
 * waits and then goes on from where it was. It knows nothing about robots: actions are functions.
 */
export class Behavior {
  /** Unfinished scripts, the most important first. */
  private scripts: Script[] = [];
  private writing: Script | null = null;

  public isBusyWith(name: string): boolean {
    return this.scripts.some((script) => script.name === name);
  }

  /** Runs a method and keeps the actions it asks for through add(). */
  public write(name: string, priority: number, method: () => void): void {
    const script: Script = { name, priority, uses: new Set(), pending: { body: [], gun: [] } };
    this.writing = script;
    try {
      method();
    } finally {
      this.writing = null;
    }
    this.scripts.push(script);
    this.scripts.sort((a, b) => b.priority - a.priority);
    this.dropFinished();
  }

  public add(track: Track, action: Action): void {
    this.writing?.uses.add(track);
    this.writing?.pending[track].push(action);
  }

  /** The robot ran into something: the movement it was making ends there. */
  public interruptMovement(): void {
    const pending = this.holderOf('body')?.pending.body;
    if (pending?.[0]?.moves) pending.shift();
    this.dropFinished();
  }

  /** One moment of work for the body or for the gun. */
  public advance(track: Track): void {
    let timeSpent = false;
    for (;;) {
      const pending = this.holderOf(track)?.pending[track];
      const action = pending?.[0];
      if (!pending || !action || (timeSpent && !action.instant)) return;
      const progress = action.step();
      if (progress === 'working') return;
      pending.shift();
      timeSpent ||= progress === 'done';
      this.dropFinished();
    }
  }

  private holderOf(track: Track): Script | undefined {
    return this.scripts.find((script) => script.uses.has(track));
  }

  private dropFinished(): void {
    this.scripts = this.scripts.filter(({ pending }) => pending.body.length + pending.gun.length > 0);
  }
}
