import { HostNotice } from './HostNotice';
import styles from './HostNotice.module.css';

// no-host-key.html: this browser has no host key for the room (e.g. ?role=host opened on another computer).
export function NoHostKey() {
  return (
    <HostNotice title="這台電腦沒有主持人權限">
      <p className={styles.text}>請用設定裡的主持人網址開啟</p>
    </HostNotice>
  );
}
