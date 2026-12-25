import { useState } from 'react';
import santa from '../../assets/santa-peek.svg';
import styles from './OutbidSign.module.css';

const TEXT = '你被超過了！';

// 「你被超過了！」 (bidding-phone.html ?v=outbid, &play for the whole sequence): Santa lets the sign down on a
// candy-cane rope; when this phone stops being outbid, he and the sign are gone at once. It depends only on this
// phone's own bidStatus, floats over the bid buttons and takes no room.
export function OutbidSign({ outbid }: { outbid: boolean }) {
  // It comes down from the top of the screen; false: it was already due when the page mounted, so a reload shows
  // it hanging. A higher price while it hangs changes nothing; outbid again after it left is a new sign.
  const [entered, setEntered] = useState(!outbid);
  if (!outbid && !entered) setEntered(true);
  if (!outbid) return null;

  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return (
    <div className={styles.slot}>
      <div className={entered ? `${styles.drop} ${styles.play}` : styles.drop} data-testid="outbid-sign" data-entered={entered}>
        <div className={styles.rig} aria-hidden="true">
          {entered && !still && <span className={styles.rope} data-testid="outbid-rope" />}
          <img className={styles.santa} src={santa} alt="" data-testid="outbid-santa" />
        </div>
        <p className={styles.alert} role="status">{TEXT}</p>
        <div className={styles.mitts} aria-hidden="true"><i /><i /></div>
      </div>
    </div>
  );
}
