/** The line a validation message talks about ("Linha 7: ..."), or null when it names none. */
export function errorLine(message: string): number | null {
  const match = /^Linha (\d+):/.exec(message);
  return match ? Number(match[1]) : null;
}
