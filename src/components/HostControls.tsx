import { useEffectEvent, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { NavLabels } from '../game/nav';
import { ConfirmDialog } from './ConfirmDialog';
import { keyToNav } from './hostKeys';
import { KEY_PRESS_MS } from './keyPress';
import { setPressed } from './pressFeedback';
import { TipButton } from './TipButton';
import styles from './HostControls.module.css';

interface HostControlsProps {
  labels: NavLabels;
  onBack: () => void;
  onNext: () => void;
  children?: ReactNode; // extra buttons, left of ‹ (the bank, 提早成交)
  backArt?: ReactNode; // over ‹'s question
}

// Typing in a field: the arrow keys move the caret there, not the game.
const typing = (t: EventTarget | null) =>
  t instanceof HTMLElement &&
  (t.isContentEditable || t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement);

// The host's ‹ › (lobby-host.html, bidding-host.html): ‹ shows 「上一步」 over where it goes back to,
// › what it does next. A button whose label is null is hidden. A blocked › keeps its reason in a
// tooltip (on hover, on focus, and for 2 s when → is pressed). When `labels.backConfirm` is set, ‹ asks
// first; the question closes by itself when `labels.stepKey` changes. The arrow keys and Page Up / Down
// press the buttons too, except while a modal is open or a field has focus: the room sees the button
// go down and up (KEY_PRESS_MS), then the step happens. Keys during that moment are ignored, so one
// press makes one step.
export function HostControls({ labels, onBack, onNext, children, backArt }: HostControlsProps) {
  const backRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const keyTimer = useRef<number | null>(null);
  const mounted = useRef(false); // false once gone: a press in flight then makes no late step
  const [nextTip, setNextTip] = useState(0); // counts the → presses on a blocked ›
  const [askedAt, setAskedAt] = useState<string | null>(null); // the stepKey ‹ was pressed at
  const blocked = labels.nextBlockedReason !== null;
  // derived, so a new stepKey closes it without an effect
  const asking = labels.backConfirm !== null && askedAt === labels.stepKey;

  const goBack = () => {
    if (labels.backConfirm !== null) setAskedAt(labels.stepKey);
    else onBack();
  };

  const allowed = (nav: 'back' | 'next') =>
    !document.querySelector('[aria-modal="true"]') &&
    (nav === 'back' ? labels.back !== null : labels.next !== null && labels.nextBlockedReason === null);

  // After the press has shown: step, if that is still allowed (the labels may have changed).
  const step = useEffectEvent((nav: 'back' | 'next') => {
    if (!allowed(nav)) return;
    if (nav === 'back') goBack();
    else onNext();
  });

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.defaultPrevented || e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
    const nav = keyToNav(e.key);
    if (nav === null || typing(e.target) || document.querySelector('[aria-modal="true"]')) return;
    e.preventDefault();
    if (nav === 'next' && labels.next !== null && blocked) {
      setNextTip((n) => n + 1); // → on a blocked ›: say why
      return;
    }
    if (keyTimer.current !== null || !allowed(nav)) return;
    const button = (nav === 'back' ? backRef : nextRef).current;
    if (button) setPressed(button, true);
    keyTimer.current = window.setTimeout(() => {
      keyTimer.current = null;
      if (button) setPressed(button, false);
      if (mounted.current) step(nav);
    }, KEY_PRESS_MS);
  });

  // A layout effect, not useEffect: React runs a passive cleanup some ms after the screen changed, and a
  // key pressed in that gap reached the old screen's handler (stale labels, a button already gone) and
  // was swallowed. Now the handler is swapped in the same commit as the buttons. The press timer is not
  // cleared here: in development StrictMode tears this effect down and sets it up again a few ms after a
  // screen mounted, which must not eat a key pressed meanwhile; `mounted` stops only a real late step.
  useLayoutEffect(() => {
    mounted.current = true;
    const handler = (e: KeyboardEvent) => onKey(e);
    window.addEventListener('keydown', handler);
    return () => {
      mounted.current = false;
      window.removeEventListener('keydown', handler);
    };
  }, []);

  return (
    <nav className={styles.nav} aria-label="主持人控制">
      {children}
      {labels.back !== null && (
        <button ref={backRef} data-press="sink" className={`${styles.btn} ${styles.back}`} type="button" onClick={goBack}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M15 4 L7 12 L15 20" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className={styles.lines}>
            <span className={styles.step}>上一步</span>
            <span className={styles.where}>{labels.back}</span>
          </span>
        </button>
      )}
      {labels.next !== null && (
        <TipButton
          ref={nextRef}
          variant="next"
          className={`${styles.btn} ${styles.next}`}
          blocked={blocked}
          tip={labels.nextBlockedReason}
          showTip={nextTip}
          onPress={onNext}
          label={
            <>
              {labels.next}
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M9 4 L17 12 L9 20" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </>
          }
        />
      )}
      {asking && labels.backConfirm !== null && (
        <ConfirmDialog
          question={labels.backConfirm.question}
          note={labels.backConfirm.note}
          art={backArt ?? null}
          wide={backArt !== undefined}
          cancelLabel="先不要"
          confirmLabel={labels.backConfirm.confirmLabel}
          onCancel={() => setAskedAt(null)}
          onConfirm={() => {
            setAskedAt(null);
            onBack();
          }}
        />
      )}
    </nav>
  );
}
