/** A syntax error from the TypeScript compiler, turned into a sentence a beginner can act on. */
export function explainSyntaxError(code: number, message: string): string {
  const expected = /^'(.+)' expected\.?$/.exec(message);
  if (expected) return `faltou "${expected[1]}" aqui ou logo antes.`;

  switch (code) {
    case 1002:
      return 'faltou fechar as aspas.';
    case 1003:
      return 'faltou um nome.';
    case 1109:
      return 'este trecho ficou incompleto.';
    case 1128:
      return 'sobrou ou faltou uma chave.';
    case 1434:
      return 'palavra fora do lugar. Confira o que vem antes dela.';
    default:
      return `Erro de sintaxe: ${message}`;
  }
}
