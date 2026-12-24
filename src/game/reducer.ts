import { DEFAULT_AMOUNT } from './constants';
import { emptyProgress } from './hydrate';
import { joinProblem } from './join';
import { normalizeNickname } from './nickname';
import { assignNumbers, nextAfterLot, nextAuctionStart, nextNumbers } from './reduceFlow';
import { closeBidding, expireBidding, reduceBid, startBidding } from './reduceBid';
import { bank, kickInLobby, nextInLobby, paidOnJoin, setAmount } from './reduceLobby';
import type { GameEvent, GameState, HostEvent, Intent } from './types';

export function createInitialState(code: string): GameState {
  return {
    code,
    players: {},
    kicked: {},
    joinErrors: {},
    nextOrder: 0,
    settings: { amount: DEFAULT_AMOUNT },
    giftNo: {},
    order: null,
    bidSeq: 0,
    progress: emptyProgress(),
    history: [],
  };
}

function omit<T>(record: Record<string, T>, key: string): Record<string, T> {
  const { [key]: _removed, ...rest } = record;
  return rest;
}

function reduceJoin(state: GameState, intent: Extract<Intent, { type: 'join' }>): GameState {
  if (intent.playerId in state.players) return state;
  const problem = joinProblem(state.players, state.progress.phase === 'lobby', intent);
  if (problem) {
    return {
      ...state,
      joinErrors: { ...state.joinErrors, [intent.playerId]: { error: problem, attempt: intent.attempt } },
    };
  }
  return paidOnJoin({
    ...state,
    players: {
      ...state.players,
      [intent.playerId]: {
        id: intent.playerId,
        nickname: normalizeNickname(intent.nickname),
        avatar: intent.avatar,
        order: state.nextOrder,
      },
    },
    nextOrder: state.nextOrder + 1,
    joinErrors: omit(state.joinErrors, intent.playerId),
    kicked: omit(state.kicked, intent.playerId) as GameState['kicked'],
  }, intent.playerId);
}

function reduceNext(state: GameState, seed: number, now: number): GameState {
  switch (state.progress.phase) {
    case 'lobby': {
      const gated = nextInLobby(state);
      return gated === state ? state : assignNumbers(gated, seed);
    }
    case 'numbers': return nextNumbers(state);
    case 'auctionStart': return nextAuctionStart(state, seed);
    case 'sold':
    case 'passed': return nextAfterLot(state);
    case 'giftUp': return startBidding(state, now);
    default: return state; // bidding ends by closeLot / expire; results: nothing to do
  }
}

function reduceHost(state: GameState, event: HostEvent): GameState {
  switch (event.type) {
    case 'next':
      return reduceNext(state, event.seed, event.now);
    case 'back': {
      if (state.history.length === 0) return state;
      return {
        ...state,
        progress: state.history[state.history.length - 1],
        history: state.history.slice(0, -1),
      };
    }
    case 'bank':
      return bank(state);
    case 'setAmount':
      return setAmount(state, event.amount);
    case 'closeLot':
      return closeBidding(state, event.seed);
    case 'expire':
      return expireBidding(state, event.seed, event.now);
    case 'kick':
      return kickInLobby(state, event.playerId);
  }
}

export function reduce(state: GameState, event: GameEvent): GameState {
  if (event.from === 'host') return reduceHost(state, event.event);
  return event.intent.type === 'join' ? reduceJoin(state, event.intent) : reduceBid(state, event.intent);
}
