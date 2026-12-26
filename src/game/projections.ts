import { ownerOf, someoneCanStillBid, stageGift } from './auction';
import { nextLabel, type NextLabel } from './nav';
import type { Amount, GameState, GiftNo, JoinFailure, Phase, Player, PlayerId } from './types';

export interface PublicLot { giftNo: GiftNo; round: 1 | 2; n: number; total: number }   // n is 1-based
export interface PublicBid { seq: number; price: number; count: number; deadline: number; tiedCount: number; open: boolean }
export type PublicResult = { kind: 'sold'; winner: PlayerId; price: number; tiedCount: number } | { kind: 'passed' };
export interface ResultCard { playerId: PlayerId; got: { giftNo: GiftNo; owner: PlayerId; price: number; byDraw: boolean } | null }
export interface Reveal { cards: ResultCard[]; unsold: { giftNo: GiftNo; owner: PlayerId }[] }
export interface PublicState {
  code: string; phase: Phase; players: Record<PlayerId, Player>; joinOpen: boolean;
  amount: Amount; banked: boolean; giftCount: number;
  lot: PublicLot | null; bid: PublicBid | null; result: PublicResult | null;
  holders: Record<PlayerId, GiftNo>;      // who has won which gift so far
  next: NextLabel | null;                 // the host's ›, only once a lot is over
  reveal: Reveal | null;                  // only in 'results'
}
export type PlayerStatus = 'none' | 'joined' | 'kicked';
export type BidStatus = 'none' | 'top' | 'tied' | 'outbid';
export interface PrivateState {
  status: PlayerStatus; joinError: JoinFailure | null;
  money: number; giftNo: GiftNo | null;
  bidStatus: BidStatus; myBid: number | null;
  drawLost: boolean;                      // was in the tie list of the sale on screen and did not win
}

const ON_STAGE: readonly Phase[] = ['giftUp', 'bidding', 'sold', 'passed'];
const byOrder = (s: GameState): Player[] => Object.values(s.players).sort((a, b) => a.order - b.order);
// A tie list of one is not a tie.
const tiedCount = (leaders: PlayerId[]): number => (leaders.length >= 2 ? leaders.length : 0);

function publicLot(s: GameState): PublicLot | null {
  const p = s.progress;
  const giftNo = stageGift(p);
  if (giftNo === null || !ON_STAGE.includes(p.phase)) return null;
  return { giftNo, round: p.round, n: p.pos + 1, total: p.queue.length };
}

function publicBid(s: GameState): PublicBid | null {
  const b = s.progress.bid;
  if (!b || s.progress.phase !== 'bidding') return null;
  return {
    seq: b.seq, price: b.price, count: b.count, deadline: b.deadline,
    tiedCount: tiedCount(b.leaders), open: someoneCanStillBid(s),
  };
}

function publicResult(s: GameState): PublicResult | null {
  const r = s.progress.result;
  if (!r || (s.progress.phase !== 'sold' && s.progress.phase !== 'passed')) return null;
  return r.kind === 'sold'
    ? { kind: 'sold', winner: r.winner, price: r.price, tiedCount: tiedCount(r.tied) }
    : { kind: 'passed' };
}

function holders(s: GameState): Record<PlayerId, GiftNo> {
  return Object.fromEntries(Object.entries(s.progress.won).map(([id, w]) => [id, w.giftNo]));
}

function reveal(s: GameState): Reveal | null {
  if (s.progress.phase !== 'results') return null;
  const won = s.progress.won;
  const cards: ResultCard[] = byOrder(s).map((p) => {
    const w = won[p.id];
    const owner = w ? ownerOf(s, w.giftNo) : null;
    return { playerId: p.id, got: w && owner ? { giftNo: w.giftNo, owner, price: w.price, byDraw: w.byDraw } : null };
  });
  const sold = new Set(Object.values(won).map((w) => w.giftNo));
  const unsold = Object.entries(s.giftNo)
    .filter(([, g]) => !sold.has(g))
    .map(([owner, giftNo]) => ({ giftNo, owner }))
    .sort((a, b) => a.giftNo - b.giftNo);
  return { cards, unsold };
}

export function toPublic(s: GameState): PublicState {
  return {
    code: s.code,
    phase: s.progress.phase,
    players: s.players,
    joinOpen: s.progress.phase === 'lobby',
    amount: s.settings.amount,
    banked: s.progress.banked,
    giftCount: Object.keys(s.players).length,
    lot: publicLot(s),
    bid: publicBid(s),
    result: publicResult(s),
    holders: holders(s),
    next: s.progress.phase === 'sold' || s.progress.phase === 'passed' ? nextLabel(s) : null,
    reveal: reveal(s),
  };
}

export function toPrivate(s: GameState, id: PlayerId): PrivateState {
  const status: PlayerStatus = id in s.players ? 'joined' : id in s.kicked ? 'kicked' : 'none';
  const { phase, bid, result } = s.progress;
  const live = phase === 'bidding' ? bid : null;
  let bidStatus: BidStatus = 'none';
  if (live) {
    if (live.leaders.includes(id)) bidStatus = live.leaders.length === 1 ? 'top' : 'tied';
    else if (live.outbid[id]) bidStatus = 'outbid';
  }
  const drawLost = phase === 'sold' && result?.kind === 'sold' && result.tied.length >= 2
    && result.tied.includes(id) && result.winner !== id;
  return {
    status,
    joinError: s.joinErrors[id] ?? null,
    money: s.progress.money[id] ?? 0,
    giftNo: s.giftNo[id] ?? null,
    bidStatus,
    myBid: live?.mine[id] ?? null,
    drawLost,
  };
}

export function privateIds(s: GameState): PlayerId[] {
  return [...new Set([...Object.keys(s.players), ...Object.keys(s.kicked), ...Object.keys(s.joinErrors)])];
}
