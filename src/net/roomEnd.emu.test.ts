import { describe, expect, it } from 'vitest';
import { get, ref, remove, serverTimestamp, set } from 'firebase/database';
import { createInitialState, reduce } from '../game/reducer';
import { generateRoomCode } from '../game/roomCode';
import { claimHostLease } from './hostLease';
import { sendIntent } from './intents';
import { P } from './paths';
import { createRoom, deleteRoom, loadRoom, persistDiff } from './room';
import { testFirebase } from './testing';

const exists = async (db: Awaited<ReturnType<typeof testFirebase>>['db'], path: string) =>
  (await get(ref(db, path))).exists();

describe('room activity and deletion (emulator)', () => {
  it('persistDiff stamps activity/CODE with the server time', async () => {
    const { db } = await testFirebase();
    const code = generateRoomCode();
    const before = Date.now();
    await createRoom(db, () => code);
    const at: unknown = (await get(ref(db, P.activity(code)))).val();
    expect(typeof at).toBe('number');
    expect(at as number).toBeGreaterThanOrEqual(before - 5000);
    expect(at as number).toBeLessThanOrEqual(Date.now() + 5000);
  });

  // database.rules.json: a clock that is off (or a made-up number) must not keep a room from the sweep,
  // or get it swept early.
  it('activity takes only the server time', async () => {
    const { db } = await testFirebase();
    const code = generateRoomCode();
    await createRoom(db, () => code);
    for (const at of [Date.now() - 60_000, Date.now() + 60_000]) {
      await expect(set(ref(db, P.activity(code)), at)).rejects.toThrow(/permission_denied/i);
    }
    await expect(set(ref(db, P.activity(code)), serverTimestamp())).resolves.toBeUndefined();
    const state = (await loadRoom(db, code))!.state;
    await expect(persistDiff(db, state, state, { writer: null })).resolves.toBeUndefined();
  });

  it('deleteRoom removes the room and its activity', async () => {
    const { db } = await testFirebase();
    const code = generateRoomCode();
    await createRoom(db, () => code);
    await deleteRoom(db, code);
    expect(await exists(db, P.room(code))).toBe(false);
    expect(await exists(db, P.activity(code))).toBe(false);
  });

  // database.rules.json: once a room is gone, nothing but createRoom can write under its code.
  it('a deleted room cannot be written back', async () => {
    const { db } = await testFirebase();
    const code = generateRoomCode();
    await createRoom(db, () => code);
    await claimHostLease(db, code, 's1');
    const state = (await loadRoom(db, code))!.state;
    await deleteRoom(db, code);

    let three = createInitialState(code);
    for (const [i, id] of ['player-01', 'player-02', 'player-03'].entries()) {
      three = reduce(three, { from: 'player', intent: { type: 'join', playerId: id, nickname: `玩家${i}`, avatar: `a0${i + 1}`, attempt: 't' } });
    }
    const next = reduce(three, { from: 'host', event: { type: 'bank' } });
    await expect(persistDiff(db, state, next, { writer: 's1' })).rejects.toThrow(/permission_denied/i);
    await expect(
      sendIntent(db, code, { type: 'join', attempt: 'a', playerId: 'player-01', nickname: '阿明', avatar: 'a01' }),
    ).rejects.toThrow(/permission_denied/i);
    await expect(set(ref(db, `${P.presence(code)}/p1/c1`), true)).rejects.toThrow(/permission_denied/i);
    await expect(claimHostLease(db, code, 's2')).rejects.toThrow(/permission_denied/i);
    expect(await exists(db, P.room(code))).toBe(false);
  });

  it('deleting under a deleted room is allowed', async () => {
    const { db } = await testFirebase();
    const code = generateRoomCode();
    await createRoom(db, () => code);
    await deleteRoom(db, code);
    await expect(remove(ref(db, `${P.presence(code)}/p1/c1`))).resolves.toBeUndefined();
  });

  it('activity cannot be written for a room that does not exist', async () => {
    const { db } = await testFirebase();
    const code = generateRoomCode();
    await expect(set(ref(db, P.activity(code)), serverTimestamp())).rejects.toThrow(/permission_denied/i);
  });
});
