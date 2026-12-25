import giftBox from '../../assets/gift-box.svg';
import { Avatar } from '../../components/Avatar';
import { HostControls } from '../../components/HostControls';
import type { NavLabels } from '../../game/nav';
import type { PublicState } from '../../game/projections';
import styles from './HostResults.module.css';

interface HostResultsProps {
  pub: PublicState;
  labels: NavLabels;
  onBack: () => void;
  onNext: () => void;
}

// Up to this many unsold gifts get a pill each; more share one box, so the cards keep their room.
const UNSOLD_PILLS = 2;

// results-host.html: everyone's result at once, in joining order (17–20 players: five columns), and the gifts
// nobody won. The one screen that shows who brought which gift, and it takes that from pub.reveal only.
export function HostResults({ pub, labels, onBack, onNext }: HostResultsProps) {
  const { reveal, players } = pub;
  if (reveal === null) return null; // never in results: the projection has it
  const no = (n: number) => <span className={styles.num}>{n}</span>;
  const unsold = reveal.unsold.map((u) => (
    <span key={u.giftNo} className={styles.item}>{no(u.giftNo)} 號（{players[u.owner]?.nickname} 帶的）</span>
  ));
  return (
    <div className={reveal.cards.length > 16 ? `${styles.screen} ${styles.many}` : styles.screen}>
      <header className={styles.head}>
        <h1 className={styles.title}>拍賣結果</h1>
        <p className={styles.sub}>誰帶了哪件禮物，現在揭曉！</p>
      </header>
      <ul className={styles.grid} aria-label="每個人拿到的禮物">
        {reveal.cards.map(({ playerId, got }) => {
          const player = players[playerId];
          return (
            <li key={playerId} className={styles.card} data-light-ui data-testid={`result-${playerId}`}>
              <div className={styles.cardHead}>
                {player && <Avatar id={player.avatar} size={reveal.cards.length > 16 ? 40 : 44} />}
                <div className={styles.who}>
                  <span className={styles.name}>{player?.nickname}</span>
                  {got && <span className={styles.spent}>花了 <span className={styles.spentNum}>{got.price.toLocaleString('en-US')}</span> 元</span>}
                </div>
              </div>
              {got ? (
                <p className={styles.gift}>
                  拿到 <span className={styles.giftNum}>{got.giftNo}</span> 號禮物
                  {got.byDraw && <span className={styles.tag}>同價抽籤</span>}
                  <span className={styles.from}>（{players[got.owner]?.nickname} 帶的）</span>
                </p>
              ) : (
                <p className={`${styles.gift} ${styles.none}`}>沒拿到禮物</p>
              )}
            </li>
          );
        })}
      </ul>
      <div className={styles.foot}>
        <div className={unsold.length === UNSOLD_PILLS ? `${styles.unsold} ${styles.pair}` : styles.unsold}>
          {unsold.length > UNSOLD_PILLS ? (
            <p className={styles.list} data-light-ui data-testid="unsold">
              沒拍出去：
              {unsold.flatMap((item, i) => (i === 0 ? [item] : ['、', item]))}
            </p>
          ) : (
            unsold.map((item) => (
              <p key={item.key} className={styles.chip} data-light-ui data-testid="unsold">
                <img src={giftBox} alt="" />
                <span>沒拍出去：{item}</span>
              </p>
            ))
          )}
        </div>
        <HostControls labels={labels} onBack={onBack} onNext={onNext} />
      </div>
    </div>
  );
}
