import { MIN_PLAYERS } from './constants';
import { afterLot } from './auction';
import { bankState } from './reduceLobby';
import type { PublicLot } from './projections';
import type { GameState } from './types';

export interface BackConfirm { question: string; note: string; confirmLabel: string }
export type NextLabel = '下一件' | '流標重拍' | '看結果';

// What the › reads once a lot is over. The phones are told the same (PublicState.next).
export function nextLabel(s: GameState): NextLabel {
  const after = afterLot(s);
  return after === 'nextLot' ? '下一件' : after === 'reauction' ? '流標重拍' : '看結果';
}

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
  const plain = (back: string | null, next: string | null): NavLabels =>
    ({ back, next, nextBlockedReason: null, backConfirm: null, stepKey });
  switch (phase) {
    case 'numbers': return plain('回到大廳', '拍賣開始');
    case 'auctionStart': return plain('回到禮物號碼', '抽第一件');
    case 'giftUp': return plain(s.progress.round === 1 && pos === 0 ? '回到拍賣開始' : '回到上一件', '開始出價');
    case 'bidding':
      return {
        back: '取消這件的出價', next: '下一件', nextBlockedReason: '倒數結束後才能按下一件',
        backConfirm: { question: '取消這件的出價？', note: '這件的出價會全部取消，回到上場畫面', confirmLabel: '取消出價' },
        stepKey,
      };
    case 'sold':
    case 'passed': {
      const next = nextLabel(s);
      return phase === 'sold'
        ? {
          ...plain('取消這次成交', next),
          backConfirm: { question: '取消這次成交？', note: '剛剛這件的成交會取消，錢退回去，這件重新介紹、重新出價', confirmLabel: '取消成交' },
        }
        : {
          ...plain('這件重新出價', next),
          backConfirm: { question: '這件重新出價？', note: '回到這件的上場畫面，重新出價', confirmLabel: '重新出價' },
        };
    }
    case 'results': return plain('回到最後一件', null);
  }
}

// 「第 3 件／共 16 件」, and in round 2 「流標重拍 第 1 件／共 2 件」.
export function lotLabel(lot: PublicLot): string {
  return `${lot.round === 2 ? '流標重拍 ' : ''}第 ${lot.n} 件／共 ${lot.total} 件`;
}
