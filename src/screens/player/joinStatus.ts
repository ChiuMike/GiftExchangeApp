import type { PrivateState } from '../../game/projections';
import type { JoinError } from '../../game/types';
import type { Loadable } from '../../net/hooks';

export type JoinStatus = { kind: 'idle' } | { kind: 'pending' } | { kind: 'failed'; error: JoinError };

// pendingAttempt: the attempt id of the last press of 加入, or null. Only an error the host gave
// that attempt counts; one left from an earlier attempt is still there until the host answers.
export function joinStatus(pendingAttempt: string | null, priv: Loadable<PrivateState>): JoinStatus {
  if (pendingAttempt === null) return { kind: 'idle' };
  if (priv.status === 'ready' && priv.data.joinError?.attempt === pendingAttempt) {
    return { kind: 'failed', error: priv.data.joinError.error };
  }
  return { kind: 'pending' };
}
