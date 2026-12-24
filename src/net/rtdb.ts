import { DEFAULT_AMOUNT } from '../game/constants';
import { hydrateProgress } from '../game/hydrate';
import type { GameState, Progress } from '../game/types';

// RTDB rejects undefined values; drop them (null is kept).
export function stripUndefined<T>(v: T): T {
  if (Array.isArray(v)) return v.map((x) => stripUndefined(x)) as T;
  if (v !== null && typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) if (x !== undefined) out[k] = stripUndefined(x);
    return out as T;
  }
  return v;
}

// RTDB drops empty objects and returns arrays as objects with numeric keys.
function historyToArray(h: unknown): Progress[] {
  if (h === null || h === undefined) return [];
  const entries = Array.isArray(h)
    ? h
    : Object.entries(h as Record<string, unknown>)
        .sort(([a], [b]) => Number(a) - Number(b))
        .map(([, v]) => v);
  return entries.map(hydrateProgress);
}

// `writer` in full is persistDiff's write fence, not game state.
export function hydrateState(full: unknown, history: unknown): GameState {
  const { writer: _fence, ...f } = full as Partial<GameState> &
    Pick<GameState, 'code' | 'nextOrder'> & { writer?: unknown };
  return {
    ...f,
    players: f.players ?? {},
    kicked: f.kicked ?? {},
    joinErrors: f.joinErrors ?? {},
    settings: f.settings ?? { amount: DEFAULT_AMOUNT },
    giftNo: f.giftNo ?? {},
    order: f.order ? Object.values(f.order) : null,
    bidSeq: f.bidSeq ?? 0,
    progress: hydrateProgress(f.progress),
    history: historyToArray(history),
  };
}
