import { useEffect, useState } from 'react';
import { onValue, ref } from 'firebase/database';
import { hydratePrivate, hydratePublic } from '../game/hydrate';
import type { PlayerId } from '../game/types';
import type { PrivateState, PublicState } from '../game/projections';
import { getFirebase } from './firebase';
import { P } from './paths';
import { watchPresence } from './presence';
import type { RoomMeta } from './room';
import { watchServerOffset } from './serverTime';

export type Loadable<T> = { status: 'loading' } | { status: 'missing' } | { status: 'ready'; data: T };

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object';

// RTDB drops null and empty objects, so restore them on read.
export function normalizePublic(val: unknown): Loadable<PublicState> {
  if (!isObj(val)) return { status: 'missing' };
  return { status: 'ready', data: hydratePublic(val) };
}

export function normalizePrivate(val: unknown): Loadable<PrivateState> {
  if (!isObj(val)) return { status: 'missing' };
  return { status: 'ready', data: hydratePrivate(val) };
}

export function normalizeMeta(val: unknown): Loadable<RoomMeta> {
  if (!isObj(val)) return { status: 'missing' };
  return { status: 'ready', data: { ...(val as unknown as RoomMeta), hostSession: (val.hostSession ?? null) as RoomMeta['hostSession'] } };
}

function useNode<T>(path: string | null, normalize: (v: unknown) => Loadable<T>): Loadable<T> {
  const [state, setState] = useState<{ path: string | null; value: Loadable<T> }>({
    path,
    value: { status: 'loading' },
  });
  useEffect(() => {
    if (path === null) return;
    setState({ path, value: { status: 'loading' } });
    return onValue(
      ref(getFirebase().db, path),
      (snap) => setState({ path, value: normalize(snap.val()) }),
      (e) => {
        console.error(`subscription to ${path} failed`, e);
        setState({ path, value: { status: 'missing' } });
      },
    );
    // normalize is a stable module-level function
  }, [path]);
  if (path === null) return { status: 'missing' };
  // A stale value from a previous key must not leak through for one render.
  return state.path === path ? state.value : { status: 'loading' };
}

export const usePublic = (code: string): Loadable<PublicState> => useNode(P.pub(code), normalizePublic);

export const usePrivate = (code: string, playerId: PlayerId | null): Loadable<PrivateState> =>
  useNode(playerId === null ? null : P.priv(code, playerId), normalizePrivate);

export const useMeta = (code: string): Loadable<RoomMeta> => useNode(P.meta(code), normalizeMeta);

export type Presence = Loadable<Record<PlayerId, true>>;

// Nobody is offline until the first snapshot says who is online.
export const isOffline = (online: Presence, id: PlayerId): boolean => online.status === 'ready' && !online.data[id];

export function usePresence(code: string): Presence {
  const [state, setState] = useState<{ code: string; online: Presence }>({ code, online: { status: 'loading' } });
  useEffect(() => {
    setState({ code, online: { status: 'loading' } });
    return watchPresence(getFirebase().db, code, (data) => setState({ code, online: { status: 'ready', data } }));
  }, [code]);
  return state.code === code ? state.online : { status: 'loading' };
}

// Server time minus this machine's clock; 0 until the database has reported it.
export function useServerOffset(): number {
  const [offset, setOffset] = useState(0);
  useEffect(() => watchServerOffset(getFirebase().db, setOffset), []);
  return offset;
}
