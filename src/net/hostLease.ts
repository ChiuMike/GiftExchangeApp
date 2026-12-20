import { onValue, ref, set, type Database } from 'firebase/database';
import { P } from './paths';

const path = (code: string) => `${P.meta(code)}/hostSession`;

export async function claimHostLease(db: Database, code: string, sessionId: string): Promise<void> {
  await set(ref(db, path(code)), sessionId);
}

export function watchHostLease(
  db: Database,
  code: string,
  sessionId: string,
  onActive: (active: boolean) => void,
): () => void {
  return onValue(ref(db, path(code)), (snap) => onActive(snap.val() === sessionId));
}
