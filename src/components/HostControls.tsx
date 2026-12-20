import { useEffect, useEffectEvent, useId, useRef } from 'react';
import type { NavLabels } from '../game/nav';
import { keyToNav } from './hostKeys';
import { setPressed } from './pressFeedback';
import styles from './HostControls.module.css';

// How long a key press shows the on-screen ‹ › pressed before the step happens.
export const KEY_PRESS_MS = 150;

interface HostControlsProps {
  labels: NavLabels;
  onBack: () => void;
  onNext: () => void;
}

// Typing in a field: the arrow keys move the caret there, not the game.
const typing = (t: EventTarget | null) =>
  t instanceof HTMLElement &&
  (t.isContentEditable || t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement);

// The host's ‹ › (lobby-host.html, host-started.html): ‹ shows 「上一步」 over where it goes back to,
// › what it does next. A button whose label is null is hidden. A blocked › is disabled, with the
// reason in a bubble pointing at it. The arrow keys and Page Up / Down press them too, except while
// a modal is open or a field has focus: the room sees the button go down and up (KEY_PRESS_MS),
// then the step happens. Keys during that moment are ignored, so one press makes one step.
export function HostControls({ labels, onBack, onNext }: HostControlsProps) {
  const hintId = useId();
  const blocked = labels.nextBlockedReason !== null;
  const backRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const keyTimer = useRef<number | null>(null);

  const allowed = (nav: 'back' | 'next') =>
    !document.querySelector('[aria-modal="true"]') &&
    (nav === 'back' ? labels.back !== null : labels.next !== null && labels.nextBlockedReason === null);

  // After the press has shown: step, if that is still allowed (the labels may have changed).
  const step = useEffectEvent((nav: 'back' | 'next') => {
    if (!allowed(nav)) return;
    if (nav === 'back') onBack();
    else onNext();
  });

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.defaultPrevented || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    const nav = keyToNav(e.key);
    if (nav === null || typing(e.target) || document.querySelector('[aria-modal="true"]')) return;
    e.preventDefault();
    if (keyTimer.current !== null || !allowed(nav)) return;
    const button = (nav === 'back' ? backRef : nextRef).current;
    if (button) setPressed(button, true);
    keyTimer.current = window.setTimeout(() => {
      keyTimer.current = null;
      if (button) setPressed(button, false);
      step(nav);
    }, KEY_PRESS_MS);
  });

  useEffect(() => {
    const handler = (e: KeyboardEvent) => onKey(e);
    window.addEventListener('keydown', handler);
    return () => {
      window.removeEventListener('keydown', handler);
      if (keyTimer.current !== null) window.clearTimeout(keyTimer.current); // gone: no late step
      keyTimer.current = null;
    };
  }, []);

  return (
    <nav className={styles.nav} aria-label="主持人控制">
      {labels.back !== null && (
        <button ref={backRef} data-press="sink" className={`${styles.btn} ${styles.back}`} type="button" onClick={onBack}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 4 L7 12 L15 20" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className={styles.lines}>
            <span className={styles.step}>上一步</span>
            <span className={styles.where}>{labels.back}</span>
          </span>
        </button>
      )}
      {labels.next !== null && blocked && (
        <p className={styles.hint} id={hintId} data-light-ui>
          {labels.nextBlockedReason}
        </p>
      )}
      {labels.next !== null && (
        <button
          ref={nextRef}
          data-press="sink"
          className={`${styles.btn} ${styles.next}`}
          type="button"
          onClick={onNext}
          disabled={blocked}
          aria-describedby={blocked ? hintId : undefined}
        >
          {labels.next}
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 4 L17 12 L9 20" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      )}
    </nav>
  );
}
