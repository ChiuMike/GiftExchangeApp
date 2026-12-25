import { get, ref, remove, runTransaction, serverTimestamp, update, type Database } from 'firebase/database';
import { createInitialState } from '../game/reducer';
import { generateRoomCode } from '../game/roomCode';
import { privateIds, toPrivate, toPublic } from '../game/projections';
import type { GameState } from '../game/types';
import { newId } from '../session/newId';
import { normalizeMeta } from './hooks';
import { P } from './paths';
import { hydrateState, stripUndefined } from './rtdb';

export interface RoomMeta { createdAt: number; hostKey: string; hostSession: string | null } // a missing hostSession reads back as null

const MAX_ATTEMPTS = 10;

export async function createRoom(
  db: Database,
  gen: () => string = generateRoomCode,
  persist: typeof persistDiff = persistDiff, // a test passes one that fails
): Promise<{ code: string; hostKey: string }> {
  for (let i = 0; i < MAX_ATTEMPTS; i++) {
    const code = gen();
    const hostKey = newId();
    const res = await runTransaction(ref(db, P.meta(code)), (cur) =>
      cur === null ? { createdAt: Date.now(), hostKey, hostSession: null } : undefined,
    );
    if (res.committed) {
      try {
        await persist(db, null, createInitialState(code), { writer: null }); // no lease yet
      } catch (e) {
        // a meta with no state is a room nobody can use and the sweep (no activity) never deletes
        await remove(ref(db, P.meta(code))).catch((r: unknown) => console.error('could not remove the unused room', r));
        throw e;
      }
      return { code, hostKey };
    }
  }
  throw new Error('could not allocate a room code');
}

export async function loadRoom(
  db: Database,
  code: string,
): Promise<{ state: GameState; meta: RoomMeta } | null> {
  const [metaSnap, fullSnap, histSnap] = await Promise.all([
    get(ref(db, P.meta(code))),
    get(ref(db, P.full(code))),
    get(ref(db, P.history(code))),
  ]);
  const meta = normalizeMeta(metaSnap.val());
  if (meta.status !== 'ready' || !fullSnap.exists()) return null;
  return { state: hydrateState(fullSnap.val(), histSnap.val()), meta: meta.data };
}

export interface PersistOptions {
  // The host lease session making the write (meta/hostSession); null only before any lease (createRoom).
  writer: string | null;
  deletePaths?: string[];
}

// One multi-path update: full (no history), public, changed private records, history index diff, deletePaths,
// and activity/{code} stamped with the server time (the room's last activity, which the sweep reads).
// The write fence: `full` always goes in, carrying `writer`, and database.rules.json rejects a `full`
// whose writer is not the current meta/hostSession. A window that has lost the lease (say, an update it
// queued offline flushing after a takeover) so gets its whole update rejected. loadRoom drops the field.
export async function persistDiff(
  db: Database,
  prev: GameState | null,
  next: GameState,
  { writer, deletePaths = [] }: PersistOptions,
): Promise<void> {
  const code = next.code;
  const updates: Record<string, unknown> = {};
  const { history, ...rest } = next;
  updates[P.full(code)] = writer === null ? stripUndefined(rest) : { ...stripUndefined(rest), writer };
  updates[P.pub(code)] = stripUndefined(toPublic(next));
  updates[P.activity(code)] = serverTimestamp();

  const ids = new Set([...privateIds(next), ...(prev ? privateIds(prev) : [])]);
  for (const id of ids) {
    const now = stripUndefined(toPrivate(next, id));
    if (prev && JSON.stringify(stripUndefined(toPrivate(prev, id))) === JSON.stringify(now)) continue;
    updates[P.priv(code, id)] = now;
  }

  const prevHistory = prev?.history ?? [];
  history.forEach((h, i) => {
    if (JSON.stringify(prevHistory[i]) !== JSON.stringify(h)) updates[`${P.history(code)}/${i}`] = stripUndefined(h);
  });
  for (let i = history.length; i < prevHistory.length; i++) updates[`${P.history(code)}/${i}`] = null;

  for (const path of deletePaths) updates[path] = null;
  await update(ref(db), updates);
}

// 結束派對: the room and its activity go in one update. Phones then read the
// room as missing; database.rules.json refuses any later write under the code except a new createRoom.
export async function deleteRoom(db: Database, code: string): Promise<void> {
  await update(ref(db), { [P.room(code)]: null, [P.activity(code)]: null });
}
