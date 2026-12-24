import { describe, it, expect } from 'vitest';
import { createInitialState, reduce } from './reducer';
import { navLabels } from './nav';
import type { GameState } from './types';

const join = (s: GameState, id: string, nickname: string, avatar: string) =>
  reduce(s, { from: 'player', intent: { type: 'join', playerId: id, nickname, avatar, attempt: 't1' } });

const lobbyWith = (n: number) => {
  let s = createInitialState('K7PQ');
  for (let i = 1; i <= n; i++) s = join(s, `player-0${i}`, `玩家${i}`, `a0${i}`);
  return s;
};
const bank = (s: GameState) => reduce(s, { from: 'host', event: { type: 'bank' } });

describe('navLabels', () => {
  it('blocks start with 2 players in the lobby', () => {
    expect(navLabels(lobbyWith(2))).toEqual({
      back: null, next: '開始遊戲', nextBlockedReason: '至少 3 人才能開始',
      backConfirm: null, stepKey: 'lobby:-1:0:0',
    });
  });

  it('asks for the bank before start with 3 players', () => {
    expect(navLabels(lobbyWith(3))).toEqual({
      back: null, next: '開始遊戲', nextBlockedReason: '先按銀行發錢',
      backConfirm: null, stepKey: 'lobby:-1:0:0',
    });
  });

  it('allows start once banked, and offers to take the money back', () => {
    expect(navLabels(bank(lobbyWith(3)))).toEqual({
      back: '收回發的錢', next: '開始遊戲', nextBlockedReason: null,
      backConfirm: null, stepKey: 'lobby:-1:0:1',
    });
  });

  it('offers back to lobby once started', () => {
    const s = reduce(bank(lobbyWith(3)), { from: 'host', event: { type: 'next', seed: 0, now: 0 } });
    expect(navLabels(s)).toEqual({
      back: '回到大廳', next: null, nextBlockedReason: null,
      backConfirm: null, stepKey: 'numbers:-1:0:2',
    });
  });
});
