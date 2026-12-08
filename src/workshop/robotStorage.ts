export interface SavedRobot {
  readonly id: string;
  readonly source: string;
}

const STORAGE_KEY = 'robocode-ts.custom-robots';
const VALIDATING_KEY = 'robocode-ts.validating';

function isSavedRobot(value: unknown): value is SavedRobot {
  const candidate = value as Partial<SavedRobot> | null;
  return typeof candidate?.id === 'string' && typeof candidate.source === 'string';
}

/** Reads the robots saved in this browser. Anything unreadable counts as empty instead of breaking the app. */
export function loadSavedRobots(): SavedRobot[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(isSavedRobot) : [];
  } catch {
    return [];
  }
}

/** Returns false when the browser refused to store (private mode, quota): the caller decides what to tell the user. */
export function storeSavedRobots(robots: readonly SavedRobot[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(robots));
    return true;
  } catch {
    return false;
  }
}

/**
 * Robots whose validation started and never finished: their code took the whole page down
 * (for instance by using all the memory). Remembering them lets the app open again.
 */
export function loadInterruptedValidations(): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(VALIDATING_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function markValidating(id: string, validating: boolean): void {
  try {
    const others = loadInterruptedValidations().filter((other) => other !== id);
    localStorage.setItem(VALIDATING_KEY, JSON.stringify(validating ? [...others, id] : others));
  } catch {
    /* without storage there is nothing to remember */
  }
}

export function newRobotId(): string {
  return `custom-${crypto.randomUUID()}`;
}
