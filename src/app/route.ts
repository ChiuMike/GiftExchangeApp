import { useMemo, useSyncExternalStore } from 'react';
import { isRoomCode } from '../game/roomCode';

export type Route =
  | { kind: 'home' }
  | { kind: 'player'; code: string; resumed: boolean }
  | { kind: 'host'; code: string }
  | { kind: 'hostTakeover'; code: string; hostKey: string };

export function parseRoute(search: string): Route {
  const q = new URLSearchParams(search);
  const code = (q.get('room') ?? '').toUpperCase();
  if (!isRoomCode(code)) return { kind: 'home' };
  if (q.get('role') === 'host') return { kind: 'host', code };
  const hostKey = q.get('hostKey');
  if (hostKey) return { kind: 'hostTakeover', code, hostKey };
  return { kind: 'player', code, resumed: q.get('resumed') === '1' };
}

// Changes only the query string; the pathname stays. Fires popstate so useRoute re-reads.
export function navigate(search: string, replace = false): void {
  const url = window.location.pathname + search;
  if (replace) window.history.replaceState(null, '', url);
  else window.history.pushState(null, '', url);
  window.dispatchEvent(new PopStateEvent('popstate'));
}

// Takes resumed=1 off the address, in place: the welcome strip is done with, after a reload too.
export function dropResumed(): void {
  const q = new URLSearchParams(window.location.search);
  q.delete('resumed');
  navigate('?' + q.toString(), true);
}

const subscribe = (onChange: () => void) => {
  window.addEventListener('popstate', onChange);
  return () => window.removeEventListener('popstate', onChange);
};
const getSearch = () => window.location.search;

export function useRoute(): Route {
  const search = useSyncExternalStore(subscribe, getSearch);
  return useMemo(() => parseRoute(search), [search]);
}
