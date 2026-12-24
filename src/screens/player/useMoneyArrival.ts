import { useEffect, useLayoutEffect, useState } from 'react';
import { loadSeenMoney, saveSeenMoney } from '../../session/storage';

// waiting-phone.html ?v=bank: the first coin lands in the wallet at LAND_MS (the number changes),
// the 「到手」 bubble stays until TOAST_MS, shrinks back for LEAVE_MS, and a quiet note stays.
export const LAND_MS = 600;
export const TOAST_MS = 3600;
export const LEAVE_MS = 300;

export type Arrival = 'idle' | 'playing' | 'leaving' | 'settled';

// Money going from nothing (0, or never seen on this tab) to more is an arrival. A reload sees the
// same amount again, and an amount that was already there is not one.
export function isArrival(seen: number | null, money: number): boolean {
  return (seen ?? 0) === 0 && money > 0;
}

// The wallet's number and the stage of the bank's arrival animation, for the waiting page. `money` is
// null until this player's private state has loaded: nothing is judged or saved before that, so a
// reload does not overwrite the amount it came with. `shown` is the number for the wallet: still 0
// until the first coin lands.
export function useMoneyArrival(code: string, playerId: string, money: number | null): { shown: number; phase: Arrival } {
  const [phase, setPhase] = useState<Arrival>('idle');
  const [landed, setLanded] = useState(false);

  // Before paint, so the wallet never shows the new amount for a frame before the coins.
  useLayoutEffect(() => {
    if (money === null) return;
    const seen = loadSeenMoney(code, playerId);
    saveSeenMoney(code, playerId, money);
    if (isArrival(seen, money)) {
      setLanded(false);
      setPhase('playing');
    } else if (money === 0) {
      setPhase('idle'); // taken back: the next bank plays again
    }
  }, [code, playerId, money]);

  const running = phase === 'playing' || phase === 'leaving';
  useEffect(() => {
    if (!running) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timers = [
      window.setTimeout(() => setLanded(true), reduce ? 0 : LAND_MS),
      window.setTimeout(() => setPhase('leaving'), TOAST_MS),
      window.setTimeout(() => setPhase('settled'), TOAST_MS + LEAVE_MS),
    ];
    return () => timers.forEach((t) => window.clearTimeout(t));
  }, [running]);

  return { shown: phase === 'playing' && !landed ? 0 : (money ?? 0), phase };
}
