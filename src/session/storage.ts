import type { PlayerId } from '../game/types';

export interface PlayerSession { room: string; playerId: PlayerId }

const PLAYER_KEY = 'gift-auction:player';
const hostKeyName = (code: string) => `gift-auction:host:${code}`;

// Every access goes through this, inside a try: with storage blocked (Safari's "Block All Cookies"),
// reading the localStorage global itself throws, and a full or old private-mode storage refuses writes.
// Then nothing is saved and nothing reads back: no saved player, no host key.
function attempt<T>(fallback: T, use: (st: Storage) => T, st?: Storage): T {
  try {
    return use(st ?? localStorage);
  } catch {
    return fallback;
  }
}

export function loadPlayerSession(st?: Storage): PlayerSession | null {
  return attempt(null, (s) => {
    const raw = s.getItem(PLAYER_KEY);
    if (raw === null) return null;
    const v: unknown = JSON.parse(raw);
    if (typeof v !== 'object' || v === null) return null;
    const { room, playerId } = v as Record<string, unknown>;
    return typeof room === 'string' && typeof playerId === 'string' ? { room, playerId } : null;
  }, st);
}

export function savePlayerSession(session: PlayerSession, st?: Storage): void {
  attempt(undefined, (s) => s.setItem(PLAYER_KEY, JSON.stringify(session)), st);
}

export function clearPlayerSession(st?: Storage): void {
  attempt(undefined, (s) => s.removeItem(PLAYER_KEY), st);
}

export function loadHostKey(code: string, st?: Storage): string | null {
  return attempt(null, (s) => s.getItem(hostKeyName(code)), st);
}

export function saveHostKey(code: string, key: string, st?: Storage): void {
  attempt(undefined, (s) => s.setItem(hostKeyName(code), key), st);
}

// 結束派對: the room is gone, so its key is no use any more.
export function clearHostKey(code: string, st?: Storage): void {
  attempt(undefined, (s) => s.removeItem(hostKeyName(code)), st);
}

// The money this tab last saw for a player, per room and player (sessionStorage: a reload keeps it, a
// new tab starts over). useMoneyArrival plays the coins only when money goes from 0 to more.
const seenMoneyKey = (code: string, playerId: string) => `gift-auction:money:${code}:${playerId}`;

export function loadSeenMoney(code: string, playerId: string): number | null {
  return attempt(null, () => {
    const raw = sessionStorage.getItem(seenMoneyKey(code, playerId));
    const n = raw === null ? NaN : Number(raw);
    return Number.isFinite(n) ? n : null;
  });
}

export function saveSeenMoney(code: string, playerId: string, money: number): void {
  attempt(undefined, () => sessionStorage.setItem(seenMoneyKey(code, playerId), String(money)));
}

// The last sale this tab threw confetti for, per room (sessionStorage, like the money above).
const confettiKey = (code: string) => `gift-auction:confetti:${code}`;

export function loadConfettiShown(code: string): string | null {
  return attempt(null, () => sessionStorage.getItem(confettiKey(code)));
}

export function saveConfettiShown(code: string, sale: string): void {
  attempt(undefined, () => sessionStorage.setItem(confettiKey(code), sale));
}

export function clearConfettiShown(code: string): void {
  attempt(undefined, () => sessionStorage.removeItem(confettiKey(code)));
}
