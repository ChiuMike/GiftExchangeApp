// Press feedback for buttons (style guide §3 「按下和滑過」). A button opts in with
// data-press="sink" (it has a solid shadow; its CSS sets --sink to that shadow's length) or
// data-press="shrink" (no shadow). global.css draws the pressed look for :active and for
// [data-pressed]. This module sets data-pressed on a primary-button pointerdown and keeps it for
// at least PRESS_MIN_MS, so a quick tap on a phone still shows the press.
//
// The press moves the button, and its hit area with it. So while pressed, and for SETTLE_MS
// after (a tap's click is hit-tested after the finger lifts, while the button eases back),
// global.css extends the hit area over where the button was ([data-pressed] / [data-settling]).

export const PRESS_MIN_MS = 100;
export const SETTLE_MS = 100;

// How long to keep the pressed look after the pointer is released.
export function releaseDelay(pressedAt: number, now: number, min = PRESS_MIN_MS): number {
  return Math.max(0, min - (now - pressedAt));
}

const settleTimers = new WeakMap<Element, number>();

// Pressed on: the pressed look. Off: back to rest, with the hit area still extended for SETTLE_MS.
export function setPressed(el: Element, on: boolean): void {
  window.clearTimeout(settleTimers.get(el));
  if (on) {
    el.removeAttribute('data-settling');
    el.setAttribute('data-pressed', '');
    return;
  }
  el.removeAttribute('data-pressed');
  el.setAttribute('data-settling', '');
  settleTimers.set(el, window.setTimeout(() => el.removeAttribute('data-settling'), SETTLE_MS));
}

// Listens on the whole document; returns the function that stops listening.
export function installPressFeedback(doc: Document): () => void {
  const presses = new Map<number, { el: Element; at: number }>(); // by pointerId
  const timers = new WeakMap<Element, number>();
  const win = doc.defaultView ?? window;

  const releaseNow = (pointerId: number) => {
    const press = presses.get(pointerId);
    if (!press) return;
    presses.delete(pointerId);
    win.clearTimeout(timers.get(press.el));
    setPressed(press.el, false);
  };
  // A context menu (right-click, Ctrl-click on a Mac) or leaving the window may swallow the
  // pointerup: end every press now rather than leave a button stuck down.
  const releaseAll = () => {
    for (const id of [...presses.keys()]) releaseNow(id);
  };

  const onDown = (e: PointerEvent) => {
    if (e.button !== 0) return; // only the primary button (and touch, and pen) presses
    releaseNow(e.pointerId); // a new press by the same pointer ends the old one
    const el = e.target instanceof Element ? e.target.closest('[data-press]') : null;
    if (!el || el.matches(':disabled, [aria-disabled="true"]')) return;
    win.clearTimeout(timers.get(el));
    setPressed(el, true);
    presses.set(e.pointerId, { el, at: performance.now() });
  };

  const onUp = (e: PointerEvent) => {
    const press = presses.get(e.pointerId);
    if (!press) return;
    presses.delete(e.pointerId);
    const { el, at } = press;
    timers.set(el, win.setTimeout(() => setPressed(el, false), releaseDelay(at, performance.now())));
  };

  doc.addEventListener('pointerdown', onDown, true);
  doc.addEventListener('pointerup', onUp, true);
  doc.addEventListener('pointercancel', onUp, true);
  doc.addEventListener('contextmenu', releaseAll, true);
  win.addEventListener('blur', releaseAll);
  return () => {
    doc.removeEventListener('pointerdown', onDown, true);
    doc.removeEventListener('pointerup', onUp, true);
    doc.removeEventListener('pointercancel', onUp, true);
    doc.removeEventListener('contextmenu', releaseAll, true);
    win.removeEventListener('blur', releaseAll);
  };
}
