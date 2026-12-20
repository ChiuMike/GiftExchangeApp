import { useMemo, useState, type ReactNode } from 'react';
import type { CSSVars } from './decor/cssVars';
import { Garland } from './decor/Garland';
import { Snow } from './decor/Snow';
import { SnowScene } from './decor/SnowScene';
import { STAGE_H, STAGE_W, stageFit, useViewportSize } from './stageScale';
import styles from './HostStage.module.css';

interface HostStageProps {
  children?: ReactNode; // laid out in stage coordinates, 1280×720
  className?: string; // added to the stage element, for the screen's own layout
}

// The host screen's frame (style guide §5): the green backdrop with snow, the garland and the snowy
// scene across the whole window, and the 1280×720 stage scaled by stageFit and centred on top.
// Mark light cards, inputs, pills and bubbles in children with data-light-ui so the scene avoids them.
export function HostStage({ children, className }: HostStageProps) {
  const view = useViewportSize();
  const fit = useMemo(() => stageFit(view.width, view.height), [view]);
  // state, not a ref: the scene measures the stage, so it must render again once the stage exists
  const [stage, setStage] = useState<HTMLElement | null>(null);
  const vars: CSSVars = { '--stage-scale': fit.scale, '--stage-left': `${fit.left}px`, '--stage-top': `${fit.top}px` };
  return (
    <div className={styles.root} style={vars}>
      <SnowScene fit={fit} viewW={view.width} viewH={view.height} stage={stage} />
      <Snow variant="host" scale={fit.scale} />
      <Garland fit={fit} viewW={view.width} />
      <main
        ref={setStage}
        className={className ? `${styles.stage} ${className}` : styles.stage}
        style={{ left: fit.left, top: fit.top, width: STAGE_W, height: STAGE_H, transform: `scale(${fit.scale})` }}
      >
        {children}
      </main>
    </div>
  );
}
