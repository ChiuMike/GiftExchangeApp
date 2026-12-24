import giftBox from '../../assets/gift-box.svg';
import { SCENE_ID } from '../../components/decor/defs';
import { HostControls } from '../../components/HostControls';
import type { NavLabels } from '../../game/nav';
import type { PublicState } from '../../game/projections';
import type { PlayerId } from '../../game/types';
import { Roster } from './Roster';
import styles from './HostNumbers.module.css';

interface HostNumbersProps {
  pub: PublicState;
  online: Record<PlayerId, true>;
  labels: NavLabels;
  onBack: () => void;
  onNext: () => void;
}

const scene = (art: string) => `#${SCENE_ID}${art}`;

// numbers-host.html: everyone looks at their own phone and writes the number on a sticky note. The host
// shows only how many gifts there are, never who brought which (the roster has no numbers here).
export function HostNumbers({ pub, online, labels, onBack, onNext }: HostNumbersProps) {
  return (
    <div className={styles.screen}>
      <Roster players={pub.players} online={online} holders={pub.holders} />

      <section className={styles.numbers} aria-labelledby="numbers-title">
        <h1 className={styles.title} id="numbers-title">看自己的手機，把號碼寫在便利貼上！</h1>
        <div className={styles.steps} data-testid="numbers-steps">
          <div className={styles.stepCard} data-light-ui>
            <div className={styles.tagArt} aria-hidden="true">
              <img className={styles.box} src={giftBox} alt="" />
              <span className={styles.sticky}>
                <svg viewBox="0 0 44 32"><path d="M5 10 q4.5 -6 9 0 t9 0 t9 0 t8 0 M5 23 q4.5 -6 9 0 t9 0 t9 0" /></svg>
              </span>
              <svg className={styles.pencil} viewBox="-2 -2 128 30">
                <path d="M24 2 L2 13 L24 24 Z" style={{ fill: 'var(--color-card-tint)' }} />
                <path d="M2 13 L9 9.5 L9 16.5 Z" style={{ fill: 'var(--color-outline)' }} />
                <rect x="24" y="2" width="78" height="22" style={{ fill: 'var(--color-team-a)' }} />
                <rect x="102" y="2" width="9" height="22" style={{ fill: 'var(--color-disabled)' }} />
                <rect x="111" y="2" width="12" height="22" rx="5" style={{ fill: 'var(--color-primary-soft)' }} />
              </svg>
            </div>
            <p className={styles.tipMain}>把便利貼貼在禮物上</p>
          </div>
          <div className={styles.stepCard} data-light-ui>
            <svg className={styles.pile} viewBox="-100 -62 200 66" aria-hidden="true">
              <use href={scene('gift-c')} transform="translate(-52 -4) scale(1.05)" />
              <use href={scene('gift-d')} transform="translate(50 -6) scale(1.05)" />
              <use href={scene('gift-a')} transform="translate(-4 2) scale(1.15)" />
              <use href={scene('gift-b')} transform="translate(74 2) scale(0.95)" />
              <use href={scene('gift-b')} transform="translate(-80 2) scale(0.85)" />
            </svg>
            <p className={styles.count}>共 <b>{pub.giftCount}</b> 件禮物</p>
            <p className={styles.gather}>貼好後把禮物集中到前面</p>
          </div>
        </div>
      </section>

      <div className={styles.actions}>
        <HostControls labels={labels} onBack={onBack} onNext={onNext} />
      </div>
    </div>
  );
}
