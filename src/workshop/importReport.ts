/** What the report needs to know about one robot: the Workshop's own type satisfies it. */
export interface ReportableRobot {
  readonly id: string;
  readonly source: string;
  /** Null while the robot is still being validated. */
  readonly result: { readonly ok: true; readonly blueprint: { readonly preview: { readonly label: string } } } | { readonly ok: false; readonly errors: readonly string[] } | null;
}

export interface ImportReport {
  readonly total: number;
  readonly pending: number;
  readonly ready: number;
  readonly failed: readonly { readonly id: string; readonly error: string }[];
  /** Names (as the robots call themselves) that more than one robot, or a built-in robot, is using. */
  readonly repeatedNames: readonly string[];
}

const normalize = (name: string) => name.trim().toLocaleLowerCase('pt-BR');

/** Names that appear more than once among the robots that passed validation, counting the built-in ones. */
export function findRepeatedNames(robots: readonly ReportableRobot[], reservedNames: readonly string[] = []): ReadonlySet<string> {
  const seen = new Map<string, number>();
  for (const name of reservedNames) seen.set(normalize(name), 1);
  for (const robot of robots) {
    if (robot.result?.ok) {
      const key = normalize(robot.result.blueprint.preview.label);
      seen.set(key, (seen.get(key) ?? 0) + 1);
    }
  }
  return new Set([...seen].filter(([, count]) => count > 1).map(([name]) => name));
}

export function isRepeatedName(name: string, repeated: ReadonlySet<string>): boolean {
  return repeated.has(normalize(name));
}

/** Summarizes what happened to the robots of one import, so a teacher loading a whole class sees the problems. */
export function summarizeImport(robots: readonly ReportableRobot[], importedIds: readonly string[], reservedNames: readonly string[] = []): ImportReport {
  const imported = robots.filter((robot) => importedIds.includes(robot.id));
  const repeated = findRepeatedNames(robots, reservedNames);
  const repeatedNames = new Map<string, string>();
  const failed: { id: string; error: string }[] = [];
  let ready = 0;
  let pending = 0;

  for (const robot of imported) {
    if (robot.result === null) pending++;
    else if (!robot.result.ok) failed.push({ id: robot.id, error: robot.result.errors[0] ?? 'Erro desconhecido.' });
    else {
      ready++;
      const label = robot.result.blueprint.preview.label;
      if (isRepeatedName(label, repeated) && !repeatedNames.has(normalize(label))) repeatedNames.set(normalize(label), label.trim());
    }
  }

  return { total: imported.length, pending, ready, failed, repeatedNames: [...repeatedNames.values()] };
}
