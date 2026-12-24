import { describe, expect, it } from 'vitest';
import { secondsLeft } from './useCountdown';

describe('secondsLeft', () => {
  it.each([
    [15_000, 15],
    [14_001, 15],
    [14_000, 14],
    [1, 1],
    [0, 0],
    [-500, 0],
    [20_000, 15],
  ])('%i ms left shows %i', (left, shown) => {
    expect(secondsLeft(1_000_000 + left, 1_000_000)).toBe(shown);
  });
});
