import { useEffect, useEffectEvent, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useStageOverlay } from './stageOverlay';
import styles from './Modal.module.css';

interface ModalProps {
  title: string; // names the dialog; shown as its heading next to a ✕, unless headless
  onClose: () => void; // the ✕ and Escape
  headless?: boolean; // the content brings its own heading and buttons (a confirmation)
  alert?: boolean; // a question that needs an answer: role alertdialog
  describedBy?: string; // id of the text that explains it
  className?: string; // the card's own size and layout
  children?: ReactNode;
}

const FOCUSABLE = 'button:not(:disabled), [href], input:not(:disabled), select, textarea, [tabindex]:not([tabindex="-1"])';

// A card over a dark backdrop that covers the whole window (lobby-host.html ?v=settings / ?v=kick).
// On the host it goes into HostStage's overlay slot and is scaled and placed like the stage, so it
// dims the garland and scene too; elsewhere (phones) it covers the screen, centred.
// While it is open, focus stays in the card and Escape closes it; focus goes back on close.
export function Modal({ title, onClose, headless = false, alert = false, describedBy, className, children }: ModalProps) {
  const overlay = useStageOverlay();
  const card = useRef<HTMLElement>(null);
  const titleId = useId();

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    const box = card.current;
    if (!box) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key !== 'Tab') return;
    const items = [...box.querySelectorAll<HTMLElement>(FOCUSABLE)];
    if (items.length === 0) {
      e.preventDefault();
      box.focus();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const at = document.activeElement;
    if (!box.contains(at) || (e.shiftKey && (at === first || at === box)) || (!e.shiftKey && at === last)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  });

  const mounted = overlay !== null; // null: the HostStage slot is not there yet
  useEffect(() => {
    if (!mounted) return;
    const before = document.activeElement;
    card.current?.focus({ preventScroll: true });
    const handler = (e: KeyboardEvent) => onKey(e);
    document.addEventListener('keydown', handler);
    return () => {
      document.removeEventListener('keydown', handler);
      if (before instanceof HTMLElement && before.isConnected) before.focus({ preventScroll: true });
    };
  }, [mounted]);

  if (overlay === null) return null;
  const host = overlay !== undefined;
  const layer = (
    <div className={host ? `${styles.layer} ${styles.host}` : `${styles.layer} ${styles.free}`}>
      <div className={styles.backdrop} />
      <div className={styles.frame}>
        <section
          ref={card}
          className={className ? `${styles.card} ${className}` : styles.card}
          role={alert ? 'alertdialog' : 'dialog'}
          aria-modal="true"
          aria-labelledby={headless ? undefined : titleId}
          aria-label={headless ? title : undefined}
          aria-describedby={describedBy}
          tabIndex={-1}
        >
          {!headless && (
            <div className={styles.head}>
              <h2 className={styles.title} id={titleId}>{title}</h2>
              <button data-press="sink" className={styles.close} type="button" aria-label="關閉" onClick={onClose}>✕</button>
            </div>
          )}
          {children}
        </section>
      </div>
    </div>
  );
  return createPortal(layer, host ? overlay : document.body);
}
