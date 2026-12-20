import { describe, it, expect } from 'vitest';
import { get, ref, set } from 'firebase/database';
import { createInitialState, reduce } from '../game/reducer';
import { generateRoomCode } from '../game/roomCode';
import type { GameState } from '../game/types';
import { P } from './paths';
import { createRoom, loadRoom, persistDiff } from './room';
import { testFirebase } from './testing';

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

  it('persistDiff then loadRoom returns the same state', async () => {
    const { db } = await testFirebase();
    const code = generateRoomCode();
    let s = createInitialState(code);
    s = join(s, 'p1', '阿明', 'a01');
    s = join(s, 'p2', '小美', 'a02');
    s = join(s, 'p3', '大華', 'a03');
    s = reduce(s, { from: 'host', event: { type: 'next' } });
    expect(s.history).toHaveLength(1);
    await createRoom(db, () => code);
    await persistDiff(db, createInitialState(code), s);
    const loaded = await loadRoom(db, code);
    expect(loaded?.state).toEqual(s);
  });

  it('back removes the history entry', async () => {
    const { db } = await testFirebase();
    const code = generateRoomCode();
    let s0 = join(createInitialState(code), 'p1', '阿明', 'a01');
    s0 = join(s0, 'p2', '小美', 'a02');
    s0 = join(s0, 'p3', '大華', 'a03');
    const s1 = reduce(s0, { from: 'host', event: { type: 'next' } });
    const s2 = reduce(s1, { from: 'host', event: { type: 'back' } });
    expect(s1.history).toHaveLength(1);
    await persistDiff(db, null, s1);
    expect((await get(ref(db, P.history(code)))).exists()).toBe(true);
    await persistDiff(db, s1, s2);
    expect((await get(ref(db, P.history(code)))).exists()).toBe(false);
  });

  it('unchanged private records are not rewritten', async () => {
    const { db } = await testFirebase();
    const code = generateRoomCode();
    const s1 = join(createInitialState(code), 'p1', '阿明', 'a01');
    const s2 = join(s1, 'p2', '小美', 'a02');
    await persistDiff(db, null, s1);
    await set(ref(db, `${P.priv(code, 'p1')}/marker`), true);
    await persistDiff(db, s1, s2);
    expect((await get(ref(db, `${P.priv(code, 'p1')}/marker`))).val()).toBe(true);
    expect((await get(ref(db, P.priv(code, 'p2')))).val()).toEqual({ status: 'joined' });
  });
});
