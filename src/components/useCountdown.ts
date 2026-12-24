import { useEffect, useState } from 'react';
import { BID_MS } from '../game/constants';

// Whole seconds left, rounded up and kept within 0..15: the ring shows 15 until a second has gone by.
export function secondsLeft(deadline: number, nowMs: number): number {
  return Math.min(BID_MS / 1000, Math.max(0, Math.ceil((deadline - nowMs) / 1000)));
}

// The seconds left until `deadline` (server ms), by this device's clock plus `offset`. One timer set for the
// next change, so the screen renders once per displayed second, not once per frame.
export function useCountdown(deadline: number, offset: number): number {
  const [seconds, setSeconds] = useState(() => secondsLeft(deadline, Date.now() + offset));
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      const left = deadline - (Date.now() + offset);
      setSeconds(secondsLeft(deadline, Date.now() + offset));
      if (left > 0) timer = setTimeout(tick, left % 1000 || 1000); // the next whole second boundary
    };
    tick();
    return () => clearTimeout(timer);
  }, [deadline, offset]);
  return seconds;
}
