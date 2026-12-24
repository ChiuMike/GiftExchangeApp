import type { ReactNode } from 'react';
import styles from './PhoneShell.module.css';

interface PhoneShellProps {
  wallet?: number; // shown only once the player is in the room; left out before that
  walletFx?: ReactNode; // placed over the wallet: the bank's coins, sparkles and 「到手」 bubble
  bumping?: boolean; // the wallet jumps as each coin lands
  testId?: string; // data-testid on the outermost element
  children?: ReactNode;
}

// A phone screen's content, inside App's PhoneBackdrop (which brings the green, the snow and the
// garland): the top bar with the title, and the wallet on the right, then the screen's body.
// It fills the column below the garland, so a body part with `margin: auto 0` sits centred.
export function PhoneShell({ wallet, walletFx, bumping = false, testId, children }: PhoneShellProps) {
  return (
    <div className={styles.shell} data-testid={testId}>
      <header className={styles.topbar}>
        <h1 className={styles.title}>交換禮物拍賣會</h1>
        {wallet !== undefined && (
          // the wrapper is what the coins, sparkles and bubble are placed against
          <div className={styles.walletWrap}>
            <p className={bumping ? `${styles.wallet} ${styles.bump}` : styles.wallet}>💰 {wallet.toLocaleString('en-US')}</p>
            {walletFx}
          </div>
        )}
      </header>
      {children}
    </div>
  );
}
