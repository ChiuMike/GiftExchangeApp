import { HostNotice } from './HostNotice';
import styles from './HostNotice.module.css';

// host-elsewhere.html: the host URL was opened in another window or computer, which now has the lease.
export function HostElsewhere({ onRetake }: { onRetake: () => void }) {
  return (
    <HostNotice title="主畫面已經在其他視窗開啟">
      <button data-press="sink" className={styles.btnMain} type="button" onClick={onRetake}>改在這裡控制</button>
    </HostNotice>
  );
}
