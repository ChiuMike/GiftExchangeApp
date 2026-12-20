import { describe, it, expect } from 'vitest';
import { stageFit, type StageFit } from '../stageScale';
import {
  ART_BOX,
  HILL_STROKE,
  SCENE_GAP,
  SCENE_H,
  SCENE_ITEMS,
  layoutScene,
  type Box,
  type SceneLayout,
  type ScenePlacement,
} from './sceneLayout';

const all = (layout: SceneLayout): ScenePlacement[] => layout.layers.flat();
const isLedge = (p: ScenePlacement) => p.art.startsWith('ledge-');

// Where a light part sits in the window, from the same art bounds the layout avoids with.
function viewportBox(p: ScenePlacement, fit: StageFit, viewH: number): Box {
  if (p.art === 'pine') throw new Error('the pine body is dark and has no keep-out bounds');
  const [l, t, r, b] = ART_BOX[p.art];
  const half = Math.max(-l, r) * Math.abs(p.scaleX);
  const sceneTop = viewH - SCENE_H * fit.scale;
  return {
    left: fit.left + (p.x - half) * fit.scale,
    top: sceneTop + (p.y + t * p.scaleY) * fit.scale,
    right: fit.left + (p.x + half) * fit.scale,
    bottom: sceneTop + (p.y + b * p.scaleY) * fit.scale,
  };
}

const overlaps = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
const grow = (b: Box, by: number): Box => ({ left: b.left - by, top: b.top - by, right: b.right + by, bottom: b.bottom + by });

// Highest point of the hill outlines in the window, rim stroke included. Control points count too,
// so this is never lower than the drawn curve.
function hillTop(layout: SceneLayout, fit: StageFit, viewH: number): number {
  const ys = [layout.back ?? '', layout.front].flatMap((d) => [...d.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => Number(m[2])));
  return viewH - SCENE_H * fit.scale + (Math.min(...ys) - HILL_STROKE / 2) * fit.scale;
}

function expectClearOf(layout: SceneLayout, fit: StageFit, viewH: number, keepOut: Box[]) {
  for (const p of all(layout)) {
    if (p.art === 'pine') continue; // dark pines may sit behind UI
    const box = viewportBox(p, fit, viewH);
    for (const k of keepOut) expect(overlaps(box, grow(k, SCENE_GAP * fit.scale)), `${p.art} #${p.item}`).toBe(false);
  }
}

describe('layoutScene', () => {
  it('gives the same layout for the same input', () => {
    const fit = stageFit(1440, 900);
    const keepOut: Box[] = [{ left: 400, top: 700, right: 1000, bottom: 860 }];
    expect(layoutScene(fit, 1440, 900, keepOut)).toEqual(layoutScene(fit, 1440, 900, keepOut.map((b) => ({ ...b }))));
  });

  it('draws every prop at full size, both hill rows and every pine ledge when nothing is in the way', () => {
    const layout = layoutScene(stageFit(1280, 720), 1280, 720, []);
    const props = all(layout).filter((p) => !isLedge(p));
    expect(props.map((p) => p.item)).toEqual(expect.arrayContaining(SCENE_ITEMS.map((_, i) => i)));
    expect(props).toHaveLength(SCENE_ITEMS.length);
    for (const p of props) {
      const s = SCENE_ITEMS[p.item].s ?? 1;
      expect(Math.abs(p.scaleX)).toBeCloseTo(s, 9);
      expect(p.scaleY).toBeCloseTo(s, 9);
    }
    expect(all(layout).filter(isLedge)).toHaveLength(4 * SCENE_ITEMS.filter((item) => item.art === 'pine').length);
    expect(layout.back).not.toBeNull();
  });

  it('keeps light parts clear of a card at the bottom centre and squashes the hills below it', () => {
    const fit = stageFit(1280, 720);
    // like the host lobby's buttons: bottom edge 688 plus a 5px solid shadow
    const card: Box = { left: 440, top: 600, right: 840, bottom: 693 };
    const layout = layoutScene(fit, 1280, 720, [card]);
    expectClearOf(layout, fit, 720, [card]);
    expect(hillTop(layout, fit, 720)).toBeGreaterThan(card.bottom);
    // the dark pines stay, whatever is in front of them
    expect(all(layout).filter((p) => p.art === 'pine')).toHaveLength(3);
  });

  it('shrinks a prop that only grazes the UI, to no less than 70%, instead of dropping it', () => {
    const fit = stageFit(1280, 720);
    const free = layoutScene(fit, 1280, 720, []);
    const snowman = all(free).find((p) => p.art === 'snowman');
    if (!snowman) throw new Error('no snowman');
    const s = snowman.scaleY;
    // a narrow box whose bottom (plus the 6px gap) reaches 10 units into the snowman's hat
    const sceneTop = 720 - SCENE_H;
    const bottom = sceneTop + snowman.y + ART_BOX.snowman[1] * s + 10 - SCENE_GAP;
    const box: Box = { left: snowman.x - 18, top: bottom - 60, right: snowman.x + 18, bottom };
    const layout = layoutScene(fit, 1280, 720, [box]);
    const shrunk = all(layout).find((p) => p.art === 'snowman');
    if (!shrunk) throw new Error('the snowman was dropped');
    expect(shrunk.scaleY).toBeLessThan(s);
    expect(shrunk.scaleY).toBeGreaterThanOrEqual(0.7 * s - 1e-9);
    expectClearOf(layout, fit, 720, [box]);
  });

  it('keeps the side pines at the window edges in a wide window', () => {
    const viewW = 2555;
    const fit = stageFit(viewW, 1326);
    const pines = all(layoutScene(fit, viewW, 1326, [])).filter((p) => p.art === 'pine');
    const at = (p: ScenePlacement) => fit.left + p.x * fit.scale;
    const leftPine = SCENE_ITEMS.find((item) => item.art === 'pine' && item.from === 'left');
    const rightPines = SCENE_ITEMS.filter((item) => item.art === 'pine' && item.from === 'right');
    if (!leftPine || rightPines.length === 0) throw new Error('no side pines');
    const xs = pines.map(at).sort((a, b) => a - b);
    expect(xs[0]).toBeCloseTo(leftPine.x * fit.scale, 6);
    expect(xs[xs.length - 1]).toBeCloseTo(viewW - Math.min(...rightPines.map((p) => p.x)) * fit.scale, 6);
    // both lie in the side margins, outside the stage
    expect(xs[0]).toBeLessThan(fit.left);
    expect(xs[xs.length - 1]).toBeGreaterThan(fit.left + 1280 * fit.scale);
  });

  it('draws nothing, and returns, in a window of zero height or width', () => {
    const empty = { back: null, front: '', layers: [[], [], []] };
    expect(layoutScene(stageFit(0, 720), 0, 720, [])).toEqual(empty);
    expect(layoutScene(stageFit(1280, 0), 1280, 0, [])).toEqual(empty);
  });
});
