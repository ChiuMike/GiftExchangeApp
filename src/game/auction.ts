import { BID_STEP } from './constants';
import type { BidKind, GameState, GiftNo, PlayerId, Progress } from './types';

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

export interface BidSeat { money: number; price: number; count: number; isLeader: boolean; leaderCount: number }

// The amount this press would bid.
export function bidReach(kind: BidKind, seat: BidSeat): number {
  return kind === 'allin' ? seat.money : seat.price + BID_STEP[kind];
}

// Money and leadership only; not ownership, not winners.
export function bidAccepted(kind: BidKind, seat: BidSeat): boolean {
  if (seat.isLeader && seat.leaderCount === 1) return false;
  if (kind !== 'allin') return bidReach(kind, seat) <= seat.money;
  return seat.money > seat.price
    || (seat.money === seat.price && seat.count > 0 && !seat.isLeader); // 全押跟價
}

const BID_KINDS: BidKind[] = ['plus50', 'plus100', 'plus500', 'allin'];

// Public status line: ignores who owns the gift on stage.
export function someoneCanStillBid(s: GameState): boolean {
  const bid = s.progress.bid;
  if (!bid) return false;
  return Object.keys(s.players).some((id) => {
    const money = s.progress.money[id] ?? 0;
    if (id in s.progress.won || money <= 0) return false;
    const seat: BidSeat = {
      money, price: bid.price, count: bid.count,
      isLeader: bid.leaders.includes(id), leaderCount: bid.leaders.length,
    };
    return BID_KINDS.some((k) => bidAccepted(k, seat));
  });
}
