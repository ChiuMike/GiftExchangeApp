import { describe, it, expect } from 'vitest';
import { createInitialState, reduce } from './reducer';
import { bankState } from './reduceLobby';
import type { GameState, HostEvent } from './types';

const join = (s: GameState, id: string, nickname: string, avatar: string) =>
  reduce(s, { from: 'player', intent: { type: 'join', playerId: id, nickname, avatar, attempt: 't1' } });
const host = (s: GameState, event: HostEvent) => reduce(s, { from: 'host', event });
const next = (s: GameState) => host(s, { type: 'next', seed: 0, now: 0 });

const join3 = () => {
  let s = createInitialState('TEST');
  s = join(s, 'player-01', '阿明', 'a01');
  s = join(s, 'player-02', '小美', 'a02');
  s = join(s, 'player-03', '大華', 'a03');
  return s;
};

describe('lobby bank and start gate', () => {
  it('before the bank, next changes nothing and the bank is ready', () => {
    const s = join3();
    expect(next(s)).toEqual(s);
    expect(bankState(s)).toBe('ready');
  });

  it('with 2 players the bank does nothing and is too-few', () => {
    let s = createInitialState('TEST');
    s = join(join(s, 'player-01', '阿明', 'a01'), 'player-02', '小美', 'a02');
    expect(host(s, { type: 'bank' })).toEqual(s);
    expect(bankState(s)).toBe('too-few');
  });

  it('setAmount then bank pays everyone and pushes one snapshot', () => {
    const s = host(host(join3(), { type: 'setAmount', amount: 2000 }), { type: 'bank' });
    expect(s.progress.money).toEqual({ 'player-01': 2000, 'player-02': 2000, 'player-03': 2000 });
    expect(s.progress.banked).toBe(true);
    expect(bankState(s)).toBe('done');
    expect(s.history).toHaveLength(1);
  });

  it('a second bank does nothing', () => {
    const s = host(join3(), { type: 'bank' });
    expect(host(s, { type: 'bank' })).toEqual(s);
  });

  it('setAmount never pushes history', () => {
    expect(host(join3(), { type: 'setAmount', amount: 500 }).history).toEqual([]);
  });

  it('setAmount after the bank changes nothing', () => {
    const s = host(join3(), { type: 'bank' });
    expect(host(s, { type: 'setAmount', amount: 500 })).toEqual(s);
  });

  it('a fourth player joining after the bank has the full amount', () => {
    const s = join(host(host(join3(), { type: 'setAmount', amount: 2000 }), { type: 'bank' }), 'player-04', '新人', 'a04');
    expect(s.progress.money['player-04']).toBe(2000);
  });

  it('a join before the bank has no money', () => {
    expect(join(join3(), 'player-04', '新人', 'a04').progress.money).toEqual({});
  });

  it('kicking a banked player removes their money, number and order', () => {
    let s = host(join3(), { type: 'bank' });
    s = { ...s, giftNo: { 'player-02': 5 }, order: [1, 2, 3] };
    s = host(s, { type: 'kick', playerId: 'player-02' });
    expect(s.progress.money).toEqual({ 'player-01': 1000, 'player-03': 1000 });
    expect(s.giftNo).toEqual({});
    expect(s.order).toBeNull();
    expect(s.kicked['player-02']).toBe(true);
  });

  it('back after the bank unpays everyone; a second bank pays the late joiner too', () => {
    let s = join(host(join3(), { type: 'bank' }), 'player-04', '新人', 'a04');
    s = host(s, { type: 'back' });
    expect(s.progress.money).toEqual({});
    expect(s.progress.banked).toBe(false);
    s = host(s, { type: 'bank' });
    expect(Object.keys(s.progress.money).sort()).toEqual(['player-01', 'player-02', 'player-03', 'player-04']);
  });

  it('setAmount survives back', () => {
    let s = host(host(join3(), { type: 'setAmount', amount: 2000 }), { type: 'bank' });
    s = host(s, { type: 'back' });
    expect(s.settings.amount).toBe(2000);
  });

  it('next passes the gate once banked with 3 players', () => {
    const s = next(host(join3(), { type: 'bank' }));
    expect(s.progress.phase).toBe('numbers');
    expect(s.history).toHaveLength(2);
  });
});
