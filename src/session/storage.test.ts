import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  clearHostKey, clearPlayerSession, loadHostKey, loadPlayerSession, saveHostKey, savePlayerSession,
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

  it("clears one room's key and leaves the others", () => {
    const st = memoryStorage();
    saveHostKey('K7PQ', 'a', st);
    saveHostKey('M2XA', 'b', st);
    clearHostKey('K7PQ', st);
    expect(loadHostKey('K7PQ', st)).toBeNull();
    expect(loadHostKey('M2XA', st)).toBe('b');
  });
});

// Safari with "Block All Cookies": reading the localStorage global itself throws SecurityError.
describe('blocked storage', () => {
  let saved: PropertyDescriptor | undefined;
  beforeEach(() => {
    saved = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() { throw new DOMException('The operation is insecure.', 'SecurityError'); },
    });
  });
  afterEach(() => {
    if (saved) Object.defineProperty(globalThis, 'localStorage', saved);
    else delete (globalThis as { localStorage?: Storage }).localStorage;
  });

  it('acts as no saved session or host key, and never throws', () => {
    expect(() => localStorage).toThrow('insecure'); // the simulation holds
    expect(loadPlayerSession()).toBeNull();
    expect(() => savePlayerSession({ room: 'K7PQ', playerId: 'p1' })).not.toThrow();
    expect(() => clearPlayerSession()).not.toThrow();
    expect(loadHostKey('K7PQ')).toBeNull();
    expect(() => saveHostKey('K7PQ', 'k')).not.toThrow();
    expect(() => clearHostKey('K7PQ')).not.toThrow();
  });

  it('a storage that refuses writes (full, or an old private mode) does not throw either', () => {
    const st = { ...memoryStorage(), setItem: () => { throw new DOMException('full', 'QuotaExceededError'); } };
    expect(() => savePlayerSession({ room: 'K7PQ', playerId: 'p1' }, st)).not.toThrow();
    expect(() => saveHostKey('K7PQ', 'k', st)).not.toThrow();
    expect(loadPlayerSession(st)).toBeNull();
  });
});
