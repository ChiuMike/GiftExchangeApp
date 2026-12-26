import type {
  BidStatus, PrivateState, PublicBid, PublicLot, PublicResult, PublicState, ResultCard, Reveal,
} from './projections';
import type { NextLabel } from './nav';
import type { Bidding, LotResult, Phase, Progress } from './types';

const PHASES: readonly Phase[] = ['lobby', 'numbers', 'auctionStart', 'giftUp', 'bidding', 'sold', 'passed', 'results'];
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
// RTDB hands an array back as an array, or as an object with integer keys when it has holes.
const list = <T>(v: unknown): T[] => {
  if (Array.isArray(v)) return v as T[];
  if (isObj(v)) return Object.entries(v).sort(([a], [b]) => Number(a) - Number(b)).map(([, x]) => x as T);
  return [];
};
const rec = <T>(v: unknown): Record<string, T> => (isObj(v) ? (v as Record<string, T>) : {});
// A Phase 1 room says 'started'; it is not a Phase 2 phase, so it reads as a fresh lobby.
const phaseOf = (v: unknown): Phase => (PHASES.includes(v as Phase) ? (v as Phase) : 'lobby');

export function emptyProgress(): Progress {
  return {
    phase: 'lobby', banked: false, money: {}, won: {}, round: 1, queue: [], pos: -1,
    passed: [], unsold: [], bid: null, result: null,
  };
}

function hydrateBidding(raw: unknown): Bidding | null {
  if (!isObj(raw)) return null;
  return {
    seq: Number(raw.seq ?? 0), price: Number(raw.price ?? 0), count: Number(raw.count ?? 0),
    leaders: list<string>(raw.leaders), deadline: Number(raw.deadline ?? 0),
    mine: rec<number>(raw.mine), outbid: rec<true>(raw.outbid),
  };
}

function hydrateResult(raw: unknown): LotResult | null {
  if (!isObj(raw)) return null;
  if (raw.kind === 'sold') {
    return { kind: 'sold', winner: String(raw.winner), price: Number(raw.price), tied: list<string>(raw.tied) };
  }
  return raw.kind === 'passed' ? { kind: 'passed' } : null;
}

export function hydrateProgress(raw: unknown): Progress {
  if (!isObj(raw)) return emptyProgress();
  return {
    phase: phaseOf(raw.phase),
    banked: raw.banked === true,
    money: rec<number>(raw.money),
    won: rec(raw.won),
    round: raw.round === 2 ? 2 : 1,
    queue: list<number>(raw.queue),
    pos: typeof raw.pos === 'number' ? raw.pos : -1,
    passed: list<number>(raw.passed),
    unsold: list<number>(raw.unsold),
    bid: hydrateBidding(raw.bid),
    result: hydrateResult(raw.result),
  };
}

function hydrateLot(raw: unknown): PublicLot | null {
  if (!isObj(raw)) return null;
  return { giftNo: Number(raw.giftNo), round: raw.round === 2 ? 2 : 1, n: Number(raw.n ?? 0), total: Number(raw.total ?? 0) };
}

function hydratePublicBid(raw: unknown): PublicBid | null {
  if (!isObj(raw)) return null;
  return {
    seq: Number(raw.seq ?? 0), price: Number(raw.price ?? 0), count: Number(raw.count ?? 0),
    deadline: Number(raw.deadline ?? 0), tiedCount: Number(raw.tiedCount ?? 0), open: raw.open === true,
  };
}

function hydratePublicResult(raw: unknown): PublicResult | null {
  if (!isObj(raw)) return null;
  if (raw.kind === 'sold') {
    return { kind: 'sold', winner: String(raw.winner), price: Number(raw.price ?? 0), tiedCount: Number(raw.tiedCount ?? 0) };
  }
  return raw.kind === 'passed' ? { kind: 'passed' } : null;
}

function hydrateCard(raw: unknown): ResultCard {
  const r = isObj(raw) ? raw : {};
  const g = r.got;
  return {
    playerId: String(r.playerId ?? ''),
    got: isObj(g)
      ? { giftNo: Number(g.giftNo), owner: String(g.owner), price: Number(g.price ?? 0), byDraw: g.byDraw === true }
      : null,
  };
}

function hydrateReveal(raw: unknown): Reveal | null {
  if (!isObj(raw)) return null;
  return {
    cards: list<unknown>(raw.cards).map(hydrateCard),
    unsold: list<unknown>(raw.unsold).map((u) => {
      const r = isObj(u) ? u : {};
      return { giftNo: Number(r.giftNo), owner: String(r.owner ?? '') };
    }),
  };
}

const NEXT_LABELS: readonly NextLabel[] = ['下一件', '流標重拍', '看結果'];

export function hydratePublic(raw: unknown): PublicState {
  const r = isObj(raw) ? raw : {};
  return {
    code: String(r.code ?? ''),
    phase: phaseOf(r.phase),
    players: rec(r.players),
    joinOpen: r.joinOpen === true,
    amount: r.amount === 500 || r.amount === 2000 ? r.amount : 1000,
    banked: r.banked === true,
    giftCount: Number(r.giftCount ?? 0),
    lot: hydrateLot(r.lot),
    bid: hydratePublicBid(r.bid),
    result: hydratePublicResult(r.result),
    holders: rec<number>(r.holders),
    next: NEXT_LABELS.includes(r.next as NextLabel) ? (r.next as NextLabel) : null,
    reveal: hydrateReveal(r.reveal),
  };
}

const BID_STATUSES: readonly BidStatus[] = ['none', 'top', 'tied', 'outbid'];

export function hydratePrivate(raw: unknown): PrivateState {
  const r = isObj(raw) ? raw : {};
  return {
    status: r.status === 'joined' || r.status === 'kicked' ? r.status : 'none',
    joinError: isObj(r.joinError) ? (r.joinError as unknown as PrivateState['joinError']) : null,
    money: Number(r.money ?? 0),
    giftNo: typeof r.giftNo === 'number' ? r.giftNo : null,
    bidStatus: BID_STATUSES.includes(r.bidStatus as BidStatus) ? (r.bidStatus as BidStatus) : 'none',
    myBid: typeof r.myBid === 'number' ? r.myBid : null,
    drawLost: r.drawLost === true,
  };
}
