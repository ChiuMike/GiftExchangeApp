import { describe, it, expect } from 'vitest';
import { generateRoomCode } from '../game/roomCode';
import { claimHostLease, watchHostLease } from './hostLease';
import { createRoom } from './room';
import { testFirebase, waitFor } from './testing';

describe('host lease (emulator)', () => {
  it('the latest claim wins and earlier watchers see false', async () => {
    const { db } = await testFirebase();
    const code = generateRoomCode();
    await createRoom(db, () => code); // the rules refuse writes under a code with no room
    let a1: boolean | null = null;
    let a2: boolean | null = null;
    const un1 = watchHostLease(db, code, 's1', (a) => (a1 = a));
    const un2 = watchHostLease(db, code, 's2', (a) => (a2 = a));
    try {
      await claimHostLease(db, code, 's1');
      await waitFor(() => a1 === true);
      expect(a2).toBe(false);
      await claimHostLease(db, code, 's2');
      await waitFor(() => a1 === false && a2 === true);
    } finally {
      un1();
      un2();
    }
  });
});
