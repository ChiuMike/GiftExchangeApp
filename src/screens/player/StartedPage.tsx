import type { ReactNode } from 'react';
import { PhoneShell } from '../../components/PhoneShell';
import type { Player } from '../../game/types';
import { MeCard } from './WaitingPage';
import styles from './player.module.css';

// waiting-phone.html ?v=started: the host pressed ›. Phase 1 only; the head count is gone.
export function StartedPage({ me, banner }: { me: Player; banner?: ReactNode }) {
  return (
    <PhoneShell wallet={0} testId="screen-started">
      {banner}
      <section className={styles.waiting} aria-label="遊戲開始">
        <MeCard me={me} status="遊戲開始了！看大螢幕" />
      </section>
    </PhoneShell>
  );
}
