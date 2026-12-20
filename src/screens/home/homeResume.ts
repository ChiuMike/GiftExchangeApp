import type { PublicState } from '../../game/projections';
import type { Loadable } from '../../net/hooks';
import type { PlayerSession } from '../../session/storage';

// What the home page does with a saved player session, given that room's public state: go back in only
// when the room lists the player, where the welcome-back banner offers 不是我／離開房間. Otherwise (a join
// the host never answered or refused, a kicked player, a room that is gone) forget it and stay home:
// the room's join page has no way back here.
export function homeResume(session: PlayerSession, pub: Loadable<PublicState>): 'resume' | 'forget' {
  return pub.status === 'ready' && pub.data.players[session.playerId] !== undefined ? 'resume' : 'forget';
}
