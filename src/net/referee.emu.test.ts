import { describe, it, expect, vi } from 'vitest';
import { get, push, ref } from 'firebase/database';
import { BID_MS } from '../game/constants';
import { createInitialState } from '../game/reducer';
import { bidders, bidding } from '../game/testing';
import { generateRoomCode } from '../game/roomCode';
import type { GameState, Intent } from '../game/types';
import { claimHostLease } from './hostLease';
import { sendBid, sendIntent } from './intents';
import { P } from './paths';
import { createRoom, persistDiff } from './room';
import { startReferee } from './referee';
import { testFirebase, waitFor } from './testing';

// Wrap persistDiff so one test can inject a failure; it passes through to the real one otherwise.
vi.mock('./room', async (importOriginal) => {
  const orig = await importOriginal<typeof import('./room')>();
  return { ...orig, persistDiff: vi.fn(orig.persistDiff) };
});

type Db = Awaited<ReturnType<typeof testFirebase>>['db'];

const joinIntent = (id: string, nickname: string, avatar: string, attempt: string): Intent => ({
  type: 'join', playerId: id, nickname, avatar, attempt,
});
const val = async (db: Db, path: string) => (await get(ref(db, path))).val();
const intentsEmpty = async (db: Db, code: string) => !(await get(ref(db, P.intents(code)))).exists();
const hasPlayer = async (db: Db, code: string, id: string) => (await val(db, `${P.pub(code)}/players/${id}`)) !== null;

// The referee's lease session: setup claims it, as HostApp does before starting a referee.
const SESSION = 'test-host-session';

async function setup() {
  const { db } = await testFirebase();
  const code = generateRoomCode();
  await createRoom(db, () => code);
  await claimHostLease(db, code, SESSION);
  return { db, code, initial: createInitialState(code) };
}

