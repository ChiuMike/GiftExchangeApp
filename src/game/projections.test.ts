import { describe, it, expect } from 'vitest';
import { createInitialState, reduce } from './reducer';
import { toPublic, toPrivate, privateIds } from './projections';
import type { GameState, HostEvent } from './types';

const join = (s: GameState, id: string, nickname: string, avatar: string, attempt = 't1') =>
  reduce(s, { from: 'player', intent: { type: 'join', playerId: id, nickname, avatar, attempt } });
const host = (s: GameState, event: HostEvent) => reduce(s, { from: 'host', event });

const hasUndefined = (value: unknown): boolean => {
  if (value === undefined) return true;
  if (value !== null && typeof value === 'object') return Object.values(value).some(hasUndefined);
  return false;
};

const lobby = () => {
  let s = createInitialState('K7PQ');
  s = join(s, 'p1', '阿明', 'a01');
  s = join(s, 'p2', '小美', 'a02');
  s = join(s, 'p3', '大華', 'a03');
  return s;
};

describe('toPublic', () => {
  it('has joinOpen true in the lobby and false once started', () => {
    const s = lobby();
    expect(toPublic(s).joinOpen).toBe(true);
    expect(toPublic(host(host(s, { type: 'bank' }), { type: 'next', seed: 0, now: 0 })).joinOpen).toBe(false);
  });

  it('mirrors code, phase and players', () => {
    const s = lobby();
    const p = toPublic(s);
    expect(p.players).toEqual(s.players);
    expect(p.code).toBe('K7PQ');
    expect(p.phase).toBe('lobby');
  });
});

describe('toPrivate', () => {
  it('reports joined players', () => {
    expect(toPrivate(lobby(), 'p1')).toEqual({ status: 'joined', joinError: null });
  });

  it('reports kicked players', () => {
    const s = host(lobby(), { type: 'kick', playerId: 'p1' });
    expect(toPrivate(s, 'p1')).toEqual({ status: 'kicked', joinError: null });
  });

  it('reports rejected joins with the failure', () => {
    const s = join(lobby(), 'p4', '新人', 'a01');
    expect(toPrivate(s, 'p4')).toEqual({
      status: 'none',
      joinError: { error: 'avatar-taken', attempt: 't1' },
    });
  });

  it('reports unknown ids as none', () => {
    expect(toPrivate(lobby(), 'zz')).toEqual({ status: 'none', joinError: null });
  });
});

describe('privateIds', () => {
  it('includes joined, rejected and kicked ids', () => {
    let s = lobby();
    s = host(s, { type: 'kick', playerId: 'p1' });
    s = join(s, 'p4', '新人', 'a02');
    const ids = privateIds(s);
    expect(ids).toEqual(expect.arrayContaining(['p1', 'p2', 'p3', 'p4']));
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('projections contain no undefined', () => {
  it('holds for public and every private projection', () => {
    let s = lobby();
    s = host(s, { type: 'kick', playerId: 'p1' });
    s = join(s, 'p4', '新人', 'a02');
    expect(hasUndefined(toPublic(s))).toBe(false);
    for (const id of [...privateIds(s), 'zz']) expect(hasUndefined(toPrivate(s, id))).toBe(false);
  });
});

describe('projections purity', () => {
  it('does not mutate the state', () => {
    const s = lobby();
    const copy = structuredClone(s);
    toPublic(s);
    toPrivate(s, 'p1');
    privateIds(s);
    expect(s).toEqual(copy);
  });
});
