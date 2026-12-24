import { onValue, ref, type Database } from 'firebase/database';

// Server time minus this machine's clock, in ms. The database reports it as soon as it is connected and
// again whenever it is re-measured. Returns the unsubscribe.
export function watchServerOffset(
  db: Database,
  cb: (offsetMs: number) => void,
  onError?: (e: Error) => void,
): () => void {
  return onValue(ref(db, '.info/serverTimeOffset'), (snap) => cb(Number(snap.val()) || 0), onError);
}
