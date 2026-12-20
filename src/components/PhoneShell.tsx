import type { ReactNode } from 'react';
import styles from './PhoneShell.module.css';

interface PhoneShellProps {
  wallet?: number; // shown only once the player is in the room; left out before that
  testId?: string; // data-testid on the outermost element
  children?: ReactNode;
}

// A phone screen's content, inside App's PhoneBackdrop (which brings the green, the snow and the
// garland): the top bar with the title, and the wallet on the right, then the screen's body.
// It fills the column below the garland, so a body part with `margin: auto 0` sits centred.
export function PhoneShell({ wallet, testId, children }: PhoneShellProps) {
  return (
    <div className={styles.shell} data-testid={testId}>
      <header className={styles.topbar}>
        <h1 className={styles.title}>交換禮物拍賣會</h1>
        {wallet !== undefined && <p className={styles.wallet}>💰 {wallet.toLocaleString('en-US')}</p>}
      </header>
      {children}
    </div>
  );
}
