import type { PrivateState, PublicState } from '../../game/projections';
import type { Loadable } from '../../net/hooks';

export type PlayerScreen = 'loading' | 'missing-room' | 'join' | 'waiting' | 'started' | 'kicked';

// Which phone screen to show. priv is 'missing' both with no saved player and before the host has
// written anything for the saved one (no join answered yet): either way, the join page.
export function playerScreen(pub: Loadable<PublicState>, priv: Loadable<PrivateState>): PlayerScreen {
  if (pub.status === 'loading') return 'loading';
  if (pub.status === 'missing') return 'missing-room';
  if (priv.status === 'loading') return 'loading';
  if (priv.status === 'missing') return 'join';
  switch (priv.data.status) {
    case 'none': return 'join';
    case 'kicked': return 'kicked';
    case 'joined': return pub.data.phase === 'lobby' ? 'waiting' : 'started';
  }
}
