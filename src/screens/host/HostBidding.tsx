import { useState } from 'react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Countdown } from '../../components/Countdown';
import { GiftBadge } from '../../components/GiftBadge';
import { HostControls } from '../../components/HostControls';
import { LotLabel } from '../../components/LotLabel';
import { useCountdown } from '../../components/useCountdown';
import type { NavLabels } from '../../game/nav';
import type { PublicBid, PublicState } from '../../game/projections';
import type { PlayerId } from '../../game/types';
import { Roster, ROSTER_MANY } from './Roster';
import styles from './HostBidding.module.css';

interface HostBiddingProps {
  pub: PublicState;
  online: Record<PlayerId, true>;
  offset: number; // server time minus this device's clock, ms
  labels: NavLabels;
  onBack: () => void;
  onNext: () => void;
  onCloseLot: () => void;
}

type Tone = 'none' | 'tie' | 'closed' | 'open';

// design doc §4.5: what the host's status line says about the bids so far.
export function bidStatus(bid: PublicBid): { count: string; status: string; tone: Tone } {
  if (bid.count === 0) return { count: '還沒有人出價', status: '沒人出價就流標', tone: 'none' };
  const count = `${bid.count} 次出價`;
  if (bid.tiedCount >= 2) return { count, status: `${bid.tiedCount} 個人同價！`, tone: 'tie' };
  if (bid.open) return { count, status: '還可以加價！', tone: 'open' };
  return { count, status: '沒有人能再加價了', tone: 'closed' };
}

// Text of the early-close question for the state as it is now.
function closeQuestion(bid: PublicBid, round: 1 | 2): { question: string; note: string; confirm: string } {
  if (bid.count === 0) {
    return {
      question: '提早流標？',
      note: `這件沒人出價，現在結束就是流標，${round === 1 ? '最後會再拿出來拍' : '這件就不再拍了'}`,
      confirm: '提早流標',
    };
  }
  const note = bid.tiedCount >= 2
    ? `現在就結束，${bid.tiedCount} 個人同價，抽籤決定`
    : `現在就以 ${bid.price.toLocaleString('en-US')} 元成交，不等倒數`;
  return { question: '提早成交？', note, confirm: '提早成交' };
}

// bidding-host.html: the frame of the gift-up screen, with the price, the number of bids and a status line
// in the big card and the countdown ring beside them. 提早成交 sits bottom left, ‹ › bottom right. It is
// built from PublicState only: nothing here says who leads, anyone's money, or who brought the gift.
export function HostBidding({ pub, online, offset, labels, onBack, onNext, onCloseLot }: HostBiddingProps) {
  const { lot, bid } = pub;
  const [askedAt, setAskedAt] = useState<string | null>(null); // the stepKey 提早成交 was pressed at
  if (lot === null || bid === null) return null; // never in bidding: the projection has both
  const many = Object.keys(pub.players).length > ROSTER_MANY;
  const { count, status, tone } = bidStatus(bid);
  const asking = askedAt === labels.stepKey; // derived: a new stepKey (the lot ended) closes it
  const close = closeQuestion(bid, lot.round);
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

      <section className={styles.board} aria-label="出價" data-light-ui data-testid="bid-board">
        <div className={styles.bidMain}>
          <p className={styles.price} data-testid="bid-price" data-price={bid.price}>
            {bid.price.toLocaleString('en-US')}
            <span className={styles.unit}> 元</span>
          </p>
          <div className={styles.bidMeta}>
            <p className={styles.bidCount} data-testid="bid-count">
              {bid.count === 0 ? count : <><span className={styles.num}>{bid.count}</span> 次出價</>}
            </p>
            <p className={`${styles.status} ${styles[tone]}`} data-testid="bid-status">{status}</p>
          </div>
        </div>
        <CountdownRing deadline={bid.deadline} offset={offset} />
      </section>

      <div className={styles.actions}>
        <button data-press="sink" className={styles.closeNow} type="button" onClick={() => setAskedAt(labels.stepKey)}>
          {bid.count === 0 ? '提早流標' : '提早成交（目前最高價）'}
        </button>
        <HostControls labels={labels} onBack={onBack} onNext={onNext} />
      </div>

      {asking && (
        <ConfirmDialog
          question={close.question}
          note={close.note}
          art={<GiftBadge no={lot.giftNo} size={96} />}
          cancelLabel="先不要"
          confirmLabel={close.confirm}
          onCancel={() => setAskedAt(null)}
          onConfirm={() => {
            setAskedAt(null);
            onCloseLot();
          }}
        />
      )}
    </div>
  );
}

// Its own component so the once-a-second render stays inside the ring.
function CountdownRing({ deadline, offset }: { deadline: number; offset: number }) {
  return <Countdown seconds={useCountdown(deadline, offset)} size="host" />;
}
