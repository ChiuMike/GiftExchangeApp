import { push, ref, serverTimestamp, type Database } from 'firebase/database';
import type { BidKind, Intent, PlayerId } from '../game/types';
import { P } from './paths';
import { stripUndefined } from './rtdb';

export async function sendIntent(db: Database, code: string, intent: Intent): Promise<void> {
  await push(ref(db, P.intents(code)), { ...stripUndefined(intent), at: serverTimestamp() });
}

// `at` is the server's clock, filled in by the database; the referee reads it back from the stored intent.
export async function sendBid(
  db: Database,
  code: string,
  bid: { playerId: PlayerId; kind: BidKind; seq: number },
): Promise<void> {
  await push(ref(db, P.intents(code)), { type: 'bid', ...bid, at: serverTimestamp() });
}
