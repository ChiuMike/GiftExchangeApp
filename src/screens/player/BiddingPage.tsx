import { useState, type ReactNode } from 'react';
import { Countdown } from '../../components/Countdown';
import { Modal } from '../../components/Modal';
import { PhoneShell } from '../../components/PhoneShell';
import { useCountdown } from '../../components/useCountdown';
import type { PrivateState, PublicBid, PublicLot } from '../../game/projections';
import type { BidKind, GiftNo, PlayerId } from '../../game/types';
import { getFirebase } from '../../net/firebase';
import { useServerOffset } from '../../net/hooks';
import { sendBid } from '../../net/intents';
import { bidView } from './bidView';
import styles from './bidding.module.css';
import { GiftCard } from './GiftUpPage';
import { OutbidSign } from './OutbidSign';
import { OwnerToast } from './OwnerToast';

interface BiddingPageProps {
  code: string;
  playerId: PlayerId;
  lot: PublicLot;
  bid: PublicBid;
  me: PrivateState;
  won: GiftNo | undefined; // the gift this player already has: they only watch
  banner?: ReactNode;
}

const PLUS: { kind: BidKind; label: string }[] = [
  { kind: 'plus50', label: '+50' },
  { kind: 'plus100', label: '+100' },
  { kind: 'plus500', label: '+500' },
];

// Numbers in Fredoka, as in the mockups.
const figures = (text: string) =>
  text.split(/([\d,]+)/).map((part, i) => (i % 2 === 1 ? <span key={i} className={styles.num}>{part}</span> : part));

// bidding-phone.html: the gift on stage, the price and the countdown, then the bid buttons. Every phone looks
// the same, the owner's too; only a press on the owner's phone differs. Nothing here says who is leading.
// Mount it anew for each bidding (key = bid.seq), so a question or a toast never outlives its lot.
export function BiddingPage({ code, playerId, lot, bid, me, won, banner }: BiddingPageProps) {
  const seconds = useCountdown(bid.deadline, useServerOffset());
  const [asking, setAsking] = useState(false); // the all-in question is open
  const [ownerPresses, setOwnerPresses] = useState(0); // 0: no toast
  const view = bidView({ money: me.money, price: bid.price, count: bid.count, status: me.bidStatus });
  const own = me.giftNo === lot.giftNo;
  // 確定全押 is never a dead button: the question goes once the all-in cannot be bid, and does not come back
  if (asking && !view.enabled.allin) setAsking(false);

  const send = (kind: BidKind) => {
    sendBid(getFirebase().db, code, { playerId, kind, seq: bid.seq })
      .catch((e: unknown) => console.error('bid: could not send', e));
  };
  const press = (kind: BidKind) => {
    if (own) setOwnerPresses((n) => n + 1); // nothing is sent and nothing is asked
    else if (kind === 'allin') setAsking(true);
    else send(kind);
  };
  const confirm = () => {
    setAsking(false);
    send('allin');
  };
  const question = `確定全押 ${me.money.toLocaleString('en-US')} 元？`;

  return (
    <PhoneShell wallet={me.money} testId="screen-bidding">
      <div className={styles.page}>
        {banner !== undefined && <div className={styles.banner}>{banner}</div>}
        <GiftCard lot={lot} collapses />
        <section className={styles.priceCard} aria-label="目前價格和倒數">
          <div>
            <p className={styles.priceLabel}>目前價格</p>
            <p className={styles.price} data-testid="bid-price" data-price={bid.price}>
              {bid.price.toLocaleString('en-US')}<span className={styles.unit}> 元</span>
            </p>
            {bid.count === 0 && <p className={styles.priceNote}>還沒有人出價</p>}
          </div>
          <Countdown seconds={seconds} size="phone" />
        </section>
        {won !== undefined ? (
          <section className={styles.done} aria-label="我的出價">
            <span className={styles.doneIcon} aria-hidden="true">🍿</span>
            <p className={styles.doneText}>你已經拿到 <span className={styles.num}>{won}</span> 號禮物了，接下來看戲吧！</p>
          </section>
        ) : (
          <section className={styles.controls} aria-label="我的出價">
            <OutbidSign outbid={me.bidStatus === 'outbid'} />
            <div className={styles.bids}>
              {PLUS.map(({ kind, label }) => (
                <button key={kind} data-press="sink" className={styles.bidBtn} type="button"
                  disabled={!view.enabled[kind]} onClick={() => press(kind)}>{label}</button>
              ))}
            </div>
            {/* why buttons are grey; its place is kept, so the buttons never move */}
            <div className={styles.why} data-at={view.hint?.at} data-tone={view.hint?.tone}>
              {view.hint && <p className={styles.whyBubble}>{figures(view.hint.text)}</p>}
            </div>
            <button data-press="sink" className={styles.allin} type="button"
              disabled={!view.enabled.allin} onClick={() => press('allin')}>{view.allinLabel}</button>
            <p className={me.myBid === null ? `${styles.myBid} ${styles.empty}` : styles.myBid} data-testid="my-bid">
              你出到 <span className={styles.num}>{(me.myBid ?? 0).toLocaleString('en-US')}</span> 元，得標才扣錢
            </p>
            {ownerPresses > 0 && <OwnerToast key={ownerPresses} onDone={() => setOwnerPresses(0)} />}
          </section>
        )}
        {asking && (
          <Modal title={question} onClose={() => setAsking(false)} headless alert describedBy="allin-note" className={styles.dialog}>
            <h2 className={styles.dialogQ}>{figures(question)}</h2>
            <p className={styles.dialogNote} id="allin-note">拍到就花光，不能再標別的了</p>
            <div className={styles.dialogActions}>
              <button data-press="sink" className={styles.cancel} type="button" onClick={() => setAsking(false)}>取消</button>
              <button data-press="sink" className={styles.confirm} type="button" onClick={confirm}>確定全押</button>
            </div>
          </Modal>
        )}
      </div>
    </PhoneShell>
  );
}
