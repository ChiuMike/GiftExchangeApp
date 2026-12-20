import { useSyncExternalStore } from 'react';
import { isPhoneWidth, subscribePhoneWidth } from './useIsPhone';
import styles from './StatusScreen.module.css';

// 「連線中…」 / error message, content only (App supplies the backdrop). Follows
// docs/design/phase-1/status-host.html and status-phone.html.
export function StatusScreen({ text }: { text: string }) {
  const phone = useSyncExternalStore(subscribePhoneWidth, isPhoneWidth);
  if (phone) {
    return (
      <>
        <header className={styles.topbar}>
          <h1 className={styles.appTitle}>交換禮物拍賣會</h1>
        </header>
        <section className={styles.message} data-light-ui aria-live="polite">
          <p className={styles.messageText}>{text}</p>
        </section>
      </>
    );
  }
  return (
    <div className={styles.hostWrap}>
      <section className={styles.notice} data-light-ui aria-live="polite">
        <h1 className={styles.noticeTitle}>{text}</h1>
      </section>
    </div>
  );
}
