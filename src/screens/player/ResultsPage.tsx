import { useEffect, useState, type ReactNode } from 'react';
import giftBox from '../../assets/gift-box.svg';
import { Avatar } from '../../components/Avatar';
import { PhoneShell } from '../../components/PhoneShell';
import type { ResultCard, Reveal } from '../../game/projections';
import type { Player, PlayerId } from '../../game/types';
import styles from './results.module.css';

interface ResultsPageProps {
  reveal: Reveal;
  players: Record<PlayerId, Player>;
  playerId: PlayerId;
  money: number; // this player's own wallet; nobody else's money is on a phone
  banner?: ReactNode;
}

// The cue shows while the bottom of the page is at least this far below the screen (results-phone.html).
const NEAR_END = 24;

function useMoreBelow(): boolean {
  const [more, setMore] = useState(false);
  useEffect(() => {
    const update = () =>
      setMore(document.documentElement.scrollHeight - (window.scrollY + window.innerHeight) >= NEAR_END);
    // also when the page changes height by itself: fonts and avatars arriving, the banner closing
    const resize = new ResizeObserver(update);
    resize.observe(document.body);
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
    return () => {
      resize.disconnect();
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);
  return more;
}

// results-phone.html: this player's own result first, then everyone else's gift and who brought it, then the
// gifts nobody won. Who brought what comes from `reveal` only.
export function ResultsPage({ reveal, players, playerId, money, banner }: ResultsPageProps) {
  const more = useMoreBelow();
  const me = players[playerId];
  const got = reveal.cards.find((c) => c.playerId === playerId)?.got ?? null;
  const by = (owner: PlayerId) => <span className={styles.by}>（{players[owner]?.nickname} 帶的）</span>;
  const gift = ({ giftNo, owner }: NonNullable<ResultCard['got']>) => (
    <>
      拿到 <span className={styles.num}>{giftNo}</span> 號禮物{by(owner)}
    </>
  );
  return (
    <PhoneShell wallet={money} testId="screen-results">
      <h2 className={styles.pageTitle}>拍賣結束！<span className={styles.pageSub}>誰帶了哪件禮物，現在公開</span></h2>
      <section className={styles.mineFrame} aria-label="你的結果" data-testid="mine">
        <div className={styles.mine}>
          <div className={styles.mineHead}>
            {me && <Avatar id={me.avatar} size={64} />}
            <div>
              <p className={styles.mineName}>{me?.nickname}</p>
              <p className={styles.mineGot}>{got ? <>你{gift(got)}</> : '你沒拿到禮物'}</p>
            </div>
          </div>
          <div className={styles.mineMoney}>
            <p className={styles.money}>花了 <span className={styles.num}>{(got?.price ?? 0).toLocaleString('en-US')}</span> 元</p>
            <p className={`${styles.money} ${styles.left}`}>剩 <span className={styles.num}>{money.toLocaleString('en-US')}</span> 元</p>
          </div>
        </div>
      </section>
      {/* under the own card: above it, the strip pushes 花了／剩 off a short phone */}
      {banner}
      <p className={styles.listTitle} id="results-others">大家拿到的禮物</p>
      <ul className={styles.list} aria-labelledby="results-others">
        {reveal.cards.filter((c) => c.playerId !== playerId).map((c) => {
          const player = players[c.playerId];
          return (
            <li key={c.playerId} className={styles.person}>
              {player && <Avatar id={player.avatar} size={46} />}
              <div className={styles.personText}>
                <div className={styles.personHead}>
                  <p className={styles.personName}>{player?.nickname}</p>
                  {c.got?.byDraw && <span className={styles.tag}>同價抽籤</span>}
                </div>
                {c.got
                  ? <p className={styles.personGot}>{gift(c.got)}</p>
                  : <p className={`${styles.personGot} ${styles.none}`}>沒拿到禮物</p>}
              </div>
            </li>
          );
        })}
      </ul>
      {reveal.unsold.map((u) => (
        <p key={u.giftNo} className={styles.unsold} data-testid="unsold">
          <img src={giftBox} alt="" />
          <span>沒拍出去：{u.giftNo} 號{by(u.owner)}</span>
        </p>
      ))}
      {more && (
        <p className={styles.more} aria-hidden="true" data-testid="more-cue">
          <svg viewBox="0 0 22 22">
            <path d="M11 4v13M5 11.5l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          往下滑看更多
        </p>
      )}
    </PhoneShell>
  );
}
