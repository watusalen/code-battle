import { describe, expect, it } from 'vitest';
import type { RankingEntry } from '../src/core/Battle';
import { podiumOrder } from '../src/ui/BattleResults/analysis';
import { MAX_IN_ARENA, MAX_PER_ROBOT, limitCount } from '../src/ui/Battlefield/RosterPanel';
import { CHIP_LABELS, GUIDE } from '../src/ui/Docs/guide';
import { fold, searchGuide } from '../src/ui/Docs/search';
import { healthTone } from '../src/utils/health';

describe('health colours', () => {
  it('uses one rule: red up to a quarter, yellow up to a half, green above', () => {
    expect(healthTone(1)).toBe('good');
    expect(healthTone(0.51)).toBe('good');
    expect(healthTone(0.5)).toBe('mid');
    expect(healthTone(0.26)).toBe('mid');
    expect(healthTone(0.25)).toBe('low');
    expect(healthTone(0)).toBe('low');
  });
});

describe('roster counts', () => {
  it('accepts reasonable values and cuts absurd ones, telling that it did', () => {
    expect(limitCount(5, 3)).toEqual({ count: 5, cut: false });
    expect(limitCount(0, 3)).toEqual({ count: 0, cut: false });
    expect(limitCount(999, 3)).toEqual({ count: MAX_PER_ROBOT, cut: true });
    expect(limitCount(MAX_PER_ROBOT, 0)).toEqual({ count: MAX_PER_ROBOT, cut: false });
  });

  it('never lets the whole arena pass its ceiling', () => {
    const others = MAX_IN_ARENA - 10;
    expect(limitCount(25, others)).toEqual({ count: 10, cut: true });
    expect(limitCount(5, MAX_IN_ARENA)).toEqual({ count: 0, cut: true });
  });

  it('treats garbage as zero', () => {
    expect(limitCount(Number.NaN, 0)).toEqual({ count: 0, cut: false });
    expect(limitCount(-4, 0)).toEqual({ count: 0, cut: false });
    expect(limitCount(2.9, 0)).toEqual({ count: 2, cut: false });
  });
});

describe('podium', () => {
  const entry = (place: number) => ({ place }) as RankingEntry;

  it('puts first place in the middle, second on its left and third on its right', () => {
    expect(podiumOrder([entry(1), entry(2), entry(3), entry(4)]).map((item) => item.place)).toEqual([2, 1, 3]);
  });

  it('copes with two robots and with a single entry', () => {
    expect(podiumOrder([entry(1), entry(2)]).map((item) => item.place)).toEqual([2, 1]);
    expect(podiumOrder([entry(1)]).map((item) => item.place)).toEqual([1]);
  });
});

describe('guide structure', () => {
  it('gives every section a unique id and a chip label', () => {
    const ids = GUIDE.map((section) => section.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.filter((id) => !CHIP_LABELS[id])).toEqual([]);
  });

  it('never repeats a method signature (the cards use it as a key)', () => {
    const signatures = GUIDE.flatMap((section) => section.blocks.flatMap((block) => (block.type === 'api' ? block.items.map((item) => item.signature) : [])));
    expect(new Set(signatures).size).toBe(signatures.length);
  });
});

describe('guide search', () => {
  it('ignores accents and case', () => {
    expect(fold('Ângulo')).toBe('angulo');
    expect(searchGuide('angulo').some((hit) => hit.kind === 'api' && hit.item.signature.startsWith('translate'))).toBe(true);
  });

  it('finds methods by name and by what they do', () => {
    expect(searchGuide('aimAt').some((hit) => hit.kind === 'api' && hit.item.signature.startsWith('aimAt'))).toBe(true);
    expect(searchGuide('recarregando').length).toBeGreaterThan(0);
  });

  it('reaches tables and plain text, such as the common errors', () => {
    const hits = searchGuide('Cannot read properties of undefined');
    expect(hits.some((hit) => hit.kind === 'text' && hit.section.includes('Erros'))).toBe(true);
    expect(searchGuide('travou').length).toBeGreaterThan(0);
  });

  it('needs every word, handles special characters and an empty query', () => {
    expect(searchGuide('aimAt zzzznothing')).toEqual([]);
    expect(() => searchGuide('(*[')).not.toThrow();
    expect(searchGuide('   ')).toEqual([]);
  });
});
