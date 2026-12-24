import type { ReactNode } from 'react';
import giftBox from '../../assets/gift-box.svg';
import { PhoneShell } from '../../components/PhoneShell';
import type { GiftNo } from '../../game/types';
import styles from './numbers.module.css';

interface NumbersPageProps {
  giftNo: GiftNo; // this player's own number: the only gift number a phone ever shows before the auction
  money: number;
  banner?: ReactNode;
}

// numbers-phone.html: 「你的禮物是 N 號」 big, a picture of the sticky note, and a reminder that nobody
// else knows it. The one screen where a phone shows something private.
export function NumbersPage({ giftNo, money, banner }: NumbersPageProps) {
  return (
    <PhoneShell wallet={money} testId="screen-numbers">
      {banner}
      <section className={styles.mine} aria-label="你的禮物號碼">
        <div className={styles.numberCard}>
          <h2 className={styles.myNo}>
            <span className={styles.lead}>你的禮物是</span>
            <span className={styles.big}><span className={styles.num} data-testid="my-gift-no">{giftNo}</span> 號</span>
          </h2>
          {/* the gift box with a sticky note on its tag (taped, one corner curled) and a pencil; the note's number is this player's */}
          <svg className={styles.stickerArt} viewBox="0 0 250 196" aria-hidden="true">
            <image href={giftBox} x="6" y="0" width="196" height="196" />
            <g transform="translate(104 133) rotate(-7)" stroke="#2D2445" strokeLinejoin="round" strokeLinecap="round">
              <path d="M-34 -32 H34 V18 L20 32 H-34 Z" fill="#FFF0C4" strokeWidth="3.5" />
              <path d="M34 18 L22 20 L20 32 Z" fill="#FFC93C" strokeWidth="3" />
              <text className={styles.noteNo} x="-2" y="11" textAnchor="middle" fill="#2D2445" stroke="none">{giftNo}</text>
              <rect x="-15" y="-41" width="30" height="15" rx="2" transform="rotate(5)" fill="#FFD8E5" fillOpacity="0.92" strokeWidth="2.5" />
            </g>
            <g transform="translate(140 154) rotate(-38)" stroke="#2D2445" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
              <path d="M0 0 L18 -8 L18 8 Z" fill="#FFD8C2" />
              <path d="M0 0 L6.75 -3 L6.75 3 Z" fill="#2D2445" strokeWidth="2" />
              <rect x="18" y="-8" width="66" height="16" fill="#4D9DFF" />
              <path d="M20 -2.5 H82" fill="none" stroke="#D7E9FF" strokeWidth="2.5" />
              <rect x="84" y="-8" width="11" height="16" fill="#E9E5EF" />
              <path d="M95 -8 H102 Q109 -8 109 0 Q109 8 102 8 H95 Z" fill="#FF6F9C" />
            </g>
          </svg>
          <p className={styles.how}>把號碼寫在便利貼上<br />貼好後把禮物集中到前面</p>
        </div>
        <p className={styles.secret}><span className={styles.secretIcon} aria-hidden="true">🤫</span>誰帶幾號只有自己知道</p>
      </section>
    </PhoneShell>
  );
}
