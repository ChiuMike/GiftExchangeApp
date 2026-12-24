import type { BidKind, Intent } from './types';

const str = (v: unknown): v is string => typeof v === 'string';
const nonEmpty = (v: unknown): v is string => typeof v === 'string' && v !== '';
const PLAYER_ID = /^[A-Za-z0-9-]{8,64}$/;
const BID_KINDS: readonly unknown[] = ['plus50', 'plus100', 'plus500', 'allin'] satisfies BidKind[];
// All digits is refused so a player id can never collide with an integer-keyed (array-like) RTDB key.
const validId = (v: unknown): v is string => typeof v === 'string' && PLAYER_ID.test(v) && !/^\d+$/.test(v);

// Keeps only recognised fields; anything malformed becomes null.
// nickname/avatar may be empty: the reducer answers those with a joinError instead of silence.
export function parseIntent(raw: unknown): Intent | null {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (r['type'] === 'join' && validId(r['playerId']) && str(r['nickname']) && str(r['avatar']) && nonEmpty(r['attempt'])) {
    return { type: 'join', playerId: r['playerId'], nickname: r['nickname'], avatar: r['avatar'], attempt: r['attempt'] };
  }
  if (
    r['type'] === 'bid' && validId(r['playerId']) && BID_KINDS.includes(r['kind']) &&
    Number.isInteger(r['seq']) && Number.isInteger(r['at'])
  ) {
    return { type: 'bid', playerId: r['playerId'], kind: r['kind'] as BidKind, seq: r['seq'] as number, at: r['at'] as number };
  }
  return null;
}
