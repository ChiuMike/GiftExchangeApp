import type { ReactNode } from 'react';
import { GarlandStrip } from './decor/Garland';
import { Snow } from './decor/Snow';
import styles from './PhoneBackdrop.module.css';

interface PhoneBackdropProps {
  children?: ReactNode; // placed in the content column, below the garland strip
  className?: string; // added to the content column
}

// The phone screens' frame (style guide §7): the green backdrop with 20 flakes fixed to the screen,
// and a content column (max 430px, centred, 16px sides, iPhone safe area at the bottom) that starts
// with the garland strip. No scene on phones.
export function PhoneBackdrop({ children, className }: PhoneBackdropProps) {
  return (
    <div className={styles.root}>
      <Snow variant="phone" />
      <div className={className ? `${styles.column} ${className}` : styles.column}>
        <GarlandStrip />
        {children}
      </div>
    </div>
  );
}
