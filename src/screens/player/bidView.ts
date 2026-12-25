import { bidAccepted, bidReach, type BidSeat } from '../../game/auction';
import type { BidStatus } from '../../game/projections';
import type { BidKind } from '../../game/types';

export interface BidViewInput { money: number; price: number; count: number; status: BidStatus }
export interface BidView {
  enabled: Record<BidKind, boolean>;
  allinLabel: string;                          // 「全押 1,000」, or 「全押跟價 1,000」 when pressing it would tie the price
  hint: { text: string; at: 'plus100' | 'plus500' | 'all'; tone: 'plain' | 'top' | 'tied' } | null;
}

const yuan = (n: number) => n.toLocaleString('en-US');

// What the bidding phone shows, from this player's money and standing alone. Whether the gift on stage is
// theirs is deliberately not an input: the owner's phone looks like anyone's (design §4.5).
export function bidView({ money, price, count, status }: BidViewInput): BidView {
  const isLeader = status === 'top' || status === 'tied';
  const seat: BidSeat = {
    money, price, count,
    isLeader,
    leaderCount: status === 'top' ? 1 : status === 'tied' ? 2 : 0,
  };
  const enabled = {
    plus50: bidAccepted('plus50', seat),
    plus100: bidAccepted('plus100', seat),
    plus500: bidAccepted('plus500', seat),
    allin: bidAccepted('allin', seat),
  };
  // 跟價 only when the press would follow the price: a leader is already at it
  const allinLabel = `${money === price && count > 0 && !isLeader ? '全押跟價' : '全押'} ${yuan(money)}`;

  let hint: BidView['hint'] = null;
  if (status === 'top') {
    hint = { text: '你現在出價最高！', at: 'all', tone: 'top' };
  } else if (status === 'tied') {
    hint = { text: '你跟別人同價，等倒數結束抽籤', at: 'all', tone: 'tied' };
  } else if (!enabled.plus50 && !enabled.plus100 && !enabled.plus500) {
    hint = { text: '錢不夠再加價了', at: 'all', tone: 'plain' };
  } else {
    // +50 is the cheapest: if it were out of reach, all three would be
    const at = !enabled.plus100 ? 'plus100' : !enabled.plus500 ? 'plus500' : null;
    if (at) hint = { text: `出到 ${yuan(bidReach(at, seat))} 元，錢不夠`, at, tone: 'plain' };
  }
  return { enabled, allinLabel, hint };
}
