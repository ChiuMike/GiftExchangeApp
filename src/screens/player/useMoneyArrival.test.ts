import { describe, expect, it } from 'vitest';
import { isArrival } from './useMoneyArrival';

describe('isArrival', () => {
  it('is money appearing where there was none', () => {
    expect(isArrival(0, 1000)).toBe(true);
    expect(isArrival(null, 1000)).toBe(true); // joined after the bank: nothing seen yet
  });
  it('is not a reload or an amount already seen', () => {
    expect(isArrival(1000, 1000)).toBe(false);
    expect(isArrival(500, 1000)).toBe(false);
  });
  it('is not nothing', () => {
    expect(isArrival(null, 0)).toBe(false);
    expect(isArrival(1000, 0)).toBe(false);
  });
});
