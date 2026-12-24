import { describe, expect, it } from 'vitest';
import { BID_MS } from './constants';
import { bid, bidders, bidding, host, next, toGiftUp, started } from './testing';
import type { GameState } from './types';

const expire = (s: GameState, now: number, seed = 1): GameState => host(s, { type: 'expire', seed, now });
const close = (s: GameState, seed = 1): GameState => host(s, { type: 'closeLot', seed });

// Three bidders all go all-in on a 1000 pot: a three-way tie.
function threeWayTie(): GameState {
  let s = bidding(4, 1000);
  for (const id of bidders(s)) s = bid(s, id, 'allin');
  return s;
}

describe('expire', () => {
  it('does nothing before the deadline and closes at it', () => {
    const s = bid(bidding(4, 1000), bidders(bidding(4, 1000))[0], 'plus50', 2000);
    const deadline = s.progress.bid!.deadline;
    expect(deadline).toBe(2000 + BID_MS);
    expect(expire(s, deadline - 1)).toBe(s);
    expect(expire(s, deadline).progress.phase).toBe('sold');
  });

  it('does nothing outside bidding', () => {
    const s = toGiftUp(started(4));
    expect(expire(s, 999_999)).toBe(s);
  });

  it('closeLot does nothing outside bidding', () => {
    const s = toGiftUp(started(4));
    expect(close(s)).toBe(s);
  });
});

describe('closing with bids', () => {
  it('the sole leader wins and pays the price; nobody else pays', () => {
    const s0 = bidding(4, 1000);
    const [A, B] = bidders(s0);
    const s = close(bid(bid(s0, A, 'plus50'), B, 'plus100'));
    const gift = s0.progress.queue[0];
    expect(s.progress.phase).toBe('sold');
    expect(s.progress.bid).toBeNull();
    expect(s.progress.result).toEqual({ kind: 'sold', winner: B, price: 150, tied: [B] });
    expect(s.progress.money[B]).toBe(850);
    for (const id of Object.keys(s0.players).filter((id) => id !== B)) {
      expect(s.progress.money[id]).toBe(s0.progress.money[id]);
    }
    expect(s.progress.won).toEqual({ [B]: { giftNo: gift, price: 150, byDraw: false } });
  });

  it('closeLot and expire pass no history', () => {
    const s0 = bid(bidding(4, 1000), bidders(bidding(4, 1000))[0], 'plus50');
    expect(close(s0).history).toEqual(s0.history);
    expect(expire(s0, s0.progress.bid!.deadline).history).toEqual(s0.history);
  });
});

describe('the draw', () => {
  it('picks one of the tied leaders, varies with the seed, and only the winner pays', () => {
    const s0 = threeWayTie();
    const tied = bidders(s0);
    expect(s0.progress.bid!.leaders).toEqual(tied);
    const winners = new Set<string>();
    for (let seed = 1; seed <= 30; seed++) {
      const s = close(s0, seed);
      const r = s.progress.result;
      if (r?.kind !== 'sold') throw new Error('expected sold');
      expect(tied).toContain(r.winner);
      expect(r.tied).toEqual(tied);
      expect(r.price).toBe(1000);
      winners.add(r.winner);
      expect(s.progress.won[r.winner].byDraw).toBe(true);
      expect(s.progress.money[r.winner]).toBe(0);
      for (const id of tied.filter((t) => t !== r.winner)) expect(s.progress.money[id]).toBe(1000);
    }
    expect(winners.size).toBeGreaterThanOrEqual(2);
  });
});

describe('closing with no bids', () => {
  it('round 1: the gift goes to passed', () => {
    const s0 = bidding(4, 1000);
    const s = close(s0);
    expect(s.progress.phase).toBe('passed');
    expect(s.progress.result).toEqual({ kind: 'passed' });
    expect(s.progress.bid).toBeNull();
    expect(s.progress.passed).toEqual([s0.progress.queue[0]]);
    expect(s.progress.unsold).toEqual([]);
    expect(s.progress.money).toEqual(s0.progress.money);
  });

  it('round 2: the gift goes to unsold and not back to passed', () => {
    let s = close(bidding(4, 1000)); // lot 1 passes
    const first = s.progress.queue[0];
    for (let guard = 0; s.progress.phase !== 'giftUp' || s.progress.round !== 2; guard++) {
      if (s.progress.phase === 'results' || guard > 30) throw new Error('never reached round 2');
      if (s.progress.phase === 'giftUp') {
        s = next(s);
        const [A] = bidders(s).filter((id) => !(id in s.progress.won));
        s = close(bid(s, A, 'plus50'));
      } else s = next(s);
    }
    expect(s.progress.queue).toEqual([first]);
    s = close(next(s));
    expect(s.progress.phase).toBe('passed');
    expect(s.progress.unsold).toEqual([first]);
    expect(s.progress.passed).toEqual([first]); // still the round-1 record, not appended again
  });
});

describe('whole games', () => {
  it('3 players reach results, and next there does nothing', () => {
    let s = toGiftUp(started(3, 1000));
    for (let guard = 0; s.progress.phase !== 'results' && guard < 30; guard++) {
      if (s.progress.phase === 'giftUp') {
        s = next(s);
        const A = bidders(s).find((id) => !(id in s.progress.won));
        s = A ? close(bid(s, A, 'plus50')) : close(s);
      } else s = next(s);
    }
    expect(s.progress.phase).toBe('results');
    expect(Object.keys(s.progress.won).length).toBeGreaterThan(0);
    for (const [id, w] of Object.entries(s.progress.won)) expect(s.giftNo[id]).not.toBe(w.giftNo);
    expect(next(s)).toBe(s);
  });

  it('re-auction: lot 1 passes, the rest sell, round 2 starts with that gift', () => {
    let s = close(bidding(4, 1000));
    const first = s.progress.queue[0];
    s = next(s);
    expect(s.progress.phase).toBe('giftUp');
    expect(s.progress.round).toBe(1);
    for (let guard = 0; s.progress.round === 1; guard++) {
      if (guard > 30) throw new Error('stuck in round 1');
      s = next(s);
      const A = bidders(s).find((id) => !(id in s.progress.won))!;
      s = close(bid(s, A, 'plus50'));
      expect(s.progress.phase).toBe('sold');
      s = next(s);
    }
    expect(s.progress.phase).toBe('giftUp');
    expect(s.progress.round).toBe(2);
    expect(s.progress.queue).toEqual([first]);
  });
});
