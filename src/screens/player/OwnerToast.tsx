import { useEffect, useEffectEvent } from 'react';
import styles from './bidding.module.css';

const TOAST_MS = 2600; // the length of the pop animation in bidding.module.css

// Only the owner of the gift on stage ever sees this, after pressing a bid button (bidding-phone.html ?v=own).
// It floats over the controls and takes no room, so nothing on the page moves. Give it a new key to show it again.
export function OwnerToast({ onDone }: { onDone: () => void }) {
  const done = useEffectEvent(onDone);
  useEffect(() => {
    const timer = setTimeout(() => done(), TOAST_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <p className={styles.toast} role="status">
      <span className={styles.toastIcon} aria-hidden="true">🤫</span>這是你帶的，不能標喔
    </p>
  );
}
