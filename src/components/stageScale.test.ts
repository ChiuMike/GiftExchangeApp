import { describe, it, expect } from 'vitest';
import { STAGE_H, STAGE_W, stageFit, stageScale } from './stageScale';

describe('stageScale', () => {
  it('is the 1280×720 design size', () => {
    expect([STAGE_W, STAGE_H]).toEqual([1280, 720]);
  });
  it('scales by the tighter of width and height', () => {
    expect(stageScale(1920, 1080)).toBe(1.5);
    expect(stageScale(1280, 1024)).toBe(1);
    expect(stageScale(1024, 768)).toBe(0.8);
  });
});

describe('stageFit', () => {
  it('centres the stage in a 16:10 window', () => {
    expect(stageFit(1440, 900)).toEqual({ scale: 1.125, left: 0, top: 45 });
  });
  it('fills a 1280×720 window exactly', () => {
    expect(stageFit(1280, 720)).toEqual({ scale: 1, left: 0, top: 0 });
  });
  it('rounds the stage origin to whole pixels', () => {
    // 2555×1326: scale 1326 / 720, left (2555 − 1280 × scale) / 2 = 98.83…
    const fit = stageFit(2555, 1326);
    expect(fit.scale).toBe(1326 / 720);
    expect(fit.left).toBe(99);
    expect(fit.top).toBe(0);
  });
});
