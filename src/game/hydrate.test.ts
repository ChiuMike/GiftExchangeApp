import { describe, it, expect } from 'vitest';
import { emptyProgress, hydrateProgress, hydratePublic, hydratePrivate } from './hydrate';
import { rtdbRoundTrip } from './testing';
import type { Progress } from './types';

const round = (p: Progress) => hydrateProgress(rtdbRoundTrip(p));

describe('hydrateProgress', () => {
  it('round-trips the empty lobby progress', () => {
    expect(round(emptyProgress())).toEqual(emptyProgress());
  });
  it('round-trips a bidding progress with empty leaders, mine and outbid', () => {
    const p: Progress = {
      ...emptyProgress(), phase: 'bidding', banked: true, money: { p1: 1000, p2: 1000 }, queue: [3, 1, 2], pos: 0,
      bid: { seq: 1, price: 0, count: 0, leaders: [], deadline: 1700000015000, mine: {}, outbid: {} },
    };
    expect(round(p)).toEqual(p);
  });
  it('round-trips a sold progress', () => {
    const p: Progress = {
      ...emptyProgress(), phase: 'sold', banked: true, money: { p1: 500, p2: 1000 },
      won: { p1: { giftNo: 3, price: 500, byDraw: false } }, queue: [3, 1, 2], pos: 0, passed: [1],
      result: { kind: 'sold', winner: 'p1', price: 500, tied: ['p1', 'p2'] },
    };
    expect(round(p)).toEqual(p);
  });
  it('round-trips a results progress with empty passed and unsold', () => {
    const p: Progress = { ...emptyProgress(), phase: 'results', banked: true, money: { p1: 0 }, queue: [1, 2], pos: 1 };
    expect(round(p)).toEqual(p);
  });
  it('turns a Phase 1 room into the empty progress', () => {
    expect(hydrateProgress({ phase: 'started' })).toEqual(emptyProgress());
  });
});

describe('hydratePublic / hydratePrivate', () => {
  it('reads a room written without the next label, or with an unknown one, as no label', () => {
    expect(hydratePublic({ phase: 'sold' }).next).toBeNull();
    expect(hydratePublic({ phase: 'sold', next: '下一步' }).next).toBeNull();
    expect(hydratePublic({ phase: 'sold', next: '看結果' }).next).toBe('看結果');
  });

  it('restores empty players and a null joinError', () => {
    expect(hydratePublic({ code: 'K7PQ', phase: 'lobby', joinOpen: true })).toEqual({
      code: 'K7PQ', phase: 'lobby', players: {}, joinOpen: true,
      amount: 1000, banked: false, giftCount: 0, lot: null, bid: null, result: null, holders: {}, next: null, reveal: null,
    });
    expect(hydratePrivate({ status: 'none' })).toEqual({
      status: 'none', joinError: null, money: 0, giftNo: null, bidStatus: 'none', myBid: null, drawLost: false,
    });
  });
});
