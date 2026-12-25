import { PhoneShell } from '../../components/PhoneShell';
import styles from './player.module.css';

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
