import type { ReactNode } from 'react';
import { PhoneShell } from '../../components/PhoneShell';
import styles from './auctionStart.module.css';

// auction-start-phone.html: two shopping bags, 「準備好血拚了嗎？」, this player's own money and what the
// phone is waiting for.
export function AuctionStartPage({ money, banner }: { money: number; banner?: ReactNode }) {
  return (
    <PhoneShell wallet={money} testId="screen-auctionStart">
      {banner}
      <section className={styles.ready} aria-label="拍賣開始">
        <svg className={styles.bagsArt} viewBox="0 0 220 160" aria-hidden="true">
          <ellipse cx="112" cy="151" rx="84" ry="6" fill="#2D2445" fillOpacity="0.14" />
          <g stroke="#2D2445" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round">
            <g transform="translate(70 92) rotate(-9)">
              <path d="M-18 -34 C-18 -58 18 -58 18 -34" fill="none" />
              <path d="M-34 -34 H34 L38 54 H-38 Z" fill="#4D9DFF" />
              <path d="M-34 -34 H34 L35 -20 H-35 Z" fill="#D7E9FF" />
              <circle cx="-18" cy="-27" r="3" fill="#2D2445" stroke="none" />
              <circle cx="18" cy="-27" r="3" fill="#2D2445" stroke="none" />
              <path d="M0 2 V30 M-12 9 L12 23 M-12 23 L12 9" fill="none" stroke="#FFFFFF" strokeWidth="3.5" />
            </g>
            <g transform="translate(134 44) rotate(8)">
              <rect x="-22" y="-12" width="44" height="34" rx="5" fill="#FFC93C" />
              <rect x="-5" y="-12" width="10" height="34" fill="#FF5B52" />
              <path d="M0 -12 C-8 -28 -26 -26 -20 -16 C-16 -10 -6 -12 0 -12 Z" fill="#FF5B52" />
              <path d="M0 -12 C8 -28 26 -26 20 -16 C16 -10 6 -12 0 -12 Z" fill="#FF5B52" />
            </g>
            <g transform="translate(138 100) rotate(6)">
              <path d="M-20 -38 C-20 -66 20 -66 20 -38" fill="none" />
              <path d="M-40 -38 H40 L44 50 H-44 Z" fill="#FF6F9C" />
              <path d="M-40 -38 H40 L41 -24 H-41 Z" fill="#FFD8E5" />
              <circle cx="-20" cy="-31" r="3" fill="#2D2445" stroke="none" />
              <circle cx="20" cy="-31" r="3" fill="#2D2445" stroke="none" />
              <path d="M0 22 C-18 10 -16 -6 -6 -6 C-2 -6 0 -3 0 -1 C0 -3 2 -6 6 -6 C16 -6 18 10 0 22 Z" fill="#FFFFFF" strokeWidth="3.5" />
            </g>
            <g transform="translate(34 138)">
              <circle r="13" fill="#FFC93C" strokeWidth="3" />
              <circle r="7.5" fill="none" strokeWidth="2" />
            </g>
            <g transform="translate(192 140) rotate(20)">
              <circle r="11" fill="#FFC93C" strokeWidth="3" />
              <circle r="6" fill="none" strokeWidth="2" />
            </g>
            <path d="M26 30 Q27.5 40 36 42 Q27.5 44 26 54 Q24.5 44 16 42 Q24.5 40 26 30 Z" fill="#FFFFFF" strokeWidth="3" />
            <path d="M196 30 Q197 37 203 38.5 Q197 40 196 47 Q195 40 189 38.5 Q195 37 196 30 Z" fill="#FFC93C" strokeWidth="3" />
          </g>
        </svg>
        <h2 className={styles.readyTitle}>準備好血拚了嗎？</h2>
        <p className={styles.money}>
          你有 <span className={styles.num} data-testid="my-money">{money.toLocaleString('en-US')}</span> <span className={styles.unit}>元</span>
        </p>
        <p className={styles.readyStatus}>等主持人抽第一件</p>
      </section>
    </PhoneShell>
  );
}
