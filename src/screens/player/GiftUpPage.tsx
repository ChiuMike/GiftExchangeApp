import type { ReactNode } from 'react';
import { GiftBadge } from '../../components/GiftBadge';
import { LotLabel } from '../../components/LotLabel';
import { PhoneShell } from '../../components/PhoneShell';
import type { PublicLot } from '../../game/projections';
import styles from './giftUp.module.css';

interface GiftUpPageProps {
  lot: PublicLot;
  money: number;
  banner?: ReactNode;
}

// gift-up-phone.html: the gift on stage, the same on every phone (its owner's too), and what comes next.
// Round 2 adds the 「流標重拍」 tag and who may bid.
export function GiftUpPage({ lot, money, banner }: GiftUpPageProps) {
  return (
    <PhoneShell wallet={money} testId="screen-giftUp">
      {banner}
      <section className={styles.giftCard} aria-label="台上的禮物">
        <GiftBadge no={lot.giftNo} size={88} />
        <div className={styles.giftInfo}>
          <LotLabel lot={lot} className={styles.lot} testId="lot-label" />
          <div className={styles.giftHead}>
            <h2 className={styles.giftTitle} data-testid="gift-title" data-gift-no={lot.giftNo}>
              <span className={styles.num}>{lot.giftNo}</span> 號禮物
            </h2>
            {lot.round === 2 && <span className={styles.roundTag}>流標重拍</span>}
          </div>
          {lot.round === 2 && <p className={styles.roundNote}>只有還沒拿到禮物的人能出價</p>}
        </div>
      </section>
      <section className={styles.next} aria-label="下一步">
        <span className={styles.nextIcon} aria-hidden="true">⏳</span>
        <p className={styles.nextTitle}>等主持人開始出價</p>
        <p className={styles.nextSub}><span className={styles.nb}>開始後倒數 15 秒，</span><span className={styles.nb}>有人出價就重新倒數</span></p>
      </section>
    </PhoneShell>
  );
}
