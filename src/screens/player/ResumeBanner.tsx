import styles from './player.module.css';

// waiting-phone.html ?v=welcome: shown after the home page brought a reopened phone back into its
// room (resumed=1), in case the phone now belongs to someone else.
export function ResumeBanner({ nickname, onLeave }: { nickname: string; onLeave: () => void }) {
  return (
    <section className={styles.welcome} aria-label="歡迎回來">
      <p className={styles.welcomeText}>歡迎回來，{nickname}</p>
      <button data-press="sink" className={styles.btnSmall} type="button" onClick={onLeave}>不是我／離開房間</button>
    </section>
  );
}
