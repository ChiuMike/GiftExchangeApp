import { describe, it, expect } from 'vitest';
import { get, goOffline, goOnline, ref } from 'firebase/database';
import { generateRoomCode } from '../game/roomCode';
import type { Intent } from '../game/types';
import { claimHostLease, watchHostLease } from './hostLease';
import { sendIntent } from './intents';
import { P } from './paths';
import { startReferee } from './referee';
import { createRoom, loadRoom } from './room';
import { testFirebase, waitFor } from './testing';

const join = (id: string, nickname: string, avatar: string): Intent => ({
  type: 'join', playerId: id, nickname, avatar, attempt: id + '-t',
});
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const ids = (players: unknown) => Object.keys(players ?? {}).sort();

// Found by the final review: an update the old host queued while offline flushed after a takeover and
// overwrote the new host's state (a player dropped out, the phase jumped to numbers). The fence: each
// referee write carries its lease session in full/writer, and database.rules.json rejects it unless it is
// the current meta/hostSession.
describe('host takeover while the old host is offline (emulator)', () => {
  it("the old host's queued write is rejected when it reconnects; the new host's state stays", async () => {
    const O = await testFirebase(); // the old host computer
    const N = await testFirebase(); // the computer that takes over
    const phone = await testFirebase();
    const code = generateRoomCode();
    await createRoom(O.db, () => code);
    const read = async (path: string) => (await get(ref(phone.db, path))).val();

    // O hosts, as HostApp does: claim, referee; losing the lease stops the referee (HostElsewhere)
    await claimHostLease(O.db, code, 'session-O');
    const refO = startReferee(O.db, code, 'session-O', (await loadRoom(O.db, code))!.state, () => {});
    let oElsewhere = false;
    const unwatchO = watchHostLease(O.db, code, 'session-O', (active) => {
      if (active) return;
      refO.stop();
      oElsewhere = true;
    });
    let refN: ReturnType<typeof startReferee> | undefined;
    try {
      for (const [id, n, a] of [['player-01', 'A', 'a01'], ['player-02', 'B', 'a02'], ['player-03', 'C', 'a03']] as const) {
        await sendIntent(phone.db, code, join(id, n, a));
      }
      await waitFor(async () => ids(await read(`${P.pub(code)}/players`)).length === 3);

      await refO.dispatchHost({ type: 'bank' }); // the start gate needs the bank

      // O's Wi-Fi drops (or its lid closes); the host presses › before noticing
      goOffline(O.db);
      let stale: 'pending' | 'resolved' | 'rejected' = 'pending';
      let staleError: unknown = null;
      refO.dispatchHost({ type: 'next', seed: 0, now: 0 }).then(
        () => { stale = 'resolved'; },
        (e: unknown) => { stale = 'rejected'; staleError = e; },
      );

      // N takes over, as HostApp does: claim, wait 1 s, load, referee
      await claimHostLease(N.db, code, 'session-N');
      await sleep(1000);
      refN = startReferee(N.db, code, 'session-N', (await loadRoom(N.db, code))!.state, () => {});
      await sendIntent(phone.db, code, join('player-04', 'D', 'a04'));
      await waitFor(async () => ids(await read(`${P.pub(code)}/players`)).includes('player-04'));

      // O comes back: its queued update reaches the server
      goOnline(O.db);
      await waitFor(() => stale !== 'pending');
      await waitFor(() => oElsewhere);

      // the room still holds N's state
      expect(ids(await read(`${P.pub(code)}/players`))).toEqual(['player-01', 'player-02', 'player-03', 'player-04']);
      expect(await read(`${P.pub(code)}/phase`)).toBe('lobby');
      expect(ids(await read(`${P.full(code)}/players`))).toEqual(['player-01', 'player-02', 'player-03', 'player-04']);
      expect(await read(`${P.full(code)}/progress/phase`)).toBe('lobby');
      expect(await read(`${P.meta(code)}/hostSession`)).toBe('session-N');
      // because the rules rejected O's whole update
      expect(stale).toBe('rejected');
      expect(String(staleError)).toMatch(/permission_denied/i);

      // and N keeps refereeing
      await refN.dispatchHost({ type: 'next', seed: 0, now: 0 });
      expect(await read(`${P.pub(code)}/phase`)).toBe('numbers');
    } finally {
      goOnline(O.db);
      unwatchO();
      refO.stop();
      refN?.stop();
    }
  });
});
