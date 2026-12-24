import type { GameState, GiftNo, PlayerId, Progress } from './types';

export function stageGift(p: Progress): GiftNo | null {
  return p.queue[p.pos] ?? null;
}

export function ownerOf(s: GameState, giftNo: GiftNo): PlayerId | null {
  return Object.keys(s.giftNo).find((id) => s.giftNo[id] === giftNo) ?? null;
}

// Joined, has not won a gift, has money, and the gift is not their own.
export function canBid(s: GameState, id: PlayerId, giftNo: GiftNo): boolean {
  return id in s.players
    && !(id in s.progress.won)
    && (s.progress.money[id] ?? 0) > 0
    && ownerOf(s, giftNo) !== id;
}

export function afterLot(s: GameState): 'nextLot' | 'reauction' | 'results' {
  const { queue, pos, round, passed } = s.progress;
  const rest = queue.slice(pos + 1);
  const unsettled = round === 1 ? [...rest, ...passed] : rest;
  const anyone = Object.keys(s.players).some((id) => unsettled.some((g) => canBid(s, id, g)));
  if (!anyone) return 'results';
  if (rest.length > 0) return 'nextLot';
  if (round === 1 && passed.length > 0) return 'reauction';
  return 'results';
}
