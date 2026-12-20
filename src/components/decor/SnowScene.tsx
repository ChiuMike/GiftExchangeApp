import { useMemo } from 'react';
import type { StageFit } from '../stageScale';
import { SCENE_ID, SceneDefs } from './defs';
import { useKeepOut } from './keepOut';
import { HILL_STROKE, SCENE_H, SCENE_RIM, layoutScene, type ScenePlacement } from './sceneLayout';
import styles from './SnowScene.module.css';

// The snowy scene along the bottom of the host window (style guide §5.3): hills, far trees, pines,
// a snowman and gifts. Static. It measures the light UI on the stage, lets layoutScene keep the light
// parts clear of it, and draws the result in stage units, scaled with the stage.

interface SnowSceneProps {
  fit: StageFit;
  viewW: number;
  viewH: number;
  stage: HTMLElement | null; // the element whose light UI the scene avoids
}

const art = (p: ScenePlacement) => (
  <use
    key={`${p.item}-${p.art}`}
    href={`#${SCENE_ID}${p.art}`}
    transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${p.scaleX.toFixed(3)} ${p.scaleY.toFixed(3)})`}
  />
);

// A white rim on top: the hill is drawn white with an outline, then the ground colour SCENE_RIM lower.
function Hill({ d, ground }: { d: string; ground: string }) {
  return (
    <>
      <path className={styles.rim} style={{ strokeWidth: HILL_STROKE }} d={d} />
      <path className={ground} d={d} transform={`translate(0 ${SCENE_RIM})`} />
    </>
  );
}

export function SnowScene({ fit, viewW, viewH, stage }: SnowSceneProps) {
  const keepOut = useKeepOut(stage, fit);
  const layout = useMemo(() => layoutScene(fit, viewW, viewH, keepOut), [fit, viewW, viewH, keepOut]);
  const [far, pines, front] = layout.layers;
  return (
    <svg className={styles.scene} style={{ height: `${SCENE_H * fit.scale}px` }} aria-hidden="true">
      <SceneDefs />
      <g transform={`translate(${fit.left} 0) scale(${fit.scale})`}>
        {far.map(art)}
        {layout.back !== null && <Hill d={layout.back} ground={styles.back} />}
        {pines.map(art)}
        <Hill d={layout.front} ground={styles.front} />
        {front.map(art)}
      </g>
    </svg>
  );
}
