import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { StageFit } from '../stageScale';
import type { Box } from './sceneLayout';

// The scene's keep-out set: every element inside the stage that matches this selector.
// Put data-light-ui on white or light cards, inputs, pills and bubbles; buttons count automatically.
export const LIGHT_UI_SELECTOR = '[data-light-ui], button';

// The light UI in viewport px, each box extended down by its solid drop shadow (the first shadow's
// y offset, which is in stage px, so times the scale).
export function measureKeepOut(stage: Element, scale: number): Box[] {
  const boxes: Box[] = [];
  stage.querySelectorAll(LIGHT_UI_SELECTOR).forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return; // not rendered
    const shadow = /(-?[\d.]+)px (-?[\d.]+)px/.exec(getComputedStyle(el).boxShadow);
    const drop = shadow ? Math.max(0, Number(shadow[2])) * scale : 0;
    boxes.push({ left: r.left, top: r.top, right: r.right, bottom: r.bottom + drop });
  });
  return boxes;
}

const sameBoxes = (a: Box[], b: Box[]) =>
  a.length === b.length &&
  a.every((box, i) => box.left === b[i].left && box.top === b[i].top && box.right === b[i].right && box.bottom === b[i].bottom);

// The keep-out set, kept up to date: measured again whenever the stage moves or scales (before paint),
// once the web fonts are in, and on the next frame after anything inside the stage changes size or
// is added, removed or restyled.
export function useKeepOut(stage: HTMLElement | null, fit: StageFit): Box[] {
  const [boxes, setBoxes] = useState<Box[]>([]);
  const scale = useRef(fit.scale);

  useLayoutEffect(() => {
    scale.current = fit.scale;
    if (!stage) return;
    const next = measureKeepOut(stage, fit.scale);
    setBoxes((prev) => (sameBoxes(prev, next) ? prev : next));
  }, [stage, fit]);

  useEffect(() => {
    if (!stage) return;
    let frame = 0;
    let alive = true;
    let rewatch = false;
    // ResizeObserver only sees size changes, so watch every element: one growing moves its neighbours.
    const resize = new ResizeObserver(() => schedule(false));
    const watchAll = () => {
      resize.disconnect();
      resize.observe(stage);
      stage.querySelectorAll('*').forEach((el) => resize.observe(el));
    };
    const run = () => {
      frame = 0;
      if (rewatch) {
        rewatch = false;
        watchAll();
      }
      const next = measureKeepOut(stage, scale.current);
      setBoxes((prev) => (sameBoxes(prev, next) ? prev : next));
    };
    function schedule(structural: boolean) {
      if (structural) rewatch = true;
      if (frame === 0) frame = requestAnimationFrame(run);
    }
    // the stage's own inline style is its fit, which the layout effect above already handles
    const mutation = new MutationObserver((records) => {
      if (records.some((r) => r.target !== stage || r.attributeName !== 'style')) schedule(true);
    });
    mutation.observe(stage, { subtree: true, childList: true, attributes: true, characterData: true });
    watchAll();
    document.fonts.ready.then(() => {
      if (alive) schedule(false);
    });
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      resize.disconnect();
      mutation.disconnect();
    };
  }, [stage]);

  return boxes;
}
