import { describe, it, expect } from 'vitest';
import { started, toGiftUp, next, back, host, join, pid } from './testing';
import { stageGift } from './auction';
import type { GameState } from './types';

const sorted = (xs: number[]) => [...xs].sort((a, b) => a - b);
const nos = (s: GameState) => Object.values(s.giftNo);

describe('numbers', () => {
  it('hands out a permutation of 1..N', () => {
    expect(sorted(nos(started(5)))).toEqual([1, 2, 3, 4, 5]);
    expect(started(5).progress.phase).toBe('numbers');
  });

  it('keeps each number when the host goes back and starts again with another seed', () => {
    const s = started(5);
    const again = next(back(s), 999);
    expect(again.giftNo).toEqual(s.giftNo);
  });

  it('gives a late joiner the next free number and keeps the rest', () => {
    const s = started(5);
    const t = next(join(back(s), 6), 7);
    expect(t.giftNo).toEqual({ ...s.giftNo, [pid(6)]: 6 });
  });

  it('gives a new player the number a kicked player left', () => {
    const s = started(5);
    const holder2 = Object.keys(s.giftNo).find((id) => s.giftNo[id] === 2)!;
    let t = host(back(s), { type: 'kick', playerId: holder2 });
    t = next(join(t, 6), 7);
    expect(t.giftNo[pid(6)]).toBe(2);
  });

  it('skips a kicked number when nobody new joins', () => {
    const s = started(5);
    const holder2 = Object.keys(s.giftNo).find((id) => s.giftNo[id] === 2)!;
    const t = next(host(back(s), { type: 'kick', playerId: holder2 }), 7);
    expect(sorted(nos(t))).toEqual([1, 3, 4, 5]);
  });

  it('clears the order when a new number is assigned', () => {
    const g = toGiftUp(started(5));
    expect(g.order).not.toBeNull();
    const lobby = back(back(back(g)));
    expect(lobby.progress.phase).toBe('lobby');
    expect(next(join(lobby, 6), 3).order).toBeNull();
  });
});

describe('auction order', () => {
  it('draws round 1 from every number and starts on lot 1', () => {
    const g = toGiftUp(started(5));
    expect(g.progress.phase).toBe('giftUp');
    expect(g.progress.round).toBe(1);
    expect(g.progress.pos).toBe(0);
    expect(sorted(g.progress.queue)).toEqual([1, 2, 3, 4, 5]);
    expect(g.progress.queue).toEqual(g.order);
  });

  it('keeps the order when the host goes back and draws again with another seed', () => {
    const g = toGiftUp(started(5), 1);
    const again = next(back(g), 555);
    expect(stageGift(again.progress)).toBe(stageGift(g.progress));
    expect(again.progress.queue).toEqual(g.progress.queue);
  });

  it('redraws after a kick, from exactly the current numbers', () => {
    const g = toGiftUp(started(5));
    const lobby = back(back(back(g)));
    const victim = Object.keys(g.giftNo)[0];
    const kicked = host(lobby, { type: 'kick', playerId: victim });
    expect(kicked.order).toBeNull();
    const t = toGiftUp(next(kicked, 9), 9);
    expect(sorted(t.progress.queue)).toEqual(sorted(nos(kicked)));
  });
});

describe('walking the lots', () => {
  const sold = (s: GameState, pos: number, extra: Partial<GameState['progress']> = {}): GameState =>
    ({ ...s, progress: { ...s.progress, phase: 'sold', pos, result: { kind: 'sold', winner: pid(1), price: 1, tied: [] }, ...extra } });

  it('moves to the next lot and clears the result', () => {
    const g = toGiftUp(started(4));
    const t = next(sold(g, 0));
    expect(t.progress).toMatchObject({ phase: 'giftUp', pos: 1, result: null });
    expect(t.history.length).toBe(g.history.length + 1);
  });

  it('reauctions the passed gifts as round 2', () => {
    const g = toGiftUp(started(4));
    const t = next({ ...sold(g, 3, { passed: [3, 1] }), progress: { ...sold(g, 3, { passed: [3, 1] }).progress, phase: 'passed', result: { kind: 'passed' } } });
    expect(t.progress).toMatchObject({ phase: 'giftUp', round: 2, queue: [3, 1], pos: 0 });
  });

  it('goes to the results at the end, and next there does nothing', () => {
    const g = toGiftUp(started(4));
    const r = next(sold(g, 3));
    expect(r.progress.phase).toBe('results');
    expect(next(r)).toBe(r);
  });
});
