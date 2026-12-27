import { describe, expect, it } from 'vitest';
import { formatDecimal } from '../src/utils/format';
import { formatSeconds, describeEvents } from '../src/ui/Battlefield/battleSession';
import { Simulation } from '../src/engine/Simulation';

describe('formatação de decimais', () => {
  it('usa vírgula como separador decimal', () => {
    expect(formatDecimal(6, 1)).toBe('6,0');
    expect(formatDecimal(12.345, 1)).toBe('12,3');
    expect(formatDecimal(100, 1)).toBe('100,0');
  });

  it('segundos da simulação usam vírgula', () => {
    expect(formatSeconds(0)).toBe('0,0s');
    expect(formatSeconds(Simulation.TICKS_PER_SECOND * 1.5)).toBe('1,5s');
  });

  it('o registro de dano não usa ponto', () => {
    const lines = describeEvents(
      [{ type: 'hit', tick: 30, shooterId: 1, targetId: 2, damage: 6, position: { x: 0, y: 0 } } as never],
      [],
    );
    expect(lines.join('\n')).toContain('(-6,0)');
    expect(lines.join('\n')).not.toMatch(/\d\.\d/);
  });
});
