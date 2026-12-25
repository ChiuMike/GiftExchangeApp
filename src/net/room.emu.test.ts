import { describe, it, expect } from 'vitest';
import { get, push, ref, set } from 'firebase/database';
import { createInitialState, reduce } from '../game/reducer';
import { generateRoomCode } from '../game/roomCode';
import type { GameState } from '../game/types';
import { claimHostLease } from './hostLease';
import { P } from './paths';
import { createRoom, loadRoom, persistDiff } from './room';
import { testFirebase } from './testing';

type Db = Awaited<ReturnType<typeof testFirebase>>['db'];

const join = (s: GameState, id: string, nickname: string, avatar: string) =>
  reduce(s, { from: 'player', intent: { type: 'join', playerId: id, nickname, avatar, attempt: 't1' } });

describe('room persistence (emulator)', () => {
  it('createRoom skips a code that already exists', async () => {
    const { db } = await testFirebase();
    const x = generateRoomCode();
    let y = generateRoomCode();
    while (y === x) y = generateRoomCode();
    await createRoom(db, () => x);
    const codes = [x, y];
    const made = await createRoom(db, () => codes.shift() ?? y);
    expect(made.code).toBe(y);
    expect(made.hostKey).not.toBe('');
    const loaded = await loadRoom(db, y);
    expect(loaded?.meta.hostKey).toBe(made.hostKey);
    expect(loaded?.meta.hostSession).toBeNull();
    expect(loaded?.state.progress.phase).toBe('lobby');
    expect(await loadRoom(db, generateRoomCode())).toBeNull();
  });

  it('createRoom deletes the meta again when the first write fails, and rejects', async () => {
    const { db } = await testFirebase();
    const code = generateRoomCode();
    const failing = async () => {
      expect((await get(ref(db, P.meta(code)))).exists()).toBe(true); // the code was claimed first
      throw new Error('injected persist failure');
    };
    await expect(createRoom(db, () => code, failing)).rejects.toThrow('injected persist failure');
    expect((await get(ref(db, P.meta(code)))).exists()).toBe(false);
  });

  it('persistDiff then loadRoom returns the same state', async () => {
    const { db } = await testFirebase();
    const code = generateRoomCode();
    let s = createInitialState(code);
    s = join(s, 'player-01', '阿明', 'a01');
    s = join(s, 'player-02', '小美', 'a02');
    s = join(s, 'player-03', '大華', 'a03');
    s = reduce(s, { from: 'host', event: { type: 'bank' } });
    s = reduce(s, { from: 'host', event: { type: 'next', seed: 0, now: 0 } });
    expect(s.history).toHaveLength(2);
    await createRoom(db, () => code);
    await persistDiff(db, createInitialState(code), s, { writer: null });
    const loaded = await loadRoom(db, code);
    expect(loaded?.state).toEqual(s);
  });

  it('back removes the history entry', async () => {
    const { db } = await testFirebase();
    const code = generateRoomCode();
    await createRoom(db, () => code); // the rules refuse writes under a code with no room
    let s0 = join(createInitialState(code), 'player-01', '阿明', 'a01');
    s0 = join(s0, 'player-02', '小美', 'a02');
    s0 = join(s0, 'player-03', '大華', 'a03');
    const s1 = reduce(s0, { from: 'host', event: { type: 'bank' } }); // pushes one history entry
    const s2 = reduce(s1, { from: 'host', event: { type: 'back' } });
    expect(s1.history).toHaveLength(1);
    await persistDiff(db, null, s1, { writer: null });
    expect((await get(ref(db, P.history(code)))).exists()).toBe(true);
    await persistDiff(db, s1, s2, { writer: null });
    expect((await get(ref(db, P.history(code)))).exists()).toBe(false);
  });

  it('the writer is stored in full but loadRoom leaves it out of the state', async () => {
    const { db } = await testFirebase();
    const code = generateRoomCode();
    await createRoom(db, () => code);
    await claimHostLease(db, code, 'A');
    const s0 = createInitialState(code);
    const s1 = join(s0, 'player-01', '阿明', 'a01');
    await persistDiff(db, s0, s1, { writer: 'A' });
    expect((await get(ref(db, `${P.full(code)}/writer`))).val()).toBe('A');
    const loaded = await loadRoom(db, code);
    expect(loaded?.state).toEqual(s1);
    expect(loaded?.state).not.toHaveProperty('writer');
  });

  it('unchanged private records are not rewritten', async () => {
    const { db } = await testFirebase();
    const code = generateRoomCode();
    await createRoom(db, () => code); // the rules refuse writes under a code with no room
    const s1 = join(createInitialState(code), 'player-01', '阿明', 'a01');
    const s2 = join(s1, 'player-02', '小美', 'a02');
    await persistDiff(db, null, s1, { writer: null });
    await set(ref(db, `${P.priv(code, 'player-01')}/marker`), true);
    await persistDiff(db, s1, s2, { writer: null });
    expect((await get(ref(db, `${P.priv(code, 'player-01')}/marker`))).val()).toBe(true);
    expect((await get(ref(db, P.priv(code, 'player-02')))).val()).toEqual({ status: 'joined', money: 0, bidStatus: 'none', drawLost: false });
  });
});

