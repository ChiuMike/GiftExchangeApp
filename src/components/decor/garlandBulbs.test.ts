import { describe, it, expect } from 'vitest';
import { stageFit } from '../stageScale';
import { garlandSpans } from './garlandBulbs';

describe('garlandSpans', () => {
  it('covers the whole window width, aligned to the stage', () => {
    // 1600×720: scale 1, the stage starts 160px in: one span hangs off either side
    expect(garlandSpans(stageFit(1600, 720), 1600)).toEqual([-1, 9]);
    // 2555×1326: the stage starts 99px in
    expect(garlandSpans(stageFit(2555, 1326), 2555)).toEqual([-1, 9]);
  });
  it('has no spans in a window of zero height or width', () => {
    expect(garlandSpans(stageFit(1280, 0), 1280)).toEqual([0, 0]);
    expect(garlandSpans(stageFit(0, 720), 0)).toEqual([0, 0]);
  });
});
