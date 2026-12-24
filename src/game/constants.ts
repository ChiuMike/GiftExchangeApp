import type { AvatarId } from './types';

export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 20;
export const NICKNAME_MAX = 10;
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const AVATAR_IDS: readonly AvatarId[] = Array.from(
  { length: 24 },
  (_, i) => `a${String(i + 1).padStart(2, '0')}`,
);

export const AMOUNTS = [500, 1000, 2000] as const;
export const DEFAULT_AMOUNT = 1000;
export const BID_MS = 15_000;
export const GRACE_MS = 500;
export const BID_STEP = { plus50: 50, plus100: 100, plus500: 500 } as const;
