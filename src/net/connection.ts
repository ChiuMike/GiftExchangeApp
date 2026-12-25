import { onValue, ref, type Database } from 'firebase/database';

// Whether this client has a live connection to the database: false until the first one, and again
// while a dropped one is being retried. Returns the unsubscribe.
export function watchConnected(db: Database, cb: (connected: boolean) => void): () => void {
  return onValue(ref(db, '.info/connected'), (snap) => cb(snap.val() === true));
}
