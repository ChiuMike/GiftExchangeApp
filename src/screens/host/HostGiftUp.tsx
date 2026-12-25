import { GiftBadge } from '../../components/GiftBadge';
import type { NavLabels } from '../../game/nav';
import type { PublicState } from '../../game/projections';
import type { PlayerId } from '../../game/types';
import { LotFrame } from './LotFrame';
import styles from './HostGiftUp.module.css';

interface HostGiftUpProps {
  pub: PublicState;
  online: Record<PlayerId, true>;
  labels: NavLabels;
  onBack: () => void;
  onNext: () => void;
}

// gift-up-host.html: the lot frame, with a card that tells everyone to get their phone out.
export function HostGiftUp({ pub, online, labels, onBack, onNext }: HostGiftUpProps) {
  const { lot } = pub;
  if (lot === null) return null; // never in giftUp: the projection always has the lot on stage
  return (
    <LotFrame pub={pub} online={online} labels={labels} onBack={onBack} onNext={onNext} boardLabel="準備出價" boardTestId="ready-board">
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
    </LotFrame>
  );
}
