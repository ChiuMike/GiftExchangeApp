import { afterLot } from './auction';
import { shuffle } from './rng';
import type { GameState, GiftNo, PlayerId } from './types';

const push = (s: GameState): GameState => ({ ...s, history: [...s.history, s.progress] });

// Players who hold a number keep it; the rest take the lowest free numbers in the order they joined.
// With nobody numbered yet, the numbers 1..N are dealt out in a shuffled order.
export function assignNumbers(s: GameState, seed: number): GameState {
  const byJoin = Object.values(s.players).sort((a, b) => a.order - b.order).map((p) => p.id);
  const without = byJoin.filter((id) => !(id in s.giftNo));
  if (without.length === 0) return s;
  const giftNo: Record<PlayerId, GiftNo> = { ...s.giftNo };
  if (without.length === byJoin.length) {
    shuffle(byJoin, seed).forEach((id, i) => { giftNo[id] = i + 1; });
  } else {
    const used = new Set<GiftNo>(Object.values(giftNo));
    let n = 1;
    for (const id of without) {
      while (used.has(n)) n++;
      giftNo[id] = n;
      used.add(n);
    }
  }
  return { ...s, giftNo, order: null };
}

export function nextNumbers(s: GameState): GameState {
  return { ...push(s), progress: { ...s.progress, phase: 'auctionStart' } };
}

export function nextAuctionStart(s: GameState, seed: number): GameState {
  const order = s.order ?? shuffle(Object.values(s.giftNo), seed);
  return {
    ...push(s),
    order,
    progress: { ...s.progress, phase: 'giftUp', round: 1, queue: order, pos: 0, result: null },
  };
}

export function nextAfterLot(s: GameState): GameState {
  const { pos, passed } = s.progress;
  switch (afterLot(s)) {
    case 'nextLot':
      return { ...push(s), progress: { ...s.progress, phase: 'giftUp', pos: pos + 1, result: null } };
    case 'reauction':
      return { ...push(s), progress: { ...s.progress, phase: 'giftUp', round: 2, queue: passed, pos: 0, result: null } };
    case 'results':
      return { ...push(s), progress: { ...s.progress, phase: 'results' } };
  }
}
