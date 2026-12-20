export type PlayerId = string;
export type AvatarId = string;
export type Phase = 'lobby' | 'started'; // extended from phase 2
export interface Player { id: PlayerId; nickname: string; avatar: AvatarId; order: number }
export interface Progress { phase: Phase } // undoable game progress
export type JoinError = 'room-full' | 'game-started' | 'nickname-empty'
  | 'nickname-too-long' | 'nickname-taken' | 'avatar-taken' | 'avatar-invalid';
export interface JoinFailure { error: JoinError; attempt: string }
export interface GameState {
  code: string;
  players: Record<PlayerId, Player>; // player data: never undone
  kicked: Record<PlayerId, true>;
  joinErrors: Record<PlayerId, JoinFailure>;
  nextOrder: number;
  progress: Progress;
  history: Progress[]; // one pushed per press of the next button
}
export type HostEvent = { type: 'next' } | { type: 'back' } | { type: 'kick'; playerId: PlayerId };
export interface JoinRequest { playerId: PlayerId; nickname: string; avatar: AvatarId }
export type Intent = { type: 'join'; attempt: string } & JoinRequest; // attempt: fresh id per press of Join
export type GameEvent = { from: 'host'; event: HostEvent } | { from: 'player'; intent: Intent };
