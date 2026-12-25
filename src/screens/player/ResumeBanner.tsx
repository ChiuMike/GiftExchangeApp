import { useId } from 'react';
import styles from './player.module.css';

// waiting-phone.html ?v=welcome: shown after the home page brought a reopened phone back into its
// room (resumed=1), in case the phone now belongs to someone else. 是我 puts the strip away, as does the
// phone's next change of screen (PlayerApp). The note says what the other button does (adopted
// 2026-12-21): this phone goes back to the join page, and the player stays in the room to be claimed
// later.
export function ResumeBanner({ nickname, onStay, onLeave }: { nickname: string; onStay: () => void; onLeave: () => void }) {
  const noteId = useId();
  return (
    <section className={styles.welcome} aria-label="歡迎回來">
      <p className={styles.welcomeText}>歡迎回來，{nickname}</p>
      <div className={styles.welcomeButtons}>
        <button data-press="sink" className={styles.btnSmall} type="button" aria-describedby={noteId} onClick={onLeave}>不是我／離開房間</button>
        <button data-press="sink" className={styles.btnSmall} type="button" onClick={onStay}>是我</button>
      </div>
      <p className={styles.welcomeNote} id={noteId}>
        {/* a name inside a sentence has spaces round it, as in 「我是 小明」 */}
        如果你不是 {nickname}，按「不是我／離開房間」回到加入頁。{nickname} 會留在房間裡，之後可以再找回來。
      </p>
    </section>
  );
}
