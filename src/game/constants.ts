import type { AvatarId } from './types';

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 20;
export const NICKNAME_MAX = 10;
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const AVATAR_IDS: readonly AvatarId[] = Array.from(
  { length: 24 },
  (_, i) => `a${String(i + 1).padStart(2, '0')}`,
);
