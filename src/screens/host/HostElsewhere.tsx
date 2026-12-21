import { HostNotice } from './HostNotice';
import styles from './HostNotice.module.css';

// host-elsewhere.html: the host URL was opened in another window or computer, which now has the lease.
// The note says what the button does to that other window (adopted 2026-12-21).
export function HostElsewhere({ onRetake }: { onRetake: () => void }) {
  return (
    <HostNotice title="主畫面已經在其他視窗開啟">
      <p className={styles.text}>按下後由這個視窗控制，另一個視窗會停止控制。</p>
      <button data-press="sink" className={styles.btnMain} type="button" onClick={onRetake}>改在這裡控制</button>
    </HostNotice>
  );
}
