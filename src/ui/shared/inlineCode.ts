export interface TextPart {
  readonly text: string;
  readonly code: boolean;
}

/** Splits a sentence at its `code` marks, so that code never reads as if it were part of the prose. */
export function splitCode(text: string): TextPart[] {
  return text
    .split('`')
    .map((part, index) => ({ text: part, code: index % 2 === 1 }))
    .filter((part) => part.text !== '');
}

/** The sentence without the marks, for searching. */
export function withoutMarks(text: string): string {
  return text.replaceAll('`', '');
}

/** Marks the code in messages that come from the game, which are plain text. */
export function markCode(message: string): string {
  if (message.includes('`')) return message;
  return message.replace(/class \w+ extends \w+ \{ \.\.\. \}|\b(?:this\.)?\w+\(\)/g, '`$&`');
}
