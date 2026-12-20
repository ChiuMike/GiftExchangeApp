import type { StageFit } from '../stageScale';
import { seeded } from './seeded';

// The string of lights (style guide §5.1), as data: every SPAN stage units the wire dips once
// and three bulbs hang from it.
export const SPAN = 160;
export const GARLAND_H = 40; // host garland height, stage units
const HANGS: readonly (readonly [x: number, y: number, angle: number])[] = [
  [40, 11.5, 10],
  [80, 14, -4],
  [120, 11.5, -10],
];

// The five bulb colours in order; bulb 0 (the first at the stage's left edge) takes the first.
// The third is cream, not green: a green bulb disappears on the green backdrop.
export const BULB_COLORS = [
  'var(--color-berry)',
  'var(--color-accent)',
  'var(--color-accent-soft)',
  'var(--color-team-a)',
  'var(--color-primary)',
] as const;

export interface Bulb {
  n: number; // bulb number, 0 at the stage's left edge, negative to its left
  x: number;
  y: number;
  angle: number;
  color: number; // index into BULB_COLORS
  cycle: number; // twinkle period, s (2.2–6)
  dim: number; // darkest shade opacity (0.30–0.55)
  delay: number; // negative animation delay, s
}

// The bulbs on spans first … last − 1. Each bulb's rhythm is seeded by its number, so it keeps its
// own period, phase and depth whenever the garland is drawn again.
export function garlandBulbs(first: number, last: number): Bulb[] {
  const bulbs: Bulb[] = [];
  for (let i = first; i < last; i++) {
    HANGS.forEach(([x, y, angle], j) => {
      const n = 3 * i + j;
      const rand = seeded(n * 7919 + 101);
      const cycle = 2.2 + rand() * 3.8;
      const dim = 0.3 + rand() * 0.25;
      const delay = -rand() * cycle;
      bulbs.push({ n, x: i * SPAN + x, y, angle, color: ((n % 5) + 5) % 5, cycle, dim, delay });
    });
  }
  return bulbs;
}

// The wire over spans first … last − 1: a quadratic dip from y 4 down to 24 and back.
export function garlandWire(first: number, last: number): string {
  let d = `M${first * SPAN} 4`;
  for (let i = first; i < last; i++) d += ` Q${i * SPAN + SPAN / 2} 24 ${(i + 1) * SPAN} 4`;
  return d;
}

// The spans that cover the whole window width, in stage units, aligned to the stage.
// None in a window of zero width or height (scale 0), where the range would be infinite.
export function garlandSpans(fit: StageFit, viewW: number): [first: number, last: number] {
  if (!(fit.scale > 0)) return [0, 0];
  const x0 = -fit.left / fit.scale;
  const x1 = (viewW - fit.left) / fit.scale;
  return [Math.floor(x0 / SPAN), Math.ceil(x1 / SPAN)];
}
