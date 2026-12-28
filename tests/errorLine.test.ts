import { describe, expect, it } from 'vitest';
import { errorLine } from '../src/ui/shared/errorLine';
import { compileRobot } from '../src/workshop/RobotCompiler';

describe('linha do erro', () => {
  it('lê o número no começo da mensagem e ignora as que não têm linha', () => {
    expect(errorLine('Linha 7: Erro de sintaxe: falta uma expressão aqui.')).toBe(7);
    expect(errorLine('Implemente o método executeTurn()')).toBeNull();
    expect(errorLine('Algo na Linha 3: não conta')).toBeNull();
  });

  it('entende as mensagens que o compilador realmente produz', async () => {
    const result = await compileRobot('x', 'class A extends Robot {\n  getName() { return ; ) }\n}');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(errorLine(result.errors[0])).toBe(2);
  });
});