describe('referee (emulator)', () => {
  it('same avatar from two phones: first wins, second gets avatar-taken', async () => {
    const { db, code, initial } = await setup();
    await sendIntent(db, code, joinIntent('player-01', '阿明', 'a01', 'p1-try'));
    await sendIntent(db, code, joinIntent('player-02', '小美', 'a01', 'p2-try'));
    const r = startReferee(db, code, SESSION, initial, () => {});
    try {
      await waitFor(() => intentsEmpty(db, code));
      expect(Object.keys(await val(db, `${P.pub(code)}/players`))).toEqual(['player-01']);
      expect(await val(db, P.priv(code, 'player-02'))).toEqual({
        status: 'none', money: 0, bidStatus: 'none', drawLost: false, // RTDB drops the nulls
        joinError: { error: 'avatar-taken', attempt: 'p2-try' },
      });
    } finally {
      r.stop();
    }
  });

  it('processed intents are deleted', async () => {
    const { db, code, initial } = await setup();
    const states: GameState[] = [];
    const r = startReferee(db, code, SESSION, initial, (s) => states.push(s));
    try {
      await sendIntent(db, code, joinIntent('player-01', '阿明', 'a01', 't'));
      await waitFor(() => states.length === 1);
      await waitFor(() => intentsEmpty(db, code));
      expect(states[0]?.players['player-01']?.nickname).toBe('阿明');
    } finally {
      r.stop();
    }
  });

  it('a malformed intent is deleted and changes nothing', async () => {
    const { db, code, initial } = await setup();
    const before = await val(db, P.full(code));
    await push(ref(db, P.intents(code)), { type: 'bogus' });
    const r = startReferee(db, code, SESSION, initial, () => {});
    try {
      await waitFor(() => intentsEmpty(db, code));
      expect(await val(db, P.full(code))).toEqual(before);
    } finally {
      r.stop();
    }
  });

  it('an empty nickname gets a nickname-empty joinError', async () => {
    const { db, code, initial } = await setup();
    await sendIntent(db, code, joinIntent('player-01', '', 'a01', 'e-try'));
    const r = startReferee(db, code, SESSION, initial, () => {});
    try {
      await waitFor(() => intentsEmpty(db, code));
      expect(await val(db, P.priv(code, 'player-01'))).toEqual({
        status: 'none', money: 0, bidStatus: 'none', drawLost: false, // RTDB drops the nulls
        joinError: { error: 'nickname-empty', attempt: 'e-try' },
      });
    } finally {
      r.stop();
    }
  });

  it('host next and back are persisted', async () => {
    const { db, code, initial } = await setup();
    const r = startReferee(db, code, SESSION, initial, () => {});
    try {
      await sendIntent(db, code, joinIntent('player-01', '阿明', 'a01', 't1'));
      await sendIntent(db, code, joinIntent('player-02', '小美', 'a02', 't2'));
      await sendIntent(db, code, joinIntent('player-03', '大華', 'a03', 't3'));
      await waitFor(async () => (await intentsEmpty(db, code)) && (await hasPlayer(db, code, 'player-03')));
      await r.dispatchHost({ type: 'bank' });
      await r.dispatchHost({ type: 'next', seed: 0, now: 0 });
      expect(await val(db, `${P.pub(code)}/phase`)).toBe('numbers');
      expect((await get(ref(db, P.history(code)))).size).toBe(2);
      await r.dispatchHost({ type: 'back' });
      expect(await val(db, `${P.pub(code)}/phase`)).toBe('lobby');
      expect((await get(ref(db, P.history(code)))).size).toBe(1);
      await r.dispatchHost({ type: 'back' });
      expect((await get(ref(db, P.history(code)))).exists()).toBe(false);
    } finally {
      r.stop();
    }
  });

  it('an intent whose persist fails is logged, left in intents, and does not stall later intents', async () => {
    const { db, code, initial } = await setup();
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const states: GameState[] = [];
    // A valid player id cannot make persistDiff write an invalid path, so inject the failure for the first intent.
    vi.mocked(persistDiff).mockRejectedValueOnce(new Error('injected persist failure'));
    await sendIntent(db, code, joinIntent('player-01', '壞人', 'a01', 'bad-try'));
    await sendIntent(db, code, joinIntent('player-02', '小美', 'a02', 'ok-try'));
    const r = startReferee(db, code, SESSION, initial, (s) => states.push(s));
    try {
      await waitFor(() => hasPlayer(db, code, 'player-02'));
      expect(err).toHaveBeenCalled();
      expect(states).toHaveLength(1);
      expect(Object.keys(states[0]?.players ?? {})).toEqual(['player-02']); // cur did not advance on the failed item
      const left = (await get(ref(db, P.intents(code)))).val() as Record<string, { playerId: string }> | null;
      expect(Object.values(left ?? {}).map((i) => i.playerId)).toEqual(['player-01']);
    } finally {
      r.stop();
      err.mockRestore();
    }
  });

  it('dispatchHost rejects when its persist fails, and the queue keeps working', async () => {
    const { db, code, initial } = await setup();
    const r = startReferee(db, code, SESSION, initial, () => {});
    try {
      await sendIntent(db, code, joinIntent('player-01', '阿明', 'a01', 't1'));
      await sendIntent(db, code, joinIntent('player-02', '小美', 'a02', 't2'));
      await sendIntent(db, code, joinIntent('player-03', '大華', 'a03', 't3'));
      await waitFor(async () => (await intentsEmpty(db, code)) && (await hasPlayer(db, code, 'player-03')));
      // A host event cannot organically produce an invalid path (kick only targets existing players), so inject the failure.
      await r.dispatchHost({ type: 'bank' });
      vi.mocked(persistDiff).mockRejectedValueOnce(new Error('injected persist failure'));
      await expect(r.dispatchHost({ type: 'next', seed: 0, now: 0 })).rejects.toThrow('injected persist failure');
      expect(await val(db, `${P.pub(code)}/phase`)).toBe('lobby'); // nothing persisted
      await expect(r.dispatchHost({ type: 'next', seed: 0, now: 0 })).resolves.toBeUndefined(); // cur did not advance, so this still applies
      expect(await val(db, `${P.pub(code)}/phase`)).toBe('numbers');
    } finally {
      r.stop();
    }
  });

  it('a throwing onState is logged, does not reject dispatchHost, and the next item is still processed', async () => {
    const { db, code, initial } = await setup();
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    let calls = 0;
    const r = startReferee(db, code, SESSION, initial, () => {
      if (calls++ === 0) throw new Error('boom');
    });
    try {
      await sendIntent(db, code, joinIntent('player-01', '阿明', 'a01', 't1'));
      await waitFor(() => calls >= 1);
      expect(err).toHaveBeenCalled();
      await sendIntent(db, code, joinIntent('player-02', '小美', 'a02', 't2'));
      await waitFor(() => hasPlayer(db, code, 'player-02'));
      await expect(r.dispatchHost({ type: 'kick', playerId: 'player-01' })).resolves.toBeUndefined();
      expect(await hasPlayer(db, code, 'player-01')).toBe(false);
    } finally {
      r.stop();
      err.mockRestore();
    }
  });

  it('after stop, new intents are not processed and dispatchHost rejects', async () => {
    const { db, code, initial } = await setup();
    const r = startReferee(db, code, SESSION, initial, () => {});
    r.stop();
    await sendIntent(db, code, joinIntent('player-01', '阿明', 'a01', 't1'));
    await new Promise((res) => setTimeout(res, 300));
    expect(await intentsEmpty(db, code)).toBe(false);
    await expect(r.dispatchHost({ type: 'next', seed: 0, now: 0 })).rejects.toThrow();
  });

  // A room in `bidding` whose deadline is `deadlineIn` ms from now (the emulator's clock is this machine's).
  async function biddingRoom(deadlineIn: number) {
    const { db, code, initial } = await setup();
    const base = bidding(4);
    const state: GameState = {
      ...base,
      code,
      progress: { ...base.progress, bid: { ...base.progress.bid!, deadline: Date.now() + deadlineIn } },
    };
    await persistDiff(db, initial, state, { writer: SESSION });
    return { db, code, state, bidder: bidders(state)[0]!, seq: state.progress.bid!.seq };
  }

  it('a bid intent from a second client is reduced: price and the bidder\'s status', async () => {
    const { db, code, state, bidder, seq } = await biddingRoom(60_000);
    const r = startReferee(db, code, SESSION, state, () => {});
    const other = (await testFirebase()).db;
    try {
      await sendBid(other, code, { playerId: bidder, kind: 'plus50', seq });
      await waitFor(async () => (await val(db, `${P.pub(code)}/bid/price`)) === 50);
      expect(await val(db, `${P.pub(code)}/bid/price`)).toBe(50);
      expect(await val(db, `${P.priv(code, bidder)}/bidStatus`)).toBe('top');
    } finally {
      r.stop();
    }
  });

  it('reload during a countdown: a queued bid from before the deadline is handled before expire', async () => {
    const { db, code, state, bidder, seq } = await biddingRoom(-5000);
    const deadline = state.progress.bid!.deadline;
    await push(ref(db, P.intents(code)), { type: 'bid', playerId: bidder, kind: 'plus50', seq, at: deadline - 1000 });
    const r = startReferee(db, code, SESSION, state, () => {});
    try {
      await r.dispatchHost({ type: 'expire', seed: 1, now: Date.now() });
      expect(await val(db, `${P.pub(code)}/phase`)).toBe('bidding');
      expect(await val(db, `${P.pub(code)}/bid/count`)).toBe(1);
      expect(await val(db, `${P.full(code)}/progress/bid/deadline`)).toBe(deadline - 1000 + BID_MS);
    } finally {
      r.stop();
    }
  });

  it('reload during a countdown with no queued bid: expire passes the lot', async () => {
    const { db, code, state } = await biddingRoom(-5000);
    const r = startReferee(db, code, SESSION, state, () => {});
    try {
      await r.dispatchHost({ type: 'expire', seed: 1, now: Date.now() });
      expect(await val(db, `${P.pub(code)}/phase`)).toBe('passed');
    } finally {
      r.stop();
    }
  });

  it('a bid written after the deadline is removed from intents and changes nothing', async () => {
    const { db, code, state, bidder, seq } = await biddingRoom(60_000);
    const before = await val(db, P.full(code));
    await push(ref(db, P.intents(code)), {
      type: 'bid', playerId: bidder, kind: 'plus50', seq, at: state.progress.bid!.deadline + 1000,
    });
    const r = startReferee(db, code, SESSION, state, () => {});
    try {
      await waitFor(() => intentsEmpty(db, code));
      expect(await val(db, P.full(code))).toEqual(before);
    } finally {
      r.stop();
    }
  });
});
