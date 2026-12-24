import { HostControls } from '../../components/HostControls';
import type { NavLabels } from '../../game/nav';
import type { Phase } from '../../game/types';
import styles from './HostNotice.module.css';

interface HostPhaseProps { phase: Phase; labels: NavLabels; onBack: () => void; onNext: () => void }

// Temporary: shows the phase name so ‹ › work on every phase. Tasks 10-15 replace it.
export function HostPhase({ phase, labels, onBack, onNext }: HostPhaseProps) {
  return (
    <>
      <div className={styles.wrap}>
        <section className={styles.notice} data-light-ui>
          <h1 className={styles.startedTitle}>{phase}</h1>
        </section>
      </div>
      <div className={styles.actions}>
        <HostControls labels={labels} onBack={onBack} onNext={onNext} />
      </div>
    </>
  );
}
