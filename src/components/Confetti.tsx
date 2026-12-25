import { useLayoutEffect, useRef, useState } from 'react';
import { seeded } from '../game/rng';
import styles from './Confetti.module.css';
import type { CSSVars } from './decor/cssVars';
import { STAGE_W } from './stageScale';

interface ConfettiProps {
  variant: 'host' | 'phone';
  play: boolean; // false: nothing is thrown (a reload of a sale already seen)
}

// sold-host.html and sold-phone.html throwConfetti / makeConfetti: paper strips and dots that fall once.
// Under reduced motion they stay where the mockup stops them.
export function Confetti({ variant, play }: ConfettiProps) {
  const layer = useRef<HTMLDivElement>(null);
  const [pieces, setPieces] = useState<CSSVars[]>([]);
  useLayoutEffect(() => {
    if (!play) setPieces([]);
    else if (variant === 'phone') setPieces(phonePieces());
    else if (layer.current) setPieces(hostPieces(layer.current));
  }, [variant, play]);
  return (
    <div ref={layer} className={styles[variant]} aria-hidden="true" data-testid="confetti" data-played={String(play)}>
      {pieces.map((vars, i) => <i key={i} style={vars} />)}
    </div>
  );
}

const COLORS = ['primary', 'accent', 'team-a', 'success', 'berry', 'accent-soft', 'primary-soft'];
const colour = (rand: number, count: number) => `var(--color-${COLORS[Math.floor(rand * count)]})`;

// 60 pieces over the whole screen, behind the cards, so they never cover the words.
function phonePieces(): CSSVars[] {
  const rand = seeded(7);
  const between = (a: number, b: number) => a + (b - a) * rand();
  return Array.from({ length: 60 }, (_, i) => {
    const dot = rand() < 0.3;
    const w = dot ? between(9, 12) : between(8, 11);
    const h = dot ? w : between(14, 20);
    return {
      '--x': `${(((i + rand()) / 60) * 100).toFixed(2)}%`,
      '--y': `${between(4, 80).toFixed(1)}vh`,
      '--w': `${w.toFixed(1)}px`,
      '--h': `${h.toFixed(1)}px`,
      '--round': dot ? '50%' : '3px',
      '--c': colour(rand(), 6),
      '--r': `${Math.round(between(-80, 80))}deg`,
      '--spin': `${Math.round(between(360, 900)) * (rand() < 0.5 ? 1 : -1)}deg`,
      '--dur': `${between(2.2, 3.4).toFixed(2)}s`,
      '--wait': `${between(0, 0.6).toFixed(2)}s`,
    };
  });
}

// What the host's confetti keeps clear of where it stops: the gift row's words and picture, the buttons, and
// whatever the screen marks data-confetti-avoid.
const AVOID = '[data-testid="gift-row"] :is(p, h1, [data-light-ui], [aria-hidden]), button, [data-confetti-avoid]';

// 46 pieces in stage px, over the column right of the player list.
function hostPieces(layer: HTMLElement): CSSVars[] {
  const stage = layer.parentElement as HTMLElement;
  const box = layer.getBoundingClientRect();
  const k = box.width / STAGE_W;
  if (k === 0) return []; // nothing laid out to measure
  const keepOut = [...stage.querySelectorAll(AVOID)].map((el) => {
    const r = el.getBoundingClientRect();
    return [(r.left - box.left) / k - 10, (r.top - box.top) / k - 10, (r.right - box.left) / k + 10, (r.bottom - box.top) / k + 10];
  });
  const list = stage.querySelector('[aria-label="玩家名單"]');
  const x0 = (list ? (list.getBoundingClientRect().right - box.left) / k : 0) + 14;
  const rand = seeded(20261222);
  const pieces: CSSVars[] = [];
  for (let tries = 0; pieces.length < 46 && tries < 2000; tries++) {
    const round = rand() < 0.3;
    const w = round ? 12 : 9 + Math.round(rand() * 3);
    const h = round ? 12 : 15 + Math.round(rand() * 5);
    const x = x0 + rand() * (1262 - x0 - w);
    const y = 44 + rand() ** 1.5 * 600; // just thrown: more in the upper half
    const reach = Math.max(w, h) / 2 + 2;
    const cx = x + w / 2;
    const cy = y + h / 2;
    if (keepOut.some(([l, t, r, b]) => cx + reach > l && cx - reach < r && cy + reach > t && cy - reach < b)) continue;
    pieces.push({
      '--x': `${x.toFixed(1)}px`,
      '--y': `${y.toFixed(1)}px`,
      '--w': `${w}px`,
      '--h': `${h}px`,
      '--c': colour(rand(), 7),
      '--round': round ? '50%' : '3px',
      '--r': `${Math.round(rand() * 360)}deg`,
      '--dur': `${(2.4 + rand() * 1.2).toFixed(2)}s`,
      '--wait': `${(rand() * 0.6).toFixed(2)}s`,
    });
  }
  return pieces;
}
