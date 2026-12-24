import { lotLabel } from '../game/nav';
import type { PublicLot } from '../game/projections';
import styles from './LotLabel.module.css';

// light: a white pill on the host backdrop (the scene keeps clear of it).
// 「第 3 件／共 16 件」 (round 2: 「流標重拍 第 1 件／共 2 件」) with the numbers in Fredoka, as in the mockups.
export function LotLabel({ lot, className, testId, light = false }: { lot: PublicLot; className?: string; testId?: string; light?: boolean }) {
  return (
    <p className={className} data-testid={testId} data-light-ui={light || undefined}>
      {lotLabel(lot).split(/(\d+)/).map((part, i) => (i % 2 === 1 ? <span key={i} className={styles.num}>{part}</span> : part))}
    </p>
  );
}
