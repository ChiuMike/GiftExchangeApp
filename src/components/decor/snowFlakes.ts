import { seeded } from './seeded';

// The falling snow (style guide §5.2), ported from makeSnow() in the mockups. Each flake gets its own
// position, size, speed, sway, spin and starting point from a fixed seed, so every load looks the same.
export interface SnowConfig {
  count: number;
  sizes: readonly [number, number, number, number]; // far to near; host sizes are stage units
  lines: readonly [number, number, number, number]; // stroke width in the flake's own 20-wide box: small flakes need thicker lines
  alphas: readonly [number, number, number, number]; // times the 0.75 already in --color-snow
  sway: readonly [min: number, max: number]; // side-to-side amplitude
  seed: number;
}

export const HOST_SNOW: SnowConfig = {
  count: 40,
  sizes: [16, 22, 30, 40],
  lines: [2.2, 1.9, 1.6, 1.4],
  alphas: [0.55, 0.7, 0.85, 1],
  sway: [8, 26],
  seed: 2026,
};

export const PHONE_SNOW: SnowConfig = {
  count: 20,
  sizes: [11, 15, 20, 26],
  lines: [2.2, 1.9, 1.6, 1.4],
  alphas: [0.55, 0.7, 0.85, 1],
  sway: [5, 16],
  seed: 390,
};

export type FlakeShape = 'a' | 'b' | 'c';

// The values are the CSS custom properties the mockups set, already formatted.
export interface Flake {
  shape: FlakeShape;
  x: string; // % of the width: one flake in each of `count` columns, at a random spot in it
  size: string;
  line: string;
  alpha: string;
  fall: string; // top to bottom, 9.4–23 s; far flakes fall slower
  delay: string; // negative, so the snow is already spread out on load
  rest: string; // where the flake stays with reduced motion (2–94% of the height)
  sway: string;
  swayTime: string;
  swayDelay: string;
  spin: string;
  spinDir: 'normal' | 'reverse';
  tilt: string;
}

export function makeFlakes({ count, sizes, lines, alphas, sway, seed }: SnowConfig): Flake[] {
  const rand = seeded(seed);
  const between = (a: number, b: number) => a + (b - a) * rand();
  const flakes: Flake[] = [];
  // The random draws are in the mockup's order, so the same seed places the same flakes.
  for (let i = 0; i < count; i++) {
    const depth = rand();
    const k = depth < 0.35 ? 0 : depth < 0.7 ? 1 : depth < 0.9 ? 2 : 3;
    const shape: FlakeShape = k === 0 ? 'c' : (['a', 'b', 'c'] as const)[Math.floor(rand() * 3)];
    const fall = (20 - 9 * depth) * between(0.85, 1.15);
    const swayTime = between(2.5, 5);
    const x = `${(((i + rand()) / count) * 100).toFixed(2)}%`;
    const delay = `${(-rand() * fall).toFixed(2)}s`;
    const rest = `${between(2, 94).toFixed(1)}vh`;
    const swayPx = `${between(sway[0], sway[1]).toFixed(1)}px`;
    const swayDelay = `${(-rand() * 2 * swayTime).toFixed(2)}s`;
    const spin = `${between(10, 24).toFixed(1)}s`;
    const spinDir = rand() < 0.5 ? 'normal' : 'reverse';
    const tilt = `${Math.round(rand() * 60)}deg`;
    flakes.push({
      shape,
      x,
      size: `${sizes[k]}px`,
      line: String(lines[k]),
      alpha: String(alphas[k]),
      fall: `${fall.toFixed(2)}s`,
      delay,
      rest,
      sway: swayPx,
      swayTime: `${swayTime.toFixed(2)}s`,
      swayDelay,
      spin,
      spinDir,
      tilt,
    });
  }
  return flakes;
}
