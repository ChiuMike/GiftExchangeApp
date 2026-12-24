import giftBox from '../assets/gift-box.svg';
import type { GiftNo } from '../game/types';
import styles from './GiftBadge.module.css';

interface GiftBadgeProps {
  no: GiftNo;
  size: number; // px, the box's width and height
}

// The gift box with its number on the white tag (gift-up-host.html .gift): the tag's centre is at 50% / 68%
// of the box, and the number is about a fifth of the box wide.
export function GiftBadge({ no, size }: GiftBadgeProps) {
  return (
    <span className={styles.badge} style={{ width: size, height: size }} aria-hidden="true">
      <img className={styles.box} src={giftBox} alt="" draggable={false} />
      <span className={styles.no} style={{ fontSize: Math.round(size * 0.21) }}>{no}</span>
    </span>
  );
}
