import { AVATAR_IDS, MAX_PLAYERS, NICKNAME_MAX } from './constants';
import { nicknameLength, normalizeNickname } from './nickname';
import type { JoinError, JoinRequest, Player, PlayerId } from './types';

const nameKey = (s: string) => normalizeNickname(s).toLowerCase();

export function joinProblem(
  players: Record<PlayerId, Player>,
  joinOpen: boolean,
  req: Pick<JoinRequest, 'nickname' | 'avatar'>,
): JoinError | null {
  const all = Object.values(players);
  const nickname = normalizeNickname(req.nickname);
  if (!joinOpen) return 'game-started';
  if (all.length >= MAX_PLAYERS) return 'room-full';
  if (nickname === '') return 'nickname-empty';
  if (nicknameLength(nickname) > NICKNAME_MAX) return 'nickname-too-long';
  // a taken name before a missing avatar: the join page shows the former as an error at once, while the
  // latter is only a hint that would promise a join the name then blocks
  if (all.some((p) => nameKey(p.nickname) === nameKey(nickname))) return 'nickname-taken';
  if (!AVATAR_IDS.includes(req.avatar)) return 'avatar-invalid';
  if (all.some((p) => p.avatar === req.avatar)) return 'avatar-taken';
  return null;
}
