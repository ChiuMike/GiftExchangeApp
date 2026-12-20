import type { ReactNode } from 'react';
import { Avatar } from '../../components/Avatar';
import { PhoneShell } from '../../components/PhoneShell';
import type { Player } from '../../game/types';
import styles from './player.module.css';

// The card with your avatar and name, and a status line under them (waiting-phone.html .me).
export function MeCard({ me, status }: { me: Player; status: string }) {
  return (
    <div className={`${styles.me} ${styles.card}`}>
      <Avatar id={me.avatar} size={112} />
      <p className={styles.meName}>{me.nickname}</p>
      <p className={styles.meStatus}>{status}</p>
    </div>
  );
}

interface WaitingPageProps {
  me: Player;
  count: number; // players in the room
  banner?: ReactNode; // the ResumeBanner, after a reopen
}

// waiting-phone.html: in the room, before the host starts.
export function WaitingPage({ me, count, banner }: WaitingPageProps) {
  return (
    <PhoneShell wallet={0} testId="screen-waiting">
      {banner}
      <section className={styles.waiting} aria-label="等待">
        <MeCard me={me} status="等主持人開始" />
        <p className={styles.joined}>已加入 <b>{count}</b> 人</p>
      </section>
    </PhoneShell>
  );
}
