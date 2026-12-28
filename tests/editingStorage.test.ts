import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadEditing, storeEditing } from '../src/workshop/editingStorage';

function browserWith(content: string | null): Map<string, string> {
  const stored = new Map<string, string>(content === null ? [] : [['robocode-ts.editing', content]]);
  vi.stubGlobal('localStorage', { getItem: (key: string) => stored.get(key) ?? null, setItem: (key: string, value: string) => stored.set(key, value) });
  return stored;
}

const NOTHING = { selectedId: null, drafts: {}, places: {} };

describe('coming back to the code', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('brings back the robot, the code not saved yet and the place in it', () => {
    browserWith(null);
    const editing = { selectedId: 'a', drafts: { a: 'class A {}' }, places: { a: { cursor: 7, top: 0 } } };
    expect(storeEditing(editing)).toBe(true);
    expect(loadEditing()).toEqual(editing);
  });

  it('starts from nothing when there is nothing readable', () => {
    for (const content of [null, 'null', '{', '3', '[]', '{"selectedId":5,"drafts":"x","places":null}']) {
      browserWith(content);
      expect(loadEditing()).toEqual(NOTHING);
    }
  });

  it('drops only the entries that make no sense', () => {
    browserWith(JSON.stringify({ selectedId: 'a', drafts: { a: 'ok', b: 4 }, places: { a: { cursor: -1, top: 0 }, b: { cursor: 3, top: 1 }, c: null } }));
    expect(loadEditing()).toEqual({ selectedId: 'a', drafts: { a: 'ok' }, places: { b: { cursor: 3, top: 1 } } });
  });

  it('says so when the browser refuses to store', () => {
    vi.stubGlobal('localStorage', { setItem: () => { throw new Error('quota'); } });
    expect(storeEditing(NOTHING)).toBe(false);
  });
});
