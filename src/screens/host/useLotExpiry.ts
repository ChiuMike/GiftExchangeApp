import { useEffect, useRef } from 'react';
import { GRACE_MS } from '../../game/constants';
import type { GameState, HostEvent } from '../../game/types';

// A random 32-bit integer for the reducer's draws. The reducer is pure, so the screen supplies it.
export const randomSeed = (): number => crypto.getRandomValues(new Uint32Array(1))[0] ?? 0;

// While a lot is in `bidding`, one timer at the deadline plus the grace, in server time (at once if that is
// past). It is cleared when the phase or deadline changes and on unmount, and each deadline expires once.
export function useLotExpiry(
  state: GameState | null,
  offset: number,
  dispatch: (e: HostEvent) => void,
): void {
  const send = useRef(dispatch);
  send.current = dispatch;
  const expired = useRef<string | null>(null); // the bidding and deadline that already got their expire
  const bid = state?.progress.phase === 'bidding' ? state.progress.bid : null;
  const deadline = bid?.deadline ?? null;
  const seq = bid?.seq ?? null;

  useEffect(() => {
    if (deadline === null) return;
    const key = `${seq}:${deadline}`;
    if (expired.current === key) return;
    const timer = setTimeout(() => {
      expired.current = key;
      send.current({ type: 'expire', now: Date.now() + offset, seed: randomSeed() });
    }, Math.max(0, deadline + GRACE_MS - (Date.now() + offset)));
    return () => clearTimeout(timer);
  }, [deadline, seq, offset]);
}
