import type { PlayerId } from '../game/types';

export interface PlayerSession { room: string; playerId: PlayerId }

const PLAYER_KEY = 'gift-auction:player';
const hostKeyName = (code: string) => `gift-auction:host:${code}`;

// Every access goes through these, inside a try: with storage blocked (Safari's "Block All Cookies"),
// reading the localStorage global itself throws, and a full or old private-mode storage refuses writes.
// What storage did not take is kept here for this page load (null: removed), and wins over storage
// until a write to it succeeds. A reload forgets it.
const unsaved = new Map<string, string | null>();

// a function, so that reading the global happens inside the try
type Store = () => Storage;
const local = (st?: Storage): Store => () => st ?? localStorage;
const tab: Store = () => sessionStorage;

function read(store: Store, key: string): string | null {
  if (unsaved.has(key)) return unsaved.get(key) ?? null;
  try {
    return store().getItem(key);
  } catch {
    return null;
  }
}

// value null removes the key
function write(store: Store, key: string, value: string | null): void {
  try {
    if (value === null) store().removeItem(key);
    else store().setItem(key, value);
    unsaved.delete(key);
  } catch {
    unsaved.set(key, value);
  }
}

export function loadPlayerSession(st?: Storage): PlayerSession | null {
  const raw = read(local(st), PLAYER_KEY);
  if (raw === null) return null;
  let v: unknown;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof v !== 'object' || v === null) return null;
  const { room, playerId } = v as Record<string, unknown>;
  return typeof room === 'string' && typeof playerId === 'string' ? { room, playerId } : null;
}

export function savePlayerSession(session: PlayerSession, st?: Storage): void {
  write(local(st), PLAYER_KEY, JSON.stringify(session));
}

export function clearPlayerSession(st?: Storage): void {
  write(local(st), PLAYER_KEY, null);
}

export function loadHostKey(code: string, st?: Storage): string | null {
  return read(local(st), hostKeyName(code));
}

export function saveHostKey(code: string, key: string, st?: Storage): void {
  write(local(st), hostKeyName(code), key);
}

// 結束派對: the room is gone, so its key is no use any more.
export function clearHostKey(code: string, st?: Storage): void {
  write(local(st), hostKeyName(code), null);
}

// The money this tab last saw for a player, per room and player (sessionStorage: a reload keeps it, a
// new tab starts over). useMoneyArrival plays the coins only when money goes from 0 to more.
const seenMoneyKey = (code: string, playerId: string) => `gift-auction:money:${code}:${playerId}`;

export function loadSeenMoney(code: string, playerId: string): number | null {
  const raw = read(tab, seenMoneyKey(code, playerId));
  const n = raw === null ? NaN : Number(raw);
  return Number.isFinite(n) ? n : null;
}

export function saveSeenMoney(code: string, playerId: string, money: number): void {
  write(tab, seenMoneyKey(code, playerId), String(money));
}

// The last sale this tab threw confetti for, per room (sessionStorage, like the money above).
const confettiKey = (code: string) => `gift-auction:confetti:${code}`;

export function loadConfettiShown(code: string): string | null {
  return read(tab, confettiKey(code));
}

export function saveConfettiShown(code: string, sale: string): void {
  write(tab, confettiKey(code), sale);
}

export function clearConfettiShown(code: string): void {
  write(tab, confettiKey(code), null);
}
