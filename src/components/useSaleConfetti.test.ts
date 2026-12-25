import { describe, expect, it } from 'vitest';
import { saleKey } from './useSaleConfetti';

const lot = { giftNo: 7, round: 1 as const, n: 3, total: 16 };
const sold = { kind: 'sold' as const, winner: 'player-01', price: 650, tiedCount: 0 };

describe('saleKey', () => {
  it('names a sale by its round, gift, winner and price', () => {
    expect(saleKey({ phase: 'sold', lot, result: sold })).toBe('1:7:player-01:650');
  });

  it('is null on every screen that is not a sale', () => {
    expect(saleKey({ phase: 'passed', lot, result: { kind: 'passed' } })).toBeNull();
    expect(saleKey({ phase: 'giftUp', lot, result: null })).toBeNull();
  });
});
