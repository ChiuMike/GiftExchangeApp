import { Avatar } from '../../components/Avatar';
import { Confetti } from '../../components/Confetti';
import type { NavLabels } from '../../game/nav';
import type { PublicState } from '../../game/projections';
import type { PlayerId } from '../../game/types';
import { LotFrame } from './LotFrame';
import styles from './HostSold.module.css';

interface HostSoldProps {
  pub: PublicState;
  online: Record<PlayerId, true>;
  labels: NavLabels;
  playConfetti: boolean;
  onBack: () => void;
  onNext: () => void;
}

// sold-host.html: the lot frame after the bidding, for both endings. Sold: the sentence, the winner's avatar
// and confetti. Passed: the sentence and a 「流標」 stamp. It is built from PublicState only: who brought the
// gift is shown on the results screen, not here.
export function HostSold({ pub, online, labels, playConfetti, onBack, onNext }: HostSoldProps) {
  const { lot, result, players } = pub;
  if (lot === null || result === null) return null; // never in sold or passed: the projection has both
  const sold = result.kind === 'sold';
  const winner = sold ? players[result.winner] : undefined;
  const no = <span className={styles.num}>{lot.giftNo}</span>;
  return (
    <>
      <LotFrame pub={pub} online={online} labels={labels} onBack={onBack} onNext={onNext}
        boardLabel={sold ? '成交' : '流標'} boardTestId="result-board">
        {result.kind === 'sold' ? (
          <>
            <div className={styles.saleMain}>
              <p className={styles.saleText} data-testid="sale-text">
                <span className={styles.saleLine} data-confetti-avoid>
                  {no} 號禮物由 <b className={styles.winnerName}>{winner?.nickname}</b> 得標，
                </span>
                <span className={styles.price} data-confetti-avoid>
                  {result.price.toLocaleString('en-US')}<span className={styles.unit}> 元！</span>
                </span>
              </p>
              {result.tiedCount >= 2 && (
                <p className={styles.saleNote} data-confetti-avoid>{result.tiedCount} 個人同價，抽籤決定！</p>
              )}
            </div>
            <div className={styles.winner} data-confetti-avoid>
              {winner && <Avatar id={winner.avatar} size={176} />}
            </div>
          </>
        ) : (
          <>
            <p className={styles.unsoldText} data-testid="sale-text">
              <span className={styles.unsoldLine}>{no} 號禮物{lot.round === 1 ? '這次沒人出價，' : '重拍還是沒人出價'}</span>
              <span className={styles.unsoldMore}>{lot.round === 1 ? '最後會再拿出來拍' : '這件就不再拍了'}</span>
            </p>
            <div className={styles.stamp} aria-hidden="true">流標</div>
          </>
        )}
      </LotFrame>
      {sold && <Confetti variant="host" play={playConfetti} />}
    </>
  );
}
