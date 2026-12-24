import type { PrivateState, PublicState } from './projections';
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

export function hydratePublic(raw: unknown): PublicState {
  const r = isObj(raw) ? raw : {};
  return {
    code: String(r.code ?? ''),
    phase: phaseOf(r.phase),
    players: rec(r.players),
    joinOpen: r.joinOpen === true,
  };
}

export function hydratePrivate(raw: unknown): PrivateState {
  const r = isObj(raw) ? raw : {};
  return {
    status: r.status === 'joined' || r.status === 'kicked' ? r.status : 'none',
    joinError: isObj(r.joinError) ? (r.joinError as unknown as PrivateState['joinError']) : null,
  };
}
