import type { ReactNode } from 'react';
import { Avatar } from '../../components/Avatar';
import { PhoneShell } from '../../components/PhoneShell';
import type { CSSVars } from '../../components/decor/cssVars';
import type { Player } from '../../game/types';
import { useMoneyArrival } from './useMoneyArrival';
import styles from './player.module.css';

// The card with your avatar and name, and a status line under them (waiting-phone.html .me).
export function MeCard({ me, status, children }: { me: Player; status: string; children?: ReactNode }) {
  return (
    <div className={`${styles.me} ${styles.card}`}>
      <Avatar id={me.avatar} size={112} />
      <p className={styles.meName}>{me.nickname}</p>
      <p className={styles.meStatus}>{status}</p>
      {children}
    </div>
  );
}

// 5 coins from above the screen into the wallet, one every 0.16 s (waiting-phone.html ?v=bank):
// where each starts (--from-x), how far it ends from the middle (--dx) and how it turns on the way.
const COINS: { start: number; dx: number; from: number; turn: number }[] = [
  { start: 0, dx: -10, from: -34, turn: -160 },
  { start: 0.16, dx: 8, from: 30, turn: 140 },
  { start: 0.32, dx: -4, from: -26, turn: -120 },
  { start: 0.48, dx: 10, from: 34, turn: 170 },
  { start: 0.64, dx: -6, from: -38, turn: -150 },
];
const SPARKLE = 'M0 -11 Q1.5 -1.5 11 0 Q1.5 1.5 0 11 Q-1.5 1.5 -11 0 Q-1.5 -1.5 0 -11 Z';

// Over the wallet while the money arrives: the coins, two sparkles and the 「🪙 1,000 元到手！」 bubble.
function ArrivalFx({ money, leaving }: { money: number; leaving: boolean }) {
  return (
    <>
      <div className={styles.coins} aria-hidden="true">
        {COINS.map((c) => {
          const vars: CSSVars = { '--start': `${c.start}s`, '--dx': `${c.dx}px`, '--from-x': `${c.from}px`, '--turn': `${c.turn}deg` };
          return (
            <span key={c.start} className={styles.coin} style={vars}>
              <svg viewBox="-16 -16 32 32">
                <circle r="13.5" className={styles.coinFace} />
                <circle r="8.5" className={styles.coinRim} />
                <path d="M-8.5 -4.5 A9.5 9.5 0 0 1 -3 -9.5" className={styles.coinShine} />
              </svg>
            </span>
          );
        })}
      </div>
      <span className={`${styles.sparkle} ${styles.sparkle1}`} aria-hidden="true">
        <svg viewBox="-12 -12 24 24"><path d={SPARKLE} /></svg>
      </span>
      <span className={`${styles.sparkle} ${styles.sparkle2}`} aria-hidden="true">
        <svg viewBox="-12 -12 24 24"><path d={SPARKLE} /></svg>
      </span>
      <p className={leaving ? `${styles.bankToast} ${styles.toastLeave}` : styles.bankToast} role="status">
        🪙 <span className={styles.moneyNum}>{money.toLocaleString('en-US')}</span> 元到手！
      </p>
    </>
  );
}

interface WaitingPageProps {
  me: Player;
  count: number; // players in the room
  code: string; // the room, which with the player keys what this tab has already seen arrive
  money: number | null; // this player's money; null until it has loaded
  banner?: ReactNode; // the ResumeBanner, after a reopen
}

// waiting-phone.html: in the room, before the host starts. The wallet shows the player's money; when it
// goes from 0 to more the coins drop in (once); a quiet 「到手」 note stays in the card while there is money.
export function WaitingPage({ me, count, code, money, banner }: WaitingPageProps) {
  const { shown, phase } = useMoneyArrival(code, me.id, money);
  const flying = phase === 'playing' || phase === 'leaving';
  // the quiet note stays whenever there is money and the bubble is not on screen (also after a reload)
  const quiet = phase !== 'playing' && money !== null && money > 0;
  return (
    <PhoneShell
      wallet={shown}
      bumping={phase === 'playing'}
      walletFx={flying && money !== null ? <ArrivalFx money={money} leaving={phase === 'leaving'} /> : undefined}
      testId="screen-waiting"
    >
      {banner}
      <section className={styles.waiting} aria-label="等待">
        <MeCard me={me} status="等主持人開始">
          {quiet && (
            <p className={styles.meMoney} data-testid="money-note">
              🪙 <span className={styles.moneyNum}>{money.toLocaleString('en-US')}</span> 元到手！
            </p>
          )}
        </MeCard>
        <p className={styles.joined}>已加入 <b>{count}</b> 人</p>
      </section>
    </PhoneShell>
  );
}
