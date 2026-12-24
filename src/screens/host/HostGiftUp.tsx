import { GiftBadge } from '../../components/GiftBadge';
import { HostControls } from '../../components/HostControls';
import { LotLabel } from '../../components/LotLabel';
import type { NavLabels } from '../../game/nav';
import type { PublicState } from '../../game/projections';
import type { PlayerId } from '../../game/types';
import { Roster, ROSTER_MANY } from './Roster';
import styles from './HostGiftUp.module.css';

interface HostGiftUpProps {
  pub: PublicState;
  online: Record<PlayerId, true>;
  labels: NavLabels;
  onBack: () => void;
  onNext: () => void;
}

// gift-up-host.html: the gift on stage with its number and the lot count, and a card that tells everyone
// to get their phone out. From round 2 a 「流標重拍」 tag and a line say who may bid. The list on the left
// marks the winners so far with 「N 號禮物」; it never shows who brought the gift on stage.
export function HostGiftUp({ pub, online, labels, onBack, onNext }: HostGiftUpProps) {
  const { lot } = pub;
  if (lot === null) return null; // never in giftUp: the projection always has the lot on stage
  const many = Object.keys(pub.players).length > ROSTER_MANY;
  return (
    <div className={many ? `${styles.screen} ${styles.many}` : styles.screen}>
      <Roster players={pub.players} online={online} holders={pub.holders} />

      <section className={styles.giftRow} aria-label="台上的禮物" data-testid="gift-row">
        <GiftBadge no={lot.giftNo} size={164} />
        <div className={styles.giftInfo}>
          <LotLabel lot={lot} className={styles.progress} testId="lot-label" light />
          <div className={styles.giftHead}>
            <h1 className={styles.giftTitle} data-testid="gift-title" data-gift-no={lot.giftNo}>
              <span className={styles.num}>{lot.giftNo}</span> 號禮物
            </h1>
            {lot.round === 2 && <span className={styles.roundTag} data-light-ui>流標重拍</span>}
          </div>
          {lot.round === 2 && <p className={styles.roundNote}>只有還沒拿到禮物的人能出價</p>}
        </div>
      </section>

      <section className={styles.board} aria-label="準備出價" data-light-ui data-testid="ready-board">
        <div className={styles.readyText}>
          <p className={styles.readyTitle}>拿出手機，準備出價！</p>
          <p className={styles.readyNote}>開始後倒數 15 秒，有人出價就重新倒數</p>
        </div>
        <div className={styles.phoneArt} aria-hidden="true">
          <span className={styles.phoneSpeaker} />
          <span className={styles.phoneGift}><GiftBadge no={lot.giftNo} size={84} /></span>
          <span className={styles.phoneBtn}>+50</span>
          <span className={styles.phoneBtn}>+100</span>
          <span className={styles.phoneBtn}>+500</span>
          <span className={styles.phoneAllin}>全押</span>
        </div>
      </section>

      <div className={styles.actions}>
        <HostControls labels={labels} onBack={onBack} onNext={onNext} />
      </div>
    </div>
  );
}
