import { push, ref, serverTimestamp, type Database } from 'firebase/database';
import type { Intent } from '../game/types';
import { P } from './paths';
import { stripUndefined } from './rtdb';

export async function sendIntent(db: Database, code: string, intent: Intent): Promise<void> {
  await push(ref(db, P.intents(code)), { ...stripUndefined(intent), at: serverTimestamp() });
}
