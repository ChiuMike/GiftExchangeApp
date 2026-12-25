import { describe, expect, it } from 'vitest';
import { generateRoomCode } from '../game/roomCode';
import { ensureSignedIn } from './firebase';
import { createRoom } from './room';
import { testFirebase } from './testing';

// What deleting the account in the Firebase console does. Only this test's own account: other emulator
// tests share the emulator.
async function deleteAccount(idToken: string): Promise<void> {
  const res = await fetch(
    'http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:delete?key=demo-api-key',
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken }) },
  );
  if (!res.ok) throw new Error(`accounts:delete: ${res.status} ${await res.text()}`);
}

describe('ensureSignedIn with a remembered user (emulator)', () => {
  it('replaces a user the server no longer knows, and the database works', async () => {
    const { auth, db } = await testFirebase();
    const before = auth.currentUser!.uid;
    await createRoom(db, generateRoomCode); // the database is connected as the old user
    await deleteAccount(await auth.currentUser!.getIdToken());

    const after = await ensureSignedIn(auth);

    expect(after).not.toBe(before);
    expect(auth.currentUser?.uid).toBe(after);
    await createRoom(db, generateRoomCode);
  });

  it('keeps a user the server still knows', async () => {
    const { auth } = await testFirebase();
    const before = auth.currentUser!.uid;
    expect(await ensureSignedIn(auth)).toBe(before);
  });
});
