import { MIN_PLAYERS } from './constants';
import type { Amount, GameState, PlayerId } from './types';

const inLobby = (s: GameState) => s.progress.phase === 'lobby';

export function bankState(s: GameState): 'ready' | 'too-few' | 'done' {
  if (s.progress.banked) return 'done';
  return Object.keys(s.players).length >= MIN_PLAYERS ? 'ready' : 'too-few';
}

export function setAmount(s: GameState, amount: Amount): GameState {
  if (!inLobby(s) || s.progress.banked) return s;
  return { ...s, settings: { amount } };
}

export function bank(s: GameState): GameState {
  if (!inLobby(s) || bankState(s) !== 'ready') return s;
  const money: Record<PlayerId, number> = {};
  for (const id of Object.keys(s.players)) money[id] = s.settings.amount;
  return { ...s, progress: { ...s.progress, banked: true, money }, history: [...s.history, s.progress] };
}

// A player who joins a banked lobby gets the full amount at once.
export function paidOnJoin(s: GameState, playerId: PlayerId): GameState {
  if (!s.progress.banked) return s;
  return { ...s, progress: { ...s.progress, money: { ...s.progress.money, [playerId]: s.settings.amount } } };
}

export function kickInLobby(s: GameState, playerId: PlayerId): GameState {
  if (!inLobby(s) || !(playerId in s.players)) return s;
  const { [playerId]: _p, ...players } = s.players;
  const { [playerId]: _m, ...money } = s.progress.money;
  const { [playerId]: _g, ...giftNo } = s.giftNo;
  return {
    ...s,
    players,
    kicked: { ...s.kicked, [playerId]: true },
    giftNo,
    order: null,
    progress: { ...s.progress, money },
  };
}

// The gate and the move to 'numbers'; reduceFlow.assignNumbers deals the numbers.
export function nextInLobby(s: GameState): GameState {
  if (!inLobby(s) || bankState(s) !== 'done' || Object.keys(s.players).length < MIN_PLAYERS) return s;
  return { ...s, progress: { ...s.progress, phase: 'numbers' }, history: [...s.history, s.progress] };
}
