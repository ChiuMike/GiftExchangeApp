import { BID_MS } from './constants';
import { bidAccepted, bidReach, canBid, stageGift } from './auction';
import type { GameState, Intent } from './types';

export function startBidding(s: GameState, now: number): GameState {
  const seq = s.bidSeq + 1;
  return {
    ...s,
    bidSeq: seq,
    history: [...s.history, s.progress],
    progress: {
      ...s.progress,
      phase: 'bidding',
      bid: { seq, price: 0, count: 0, leaders: [], deadline: now + BID_MS, mine: {}, outbid: {} },
    },
  };
}

export function reduceBid(s: GameState, intent: Extract<Intent, { type: 'bid' }>): GameState {
  const { bid, phase } = s.progress;
  const gift = stageGift(s.progress);
  const id = intent.playerId;
  if (phase !== 'bidding' || !bid || gift === null) return s;
  if (intent.seq !== bid.seq || intent.at > bid.deadline) return s;
  if (!canBid(s, id, gift)) return s;
  const seat = {
    money: s.progress.money[id] ?? 0, price: bid.price, count: bid.count,
    isLeader: bid.leaders.includes(id), leaderCount: bid.leaders.length,
  };
  if (!bidAccepted(intent.kind, seat)) return s;
  const reach = bidReach(intent.kind, seat);
  const { [id]: _cleared, ...outbid } = bid.outbid;
  const raised = reach > bid.price;
  const next = {
    ...bid,
    count: bid.count + 1,
    mine: { ...bid.mine, [id]: reach },
    deadline: intent.at + BID_MS,
    price: reach,
    leaders: raised ? [id] : [...bid.leaders, id],
    outbid: raised
      ? { ...outbid, ...Object.fromEntries(bid.leaders.filter((l) => l !== id).map((l) => [l, true as const])) }
      : outbid,
  };
  return { ...s, progress: { ...s.progress, bid: next } };
}
