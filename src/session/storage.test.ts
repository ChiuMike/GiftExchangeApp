import { describe, expect, it } from 'vitest';
import {
  clearPlayerSession, loadHostKey, loadPlayerSession, saveHostKey, savePlayerSession,
} from './storage';

function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => { m.delete(k); },
    setItem: (k, v) => { m.set(k, v); },
  };
}

describe('player session', () => {
  it('round-trips and clears', () => {
    const st = memoryStorage();
    savePlayerSession({ room: 'K7PQ', playerId: 'p1' }, st);
    expect(loadPlayerSession(st)).toEqual({ room: 'K7PQ', playerId: 'p1' });
    clearPlayerSession(st);
    expect(loadPlayerSession(st)).toBeNull();
  });

  it('returns null for broken JSON or wrong shape', () => {
    const st = memoryStorage();
    st.setItem('gift-auction:player', '{oops');
    expect(loadPlayerSession(st)).toBeNull();
    st.setItem('gift-auction:player', '{"room":1}');
    expect(loadPlayerSession(st)).toBeNull();
  });
});

describe('host key', () => {
  it('is stored per room code', () => {
    const st = memoryStorage();
    saveHostKey('K7PQ', 'a', st);
    saveHostKey('M2XA', 'b', st);
    expect(loadHostKey('K7PQ', st)).toBe('a');
    expect(loadHostKey('M2XA', st)).toBe('b');
    expect(loadHostKey('ZZZZ', st)).toBeNull();
  });
});
