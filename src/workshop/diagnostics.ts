/** A syntax error from the TypeScript compiler, turned into a sentence a beginner can act on. */
export function explainSyntaxError(code: number, message: string): string {
  const expected = /^'(.+)' expected\.?$/.exec(message);
  if (expected) return `Erro de sintaxe: faltou "${expected[1]}" aqui ou logo antes. Confira parênteses, chaves, vírgulas e ponto e vírgula.`;

  switch (code) {
    case 1002:
      return 'Erro de sintaxe: um texto começou com aspas e não foi fechado.';
    case 1003:
      return 'Erro de sintaxe: faltou um nome (de variável, método ou atributo).';
    case 1109:
      return 'Erro de sintaxe: falta uma expressão aqui. Algo ficou incompleto.';
    case 1128:
      return 'Erro de sintaxe: esperava um comando ou uma declaração aqui. Confira se sobrou ou faltou uma chave.';
    case 1434:
      return 'Erro de sintaxe: palavra inesperada. Confira se falta uma vírgula, um ponto e vírgula ou uma chave antes dela.';
    default:
      return `Erro de sintaxe: ${message}`;
  }
}
