import { onDisconnect, onValue, ref, remove, set, type Database } from 'firebase/database';
import type { PlayerId } from '../game/types';
import { newId } from '../session/newId';
import { P } from './paths';

// One connection id per call, so two tabs of the same player don't clear each other's mark.
export function trackPresence(db: Database, code: string, playerId: PlayerId): () => void {
  const mark = ref(db, `${P.presence(code)}/${playerId}/${newId()}`);
  let stopped = false;
  const stop = onValue(ref(db, '.info/connected'), (snap) => {
    if (snap.val() !== true) return;
    // Register the server-side cleanup first, then write the mark.
    void onDisconnect(mark)
      .remove()
      .then(() => (stopped ? undefined : set(mark, true)))
      .catch((e: unknown) => console.error('presence write failed', e));
  });
  return () => {
    stopped = true;
    stop();
    void onDisconnect(mark).cancel().catch(() => {});
    void remove(mark).catch(() => {});
  };
}

export function toOnline(val: unknown): Record<PlayerId, true> {
  const online: Record<PlayerId, true> = {};
  if (val && typeof val === 'object') {
    for (const [id, conns] of Object.entries(val)) {
      if (conns && typeof conns === 'object' && Object.keys(conns).length > 0) online[id] = true;
    }
  }
  return online;
}

export function watchPresence(
  db: Database,
  code: string,
  cb: (online: Record<PlayerId, true>) => void,
): () => void {
  return onValue(
    ref(db, P.presence(code)),
    (snap) => cb(toOnline(snap.val())),
    (e) => {
      console.error('presence watch cancelled', e);
      cb({});
    },
  );
}
