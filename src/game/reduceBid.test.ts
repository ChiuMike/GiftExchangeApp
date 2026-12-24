import { describe, expect, it } from 'vitest';
import { someoneCanStillBid } from './auction';
import { BID_MS } from './constants';
import { back, bid, bidders, bidding, host, next, toGiftUp, started } from './testing';
import type { GameState } from './types';

const withMoney = (s: GameState, money: Record<string, number>): GameState =>
  ({ ...s, progress: { ...s.progress, money: { ...s.progress.money, ...money } } });

describe('starting a bidding', () => {
  it('opens at price 0 with a fresh seq and deadline', () => {
    const s = host(toGiftUp(started(4)), { type: 'next', seed: 1, now: 1000 });
    expect(s.progress.phase).toBe('bidding');
    expect(s.bidSeq).toBe(1);
    expect(s.progress.bid).toEqual({ seq: 1, price: 0, count: 0, leaders: [], deadline: 1000 + BID_MS, mine: {}, outbid: {} });
  });
});

describe('accepting bids', () => {
  it('+50 from 0', () => {
    const s0 = bidding(4, 1000);
    const [A] = bidders(s0);
    const b = bid(s0, A, 'plus50', 2000).progress.bid!;
    expect(b).toMatchObject({ price: 50, count: 1, leaders: [A], deadline: 2000 + BID_MS });
  });

  it('two presses in the same instant both count', () => {
    const s0 = bidding(4, 1000);
    const [A, B] = bidders(s0);
    const b = bid(bid(s0, A, 'plus50', 2000), B, 'plus50', 2000).progress.bid!;
    expect(b).toMatchObject({ price: 100, count: 2, leaders: [B] });
  });

  it('a higher bid outbids the leader', () => {
    const s0 = bidding(4, 1000);
    const [A, B] = bidders(s0);
    const b = bid(bid(s0, A, 'plus50'), B, 'plus100').progress.bid!;
    expect(b).toMatchObject({ price: 150, leaders: [B], outbid: { [A]: true }, mine: { [A]: 50, [B]: 150 } });
  });

  it('the sole leader cannot bid again, +50 or all-in', () => {
    const s0 = bidding(4, 1000);
    const [A] = bidders(s0);
    const s1 = bid(s0, A, 'plus50');
    expect(bid(s1, A, 'plus50')).toBe(s1);
    expect(bid(s1, A, 'allin')).toBe(s1);
  });

  it('rejects a plus bid that reaches beyond the money', () => {
    const s0 = bidding(4, 1000);
    const [A, B] = bidders(s0);
    const s1 = { ...s0, progress: { ...s0.progress, bid: { ...s0.progress.bid!, price: 600, count: 1, leaders: [B] } } };
    expect(bid(s1, A, 'plus500')).toBe(s1);
  });

  it('all-in below the price is rejected, above it takes the lead', () => {
    const s0 = bidding(4, 1000);
    const [A, B] = bidders(s0);
    const s1 = withMoney(s0, { [A]: 200 });
    const s2 = bid(s1, B, 'plus500'); // price 500
    expect(bid(s2, A, 'allin')).toBe(s2);
    const s3 = bid(bid(s0, A, 'plus100'), B, 'allin');
    expect(s3.progress.bid).toMatchObject({ price: 1000, leaders: [B] });
  });

  it('全押跟價 puts everyone with the same money on the tie list', () => {
    const s0 = bidding(5, 1000);
    const [A, B, C] = bidders(s0);
    const s1 = bid(s0, A, 'allin', 1000);
    const s2 = bid(s1, B, 'allin', 5000);
    expect(s2.progress.bid).toMatchObject({ price: 1000, count: 2, leaders: [A, B], deadline: 5000 + BID_MS });
    expect(bid(s2, C, 'allin', 6000).progress.bid!.leaders).toEqual([A, B, C]);
  });

  it('a tie-list member cannot all-in again', () => {
    const s0 = bidding(5, 1000);
    const [A, B] = bidders(s0);
    const s2 = bid(bid(s0, A, 'allin'), B, 'allin');
    expect(bid(s2, A, 'allin')).toBe(s2);
  });

  it('a tie-list member with more money can raise', () => {
    const s0 = bidding(5, 1000);
    const [A, B, C] = bidders(s0);
    const s1 = withMoney(s0, { [A]: 1500 });
    const s2 = bid(bid(bid(s1, C, 'plus500'), A, 'plus500'), B, 'allin');
    expect(s2.progress.bid).toMatchObject({ price: 1000, leaders: [A, B] });
    const s3 = bid(s2, A, 'plus50');
    expect(s3.progress.bid).toMatchObject({ price: 1050, leaders: [A], outbid: { [B]: true } });
  });
});

describe('rejecting bids', () => {
  it('the owner of the stage gift', () => {
    const s0 = bidding(4, 1000);
    const owner = Object.keys(s0.players).find((id) => !bidders(s0).includes(id))!;
    expect(bid(s0, owner, 'plus50')).toBe(s0);
  });

  it('a player who already won', () => {
    const s0 = bidding(4, 1000);
    const [A] = bidders(s0);
    const s1 = { ...s0, progress: { ...s0.progress, won: { [A]: { giftNo: 9, price: 1, byDraw: false } } } };
    expect(bid(s1, A, 'plus50')).toBe(s1);
  });

  it('one ms after the deadline, but not at the deadline', () => {
    const s0 = bidding(4, 1000);
    const [A, B] = bidders(s0);
    expect(bid(s0, A, 'plus50', BID_MS + 1)).toBe(s0);
    expect(bid(s0, B, 'plus50', BID_MS).progress.bid!.count).toBe(1);
  });

  it('the previous seq after back and next restart the bidding', () => {
    const s0 = bidding(4, 1000);
    const [A] = bidders(s0);
    const s1 = next(back(s0));
    expect(s1.progress.bid!.seq).toBe(2);
    expect(bid(s1, A, 'plus50', 0, 1)).toBe(s1);
    expect(bid(s1, A, 'plus50', 0, 2).progress.bid!.count).toBe(1);
  });

  it('a bid outside bidding', () => {
    const s0 = toGiftUp(started(4, 1000));
    const [A] = bidders(s0);
    expect(bid(s0, A, 'plus50', 0, 1)).toBe(s0);
    const sold = { ...bidding(4, 1000) };
    const s1 = { ...sold, progress: { ...sold.progress, phase: 'sold' as const, bid: null } };
    expect(bid(s1, A, 'plus50', 0, 1)).toBe(s1);
  });
});

describe('someoneCanStillBid', () => {
  it('is true before any bid', () => {
    expect(someoneCanStillBid(bidding(4, 1000))).toBe(true);
  });

  it('is false when a sole leader holds a price nobody else can reach', () => {
    const s0 = bidding(3, 1000);
    const [A, B] = bidders(s0);
    const owner = Object.keys(s0.players).find((id) => id !== A && id !== B)!;
    const s1 = withMoney({ ...s0, progress: { ...s0.progress, won: { [owner]: { giftNo: 9, price: 1, byDraw: false } } } }, { [B]: 600 });
    expect(someoneCanStillBid(bid(s1, A, 'allin'))).toBe(false);
  });

  it('ignores ownership: owner could follow an all-in, so still true', () => {
    const s0 = bidding(3, 1000);
    const [P, X] = bidders(s0);
    const s1 = { ...s0, progress: { ...s0.progress, won: { [X]: { giftNo: 9, price: 1, byDraw: false } } } };
    expect(someoneCanStillBid(bid(s1, P, 'allin'))).toBe(true);
  });
});
