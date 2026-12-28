/** Where the student was in the code of one robot, in characters from the start. */
export interface EditorPlace {
  readonly cursor: number;
  /** The first line on screen. */
  readonly top: number;
}

/** Everything needed to come back to the workshop as it was left, even after closing the page. */
export interface Editing {
  readonly selectedId: string | null;
  /** Code not saved yet, by robot. */
  readonly drafts: Readonly<Record<string, string>>;
  readonly places: Readonly<Record<string, EditorPlace>>;
}

const EDITING_KEY = 'robocode-ts.editing';

function entriesOf(value: unknown): [string, unknown][] {
  return typeof value === 'object' && value !== null ? Object.entries(value) : [];
}

function isPlace(value: unknown): value is EditorPlace {
  const candidate = value as Partial<EditorPlace> | null;
  return [candidate?.cursor, candidate?.top].every((position) => Number.isInteger(position) && (position as number) >= 0);
}

/** Anything unreadable counts as absent instead of breaking the app. */
export function loadEditing(): Editing {
  let parsed: Partial<Record<keyof Editing, unknown>> | null = null;
  try {
    parsed = JSON.parse(localStorage.getItem(EDITING_KEY) ?? 'null');
  } catch {
    /* starts from nothing */
  }
  return {
    selectedId: typeof parsed?.selectedId === 'string' ? parsed.selectedId : null,
    drafts: Object.fromEntries(entriesOf(parsed?.drafts).filter((entry): entry is [string, string] => typeof entry[1] === 'string')),
    places: Object.fromEntries(entriesOf(parsed?.places).filter((entry): entry is [string, EditorPlace] => isPlace(entry[1]))),
  };
}

/** Returns false when the browser refused to store: then leaving the page would lose the code. */
export function storeEditing(editing: Editing): boolean {
  try {
    localStorage.setItem(EDITING_KEY, JSON.stringify(editing));
    return true;
  } catch {
    return false;
  }
}
