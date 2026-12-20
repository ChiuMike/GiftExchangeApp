import { describe, it, expect } from 'vitest';
import { stripUndefined, hydrateState } from './rtdb';

describe('stripUndefined', () => {
  it('removes undefined but keeps null', () => {
    expect(stripUndefined({ a: 1, b: undefined, c: { d: undefined, e: null } })).toEqual({ a: 1, c: { e: null } });
  });
});

describe('hydrateState', () => {
  const base = { code: 'K7PQ', nextOrder: 0, progress: { phase: 'lobby' } };
  it('restores missing players, kicked and joinErrors to empty objects', () => {
    const s = hydrateState(base, null);
    expect(s.players).toEqual({});
    expect(s.kicked).toEqual({});
    expect(s.joinErrors).toEqual({});
    expect(s.history).toEqual([]);
  });
  it("leaves out full's writer (persistDiff's write fence)", () => {
    const s = hydrateState({ ...base, writer: 'host-session' }, null);
    expect(s).not.toHaveProperty('writer');
    expect(s).toEqual(hydrateState(base, null));
  });
  it('converts a history object with numeric keys to an array', () => {
    const a = { phase: 'lobby' };
    const b = { phase: 'started' };
    expect(hydrateState(base, { '1': b, '0': a }).history).toEqual([a, b]);
    expect(hydrateState(base, [a, b]).history).toEqual([a, b]);
  });
});
