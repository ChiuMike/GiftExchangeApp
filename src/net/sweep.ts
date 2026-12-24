import { endAt, get, orderByValue, query, ref, update, type Database } from 'firebase/database';
import { ACTIVITY_ROOT, P } from './paths';
import { watchServerOffset } from './serverTime';

// Spec §9 房間清理: a room with no activity (no host game-state write) for more than a day is deleted
// when someone creates a room.
export const STALE_AFTER_MS = 24 * 60 * 60 * 1000;

// The server's clock: activity is stamped with server time, so a computer whose clock is a day off
// must not decide which rooms are stale by its own.
export function serverNow(db: Database): Promise<number> {
  let stop: (() => void) | undefined;
  const now = new Promise<number>((resolve, reject) => {
    stop = watchServerOffset(db, (offset) => resolve(Date.now() + offset), reject);
  });
  const done = () => stop?.();
  now.then(done, done);
  return now;
}

// Deletes every room whose activity is older than STALE_AFTER_MS before `now`, with its activity entry,
// in one update, and returns their codes. Rooms with no activity entry (made before it existed) stay.
export async function sweepStaleRooms(db: Database, now: number): Promise<string[]> {
  const snap = await get(query(ref(db, ACTIVITY_ROOT), orderByValue(), endAt(now - STALE_AFTER_MS)));
  const codes: string[] = [];
  snap.forEach((child) => {
    if (child.key !== null) codes.push(child.key);
  });
  if (codes.length === 0) return codes;
  const updates: Record<string, null> = {};
  for (const code of codes) {
    updates[P.room(code)] = null;
    updates[P.activity(code)] = null;
  }
  await update(ref(db), updates);
  return codes;
}
