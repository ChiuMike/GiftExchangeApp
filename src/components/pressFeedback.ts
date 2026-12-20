// Press feedback for buttons (style guide §3 「按下和滑過」). A button opts in with
// data-press="sink" (it has a solid shadow; its CSS sets --sink to that shadow's length) or
// data-press="shrink" (no shadow). global.css draws the pressed look for :active and for
// [data-pressed]. This module sets data-pressed on pointerdown and keeps it for at least
// PRESS_MIN_MS, so a quick tap on a phone still shows the press.

export const PRESS_MIN_MS = 100;

// How long to keep the pressed look after the pointer is released.
export function releaseDelay(pressedAt: number, now: number, min = PRESS_MIN_MS): number {
  return Math.max(0, min - (now - pressedAt));
}

export function setPressed(el: Element, on: boolean): void {
  if (on) el.setAttribute('data-pressed', '');
  else el.removeAttribute('data-pressed');
}

// Listens on the whole document; returns the function that stops listening.
export function installPressFeedback(doc: Document): () => void {
  const presses = new Map<number, { el: Element; at: number }>(); // by pointerId
  const timers = new WeakMap<Element, number>();

  const onDown = (e: PointerEvent) => {
    const el = e.target instanceof Element ? e.target.closest('[data-press]') : null;
    if (!el || el.matches(':disabled')) return;
    window.clearTimeout(timers.get(el));
    setPressed(el, true);
    presses.set(e.pointerId, { el, at: performance.now() });
  };

  const onUp = (e: PointerEvent) => {
    const press = presses.get(e.pointerId);
    if (!press) return;
    presses.delete(e.pointerId);
    const { el, at } = press;
    timers.set(el, window.setTimeout(() => setPressed(el, false), releaseDelay(at, performance.now())));
  };

  doc.addEventListener('pointerdown', onDown, true);
  doc.addEventListener('pointerup', onUp, true);
  doc.addEventListener('pointercancel', onUp, true);
  return () => {
    doc.removeEventListener('pointerdown', onDown, true);
    doc.removeEventListener('pointerup', onUp, true);
    doc.removeEventListener('pointercancel', onUp, true);
  };
}
