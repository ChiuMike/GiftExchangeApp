import { DEFAULT_AMOUNT, MIN_PLAYERS } from './constants';
import { emptyProgress } from './hydrate';
import { joinProblem } from './join';
import { normalizeNickname } from './nickname';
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
  return {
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
  };
}

function reduceHost(state: GameState, event: HostEvent): GameState {
  switch (event.type) {
    case 'next':
      if (state.progress.phase !== 'lobby' || Object.keys(state.players).length < MIN_PLAYERS) return state;
      return {
        ...state,
        progress: { ...state.progress, phase: 'numbers' }, // Task 2 assigns the numbers
        history: [...state.history, state.progress],
      };
    case 'back': {
      if (state.history.length === 0) return state;
      return {
        ...state,
        progress: state.history[state.history.length - 1],
        history: state.history.slice(0, -1),
      };
    }
    case 'bank':
    case 'setAmount':
    case 'closeLot':
    case 'expire':
      return state; // later tasks
    case 'kick':
      if (state.progress.phase !== 'lobby' || !(event.playerId in state.players)) return state;
      return {
        ...state,
        players: omit(state.players, event.playerId),
        kicked: { ...state.kicked, [event.playerId]: true },
      };
  }
}

export function reduce(state: GameState, event: GameEvent): GameState {
  if (event.from === 'host') return reduceHost(state, event.event);
  return event.intent.type === 'join' ? reduceJoin(state, event.intent) : state; // bids: a later task
}
