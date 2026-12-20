import type { PlayerId } from '../../game/types';

// The claim question's player, given the offline players now. A pick that has left the list (back
// online, kicked, left) is dropped for good: if it were only hidden, 「你是 … 嗎？」 would pop up
// again unasked when that player's phone later drops offline. One step settles it:
// nextPick(nextPick(p, ids), ids) === nextPick(p, ids).
export function nextPick(pickedId: PlayerId | null, offlineIds: readonly PlayerId[]): PlayerId | null {
  return pickedId !== null && offlineIds.includes(pickedId) ? pickedId : null;
}
