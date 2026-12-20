import { useEffect, useEffectEvent, useId } from 'react';
import type { NavLabels } from '../game/nav';
import { keyToNav } from './hostKeys';
import styles from './HostControls.module.css';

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
// a modal is open or a field has focus.
export function HostControls({ labels, onBack, onNext }: HostControlsProps) {
  const hintId = useId();
  const blocked = labels.nextBlockedReason !== null;

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.defaultPrevented || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    const nav = keyToNav(e.key);
    if (nav === null || typing(e.target) || document.querySelector('[aria-modal="true"]')) return;
    e.preventDefault();
    if (nav === 'back' && labels.back !== null) onBack();
    if (nav === 'next' && labels.next !== null && !blocked) onNext();
  });

  useEffect(() => {
    const handler = (e: KeyboardEvent) => onKey(e);
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  return (
    <nav className={styles.nav} aria-label="主持人控制">
      {labels.back !== null && (
        <button data-press="sink" className={`${styles.btn} ${styles.back}`} type="button" onClick={onBack}>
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
