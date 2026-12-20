import type { GameState, JoinFailure, Phase, Player, PlayerId } from './types';

export interface PublicState { code: string; phase: Phase; players: Record<PlayerId, Player>; joinOpen: boolean }
export type PlayerStatus = 'none' | 'joined' | 'kicked';
export interface PrivateState { status: PlayerStatus; joinError: JoinFailure | null }

export function toPublic(s: GameState): PublicState {
  return {
    code: s.code,
    phase: s.progress.phase,
    players: s.players,
    joinOpen: s.progress.phase === 'lobby',
  };
}

export function toPrivate(s: GameState, id: PlayerId): PrivateState {
  const status: PlayerStatus = id in s.players ? 'joined' : id in s.kicked ? 'kicked' : 'none';
  return { status, joinError: s.joinErrors[id] ?? null };
}

export function privateIds(s: GameState): PlayerId[] {
  return [...new Set([...Object.keys(s.players), ...Object.keys(s.kicked), ...Object.keys(s.joinErrors)])];
}
