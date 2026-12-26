import type { ReactNode } from 'react';
import { Confetti } from '../../components/Confetti';
import { PhoneShell } from '../../components/PhoneShell';
import type { NextLabel } from '../../game/nav';
import type { PublicLot, PublicResult } from '../../game/projections';
import type { Player, PlayerId } from '../../game/types';
import { GiftCard } from './GiftUpPage';
import styles from './sold.module.css';

interface SoldPageProps {
  lot: PublicLot;
  result: PublicResult;
  players: Record<PlayerId, Player>;
  playerId: PlayerId;
  money: number;
  drawLost: boolean;
  next: NextLabel; // what the host's › reads
  playConfetti: boolean;
  banner?: ReactNode;
}

// sold-phone.html: the gift on stage, how the lot ended (the same on every phone), then this player's own
// line. Nothing here says who brought the gift.
export function SoldPage({ lot, result, players, playerId, money, drawLost, next, playConfetti, banner }: SoldPageProps) {
  const sold = result.kind === 'sold';
  const won = sold && result.winner === playerId;
  const no = <span className={styles.num}>{lot.giftNo}</span>;
  const waiting = `等主持人按${next}`;
  return (
    <PhoneShell wallet={money} testId={`screen-${result.kind}`}>
      <div className={styles.page}>
        {banner}
        <GiftCard lot={lot} collapses />
        <section className={styles.sale} aria-label={sold ? '成交' : '流標'} aria-live="polite">
          {result.kind === 'sold' ? (
            <>
              <p className={styles.saleLine} data-testid="sale-text">
                {no} 號禮物由 {players[result.winner]?.nickname} 得標，
                <span className={styles.price}>
                  <span className={styles.figure}>{result.price.toLocaleString('en-US')}</span> 元！
                </span>
              </p>
              {result.tiedCount >= 2 && <p className={styles.tieLine}>{result.tiedCount} 個人同價，抽籤決定！</p>}
            </>
          ) : (
            <p className={styles.unsoldLine} data-testid="sale-text">
              {lot.round === 1 ? (
                <><span className={styles.nb}>{no} 號禮物這次沒人出價，</span><span className={styles.nb}>最後會再拿出來拍</span></>
              ) : (
                <>{no} 號禮物重拍還是沒人出價</>
              )}
            </p>
          )}
        </section>
        <section className={won ? `${styles.mine} ${styles.won}` : styles.mine} aria-label="你的結果" data-testid="mine">
          <span className={styles.mineIcon} aria-hidden="true">{won ? '🎉' : drawLost ? '😅' : '⏳'}</span>
          <div>
            {won ? (
              <>
                <p className={styles.mineTitle}>
                  <span className={styles.nb}>你得標了！</span>
                  <span className={styles.nb}>剩 <span className={styles.mineFigure}>{money.toLocaleString('en-US')}</span> 元</span>
                </p>
                <p className={styles.mineSub}>{waiting}<span className={styles.nb}>（想當場拆的可以先拆）</span></p>
              </>
            ) : drawLost ? (
              <>
                <p className={styles.mineTitle}>這次沒搶到，錢沒扣</p>
                <p className={`${styles.mineSub} ${styles.muted}`}>{waiting}</p>
              </>
            ) : (
              <p className={styles.mineTitle}>{waiting}</p>
            )}
          </div>
        </section>
      </div>
      {sold && <Confetti variant="phone" play={playConfetti} />}
    </PhoneShell>
  );
}
