import giftBox from '../../assets/gift-box.svg';
import { PhoneShell } from '../../components/PhoneShell';
import styles from './player.module.css';

const TEXT = {
  kicked: '你已被主持人移出房間',
  'missing-room': '找不到這個房間',
  ended: '派對結束了，謝謝參加！',
} as const;

// kicked-phone.html (kicked), ?v=missing (no room with this code) and ?v=ended (the room this phone
// knew was deleted): one sentence and 回首頁. Ended adds a gift box with a heart, so it reads as a
// goodbye rather than an error.
export function KickedPage({ reason, onHome }: { reason: keyof typeof TEXT; onHome: () => void }) {
  return (
    <PhoneShell testId={`screen-${reason}`}>
      <section className={`${styles.message} ${styles.card} ${styles.centered}`} aria-live="polite">
        {reason === 'ended' && (
          <div className={styles.endedArt} aria-hidden="true">
            <img src={giftBox} alt="" />
            <span>♥</span>
          </div>
        )}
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
