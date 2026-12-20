import { useId } from 'react';
import { HostControls } from '../../components/HostControls';
import type { NavLabels } from '../../game/nav';
import styles from './HostNotice.module.css';

interface HostStartedProps {
  count: number;
  labels: NavLabels;
  onBack: () => void;
  onNext: () => void;
}

// host-started.html (phase 1 only): the game has started; ‹ goes back to the lobby.
export function HostStarted({ count, labels, onBack, onNext }: HostStartedProps) {
  const titleId = useId();
  return (
    <>
      <div className={styles.wrap}>
        <section className={styles.notice} aria-labelledby={titleId} data-light-ui>
          <h1 className={styles.startedTitle} id={titleId}>遊戲開始了！</h1>
          <p className={styles.joined} data-testid="joined-count">已加入 <b>{count}</b> 人</p>
        </section>
      </div>
      <div className={styles.actions}>
        <HostControls labels={labels} onBack={onBack} onNext={onNext} />
      </div>
    </>
  );
}
