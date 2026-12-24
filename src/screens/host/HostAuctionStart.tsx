import { SCENE_ID } from '../../components/decor/defs';
import { HostControls } from '../../components/HostControls';
import type { NavLabels } from '../../game/nav';
import type { PublicState } from '../../game/projections';
import type { PlayerId } from '../../game/types';
import { Roster } from './Roster';
import styles from './HostAuctionStart.module.css';

interface HostAuctionStartProps {
  pub: PublicState;
  online: Record<PlayerId, true>;
  labels: NavLabels;
  onBack: () => void;
  onNext: () => void;
}

const scene = (art: string) => `#${SCENE_ID}${art}`;
const STAR = 'M0 -11 L3 -3 L11 0 L3 3 L0 11 L-3 3 L-11 0 L-3 -3 Z';

// auction-start-host.html: 「拍賣會開始，各位準備好了嗎？」 on one card, with a gavel hitting its block
// beside a pile of gifts. The list stays on the left, as on the gift screens after it.
export function HostAuctionStart({ pub, online, labels, onBack, onNext }: HostAuctionStartProps) {
  return (
    <div className={styles.screen}>
      <Roster players={pub.players} online={online} holders={pub.holders} />

      <section className={styles.start} aria-labelledby="start-title">
        <div className={styles.card} data-light-ui data-testid="start-card">
          <svg className={styles.art} viewBox="0 0 400 200" aria-hidden="true">
            <use href={scene('gift-c')} transform="translate(246 184) scale(1.5)" />
            <use href={scene('gift-d')} transform="translate(362 184) scale(1.4)" />
            <use href={scene('gift-a')} transform="translate(302 188) scale(1.85)" />
            <use href={scene('gift-b')} transform="translate(372 190) scale(0.95)" />
            <rect className={`${styles.block} ${styles.ol}`} x="40" y="162" width="136" height="24" rx="10" />
            <rect className={`${styles.block} ${styles.ol}`} x="58" y="148" width="100" height="18" rx="7" />
            <path className={`${styles.bang} ${styles.ol}`} d="M168 126 L182 114 M174 140 L192 137 M48 130 L34 119 M42 144 L24 142" />
            <g transform="translate(106 112) rotate(20)">
              <rect className={`${styles.handle} ${styles.ol}`} x="-7" y="-100" width="14" height="80" rx="7" />
              <rect className={`${styles.head} ${styles.ol}`} x="-50" y="-22" width="100" height="44" rx="12" />
              <rect className={`${styles.band} ${styles.ol}`} x="-37" y="-22" width="12" height="44" />
              <rect className={`${styles.band} ${styles.ol}`} x="25" y="-22" width="12" height="44" />
            </g>
            <path className={`${styles.band} ${styles.ol} ${styles.thin}`} d={STAR} transform="translate(214 66)" />
            <path className={`${styles.band} ${styles.ol} ${styles.thin}`} d={STAR} transform="translate(384 58) scale(0.75)" />
          </svg>
          <h1 className={styles.title} id="start-title"><span>拍賣會開始，</span><span>各位準備好了嗎？</span></h1>
        </div>
      </section>

      <div className={styles.actions}>
        <HostControls labels={labels} onBack={onBack} onNext={onNext} />
      </div>
    </div>
  );
}
