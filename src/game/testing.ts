// What RTDB gives back for a written value: undefined, null, {} and [] are gone, recursively.
export function rtdbRoundTrip<T>(v: T): unknown {
  const walk = (x: unknown): unknown => {
    if (Array.isArray(x)) {
      const a = x.map(walk).filter((y) => y !== undefined);
      return a.length === 0 ? undefined : a;
    }
    if (x !== null && typeof x === 'object') {
      const o: Record<string, unknown> = {};
      for (const [k, y] of Object.entries(x)) {
        const w = walk(y);
        if (w !== undefined) o[k] = w;
      }
      return Object.keys(o).length === 0 ? undefined : o;
    }
    return x === null ? undefined : x;
  };
  return walk(v);
}

// ---- reducer test helpers ----
import { createInitialState, reduce } from './reducer';
import type { Amount, BidKind, GameState, HostEvent } from './types';

export const host = (s: GameState, event: HostEvent): GameState => reduce(s, { from: 'host', event });
export const next = (s: GameState, seed = 1): GameState => host(s, { type: 'next', seed, now: 0 });
export const back = (s: GameState): GameState => host(s, { type: 'back' });
export const pid = (i: number): string => `player-${String(i).padStart(2, '0')}`;

export function join(s: GameState, i: number): GameState {
  return reduce(s, {
    from: 'player',
    intent: { type: 'join', playerId: pid(i), nickname: `玩家${i}`, avatar: `a${String(i).padStart(2, '0')}`, attempt: `t${i}` },
  });
}

// n players joined, banked, and moved on to the numbers page.
export function started(n: number, amount?: Amount): GameState {
  let s = createInitialState('K7PQ');
  for (let i = 1; i <= n; i++) s = join(s, i);
  if (amount !== undefined) s = host(s, { type: 'setAmount', amount });
  return next(host(s, { type: 'bank' }));
}

// numbers -> auctionStart -> giftUp (first lot of round 1 on stage).
export const toGiftUp = (s: GameState, seed = 1): GameState => next(next(s, seed), seed);

// n players, first lot on stage and bidding open (clock at 0, deadline BID_MS).
export function bidding(n: number, amount?: Amount): GameState {
  return next(toGiftUp(started(n, amount)));
}

// Players who may bid on the stage gift (everyone but its owner), in join order.
export function bidders(s: GameState): string[] {
  const gift = s.progress.queue[s.progress.pos];
  return Object.keys(s.players).filter((id) => s.giftNo[id] !== gift);
}

export const bid = (s: GameState, id: string, kind: BidKind, at = 0, seq = s.progress.bid?.seq ?? 0): GameState =>
  reduce(s, { from: 'player', intent: { type: 'bid', playerId: id, kind, seq, at } });
