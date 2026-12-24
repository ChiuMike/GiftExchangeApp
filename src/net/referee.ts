import { get, onChildAdded, orderByKey, query, ref, remove, type Database } from 'firebase/database';
import { parseIntent } from '../game/parseIntent';
import { reduce } from '../game/reducer';
import type { GameState, HostEvent } from '../game/types';
import { P } from './paths';
import { persistDiff } from './room';

export interface Referee {
  // Resolves once every intent that existed when the referee started has been queued, in key order.
  // dispatchHost waits for it, so a host event never overtakes an intent that was already waiting.
  settled: Promise<void>;
  dispatchHost(e: HostEvent): Promise<void>;
  stop(): void;
}

// One promise chain serialises player intents and host events. The chain never rejects; each item reports
// its own outcome. `cur` only advances after persistDiff resolves.
// hostSession is the lease session this window claimed (meta/hostSession). Every write carries it, and
// the rules reject them all once another window holds the lease: the item then fails like any persist.
export function startReferee(
  db: Database,
  code: string,
  hostSession: string,
  initial: GameState,
  onState: (s: GameState) => void,
): Referee {
  let cur = initial;
  let stopped = false;
  let chain: Promise<void> = Promise.resolve();
  const seen = new Set<string>();

  const notify = (s: GameState) => {
    try {
      onState(s);
    } catch (e) {
      console.error('referee onState failed', e);
    }
  };

  const enqueue = (work: () => Promise<void>): Promise<void> => {
    const result = chain.then(() => {
      if (stopped) throw new Error('referee stopped');
      return work();
    });
    chain = result.catch(() => undefined);
    return result;
  };

  const queue = (key: string | null, raw: unknown) => {
    if (key === null || seen.has(key)) return;
    seen.add(key);
    enqueue(async () => {
      const intent = parseIntent(raw);
      if (intent === null) {
        await remove(ref(db, `${P.intents(code)}/${key}`));
        return;
      }
      const next = reduce(cur, { from: 'player', intent });
      await persistDiff(db, cur, next, { writer: hostSession, deletePaths: [`${P.intents(code)}/${key}`] });
      cur = next;
      notify(next);
    }).catch((e: unknown) => {
      if (!stopped) console.error(`referee: intent ${key} failed`, e);
    });
  };

  // Read what is already waiting before listening, so it is queued first and in key order. The listener
  // then reports those children again (the `seen` set drops them) and every later one.
  const intentsQuery = query(ref(db, P.intents(code)), orderByKey());
  let unsubscribe: (() => void) | undefined;
  const listen = () => {
    if (!stopped) unsubscribe = onChildAdded(intentsQuery, (snap) => queue(snap.key, snap.val()));
  };
  const settled = get(intentsQuery).then(
    (snap) => {
      snap.forEach((child) => {
        queue(child.key, child.val());
      });
      listen();
    },
    (e: unknown) => {
      listen(); // still serve later intents; the host events fail, as they must not overtake the waiting ones
      throw e;
    },
  );
  settled.catch((e: unknown) => {
    if (!stopped) console.error('referee: could not read the waiting intents', e);
  });

  return {
    settled,
    dispatchHost: (event) =>
      settled.then(() =>
        enqueue(async () => {
          const next = reduce(cur, { from: 'host', event });
          await persistDiff(db, cur, next, { writer: hostSession });
          cur = next;
          notify(next);
        }),
      ),
    stop: () => {
      stopped = true;
      unsubscribe?.();
    },
  };
}
