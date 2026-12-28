import { Arena } from '../core/Arena';
import { Battle } from '../core/Battle';
import type { RobotBlueprint } from '../robots/RobotCatalog';
import { SparringDummy } from '../robots/SparringDummy';
import { describeError } from '../utils/describeError';
import type { BrainTransport } from './protocol';
import { RemoteRobot } from './RemoteRobot';
import { launchWorkerTransport, RobotBrain } from './RobotBrain';
import { explainSyntaxError } from './diagnostics';

export type CompileResult = { readonly ok: true; readonly blueprint: RobotBlueprint } | { readonly ok: false; readonly errors: readonly string[] };

const TRIAL_TICKS = 150;
/** Ways of loading more code at run time. A text check is only a first barrier: the worker isolation is what protects the game. */
const CODE_LOADERS = /\b(?:eval|Function)\b|\bimport\s*\(/;
const TRIAL_SEEDS = [1, 2];

export interface SyntaxProblem {
  /** Where it is in the text, from the first character. */
  readonly from: number;
  readonly to: number;
  /** From 1; null when the compiler does not say. */
  readonly line: number | null;
  readonly message: string;
}

interface Transpiled {
  readonly code: string;
  readonly problems: readonly SyntaxProblem[];
}

/** Turns TypeScript into JavaScript with the compiler itself, loaded only when the editor needs it. No robot code runs here. */
async function transpile(source: string): Promise<Transpiled> {
  const { default: ts } = await import('typescript');
  const output = ts.transpileModule(source, {
    reportDiagnostics: true,
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, removeComments: true },
  });
  const problems = (output.diagnostics ?? []).map((diagnostic): SyntaxProblem => {
    const message = explainSyntaxError(diagnostic.code, ts.flattenDiagnosticMessageText(diagnostic.messageText, ' '));
    if (!diagnostic.file || diagnostic.start === undefined) return { from: 0, to: 0, line: null, message };
    const { line } = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start);
    return { from: diagnostic.start, to: diagnostic.start + (diagnostic.length ?? 0), line: line + 1, message };
  });
  return { code: output.outputText, problems };
}

/** The writing mistakes of a source, for the editor to underline while the student types. No robot code runs. */
export async function findSyntaxProblems(source: string): Promise<readonly SyntaxProblem[]> {
  return (await transpile(source)).problems;
}

/** Puts the robot in short real battles against a dummy that shoots back weakly, to catch code that crashes or hangs as soon as it plays. */
async function findTrialErrors(create: () => RemoteRobot): Promise<string[]> {
  for (const seed of TRIAL_SEEDS) {
    const battle = new Battle(new Arena(), [create(), new SparringDummy()], { seed, maxTicks: TRIAL_TICKS });
    try {
      while (!battle.isFinished()) await battle.tickAsync();
    } finally {
      battle.dispose();
    }
    const failures = battle.drainEvents().flatMap((event) => (event.type === 'malfunction' ? [event.message] : []));
    if (failures.length > 0) return [`O robô falhou no teste contra o boneco: ${failures[0]}`];
  }
  return [];
}

/**
 * Compiles the source written in the editor into a blueprint the Battle can use.
 * The robot's code never runs in the page: it is loaded in a Web Worker (one per robot), first to
 * find out who the robot is and to try it out, later to fight. Whatever goes wrong comes back as
 * an error message; this function never throws.
 */
export async function compileRobot(id: string, source: string, launch: () => BrainTransport = launchWorkerTransport): Promise<CompileResult> {
  try {
    if (CODE_LOADERS.test(source)) {
      return { ok: false, errors: ['Não é permitido usar eval, Function nem import(): o robô só pode usar o que o jogo oferece (Robot e Weapon).'] };
    }
    const { code, problems } = await transpile(source);
    if (problems.length > 0) return { ok: false, errors: problems.map(({ line, message }) => (line === null ? message : `Linha ${line}: ${message}`)) };

    const probe = new RobotBrain(launch, code);
    const identity = await probe.identify().finally(() => probe.dispose());
    const create = (callsign?: string) => new RemoteRobot(new RobotBrain(launch, code), identity, callsign);

    const trialErrors = await findTrialErrors(create);
    if (trialErrors.length > 0) return { ok: false, errors: trialErrors };

    const sample = create();
    const preview = { label: sample.getLabel(), strategy: sample.getDescription(), appearance: sample.getAppearance() };
    return { ok: true, blueprint: { id, className: String(identity.className).slice(0, 40), builtIn: false, preview, create } };
  } catch (error) {
    return { ok: false, errors: [describeError(error)] };
  }
}
