import type { Intent } from './types';

const str = (v: unknown): v is string => typeof v === 'string' && v !== '';

// Keeps only recognised fields; anything malformed becomes null.
export function parseIntent(raw: unknown): Intent | null {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (r['type'] === 'join' && str(r['playerId']) && str(r['nickname']) && str(r['avatar']) && str(r['attempt'])) {
    return { type: 'join', playerId: r['playerId'], nickname: r['nickname'], avatar: r['avatar'], attempt: r['attempt'] };
  }
  return null;
}
