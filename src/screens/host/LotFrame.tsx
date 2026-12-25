import type { ReactNode } from 'react';
import { GiftBadge } from '../../components/GiftBadge';
import { HostControls } from '../../components/HostControls';
import { LotLabel } from '../../components/LotLabel';
import type { NavLabels } from '../../game/nav';
import type { PublicState } from '../../game/projections';
import type { PlayerId } from '../../game/types';
import { Roster, ROSTER_MANY } from './Roster';
import styles from './LotFrame.module.css';

interface LotFrameProps {
  pub: PublicState;
  online: Record<PlayerId, true>;
  labels: NavLabels;
  onBack: () => void;
  onNext: () => void;
  boardLabel: string;
  boardTestId: string;
  children: ReactNode; // what is in the big card
  leftActions?: ReactNode; // bottom left, opposite ‹ ›
}

// The frame of a lot on stage: the player list, the gift with its number and the lot count (from round 2
// a 「流標重拍」 tag and a line say who may bid), the big card and ‹ ›. The list marks the winners so far
// with 「N 號禮物」; nothing here shows who brought the gift on stage. ‹'s question carries this gift's box.
export function LotFrame({ pub, online, labels, onBack, onNext, boardLabel, boardTestId, children, leftActions }: LotFrameProps) {
  const { lot } = pub;
  if (lot === null) return null; // never with a lot on stage: the projection always has it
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

      <section className={styles.board} aria-label={boardLabel} data-light-ui data-testid={boardTestId}>
        {children}
      </section>

      <div className={styles.actions}>
        {leftActions}
        <HostControls labels={labels} onBack={onBack} onNext={onNext} backArt={<GiftBadge no={lot.giftNo} size={96} />} />
      </div>
    </div>
  );
}
