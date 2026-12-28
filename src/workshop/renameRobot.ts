import { tokenize } from '../ui/shared/highlight';

/** The robot is the last class of the file that extends something. */
const ROBOT_CLASS = /class\s+([A-Za-z_$][\w$]*)\s+extends\b/g;
const GET_NAME = /(getName\s*\(\s*\)[^{]*\{\s*return\s*)(['"`])((?:\\.|(?!\2)[^\\\n])*)\2/g;
/** Names the game or the language already uses. */
const TAKEN = new Set(['Robot', 'Weapon', 'Position', 'RobotSprite', 'Math', 'Object', 'Array', 'String', 'Number', 'Boolean', 'Map', 'Set', 'Date', 'JSON', 'Promise', 'Error', 'Function', 'Symbol']);

export const MAX_NAME_LENGTH = 18;

/** The class name for a robot name: "Trovão azul" becomes TrovaoAzul. */
export function classNameFor(name: string): string {
  const words = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^A-Za-z0-9]+/).filter(Boolean);
  const joined = words.map((word) => word[0].toUpperCase() + word.slice(1)).join('');
  return joined === '' || /^\d/.test(joined) || TAKEN.has(joined) ? `Robo${joined}` : joined;
}

const robotClass = (source: string) => [...source.matchAll(ROBOT_CLASS)].pop();

/** The robot's own getName(), or the last one of the file (it may be inherited from a class of the student). */
const nameLiteral = (source: string) => {
  const all = [...source.matchAll(GET_NAME)];
  return all.find((match) => match.index > (robotClass(source)?.index ?? 0)) ?? all[all.length - 1];
};

/** The name shown in the arena, when getName() simply returns a text. */
export function robotName(source: string): string | null {
  return nameLiteral(source)?.[3].replace(/\\(.)/g, '$1') ?? null;
}

export interface Renamed {
  readonly source: string;
  /** False when getName() works the name out in some other way, so only the class was renamed. */
  readonly shownNameChanged: boolean;
}

/** Changes the robot's name in both places it lives: the text of getName() and the class. */
export function renameRobot(source: string, name: string): Renamed {
  const literal = nameLiteral(source);
  let result = source;
  if (literal) {
    const start = literal.index + literal[1].length;
    const end = literal.index + literal[0].length;
    result = `${source.slice(0, start)}'${name.replace(/[\\']/g, '\\$&')}'${source.slice(end)}`;
  }

  const oldClass = robotClass(result)?.[1];
  if (oldClass) {
    const used = new Set([...result.matchAll(/class\s+([A-Za-z_$][\w$]*)/g)].map((match) => match[1]).filter((item) => item !== oldClass));
    const wanted = classNameFor(name);
    let newClass = wanted;
    for (let number = 2; used.has(newClass); number++) newClass = `${wanted}${number}`;
    const word = new RegExp(`(?<![\\w$.])${oldClass.replace(/\$/g, '\\$&')}(?![\\w$])`, 'g');
    // Comments and texts stay as the student wrote them.
    result = tokenize(result)
      .map((token) => (token.kind === 'comment' || token.kind === 'string' ? token.text : token.text.replace(word, newClass)))
      .join('');
  }
  return { source: result, shownNameChanged: literal !== undefined };
}
