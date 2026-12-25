import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  clearConfettiShown, clearHostKey, clearPlayerSession, loadConfettiShown, loadHostKey, loadPlayerSession,
  loadSeenMoney, saveConfettiShown, saveHostKey, savePlayerSession, saveSeenMoney,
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

  afterEach(() => {
    // what was kept in memory lasts for the page load; each test starts without it
    clearPlayerSession();
    clearHostKey('K7PQ');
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

  it('keeps what it cannot store for this page load, also with the global itself blocked', () => {
    saveHostKey('K7PQ', 'k');
    savePlayerSession({ room: 'K7PQ', playerId: 'p1' });
    saveSeenMoney('K7PQ', 'p1', 500);
    saveConfettiShown('K7PQ', 'sale-1');
    expect(loadHostKey('K7PQ')).toBe('k');
    expect(loadPlayerSession()).toEqual({ room: 'K7PQ', playerId: 'p1' });
    expect(loadSeenMoney('K7PQ', 'p1')).toBe(500);
    expect(loadConfettiShown('K7PQ')).toBe('sale-1');
    clearHostKey('K7PQ');
    clearPlayerSession();
    clearConfettiShown('K7PQ');
    expect(loadHostKey('K7PQ')).toBeNull();
    expect(loadPlayerSession()).toBeNull();
    expect(loadConfettiShown('K7PQ')).toBeNull();
  });

  it('a Storage whose every method throws: the host key still reads back', () => {
    const refuse = () => { throw new DOMException('no', 'SecurityError'); };
    const st: Storage = { length: 0, clear: refuse, getItem: refuse, key: refuse, removeItem: refuse, setItem: refuse };
    saveHostKey('K7PQ', 'k', st);
    expect(loadHostKey('K7PQ', st)).toBe('k');
    clearHostKey('K7PQ', st);
    expect(loadHostKey('K7PQ', st)).toBeNull();
  });

  it('a storage that refuses writes (full, or an old private mode) does not lose them either', () => {
    const st = memoryStorage();
    saveHostKey('K7PQ', 'old', st);
    const full = { ...st, setItem: () => { throw new DOMException('full', 'QuotaExceededError'); } };
    saveHostKey('K7PQ', 'new', full);
    expect(loadHostKey('K7PQ', full)).toBe('new'); // not the stale one still in storage
    saveHostKey('K7PQ', 'newer', st); // it takes writes again: storage is the truth
    expect(st.getItem('gift-auction:host:K7PQ')).toBe('newer');
    expect(loadHostKey('K7PQ', st)).toBe('newer');
  });
});
