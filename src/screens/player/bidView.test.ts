import { describe, expect, it } from 'vitest';
import { bidView, type BidViewInput } from './bidView';

// The numbers are the variants of docs/design/phase-2/bidding-phone.html.
const view = (i: Partial<BidViewInput>) => bidView({ money: 1000, price: 650, count: 3, status: 'none', ...i });
const all = { plus50: true, plus100: true, plus500: true, allin: true };
const none = { plus50: false, plus100: false, plus500: false, allin: false };

describe('bidView', () => {
  it('default: +500 is out of reach and says what it would cost', () => {
    expect(view({})).toEqual({
      enabled: { ...all, plus500: false },
      allinLabel: '全押 1,000',
      hint: { text: '出到 1,150 元，錢不夠', at: 'plus500', tone: 'plain' },
    });
  });

  it('none: nobody has bid, everything is live and there is no hint', () => {
    expect(view({ price: 0, count: 0 })).toEqual({ enabled: all, allinLabel: '全押 1,000', hint: null });
  });

  it('top: the sole leader may not bid again', () => {
    expect(view({ price: 700, status: 'top' })).toEqual({
      enabled: none,
      allinLabel: '全押 1,000',
      hint: { text: '你現在出價最高！', at: 'all', tone: 'top' },
    });
  });

  it('tied: went all-in along with another', () => {
    expect(view({ price: 1000, status: 'tied' })).toEqual({
      enabled: none,
      allinLabel: '全押 1,000',
      hint: { text: '你跟別人同價，等倒數結束抽籤', at: 'all', tone: 'tied' },
    });
  });

  it('a tied member with money to spare may still raise', () => {
    expect(view({ money: 2000, price: 1000, status: 'tied' })).toEqual({
      enabled: all,
      allinLabel: '全押 2,000',
      hint: { text: '你跟別人同價，等倒數結束抽籤', at: 'all', tone: 'tied' },
    });
  });

  it('top after going all-in: a leader has nothing to follow', () => {
    expect(view({ price: 1000, status: 'top' })).toEqual({
      enabled: none,
      allinLabel: '全押 1,000',
      hint: { text: '你現在出價最高！', at: 'all', tone: 'top' },
    });
  });

  it('outbid at a price equal to the money: 全押跟價', () => {
    expect(view({ price: 1000, status: 'outbid' }).allinLabel).toBe('全押跟價 1,000');
  });

  it('follow: only the all-in is live, as 全押跟價', () => {
    expect(view({ price: 1000, count: 1 })).toEqual({
      enabled: { ...none, allin: true },
      allinLabel: '全押跟價 1,000',
      hint: { text: '錢不夠再加價了', at: 'all', tone: 'plain' },
    });
  });

  it('puts the hint under the cheapest button that is out of reach', () => {
    expect(view({ price: 920 })).toEqual({
      enabled: { ...all, plus100: false, plus500: false },
      allinLabel: '全押 1,000',
      hint: { text: '出到 1,020 元，錢不夠', at: 'plus100', tone: 'plain' },
    });
  });

  it('outbid shows the normal page (the sign is Task 13)', () => {
    expect(view({ price: 750, status: 'outbid' })).toEqual(view({ price: 750, status: 'none' }));
  });

  it('all-in is dead once the price is past the money', () => {
    expect(view({ price: 1200 })).toEqual({
      enabled: none,
      allinLabel: '全押 1,000',
      hint: { text: '錢不夠再加價了', at: 'all', tone: 'plain' },
    });
  });
});
