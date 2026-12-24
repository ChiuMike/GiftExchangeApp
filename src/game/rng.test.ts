import { describe, it, expect } from 'vitest';
import { shuffle, pick } from './rng';

describe('shuffle', () => {
  it('is a permutation and leaves the input alone', () => {
    const input = [1, 2, 3, 4, 5];
    expect([...shuffle(input, 7)].sort()).toEqual([1, 2, 3, 4, 5]);
    expect(input).toEqual([1, 2, 3, 4, 5]);
  });
  it('is stable per seed and varies across seeds', () => {
    expect(shuffle([1, 2, 3, 4, 5], 7)).toEqual(shuffle([1, 2, 3, 4, 5], 7));
    const orders = new Set(Array.from({ length: 20 }, (_, i) => shuffle([1, 2, 3, 4, 5], i + 1).join()));
    expect(orders.size).toBeGreaterThanOrEqual(5);
  });
});

describe('pick', () => {
  it('returns a member, stable per seed', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const v = pick(['a', 'b', 'c'], seed);
      expect(['a', 'b', 'c']).toContain(v);
      expect(pick(['a', 'b', 'c'], seed)).toBe(v);
    }
  });
});
