import { describe, it, expect } from 'vitest';
import { createInitialState, reduce } from './reducer';
import type { GameState, HostEvent } from './types';
import { emptyProgress } from './hydrate';

const join = (s: GameState, id: string, nickname: string, avatar: string, attempt = 't1') =>
  reduce(s, { from: 'player', intent: { type: 'join', playerId: id, nickname, avatar, attempt } });
const host = (s: GameState, event: HostEvent) => reduce(s, { from: 'host', event });

const fresh = () => createInitialState('K7PQ');
const banked = () => host(three(), { type: 'bank' });
function three() {
  let s = fresh();
  s = join(s, 'p1', '阿明', 'a01');
  s = join(s, 'p2', '小美', 'a02');
  s = join(s, 'p3', '大華', 'a03');
  return s;
}

describe('reduce (lobby)', () => {
  it('adds players with trimmed nicknames in join order', () => {
    let s = join(fresh(), 'p1', '  阿明 ', 'a01');
    s = join(s, 'p2', '小美', 'a02');
    expect(s.players.p1).toEqual({ id: 'p1', nickname: '阿明', avatar: 'a01', order: 0 });
    expect(s.players.p2.order).toBe(1);
  });

  it('rejects the second of two joins with the same avatar', () => {
    let s = join(fresh(), 'p1', '阿明', 'a01');
    s = join(s, 'p2', '小美', 'a01');
    expect(s.players.p2).toBeUndefined();
    expect(s.joinErrors.p2).toEqual({ error: 'avatar-taken', attempt: 't1' });
  });

  it('rejects a duplicate nickname ignoring case and surrounding spaces', () => {
    let s = join(fresh(), 'p1', 'Amy', 'a01');
    s = join(s, 'p2', ' amy ', 'a02');
    expect(s.joinErrors.p2.error).toBe('nickname-taken');
  });

  // the join page's hint must not promise a join when the name is taken (2026-12-21 review)
  it('reports a taken nickname before a missing avatar', () => {
    let s = join(fresh(), 'p1', 'Amy', 'a01');
    s = join(s, 'p2', 'amy', '');
    expect(s.joinErrors.p2.error).toBe('nickname-taken');
  });

  it('rejects a whitespace-only nickname', () => {
    const s = join(fresh(), 'p1', '   ', 'a01');
    expect(s.joinErrors.p1.error).toBe('nickname-empty');
  });

  it('accepts 8 emoji and rejects 9', () => {
    const eight = '🎅🎄🎁🦌🔔🍪🧦🎀';
    let s = join(fresh(), 'p1', eight, 'a01');
    expect(s.players.p1.nickname).toBe(eight);
    s = join(s, 'p2', eight + '🎄', 'a02');
    expect(s.joinErrors.p2.error).toBe('nickname-too-long');
  });

  it('accepts an 8-character nickname and rejects a 9-character one', () => {
    let s = join(fresh(), 'p1', '這是八個字的暱稱', 'a01');
    expect(s.players.p1.nickname).toBe('這是八個字的暱稱');
    s = join(s, 'p2', '這是九個字的暱稱喔', 'a02');
    expect(s.joinErrors.p2.error).toBe('nickname-too-long');
  });

  it('rejects an avatar outside the list', () => {
    const s = join(fresh(), 'p1', '阿明', 'a99');
    expect(s.joinErrors.p1.error).toBe('avatar-invalid');
  });

  it('rejects the 21st player', () => {
    let s = fresh();
    for (let i = 1; i <= 20; i++) s = join(s, `p${i}`, `玩家${i}`, `a${String(i).padStart(2, '0')}`);
    expect(Object.keys(s.players)).toHaveLength(20);
    s = join(s, 'p21', '玩家21', 'a21');
    expect(s.joinErrors.p21.error).toBe('room-full');
  });

  it('a successful retry clears the join error', () => {
    let s = join(fresh(), 'p1', '阿明', 'a01');
    s = join(s, 'p2', '小美', 'a01', 't1');
    expect(s.joinErrors.p2.error).toBe('avatar-taken');
    s = join(s, 'p2', '小美', 'a03', 't2');
    expect(s.players.p2.avatar).toBe('a03');
    expect(s.joinErrors.p2).toBeUndefined();
  });

  it('keeps the attempt id of each failed try so repeated errors stay distinguishable', () => {
    let s = join(fresh(), 'p1', '阿明', 'a01');
    s = join(s, 'p2', '小美', 'a01', 't1');
    s = join(s, 'p2', '小美', 'a01', 't2');
    expect(s.joinErrors.p2).toEqual({ error: 'avatar-taken', attempt: 't2' });
  });

  it('joining again with the same id changes nothing', () => {
    const once = join(fresh(), 'p1', '阿明', 'a01');
    expect(join(once, 'p1', '阿明', 'a01')).toEqual(once);
    expect(join(once, 'p1', '新名字', 'a05')).toEqual(once);
  });

  it('does not mutate the input state', () => {
    const s = join(fresh(), 'p1', '阿明', 'a01');
    const snapshot = JSON.parse(JSON.stringify(s));
    join(s, 'p2', '小美', 'a02');
    host(s, { type: 'next', seed: 0, now: 0 });
    expect(s).toEqual(snapshot);
  });

  it('next needs 3 players', () => {
    let s = join(join(fresh(), 'p1', '阿明', 'a01'), 'p2', '小美', 'a02');
    s = host(s, { type: 'next', seed: 0, now: 0 });
    expect(s.progress.phase).toBe('lobby');
    expect(s.history).toEqual([]);
    s = host(three(), { type: 'next', seed: 0, now: 0 });
    expect(s.progress.phase).toBe('lobby');
    s = host(banked(), { type: 'next', seed: 0, now: 0 });
    expect(s.progress.phase).toBe('numbers');
    expect(s.history).toHaveLength(2);
    expect(s.history[0]).toEqual(emptyProgress());
  });

  it('rejects joining after start', () => {
    const s = join(host(banked(), { type: 'next', seed: 0, now: 0 }), 'p4', '新人', 'a04');
    expect(s.joinErrors.p4.error).toBe('game-started');
  });

  it('back returns to the lobby and keeps players', () => {
    let s = host(host(banked(), { type: 'next', seed: 0, now: 0 }), { type: 'back' });
    expect(s.progress.phase).toBe('lobby');
    expect(s.progress.banked).toBe(true);
    expect(s.history).toHaveLength(1);
    expect(Object.keys(s.players)).toHaveLength(3);
    s = join(s, 'p4', '新人', 'a04');
    expect(s.players.p4).toBeDefined();
  });

  it('back with empty history changes nothing', () => {
    const s = three();
    expect(host(s, { type: 'back' })).toEqual(s);
  });

  it('kick removes the player and marks them kicked', () => {
    const s = host(three(), { type: 'kick', playerId: 'p2' });
    expect(s.players.p2).toBeUndefined();
    expect(s.kicked.p2).toBe(true);
  });

  it('kick is ignored after start', () => {
    const started = host(banked(), { type: 'next', seed: 0, now: 0 });
    expect(host(started, { type: 'kick', playerId: 'p2' })).toEqual(started);
  });

  it('a kicked player who joins again is no longer kicked', () => {
    let s = host(three(), { type: 'kick', playerId: 'p2' });
    s = join(s, 'p2', '小美', 'a02');
    expect(s.players.p2).toBeDefined();
    expect(s.kicked.p2).toBeUndefined();
  });
});
