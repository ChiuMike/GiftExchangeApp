import { useState } from 'react';
import santa from '../../assets/santa-peek.svg';
import styles from './OutbidSign.module.css';

interface Sign {
  id: number; // a new one is a new element, so its animations start over
  entered: boolean; // it comes down from the top of the screen; false: it was already due when the page mounted
  leaving: boolean; // breaking and fading, then removed
}

const TEXT = '你被超過了！';

// 「你被超過了！」 (bidding-phone.html ?v=outbid, &play for the whole sequence): Santa lets the sign down on a
// candy-cane rope, and snaps it on the way out. It depends only on this phone's own bidStatus, floats over the
// bid buttons and takes no room.
export function OutbidSign({ outbid }: { outbid: boolean }) {
  const [sign, setSign] = useState<Sign | null>(() => (outbid ? { id: 0, entered: false, leaving: false } : null));
  // What plays is decided here and in the line above, nowhere else. No replay: a reload shows the sign already
  // hanging, and a higher price while it hangs changes nothing. Outbid again while it breaks is a new sign.
  if (outbid && (sign === null || sign.leaving)) setSign({ id: (sign?.id ?? 0) + 1, entered: true, leaving: false });
  else if (!outbid && sign !== null && !sign.leaving) setSign({ ...sign, leaving: true });
  if (sign === null) return null;

  const { entered, leaving } = sign;
  const motion = leaving ? styles.leave : entered ? styles.play : undefined;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return (
    <div className={styles.slot}>
      {/* every leaving animation lasts the same, so the first to end ends them all */}
      <div key={sign.id} className={motion ? `${styles.drop} ${motion}` : styles.drop} data-testid="outbid-sign"
        data-entered={entered} onAnimationEnd={leaving ? () => setSign(null) : undefined}>
        <div className={styles.rig} aria-hidden="true">
          {entered && !leaving && !still && <span className={styles.rope} data-testid="outbid-rope" />}
          <img className={styles.santa} src={santa} alt="" data-testid="outbid-santa" />
        </div>
        <p className={styles.alert} role="status">{TEXT}</p>
        {/* the two halves the sign breaks into */}
        {leaving && [styles.shardL, styles.shardR].map((half) => (
          <p key={half} className={`${styles.alert} ${styles.shard} ${half}`} aria-hidden="true" data-testid="outbid-half">{TEXT}</p>
        ))}
        <div className={styles.mitts} aria-hidden="true"><i /><i /></div>
      </div>
    </div>
  );
}
