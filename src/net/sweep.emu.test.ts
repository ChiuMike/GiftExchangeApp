import { describe, expect, it } from 'vitest';
import { get, ref, remove } from 'firebase/database';
import { generateRoomCode } from '../game/roomCode';
import { P } from './paths';
import { createRoom } from './room';
import { serverNow, STALE_AFTER_MS, sweepStaleRooms } from './sweep';
import { adminSet, testFirebase } from './testing';

const codes = (n: number) => {
  const out = new Set<string>();
  while (out.size < n) out.add(generateRoomCode());
  return [...out];
};

describe('sweeping idle rooms (emulator)', () => {
  // `now` is the real time, never a future one: other test files run alongside, with rooms active now.
  it('deletes a room idle for more than a day, keeps a recent one and one with no activity', async () => {
    const { db } = await testFirebase();
    const [stale, recent, legacy] = codes(3);
    for (const c of [stale, recent, legacy]) await createRoom(db, () => c);
    const now = Date.now();
    // the rules take only the server's own time from a client, so old entries are seeded as the owner
    await adminSet(P.activity(stale), now - STALE_AFTER_MS - 60_000);
    await adminSet(P.activity(recent), now - STALE_AFTER_MS + 60_000);
    await remove(ref(db, P.activity(legacy))); // a room made before activity existed

    const swept = await sweepStaleRooms(db, now);

    expect(swept).toContain(stale);
    expect(swept).not.toContain(recent);
    expect(swept).not.toContain(legacy);
    expect((await get(ref(db, P.room(stale)))).exists()).toBe(false);
    expect((await get(ref(db, P.activity(stale)))).exists()).toBe(false);
    expect((await get(ref(db, P.room(recent)))).exists()).toBe(true);
    expect((await get(ref(db, P.room(legacy)))).exists()).toBe(true);
  });

  it("serverNow is the server's clock", async () => {
    const { db } = await testFirebase();
    expect(Math.abs((await serverNow(db)) - Date.now())).toBeLessThan(5000);
  });
});
