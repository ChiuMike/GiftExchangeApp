import { describe, it, expect } from 'vitest';
import { createInitialState, reduce } from './reducer';
import { lotLabel, navLabels, nextLabel } from './nav';
import type { GameState, Phase, Progress } from './types';
import { started, toGiftUp, pid } from './testing';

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

});

const at = (s: GameState, p: Partial<Progress>): GameState => ({ ...s, progress: { ...s.progress, ...p } });

describe('navLabels in the auction', () => {
  const row = (s: GameState) => { const l = navLabels(s); return [l.back, l.next, l.nextBlockedReason]; };
  const g = toGiftUp(started(4));

  it('numbers and auctionStart', () => {
    expect(navLabels(started(4))).toEqual({
      back: '回到大廳', next: '拍賣開始', nextBlockedReason: null, backConfirm: null, stepKey: 'numbers:-1:0:2',
    });
    expect(row(at(g, { phase: 'auctionStart' }))).toEqual(['回到禮物號碼', '抽第一件', null]);
  });

  it('giftUp: first lot of round 1 goes back to the auction start', () => {
    expect(row(g)).toEqual(['回到拍賣開始', '開始出價', null]);
    expect(row(at(g, { pos: 1 }))).toEqual(['回到上一件', '開始出價', null]);
    expect(row(at(g, { round: 2, pos: 0 }))).toEqual(['回到上一件', '開始出價', null]);
  });

  it('bidding blocks next until the countdown is over', () => {
    const l = navLabels(at(g, { phase: 'bidding' }));
    expect(l.back).toBe('取消這件的出價');
    expect(l.next).toBe('下一件');
    expect(l.nextBlockedReason).toBe('倒數結束後才能按下一件');
    expect(l.backConfirm).toEqual({ question: '取消這件的出價？', note: '這件的出價會全部取消，回到上場畫面', confirmLabel: '取消出價' });
  });

  it('sold and passed take the next label from afterLot', () => {
    const mid = { queue: [1, 2, 3, 4], pos: 1 };
    const reauc = { queue: [1, 2, 3, 4], pos: 3, passed: [4] };
    const end = { queue: [1, 2, 3, 4], pos: 3 };
    const rows: [Phase, string, { question: string; note: string; confirmLabel: string }][] = [
      ['sold', '取消這次成交', { question: '取消這次成交？', note: '剛剛這件的成交會取消，錢退回去，這件重新介紹、重新出價', confirmLabel: '取消成交' }],
      ['passed', '這件重新出價', { question: '這件重新出價？', note: '回到這件的上場畫面，重新出價', confirmLabel: '重新出價' }],
    ];
    for (const [phase, back, confirm] of rows) {
      const lots = (extra: Partial<Progress>) => navLabels({
        ...at(g, { phase, ...extra }),
        giftNo: Object.fromEntries([1, 2, 3, 4].map((n) => [pid(n), n])),
      });
      expect(lots(mid)).toMatchObject({ back, next: '下一件', nextBlockedReason: null, backConfirm: confirm });
      expect(lots(reauc).next).toBe('流標重拍');
      expect(lots(end).next).toBe('看結果');
      // the one rule behind the ›, which the phones are told too
      for (const extra of [mid, reauc, end]) {
        const state = { ...at(g, { phase, ...extra }), giftNo: Object.fromEntries([1, 2, 3, 4].map((n) => [pid(n), n])) };
        expect(nextLabel(state)).toBe(navLabels(state).next);
      }
    }
  });

  it('results', () => {
    expect(row(at(g, { phase: 'results' }))).toEqual(['回到最後一件', null, null]);
  });
});

describe('lotLabel', () => {
  it('counts the lots of round 1', () => {
    expect(lotLabel({ giftNo: 7, round: 1, n: 3, total: 16 })).toBe('第 3 件／共 16 件');
  });

  it('says 流標重拍 in round 2', () => {
    expect(lotLabel({ giftNo: 14, round: 2, n: 1, total: 2 })).toBe('流標重拍 第 1 件／共 2 件');
  });
});
