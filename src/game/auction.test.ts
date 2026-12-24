import { describe, it, expect } from 'vitest';
import { afterLot, canBid, ownerOf, stageGift } from './auction';
import { started, pid } from './testing';
import type { GameState, Progress } from './types';

const withProgress = (s: GameState, p: Partial<Progress>): GameState => ({ ...s, progress: { ...s.progress, ...p } });

// Players 1..n hold gift numbers 1..n.
const fixed = (n: number): GameState => {
  const s = started(n);
  const giftNo: Record<string, number> = {};
  for (let i = 1; i <= n; i++) giftNo[pid(i)] = i;
  return { ...s, giftNo };
};

describe('stageGift / ownerOf / canBid', () => {
  it('reads the gift on stage from the queue', () => {
    const s = withProgress(fixed(3), { queue: [3, 1, 2], pos: 1 });
    expect(stageGift(s.progress)).toBe(1);
    expect(stageGift(withProgress(s, { pos: -1 }).progress)).toBeNull();
    expect(stageGift(withProgress(s, { pos: 3 }).progress)).toBeNull();
  });

  it('finds the owner of a gift', () => {
    const s = fixed(3);
    expect(ownerOf(s, 2)).toBe(pid(2));
    expect(ownerOf(s, 9)).toBeNull();
  });

  it('lets a joined player with money, without a gift, who is not the owner bid', () => {
    const s = fixed(3);
    expect(canBid(s, pid(1), 2)).toBe(true);
    expect(canBid(s, pid(2), 2)).toBe(false); // owner
    expect(canBid(s, 'player-99', 2)).toBe(false); // not joined
    const won = withProgress(s, { won: { [pid(1)]: { giftNo: 3, price: 10, byDraw: false } } });
    expect(canBid(won, pid(1), 2)).toBe(false);
    const broke = withProgress(s, { money: { ...s.progress.money, [pid(1)]: 0 } });
    expect(canBid(broke, pid(1), 2)).toBe(false);
  });
});

describe('afterLot', () => {
  it('goes to the next lot mid-round', () => {
    expect(afterLot(withProgress(fixed(4), { phase: 'sold', queue: [1, 2, 3, 4], pos: 1 }))).toBe('nextLot');
  });
  it('reauctions at the end of round 1 with passed gifts', () => {
    const s = withProgress(fixed(4), { phase: 'passed', queue: [1, 2, 3, 4], pos: 3, passed: [4] });
    expect(afterLot(s)).toBe('reauction');
  });
  it('shows results at the end of round 1 with nothing passed', () => {
    expect(afterLot(withProgress(fixed(4), { phase: 'sold', queue: [1, 2, 3, 4], pos: 3 }))).toBe('results');
  });
  it('shows results at the end of round 2', () => {
    const s = withProgress(fixed(4), { phase: 'passed', round: 2, queue: [4, 2], pos: 1, passed: [4, 2], unsold: [4, 2] });
    expect(afterLot(s)).toBe('results');
  });
  it('ends early when the only gift left is the last bidder\'s own', () => {
    const base = fixed(3);
    const s = withProgress(base, {
      phase: 'sold', queue: [1, 2, 3], pos: 1,
      won: { [pid(1)]: { giftNo: 2, price: 100, byDraw: false }, [pid(2)]: { giftNo: 1, price: 100, byDraw: false } },
    });
    // gift 3 is left; only player 3 has no gift and it is theirs
    expect(afterLot(s)).toBe('results');
  });
  it('carries on when two players are left and each brought one of the two gifts left', () => {
    const s = withProgress(fixed(4), {
      phase: 'sold', queue: [1, 2, 3, 4], pos: 1,
      won: { [pid(1)]: { giftNo: 2, price: 100, byDraw: false }, [pid(2)]: { giftNo: 1, price: 100, byDraw: false } },
    });
    expect(afterLot(s)).toBe('nextLot');
  });
});
