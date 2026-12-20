import type { StageFit } from '../stageScale';

// The snowy scene along the bottom of the host window (style guide §5.3), as pure geometry:
// where the hills run, which props stand where and at what size, given the light UI to avoid.
// Ported from drawScene() in docs/design/phase-1/home.html; SnowScene only measures and renders.
//
// Scene units are stage units: x = 0 is the stage's left edge, y = 0 is the top of the scene,
// and SCENE_H is the bottom of the window. The scene scales with the stage.

// A rectangle in viewport px.
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export const SCENE_H = 200;
export const SCENE_GAP = 6; // light scene parts stay at least this far from light UI (shadows included)
export const SCENE_RIM = 5; // the white rim on top of each hill, half its stroke included
export const HILL_STROKE = 3.5; // the rim's outline

export type PropArt = 'far' | 'snowman' | 'gift-a' | 'gift-b' | 'gift-c' | 'gift-d';
export type LedgeArt = 'ledge-1' | 'ledge-2' | 'ledge-3' | 'ledge-4';
export type SceneArt = 'pine' | LedgeArt | PropArt;

// from: 'left' / 'right' follows that window edge (x is the distance from it); otherwise x is in stage units.
// layer: 0 far trees (behind the back hill), 1 pines (behind the front hill), 2 standing on the front hill.
// Pines stand at a fixed y (the trunk sinks into the snow); everything else stands on its hill.
// s is the size, flip mirrors the art.
interface ItemBase {
  from?: 'left' | 'right';
  x: number;
  s?: number;
}
export type SceneItem =
  | (ItemBase & { art: 'pine'; layer: 1; y: number; flip?: boolean })
  | (ItemBase & { art: PropArt; layer: 0 | 2 });

export const SCENE_ITEMS: readonly SceneItem[] = [
  // left: a pine cut off a little by the window edge, two small trees behind it
  { art: 'far', from: 'left', x: 150, layer: 0, s: 1.1 },
  { art: 'far', from: 'left', x: 196, layer: 0, s: 0.8 },
  { art: 'pine', from: 'left', x: 40, layer: 1, s: 0.92, y: 198 },
  // centre: the snowman and gifts in the gap between the host's buttons, a small tree either side
  { art: 'far', x: 404, layer: 0, s: 0.85 },
  { art: 'far', x: 988, layer: 0, s: 0.95 },
  { art: 'far', x: 676, layer: 0, s: 0.9 },
  { art: 'far', x: 846, layer: 0, s: 1.1 },
  { art: 'gift-a', x: 700, layer: 2 },
  { art: 'snowman', x: 768, layer: 2, s: 0.82 },
  { art: 'gift-c', x: 820, layer: 2 },
  // right: a big and a small pine, two gifts at the big one's foot
  { art: 'far', from: 'right', x: 214, layer: 0, s: 0.85 },
  { art: 'far', from: 'right', x: 176, layer: 0, s: 1.15 },
  { art: 'pine', from: 'right', x: 118, layer: 1, s: 0.7, y: 196 },
  { art: 'pine', from: 'right', x: 44, layer: 1, s: 0.95, y: 198, flip: true },
  { art: 'gift-d', from: 'right', x: 68, layer: 2 },
  { art: 'gift-b', from: 'right', x: 30, layer: 2 },
];

type Rect = readonly [left: number, top: number, right: number, bottom: number];

// Bounds of each light part [left, top, right, bottom], origin at the bottom centre, outline included.
// The pine body is dark and may sit behind UI, so only its snow ledges have bounds.
export const ART_BOX: Readonly<Record<LedgeArt | PropArt, Rect>> = {
  far: [-27, -72, 27, 5],
  snowman: [-50, -132, 53, 2],
  'gift-a': [-25, -56, 25, 2],
  'gift-b': [-20, -45, 20, 2],
  'gift-c': [-18, -57, 18, 2],
  'gift-d': [-22, -47, 22, 2],
  'ledge-1': [-81, -53, 81, -24],
  'ledge-2': [-67, -95, 67, -68],
  'ledge-3': [-52, -132, 52, -106],
  'ledge-4': [-37, -164, 37, -139],
};
const LEDGES: readonly LedgeArt[] = ['ledge-1', 'ledge-2', 'ledge-3', 'ledge-4'];

// One <use> of the scene art: origin (bottom centre) at x, y in scene units, then scaled.
// item is the index in SCENE_ITEMS; a pine and its ledges share one.
export interface ScenePlacement {
  item: number;
  art: SceneArt;
  x: number;
  y: number;
  scaleX: number;
  scaleY: number;
}

export interface SceneLayout {
  back: string | null; // back hill outline; null when only the front row fits
  front: string; // front hill outline
  layers: [far: ScenePlacement[], pines: ScenePlacement[], front: ScenePlacement[]];
}

