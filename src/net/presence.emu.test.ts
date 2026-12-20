import { describe, it, expect } from 'vitest';
import { goOffline, goOnline, onValue, ref } from 'firebase/database';
import { generateRoomCode } from '../game/roomCode';
import { trackPresence, watchPresence } from './presence';
import { createRoom } from './room';
import { testFirebase, waitFor } from './testing';

describe('presence (emulator)', () => {
  it('online mark appears and disappears with the connection', async () => {
    const [A, B] = [await testFirebase(), await testFirebase()];
    const code = generateRoomCode();
    await createRoom(A.db, () => code); // the rules refuse writes under a code with no room
    let latest: Record<string, true> | null = null;
    const stopWatch = watchPresence(B.db, code, (o) => { latest = o; });
    const stopTrack = trackPresence(A.db, code, 'p1');
    try {
      await waitFor(() => latest?.p1 === true);
      expect(latest).toEqual({ p1: true });
      goOffline(A.db);
      await waitFor(() => latest !== null && Object.keys(latest).length === 0);
      expect(latest).toEqual({});

      // reconnecting marks online again
      goOnline(A.db);
      await waitFor(() => latest?.p1 === true);
      expect(latest).toEqual({ p1: true });
    } finally {
      goOnline(A.db);
      stopTrack();
      stopWatch();
    }
  });

  it('stopping right after tracking never leaves a late mark', async () => {
    const [A, B] = [await testFirebase(), await testFirebase()];
    const code = generateRoomCode();
    await createRoom(A.db, () => code); // the rules refuse writes under a code with no room
    let latest: Record<string, true> | null = null;
    const stopWatch = watchPresence(B.db, code, (o) => { latest = o; });
    try {
      await waitFor(() => latest !== null);
      let connected = false;
      const offConn = onValue(ref(A.db, '.info/connected'), (s) => { connected = s.val() === true; });
      await waitFor(() => connected);
      offConn();
      trackPresence(A.db, code, 'p1')();
      await new Promise((r) => setTimeout(r, 1000));
      expect(latest).toEqual({});
    } finally {
      stopWatch();
    }
  });

  it('two tabs: closing one keeps the player online', async () => {
    const [A, B, C] = [await testFirebase(), await testFirebase(), await testFirebase()];
    const code = generateRoomCode();
    await createRoom(A.db, () => code); // the rules refuse writes under a code with no room
    let latest: Record<string, true> | null = null;
    const stopWatch = watchPresence(B.db, code, (o) => { latest = o; });
    const stopA = trackPresence(A.db, code, 'p1');
    const stopC = trackPresence(C.db, code, 'p1');
    try {
      await waitFor(async () => {
        // both connections written: wait until a second one has had time to land
        return latest?.p1 === true;
      });
      // let both connection marks settle before dropping one
      await new Promise((r) => setTimeout(r, 300));
      goOffline(A.db);
      await new Promise((r) => setTimeout(r, 500));
      expect(latest).toEqual({ p1: true });
      goOffline(C.db);
      await waitFor(() => latest !== null && Object.keys(latest).length === 0);
      expect(latest).toEqual({});
    } finally {
      goOnline(A.db);
      goOnline(C.db);
      stopA();
      stopC();
      stopWatch();
    }
  });
});
