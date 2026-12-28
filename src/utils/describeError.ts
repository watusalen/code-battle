import { GameError } from '../core/errors';

const MAX_LENGTH = 300;

/** Text for anything that was thrown, always short: error messages written by robots end up on screen. */
export function describeError(error: unknown): string {
  let text: string;
  try {
    // The game's own errors are already sentences for the student: the class name would only get in the way.
    if (error instanceof GameError) text = error.message;
    else text = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  } catch {
    return 'erro desconhecido';
  }
  return text.length > MAX_LENGTH ? `${text.slice(0, MAX_LENGTH)}…` : text;
}
