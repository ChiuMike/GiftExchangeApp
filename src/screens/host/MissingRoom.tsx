import { navigate } from '../../app/route';
import { HostNotice } from './HostNotice';
import styles from './HostNotice.module.css';

// missing-room-host.html: the host screen opened with a room code that doesn't exist.
export function MissingRoom() {
  return (
    <HostNotice title="找不到這個房間">
      <button data-press="sink" className={styles.btnMain} type="button" onClick={() => navigate('')}>回首頁</button>
    </HostNotice>
  );
}
