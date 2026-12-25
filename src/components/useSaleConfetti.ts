import { useLayoutEffect, useState } from 'react';
import type { PublicState } from '../game/projections';
import { clearConfettiShown, loadConfettiShown, saveConfettiShown } from '../session/storage';

// The sale on screen, or null on any other screen.
export function saleKey({ phase, lot, result }: Pick<PublicState, 'phase' | 'lot' | 'result'>): string | null {
  if (phase !== 'sold' || lot === null || result?.kind !== 'sold') return null;
  return `${lot.round}:${lot.giftNo}:${result.winner}:${result.price}`;
}

// Whether this screen throws confetti: once for each sale this tab sees arrive, so a reload does not replay
// it. Any other screen forgets the sale, so one undone and made again plays again. Call it where every phase
// is seen. `sale` is saleKey's answer, or undefined while the room is not loaded.
export function useSaleConfetti(code: string, sale: string | null | undefined): boolean {
  const [playing, setPlaying] = useState<string | null>(null);
  // before paint, so the confetti is there in the screen's first frame
  useLayoutEffect(() => {
    if (sale === undefined) return;
    if (sale === null) {
      clearConfettiShown(code);
      setPlaying(null);
    } else if (loadConfettiShown(code) !== sale) {
      saveConfettiShown(code, sale);
      setPlaying(sale);
    }
  }, [code, sale]);
  return typeof sale === 'string' && playing === sale;
}
