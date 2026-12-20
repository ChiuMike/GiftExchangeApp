import { MIN_PLAYERS } from './constants';
import type { GameState } from './types';

export interface NavLabels { back: string | null; next: string | null; nextBlockedReason: string | null }

export function navLabels(s: GameState): NavLabels {
  if (s.progress.phase === 'lobby') {
    const enough = Object.keys(s.players).length >= MIN_PLAYERS;
    return { back: null, next: '開始遊戲', nextBlockedReason: enough ? null : '至少 3 人才能開始' };
  }
  return { back: '回到大廳', next: null, nextBlockedReason: null };
}
