import { describe, expect, it } from 'vitest';
import { back, bid, bidders, bidding, host, next, started, toGiftUp } from './testing';
import type { GameState } from './types';

const close = (s: GameState): GameState => host(s, { type: 'closeLot', seed: 1 });

function sold(n = 4): GameState {
  const s0 = bidding(n, 1000);
  return close(bid(s0, bidders(s0)[0], 'plus50'));
}

describe('undo through the auction', () => {
  it('back in bidding returns to giftUp with bid null', () => {
    const s0 = toGiftUp(started(4, 1000));
    const s = back(next(s0));
    expect(s.progress.phase).toBe('giftUp');
    expect(s.progress.bid).toBeNull();
    expect(s.progress).toEqual(s0.progress);
  });

  it('back in sold lands in that lot giftUp, refunds, and drops the win', () => {
    const s0 = toGiftUp(started(4, 1000));
    const s1 = sold();
    const winner = (s1.progress.result as { winner: string }).winner;
    expect(s1.progress.money[winner]).toBe(950);
    const s = back(s1);
    expect(s.progress.phase).toBe('giftUp');
    expect(s.progress.pos).toBe(0);
    expect(s.progress.result).toBeNull();
    expect(s.progress.money[winner]).toBe(1000);
    expect(winner in s.progress.won).toBe(false);
    expect(s.progress).toEqual(s0.progress);
  });

  it('back in giftUp of lot 2 returns to lot 1 sold with its result intact; a second back cancels the sale', () => {
    const s1 = sold();
    const s2 = next(s1);
    expect(s2.progress.pos).toBe(1);
    const b1 = back(s2);
    expect(b1.progress).toEqual(s1.progress);
    expect(b1.progress.result?.kind).toBe('sold');
    const b2 = back(b1);
    expect(b2.progress.phase).toBe('giftUp');
    expect(b2.progress.won).toEqual({});
  });

  it('back from results returns to the last lot sold / passed', () => {
    let s = toGiftUp(started(3, 1000));
    let last = s;
    for (let guard = 0; s.progress.phase !== 'results' && guard < 30; guard++) {
      last = s;
      if (s.progress.phase === 'giftUp') {
        s = next(s);
        const A = bidders(s).find((id) => !(id in s.progress.won));
        s = A ? close(bid(s, A, 'plus50')) : close(s);
      } else s = next(s);
    }
    expect(s.progress.phase).toBe('results');
    const b = back(s);
    expect(['sold', 'passed']).toContain(b.progress.phase);
    expect(b.progress.result).not.toBeNull();
    expect(b.progress).toEqual(last.progress);
  });

  it('pressing back until it stops ends in the unbanked lobby; numbers, order and settings stay', () => {
    const s0 = started(4, 2000);
    let s = next(s0); // play a little more: numbers -> auctionStart
    s = next(s);
    const settled = close(bid(next(s), bidders(next(s))[0], 'plus50'));
    const { giftNo, order, settings } = settled;
    let cur = settled;
    for (let i = 0; i < 50 && cur.history.length > 0; i++) cur = back(cur);
    expect(cur.history).toEqual([]);
    expect(cur.progress.phase).toBe('lobby');
    expect(cur.progress.banked).toBe(false);
    expect(cur.progress.money).toEqual({});
    expect(cur.giftNo).toEqual(giftNo);
    expect(cur.order).toEqual(order);
    expect(cur.settings).toEqual(settings);
  });
});
