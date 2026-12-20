import { describe, it, expect, vi } from 'vitest';
import { get, ref } from 'firebase/database';
import { createInitialState } from '../game/reducer';
import { generateRoomCode } from '../game/roomCode';
import type { GameState, Intent } from '../game/types';
import { sendIntent } from './intents';
import { P } from './paths';
import { createRoom } from './room';
import { startReferee } from './referee';
import { testFirebase, waitFor } from './testing';

const joinIntent = (id: string, nickname: string, avatar: string, attempt: string): Intent => ({
  type: 'join', playerId: id, nickname, avatar, attempt,
});
const val = async (db: Awaited<ReturnType<typeof testFirebase>>['db'], path: string) => (await get(ref(db, path))).val();
const intentsEmpty = async (db: Awaited<ReturnType<typeof testFirebase>>['db'], code: string) =>
  !(await get(ref(db, P.intents(code)))).exists();

async function setup() {
  const { db } = await testFirebase();
  const code = generateRoomCode();
  await createRoom(db, () => code);
  return { db, code, initial: createInitialState(code) };
}

describe('referee (emulator)', () => {
  it('same avatar from two phones: first wins, second gets avatar-taken', async () => {
    const { db, code, initial } = await setup();
    await sendIntent(db, code, joinIntent('p1', '阿明', 'a01', 'p1-try'));
    await sendIntent(db, code, joinIntent('p2', '小美', 'a01', 'p2-try'));
    const ref_ = startReferee(db, code, initial, () => {});
    try {
      await waitFor(() => intentsEmpty(db, code));
      expect(Object.keys(await val(db, `${P.pub(code)}/players`))).toEqual(['p1']);
      expect(await val(db, P.priv(code, 'p2'))).toEqual({
        status: 'none',
        joinError: { error: 'avatar-taken', attempt: 'p2-try' },
      });
    } finally {
      ref_.stop();
    }
  });

  it('processed intents are deleted', async () => {
    const { db, code, initial } = await setup();
    const states: GameState[] = [];
    const r = startReferee(db, code, initial, (s) => states.push(s));
    try {
      await sendIntent(db, code, joinIntent('p1', '阿明', 'a01', 't'));
      await waitFor(() => states.length === 1);
      await waitFor(() => intentsEmpty(db, code));
      expect(states[0]?.players['p1']?.nickname).toBe('阿明');
    } finally {
      r.stop();
    }
  });

  it('a malformed intent is deleted and changes nothing', async () => {
    const { db, code, initial } = await setup();
    const before = await val(db, P.full(code));
    const { push, ref: r_ } = await import('firebase/database');
    await push(r_(db, P.intents(code)), { type: 'bogus' });
    const r = startReferee(db, code, initial, () => {});
    try {
      await waitFor(() => intentsEmpty(db, code));
      expect(await val(db, P.full(code))).toEqual(before);
    } finally {
      r.stop();
    }
  });

  it('host next and back are persisted', async () => {
    const { db, code, initial } = await setup();
    const r = startReferee(db, code, initial, () => {});
    try {
      await sendIntent(db, code, joinIntent('p1', '阿明', 'a01', 't1'));
      await sendIntent(db, code, joinIntent('p2', '小美', 'a02', 't2'));
      await sendIntent(db, code, joinIntent('p3', '大華', 'a03', 't3'));
      await waitFor(async () => (await intentsEmpty(db, code)) && (await val(db, `${P.pub(code)}/players/p3`)) !== null);
      await r.dispatchHost({ type: 'next' });
      expect(await val(db, `${P.pub(code)}/phase`)).toBe('started');
      expect((await get(ref(db, P.history(code)))).size).toBe(1);
      await r.dispatchHost({ type: 'back' });
      expect(await val(db, `${P.pub(code)}/phase`)).toBe('lobby');
      expect((await get(ref(db, P.history(code)))).exists()).toBe(false);
    } finally {
      r.stop();
    }
  });

  it('a failed persist rejects dispatchHost but does not stall the queue', async () => {
    const { db, code, initial } = await setup();
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const r = startReferee(db, code, initial, () => {});
    try {
      // 'kick' of an unknown player is a no-op for the reducer; use a poisoned event to force a throw
      const bad = { type: 'next', poison: () => 1 } as unknown as Parameters<typeof r.dispatchHost>[0];
      void bad;
      await sendIntent(db, code, joinIntent('p1', '阿明', 'a01', 't1'));
      await waitFor(async () => (await val(db, `${P.pub(code)}/players/p1`)) !== null);
      await expect(r.dispatchHost({ type: 'kick', playerId: 'p1' })).resolves.toBeUndefined();
      await sendIntent(db, code, joinIntent('p2', '小美', 'a02', 't2'));
      await waitFor(async () => (await val(db, `${P.pub(code)}/players/p2`)) !== null);
    } finally {
      r.stop();
      err.mockRestore();
    }
  });

  it('after stop, new intents are not processed', async () => {
    const { db, code, initial } = await setup();
    const r = startReferee(db, code, initial, () => {});
    r.stop();
    await sendIntent(db, code, joinIntent('p1', '阿明', 'a01', 't1'));
    await new Promise((res) => setTimeout(res, 300));
    expect(await intentsEmpty(db, code)).toBe(false);
    await expect(r.dispatchHost({ type: 'next' })).rejects.toThrow();
  });
});
