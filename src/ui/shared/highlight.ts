export type TokenKind = 'comment' | 'string' | 'keyword' | 'number' | 'type' | 'call' | 'plain';

export interface Token {
  readonly kind: TokenKind;
  readonly text: string;
}

const KEYWORDS = [
  'abstract', 'as', 'break', 'catch', 'class', 'const', 'continue', 'default', 'else', 'export', 'extends', 'false',
  'for', 'from', 'function', 'if', 'implements', 'import', 'in', 'instanceof', 'interface', 'let', 'new', 'null',
  'of', 'override', 'private', 'protected', 'public', 'readonly', 'return', 'satisfies', 'static', 'super', 'this',
  'throw', 'true', 'try', 'type', 'typeof', 'undefined', 'void', 'while',
].join('|');

// One alternative per token kind, in priority order. The capture group index tells which one matched.
const TOKEN_PATTERN = new RegExp(
  [
    '(\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/)',
    '(`(?:\\\\.|[^`\\\\])*`|\'(?:\\\\.|[^\'\\\\\\n])*\'|"(?:\\\\.|[^"\\\\\\n])*")',
    `\\b(${KEYWORDS})\\b`,
    '\\b(\\d+(?:\\.\\d+)?)\\b',
    '\\b([A-Z][A-Za-z0-9_]*)\\b',
    '\\b([a-z_$][\\w$]*)(?=\\s*\\()',
  ].join('|'),
  'g',
);

const GROUP_KINDS: readonly TokenKind[] = ['comment', 'string', 'keyword', 'number', 'type', 'call'];

/** A small TypeScript tokenizer: enough for readable syntax colours, with no dependency. */
export function tokenize(code: string): Token[] {
  const tokens: Token[] = [];
  let cursor = 0;
  for (const match of code.matchAll(TOKEN_PATTERN)) {
    const start = match.index ?? 0;
    if (start > cursor) tokens.push({ kind: 'plain', text: code.slice(cursor, start) });
    const group = GROUP_KINDS.findIndex((_, index) => match[index + 1] !== undefined);
    tokens.push({ kind: GROUP_KINDS[group], text: match[0] });
    cursor = start + match[0].length;
  }
  if (cursor < code.length) tokens.push({ kind: 'plain', text: code.slice(cursor) });
  return tokens;
}

/** Splits tokens into lines (a block comment may span several). O(n) on the code length. */
export function tokenizeLines(code: string): Token[][] {
  const lines: Token[][] = [[]];
  for (const token of tokenize(code)) {
    const parts = token.text.split('\n');
    parts.forEach((text, index) => {
      if (index > 0) lines.push([]);
      if (text !== '') lines[lines.length - 1].push({ kind: token.kind, text });
    });
  }
  return lines;
}
