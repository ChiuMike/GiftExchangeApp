import { describe, expect, it } from 'vitest';
import type { PrivateState, PublicState } from '../../game/projections';
import type { Phase } from '../../game/types';
import type { Loadable } from '../../net/hooks';
import { playerScreen } from './playerScreen';

const loading = { status: 'loading' } as const;
const missing = { status: 'missing' } as const;
const pub = (phase: Phase): Loadable<PublicState> => ({
  status: 'ready',
  data: {
    code: 'K7PQ', phase, players: {}, joinOpen: phase === 'lobby', amount: 1000, banked: false, giftCount: 0,
    lot: null, bid: null, result: null, holders: {}, reveal: null,
  },
});
const priv = (status: PrivateState['status']): Loadable<PrivateState> => ({
  status: 'ready',
  data: { status, joinError: null, money: 0, giftNo: null, bidStatus: 'none', myBid: null, drawLost: false },
});

describe('playerScreen', () => {
  it.each([
    ['loading', 'missing', loading, missing, 'loading'],
    ['missing', 'missing', missing, missing, 'missing-room'],
    ['ready (lobby)', 'loading', pub('lobby'), loading, 'loading'],
    ['ready (lobby)', 'missing', pub('lobby'), missing, 'join'],
    ['ready (started)', 'missing', pub('numbers'), missing, 'join'],
    ['ready (lobby)', 'ready, status none', pub('lobby'), priv('none'), 'join'],
    ['ready (lobby)', 'ready, status joined', pub('lobby'), priv('joined'), 'waiting'],
    ['ready (started)', 'ready, status joined', pub('numbers'), priv('joined'), 'started'],
    ['ready (lobby)', 'ready, status kicked', pub('lobby'), priv('kicked'), 'kicked'],
  ] as const)('pub %s, priv %s', (_p, _q, p, q, expected) => {
    expect(playerScreen(p, q, false)).toBe(expected);
  });

  // known: this phone joined the room or saw it alive (spec §7). A room that is gone then ended.
  it.each([
    ['missing', 'missing', missing, missing, 'ended'],
    ['loading', 'missing', loading, missing, 'loading'],
    ['ready (lobby)', 'missing', pub('lobby'), missing, 'join'],
  ] as const)('known room: pub %s, priv %s', (_p, _q, p, q, expected) => {
    expect(playerScreen(p, q, true)).toBe(expected);
  });
});
