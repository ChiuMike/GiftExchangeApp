import { describe, expect, it } from 'vitest';
import type { PrivateState } from '../../game/projections';
import type { Loadable } from '../../net/hooks';
import { joinStatus } from './joinStatus';

const failedOn = (attempt: string): Loadable<PrivateState> => ({
  status: 'ready',
  data: {
    status: 'none', joinError: { error: 'avatar-taken', attempt },
    money: 0, giftNo: null, bidStatus: 'none', myBid: null, drawLost: false,
  },
});

describe('joinStatus', () => {
  it('is idle with no attempt in flight', () => {
    expect(joinStatus(null, { status: 'missing' })).toEqual({ kind: 'idle' });
  });

  it('is pending until the host answers', () => {
    expect(joinStatus('a1', { status: 'missing' })).toEqual({ kind: 'pending' });
  });

  it('fails with the error the host gave this attempt', () => {
    expect(joinStatus('a1', failedOn('a1'))).toEqual({ kind: 'failed', error: 'avatar-taken' });
  });

  it('the same error twice', () => {
    // an error left from the previous attempt does not count
    expect(joinStatus('a2', failedOn('a1'))).toEqual({ kind: 'pending' });
    expect(joinStatus('a2', failedOn('a2'))).toEqual({ kind: 'failed', error: 'avatar-taken' });
  });
});
