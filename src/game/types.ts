export type PlayerId = string;
export type AvatarId = string;
export type Phase = 'lobby' | 'numbers' | 'auctionStart' | 'giftUp' | 'bidding' | 'sold' | 'passed' | 'results';
export type GiftNo = number;
export type Amount = 500 | 1000 | 2000;
export type BidKind = 'plus50' | 'plus100' | 'plus500' | 'allin';
export interface Player { id: PlayerId; nickname: string; avatar: AvatarId; order: number }
export type JoinError = 'room-full' | 'game-started' | 'nickname-empty'
  | 'nickname-too-long' | 'nickname-taken' | 'avatar-taken' | 'avatar-invalid';
export interface JoinFailure { error: JoinError; attempt: string }
export interface Settings { amount: Amount }
export interface Win { giftNo: GiftNo; price: number; byDraw: boolean }
export interface Bidding {
  seq: number;                        // GameState.bidSeq when this bidding started
  price: number; count: number;       // current price, accepted bids so far
  leaders: PlayerId[];                // one = sole highest; two or more = the tie list
  deadline: number;                   // server ms
  mine: Record<PlayerId, number>;     // each bidder's latest accepted amount on this lot
  outbid: Record<PlayerId, true>;     // was a leader, has been passed, has not bid again
}
export type LotResult =
  | { kind: 'sold'; winner: PlayerId; price: number; tied: PlayerId[] }
  | { kind: 'passed' };
export interface Progress {            // undoable
  phase: Phase;
  banked: boolean;
  money: Record<PlayerId, number>;    // empty until the bank pays out
  won: Record<PlayerId, Win>;
  round: 1 | 2;                       // 2 = 流標重拍
  queue: GiftNo[]; pos: number;       // this round's lots; pos = the one on stage, -1 before the first
  passed: GiftNo[];                   // passed in round 1, in order
  unsold: GiftNo[];                   // passed again in round 2
  bid: Bidding | null;                // set only in 'bidding'
  result: LotResult | null;           // set only in 'sold' / 'passed'
}
export interface GameState {
  code: string;
  players: Record<PlayerId, Player>; // player data: never undone
  kicked: Record<PlayerId, true>;
  joinErrors: Record<PlayerId, JoinFailure>;
  nextOrder: number;
  settings: Settings;                 // never undone
  giftNo: Record<PlayerId, GiftNo>;   // never undone: a number stays with its person
  order: GiftNo[] | null;             // never undone: round 1's drawn order; null = draw again
  bidSeq: number;                     // never undone: +1 each time bidding starts
  progress: Progress;
  history: Progress[]; // one pushed per press of the next button
}
export type HostEvent =
  | { type: 'next'; seed: number; now: number }
  | { type: 'back' }
  | { type: 'kick'; playerId: PlayerId }
  | { type: 'bank' }
  | { type: 'setAmount'; amount: Amount }
  | { type: 'closeLot'; seed: number }               // 提早成交／提早流標
  | { type: 'expire'; seed: number; now: number };   // the deadline passed
export interface JoinRequest { playerId: PlayerId; nickname: string; avatar: AvatarId }
export type Intent =
  | ({ type: 'join'; attempt: string } & JoinRequest) // attempt: fresh id per press of Join
  | { type: 'bid'; playerId: PlayerId; kind: BidKind; seq: number; at: number }; // at = server time of the write
export type GameEvent = { from: 'host'; event: HostEvent } | { from: 'player'; intent: Intent };
