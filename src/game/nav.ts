import { MIN_PLAYERS } from './constants';
import { bankState } from './reduceLobby';
import type { GameState } from './types';

export interface BackConfirm { question: string; note: string; confirmLabel: string }
export interface NavLabels {
  back: string | null; next: string | null; nextBlockedReason: string | null;
  backConfirm: BackConfirm | null;
  stepKey: string;            // changes whenever a confirm dialog must close by itself
}

export function navLabels(s: GameState): NavLabels {
  const { phase, pos } = s.progress;
  const stepKey = `${phase}:${pos}:${s.bidSeq}:${s.history.length}`;
  if (phase === 'lobby') {
    const enough = Object.keys(s.players).length >= MIN_PLAYERS;
    const banked = bankState(s) === 'done';
    return {
      back: banked ? '收回發的錢' : null,
      next: '開始遊戲',
      nextBlockedReason: enough ? (banked ? null : '先按銀行發錢') : '至少 3 人才能開始',
      backConfirm: null,
      stepKey,
    };
  }
  return { back: '回到大廳', next: null, nextBlockedReason: null, backConfirm: null, stepKey };
}
