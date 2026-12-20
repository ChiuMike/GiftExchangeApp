import { useEffect, useMemo, useState } from 'react';

// The host screen lays out on a fixed 1280×720 stage, scaled uniformly and centred in any window
// (style guide §5). The backdrop fills the whole window; only the stage keeps its aspect ratio.
export const STAGE_W = 1280;
export const STAGE_H = 720;

export function stageScale(viewW: number, viewH: number): number {
  return Math.min(viewW / STAGE_W, viewH / STAGE_H);
}

// left / top: the stage origin in viewport px, rounded to whole pixels so text inside the stage
// starts on the pixel grid. Everything aligned to the stage (garland, scene) uses these values.
export interface StageFit {
  scale: number;
  left: number;
  top: number;
}

export function stageFit(viewW: number, viewH: number): StageFit {
  const scale = stageScale(viewW, viewH);
  // max(0, …) also turns a rounded −0 into 0
  const left = Math.max(0, Math.round((viewW - STAGE_W * scale) / 2));
  const top = Math.max(0, Math.round((viewH - STAGE_H * scale) / 2));
  return { scale, left, top };
}

export interface ViewportSize {
  width: number;
  height: number;
}

const readViewport = (): ViewportSize => ({ width: window.innerWidth, height: window.innerHeight });

// The window size, kept up to date on resize. The same object comes back while the size is unchanged.
export function useViewportSize(): ViewportSize {
  const [size, setSize] = useState(readViewport);
  useEffect(() => {
    const update = () =>
      setSize((prev) => {
        const next = readViewport();
        return prev.width === next.width && prev.height === next.height ? prev : next;
      });
    window.addEventListener('resize', update);
    update(); // the window may have changed between the first render and this effect
    return () => window.removeEventListener('resize', update);
  }, []);
  return size;
}

export function useStageFit(): StageFit {
  const { width, height } = useViewportSize();
  return useMemo(() => stageFit(width, height), [width, height]);
}
