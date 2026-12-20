import { useMemo } from 'react';
import type { StageFit } from '../stageScale';
import type { CSSVars } from './cssVars';
import { BULB_ID, BULB_SHADE_ID, BulbDefs, GLOW_ID } from './defs';
import { BULB_COLORS, GARLAND_H, garlandBulbs, garlandSpans, garlandWire, type Bulb } from './garlandBulbs';
import styles from './Garland.module.css';

// The string of lights (style guide §5.1). Each bulb twinkles on its own seeded rhythm; only opacity
// animates. The bulb elements are keyed by bulb number, so a redraw on resize keeps every running
// twinkle where it is instead of restarting the row.

const place = (b: Bulb) => `translate(${b.x} ${b.y}) rotate(${b.angle})`;
const timing = (b: Bulb): CSSVars => ({
  '--tw': `${b.cycle.toFixed(2)}s`,
  '--tw-delay': `${b.delay.toFixed(2)}s`,
  '--dim': b.dim.toFixed(2),
});

function Lights({ bulbs, wire }: { bulbs: Bulb[]; wire: string }) {
  return (
    <>
      <g>
        {bulbs.map((b) => (
          <circle key={b.n} className={styles.glow} fill={`url(#${GLOW_ID}${b.color})`} cx="0" cy="13" r="12.5" transform={place(b)} style={timing(b)} />
        ))}
      </g>
      <path className={styles.wire} d={wire} />
      <g>
        {bulbs.map((b) => (
          <g key={b.n} transform={place(b)} style={{ ...timing(b), fill: BULB_COLORS[b.color] }}>
            <use href={`#${BULB_ID}`} />
            <use href={`#${BULB_SHADE_ID}`} className={styles.shade} />
          </g>
        ))}
      </g>
    </>
  );
}

// Host: along the top edge of the window, full width, 40 stage units high. It uses the stage's scale
// and origin, so the bulbs over the stage are where they are at 1280×720, and the string carries on
// to both window edges. Absolute, not fixed: fixed made Chrome move the stage to its own layer and lose
// subpixel text antialiasing.
export function Garland({ fit, viewW }: { fit: StageFit; viewW: number }) {
  const [first, last] = garlandSpans(fit, viewW);
  const bulbs = useMemo(() => garlandBulbs(first, last), [first, last]);
  return (
    <svg className={`${styles.garland} ${styles.host}`} style={{ height: `${GARLAND_H * fit.scale}px` }} aria-hidden="true">
      <BulbDefs />
      <g transform={`translate(${fit.left} 0) scale(${fit.scale})`}>
        <Lights bulbs={bulbs} wire={garlandWire(first, last)} />
      </g>
    </svg>
  );
}

// Phone: a 30px strip across the top of the content column, always the same 12 bulbs.
const STRIP_BULBS = garlandBulbs(0, 4);
const STRIP_WIRE = garlandWire(0, 4);

export function GarlandStrip() {
  return (
    <svg className={`${styles.garland} ${styles.strip}`} viewBox="0 0 1280 40" preserveAspectRatio="xMinYMin slice" aria-hidden="true">
      <BulbDefs />
      <Lights bulbs={STRIP_BULBS} wire={STRIP_WIRE} />
    </svg>
  );
}
