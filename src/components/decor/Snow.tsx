import { useMemo } from 'react';
import type { CSSVars } from './cssVars';
import { FLAKE_ID, FlakeDefs } from './defs';
import { HOST_SNOW, PHONE_SNOW, makeFlakes } from './snowFlakes';
import styles from './Snow.module.css';

interface SnowProps {
  // host: 40 flakes sized in stage units, filling the positioned backdrop.
  // phone: 20 smaller flakes, fixed to the screen while the page scrolls.
  variant: 'host' | 'phone';
  scale?: number; // the stage scale (host); 1 on phones
}

export function Snow({ variant, scale = 1 }: SnowProps) {
  const flakes = useMemo(() => makeFlakes(variant === 'host' ? HOST_SNOW : PHONE_SNOW), [variant]);
  const root: CSSVars = { '--snow-scale': scale };
  return (
    <div className={variant === 'host' ? styles.snow : `${styles.snow} ${styles.fixed}`} style={root} aria-hidden="true">
      <svg className={styles.shapes} width="0" height="0">
        <FlakeDefs />
      </svg>
      {flakes.map((f, i) => {
        const vars: CSSVars = {
          '--x': f.x,
          '--size': f.size,
          '--line': f.line,
          '--alpha': f.alpha,
          '--fall': f.fall,
          '--delay': f.delay,
          '--rest': f.rest,
          '--sway': f.sway,
          '--sway-time': f.swayTime,
          '--sway-delay': f.swayDelay,
          '--spin': f.spin,
          '--spin-dir': f.spinDir,
          '--tilt': f.tilt,
        };
        return (
          <div key={i} className={styles.flake} style={vars}>
            <div className={styles.sway}>
              <svg className={styles.art} viewBox="-10 -10 20 20">
                <use href={`#${FLAKE_ID}${f.shape}`} />
              </svg>
            </div>
          </div>
        );
      })}
    </div>
  );
}