// The hills: a few sine waves of different lengths, irregular but the same on every load.
const groundBack = (x: number) => 156 + 10 * Math.sin(x / 140 + 2.4) + 6 * Math.sin(x / 61 + 0.7);
const groundFront = (x: number) =>
  182 + 6 * Math.sin(x / 88 + 1.1) + 4 * Math.sin(x / 37 + 0.3) + 3 * Math.sin(x / 211 + 2);

// A hill outline: a point every 8 units joined by quadratic curves; the sides and bottom run off-screen.
function hillPath(ground: (x: number) => number, x0: number, x1: number): string {
  const pts: [number, number][] = [];
  for (let x = Math.floor(x0 / 8) * 8 - 16; x <= x1 + 24; x += 8) pts.push([x, ground(x)]);
  const f = (n: number) => n.toFixed(1);
  let d = `M${pts[0][0]} ${SCENE_H + 10} L${pts[0][0]} ${f(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i];
    const [nx, ny] = pts[i + 1];
    d += ` Q${x} ${f(y)} ${(x + nx) / 2} ${f((y + ny) / 2)}`;
  }
  const [lx, ly] = pts[pts.length - 1];
  return `${d} L${lx} ${f(ly)} L${lx} ${SCENE_H + 10} Z`;
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

// keepOut: the light UI in viewport px, solid drop shadows included. Same input, same output.
// Nothing in a window of zero width or height (scale 0), where the hill outline would have no
// points (zero width) or never end (zero height).
export function layoutScene(fit: StageFit, viewW: number, viewH: number, keepOut: Box[]): SceneLayout {
  if (!(fit.scale > 0)) return { back: null, front: '', layers: [[], [], []] };
  const { scale, left } = fit;
  const x0 = -left / scale; // window left edge, scene units
  const x1 = (viewW - left) / scale; // window right edge
  const sceneTop = viewH - SCENE_H * scale; // top of the scene in the window, px

  // the light UI in scene units, grown by the gap on every side
  const avoid: Rect[] = keepOut.map((b) => [
    (b.left - left) / scale - SCENE_GAP,
    (b.top - sceneTop) / scale - SCENE_GAP,
    (b.right - left) / scale + SCENE_GAP,
    (b.bottom - sceneTop) / scale + SCENE_GAP,
  ]);
  const hits = (r: Rect) => avoid.some((o) => r[0] < o[2] && r[2] > o[0] && r[1] < o[3] && r[3] > o[1]);
  const boxAt = ([l, t, r, b]: Rect, at: number, base: number, s: number): Rect => {
    const half = Math.max(-l, r) * s;
    return [at - half, base + t * s, at + half, base + b * s];
  };

  // The hills stay below the lowest light UI: as drawn when there is room, squashed evenly when not
  // (down to 4). Under 36 units only the front row is drawn; two rims that close read as stripes.
  const room = SCENE_H - avoid.reduce((lowest, o) => Math.max(lowest, o[3]), -Infinity);
  const twoRows = room >= 36;
  const kBack = clamp01((room - 4) / 56); // the back hill is at most 60 high
  const kFront = twoRows ? kBack : clamp01((room - 4) / 27); // the front hill at most 31
  const squash = (ground: (x: number) => number, k: number) => (x: number) =>
    SCENE_H - Math.min(room, (1 - k) * 4 + k * (SCENE_H - ground(x)));
  const back = squash(groundBack, kBack);
  const front = squash(groundFront, kFront);

  const layers: SceneLayout['layers'] = [[], [], []];
  SCENE_ITEMS.forEach((entry, item) => {
    const s = entry.s ?? 1;
    const at = entry.from === 'left' ? x0 + entry.x : entry.from === 'right' ? x1 - entry.x : entry.x;
    if (entry.art === 'pine') {
      // the dark body is always drawn; each snow ledge only where it clears the UI
      const scaleX = entry.flip ? -s : s;
      const place = (art: SceneArt) => ({ item, art, x: at, y: entry.y, scaleX, scaleY: s });
      layers[entry.layer].push(place('pine'));
      for (const ledge of LEDGES) if (!hits(boxAt(ART_BOX[ledge], at, entry.y, s))) layers[entry.layer].push(place(ledge));
      return;
    }
    // a light prop shrinks 5% at a time where it meets the UI, down to 70%; still in the way, it is dropped
    const base = entry.layer === 0 ? (twoRows ? back(at) : front(at)) + 6 : front(at) + 3;
    for (let f = 1; f >= 0.7 - 1e-9; f -= 0.05) {
      if (!hits(boxAt(ART_BOX[entry.art], at, base, s * f))) {
        layers[entry.layer].push({ item, art: entry.art, x: at, y: base, scaleX: s * f, scaleY: s * f });
        break;
      }
    }
  });

  return {
    back: twoRows ? hillPath(back, x0, x1) : null,
    front: hillPath(front, x0, x1),
    layers,
  };
}
