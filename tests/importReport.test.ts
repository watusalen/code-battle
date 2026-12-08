import { describe, expect, it } from 'vitest';
import { findRepeatedNames, summarizeImport, type ReportableRobot } from '../src/workshop/importReport';

const ok = (id: string, label: string): ReportableRobot => ({ id, source: '', result: { ok: true, blueprint: { preview: { label } } } });
const broken = (id: string, ...errors: string[]): ReportableRobot => ({ id, source: '', result: { ok: false, errors } });
const pending = (id: string): ReportableRobot => ({ id, source: '', result: null });

describe('import report', () => {
  it('counts ready, failed and pending robots, and shows the first error of each failure', () => {
    const robots = [ok('a', 'Alfa'), broken('b', 'Linha 3: faltou }', 'outro'), pending('c'), ok('old', 'Antigo')];

    expect(summarizeImport(robots, ['a', 'b', 'c'])).toEqual({
      total: 3,
      ready: 1,
      pending: 1,
      failed: [{ id: 'b', error: 'Linha 3: faltou }' }],
      repeatedNames: [],
    });
  });

  it('flags a name used twice, ignoring case and spaces, even against a robot from an earlier import', () => {
    const robots = [ok('old', 'Zeca'), ok('new', ' zeca '), ok('other', 'Bia')];

    expect(summarizeImport(robots, ['new', 'other']).repeatedNames).toEqual(['zeca']);
    expect([...findRepeatedNames(robots)]).toEqual(['zeca']);
  });

  it('reports a repeated name once, even when the robots spell it with different capitals', () => {
    const robots = [ok('a', 'Zeca'), ok('b', 'zeca'), ok('c', 'ZECA')];

    expect(summarizeImport(robots, ['a', 'b', 'c']).repeatedNames).toEqual(['Zeca']);
  });

  it('flags a name that a built-in robot already uses', () => {
    const report = summarizeImport([ok('a', 'Equilibrado')], ['a'], ['Equilibrado', 'Sniper']);

    expect(report.repeatedNames).toEqual(['Equilibrado']);
  });

  it('does not flag broken robots as repeated names', () => {
    expect(summarizeImport([broken('a', 'x'), broken('b', 'y')], ['a', 'b']).repeatedNames).toEqual([]);
  });
});
