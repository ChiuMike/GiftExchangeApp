import { describe, expect, it } from 'vitest';
import { PRESS_MIN_MS, releaseDelay } from './pressFeedback';

describe('releaseDelay', () => {
  it('holds a quick tap until the minimum press time has passed', () => {
    expect(releaseDelay(1000, 1030)).toBe(70);
  });

  it('releases at once when the press lasted exactly the minimum', () => {
    expect(releaseDelay(1000, 1000 + PRESS_MIN_MS)).toBe(0);
  });

  it('releases at once after a long press', () => {
    expect(releaseDelay(1000, 1400)).toBe(0);
  });

  it('uses a given minimum', () => {
    expect(releaseDelay(1000, 1050, 150)).toBe(100);
  });
});
