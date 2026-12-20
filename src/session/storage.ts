import type { PlayerId } from '../game/types';

export interface PlayerSession { room: string; playerId: PlayerId }

const PLAYER_KEY = 'gift-auction:player';
const hostKeyName = (code: string) => `gift-auction:host:${code}`;

export function loadPlayerSession(st: Storage = localStorage): PlayerSession | null {
  try {
    const raw = st.getItem(PLAYER_KEY);
    if (raw === null) return null;
    const v: unknown = JSON.parse(raw);
    if (typeof v !== 'object' || v === null) return null;
    const { room, playerId } = v as Record<string, unknown>;
    return typeof room === 'string' && typeof playerId === 'string' ? { room, playerId } : null;
  } catch {
    return null;
  }
}

export function savePlayerSession(s: PlayerSession, st: Storage = localStorage): void {
  st.setItem(PLAYER_KEY, JSON.stringify(s));
}

export function clearPlayerSession(st: Storage = localStorage): void {
  st.removeItem(PLAYER_KEY);
}

export function loadHostKey(code: string, st: Storage = localStorage): string | null {
  return st.getItem(hostKeyName(code));
}

export function saveHostKey(code: string, key: string, st: Storage = localStorage): void {
  st.setItem(hostKeyName(code), key);
}