// database.rules.json: a write to `full` must carry the current meta/hostSession as its writer, and
// persistDiff always writes `full`, so a stale window's whole multi-path update is rejected.
describe('host write fence (emulator)', () => {
  const room = async (db: Db, code: string) => {
    const { meta: _meta, ...rest } = ((await get(ref(db, `rooms/${code}`))).val() ?? {}) as Record<string, unknown>;
    return rest; // full, public, private, history, intents
  };

  async function hostedRoom() {
    const { db } = await testFirebase();
    const code = generateRoomCode();
    await createRoom(db, () => code); // before any lease: written without a writer
    await claimHostLease(db, code, 'A');
    const s0 = createInitialState(code);
    const s1 = join(join(join(s0, 'player-01', '阿明', 'a01'), 'player-02', '小美', 'a02'), 'player-03', '大華', 'a03');
    await persistDiff(db, s0, s1, { writer: 'A' });
    const intent = (await push(ref(db, P.intents(code)), { type: 'join' })).key!;
    return { db, code, s1, intentPath: `${P.intents(code)}/${intent}` };
  }

  it('after a takeover, a write from the old session or with no writer is rejected whole; the new session writes', async () => {
    const { db, code, s1, intentPath } = await hostedRoom();
    await claimHostLease(db, code, 'B'); // another window takes over
    const s2 = reduce(join(s1, 'player-04', '阿強', 'a04'), { from: 'host', event: { type: 'bank' } }); // public, private, history
    const before = await room(db, code);
    for (const writer of ['A', null]) {
      await expect(persistDiff(db, s1, s2, { writer, deletePaths: [intentPath] })).rejects.toThrow(/permission_denied/i);
      expect(await room(db, code)).toEqual(before); // not even the intent delete landed
    }
    await persistDiff(db, s1, s2, { writer: 'B', deletePaths: [intentPath] });
    expect((await loadRoom(db, code))?.state).toEqual(s2);
    expect((await get(ref(db, intentPath))).exists()).toBe(false);
  });

  it('a stale write that leaves full unchanged is still rejected', async () => {
    const { db, code, s1, intentPath } = await hostedRoom();
    await claimHostLease(db, code, 'B'); // B has not written yet, so full still says writer A
    const before = await room(db, code);
    await expect(persistDiff(db, s1, s1, { writer: 'A', deletePaths: [intentPath] })).rejects.toThrow(/permission_denied/i);
    expect(await room(db, code)).toEqual(before);
  });

  it('phones still write intents and presence, and anyone signed in can claim the lease', async () => {
    const { db, code } = await hostedRoom();
    const phone = (await testFirebase()).db;
    await set(ref(phone, `${P.presence(code)}/p1/conn`), true);
    await push(ref(phone, P.intents(code)), { type: 'join' });
    await claimHostLease(phone, code, 'C');
    expect((await get(ref(db, `${P.meta(code)}/hostSession`))).val()).toBe('C');
  });
});
