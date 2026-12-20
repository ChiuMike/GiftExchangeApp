import type { Intent } from './types';

const str = (v: unknown): v is string => typeof v === 'string';
const nonEmpty = (v: unknown): v is string => typeof v === 'string' && v !== '';

// Keeps only recognised fields; anything malformed becomes null.
// nickname/avatar may be empty: the reducer answers those with a joinError instead of silence.
export function parseIntent(raw: unknown): Intent | null {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (r['type'] === 'join' && nonEmpty(r['playerId']) && str(r['nickname']) && str(r['avatar']) && nonEmpty(r['attempt'])) {
    return { type: 'join', playerId: r['playerId'], nickname: r['nickname'], avatar: r['avatar'], attempt: r['attempt'] };
  }
  return null;
}
