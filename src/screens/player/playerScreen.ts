import type { PrivateState, PublicState } from '../../game/projections';
import type { Phase } from '../../game/types';
import type { Loadable } from '../../net/hooks';

export type PlayerScreen = 'loading' | 'missing-room' | 'ended' | 'join' | 'kicked' | Phase;

// Which phone screen to show: a joined player gets the screen of the game's phase ('lobby' is the waiting page).
// priv is 'missing' both with no saved player and before the host has
// written anything for the saved one (no join answered yet): either way, the join page.
// known: this phone joined the room or saw it alive, so a room that is gone has ended (結束派對, or
// swept as idle; spec §7) rather than never existed.
export function playerScreen(pub: Loadable<PublicState>, priv: Loadable<PrivateState>, known: boolean): PlayerScreen {
  if (pub.status === 'loading') return 'loading';
  if (pub.status === 'missing') return known ? 'ended' : 'missing-room';
  if (priv.status === 'loading') return 'loading';
  if (priv.status === 'missing') return 'join';
  switch (priv.data.status) {
    case 'none': return 'join';
    case 'kicked': return 'kicked';
    case 'joined': return pub.data.phase;
  }
}
