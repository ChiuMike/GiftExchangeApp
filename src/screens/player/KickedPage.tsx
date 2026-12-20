import { PhoneShell } from '../../components/PhoneShell';
import styles from './player.module.css';

const TEXT = {
  kicked: '你已被主持人移出房間',
  'missing-room': '找不到這個房間',
} as const;

// kicked-phone.html (kicked) and ?v=missing (no room with this code): one sentence and 回首頁.
export function KickedPage({ reason, onHome }: { reason: keyof typeof TEXT; onHome: () => void }) {
  return (
    <PhoneShell testId={`screen-${reason}`}>
      <section className={`${styles.message} ${styles.card} ${styles.centered}`} aria-live="polite">
        <p className={styles.messageText}>{TEXT[reason]}</p>
        <button data-press="sink" className={styles.btnPrimary} type="button" onClick={onHome}>回首頁</button>
      </section>
    </PhoneShell>
  );
}

// status-phone.html: before the room (or this phone's player) has loaded.
export function LoadingPage() {
  return (
    <PhoneShell testId="screen-loading">
      <section className={`${styles.message} ${styles.card} ${styles.centered}`} aria-live="polite">
        <p className={`${styles.messageText} ${styles.keepAll}`}>連線中…</p>
      </section>
    </PhoneShell>
  );
}
