import { useEffect, useId, useState, type ReactNode, type Ref } from 'react';
import styles from './TipButton.module.css';

export const TIP_MS = 2000; // how long a key press shows a blocked button's reason

interface TipButtonProps {
  label: ReactNode;
  tip: string | null; // why the button is blocked; null: nothing to say
  blocked: boolean; // aria-disabled, not disabled: it still takes hover and focus. Presses are ignored.
  onPress: () => void;
  variant: 'next' | 'tool'; // which edge of the button the tooltip lines up with: right (›) or left
  showTip?: number; // show the tooltip for TIP_MS each time this changes
  className?: string; // the button's own look
  ref?: Ref<HTMLButtonElement>;
}

// A host button that can be blocked, with the reason in a tooltip (style guide 4.2): on hover, on
// keyboard focus, and for two seconds when `showTip` changes (the host pressed → on a blocked ›).
export function TipButton({ label, tip, blocked, onPress, variant, showTip, className, ref }: TipButtonProps) {
  const tipId = useId();
  const [seen, setSeen] = useState(showTip);
  const [shown, setShown] = useState(false);

  // a new showTip value: show the tooltip in this very render (not 0: that is "none yet")...
  if (showTip !== seen) {
    setSeen(showTip);
    setShown(Boolean(showTip));
  }
  // ...and hide it again TIP_MS after the latest value
  useEffect(() => {
    if (!shown) return;
    const timer = window.setTimeout(() => setShown(false), TIP_MS);
    return () => window.clearTimeout(timer);
  }, [shown, showTip]);

  return (
    <span className={`${styles.wrap} ${styles[variant]}`}>
      <button
        ref={ref}
        data-press="sink"
        className={className}
        type="button"
        aria-disabled={blocked ? 'true' : undefined}
        aria-describedby={tip !== null ? tipId : undefined}
        onClick={() => {
          if (!blocked) onPress();
        }}
      >
        {label}
      </button>
      {tip !== null && (
        <span className={styles.tip} id={tipId} role="tooltip" data-shown={shown ? '' : undefined}>
          {tip}
        </span>
      )}
    </span>
  );
}
