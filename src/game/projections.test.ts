import { describe, it, expect } from 'vitest';
import { createInitialState, reduce } from './reducer';
import { toPublic, toPrivate, privateIds } from './projections';
import type { GameState, HostEvent } from './types';
import { bid, bidders, bidding, host as hostEv, next, pid, started, toGiftUp, rtdbRoundTrip } from './testing';
import { hydratePrivate, hydratePublic } from './hydrate';
import { ownerOf, stageGift } from './auction';

const join = (s: GameState, id: string, nickname: string, avatar: string, attempt = 't1') =>
  reduce(s, { from: 'player', intent: { type: 'join', playerId: id, nickname, avatar, attempt } });
const host = (s: GameState, event: HostEvent) => reduce(s, { from: 'host', event });

const hasUndefined = (value: unknown): boolean => {
  if (value === undefined) return true;
  if (value !== null && typeof value === 'object') return Object.values(value).some(hasUndefined);
  return false;
};

const NO_GAME = { joinError: null, money: 0, giftNo: null, bidStatus: 'none', myBid: null, drawLost: false } as const;

const lobby = () => {
  let s = createInitialState('K7PQ');
  s = join(s, 'p1', '阿明', 'a01');
  s = join(s, 'p2', '小美', 'a02');
  s = join(s, 'p3', '大華', 'a03');
  return s;
};

describe('toPublic', () => {
  it('has joinOpen true in the lobby and false once started', () => {
    const s = lobby();
    expect(toPublic(s).joinOpen).toBe(true);
    expect(toPublic(host(host(s, { type: 'bank' }), { type: 'next', seed: 0, now: 0 })).joinOpen).toBe(false);
  });

  it('mirrors code, phase and players', () => {
    const s = lobby();
    const p = toPublic(s);
    expect(p.players).toEqual(s.players);
    expect(p.code).toBe('K7PQ');
    expect(p.phase).toBe('lobby');
  });
});

describe('toPublic next', () => {
  const at = (s: GameState, p: Partial<GameState['progress']>): GameState => ({
    ...s,
    giftNo: Object.fromEntries([1, 2, 3, 4].map((n) => [pid(n), n])),
    progress: { ...s.progress, ...p },
  });
  const g = toGiftUp(started(4));

  it.each([
    ['下一件', { queue: [1, 2, 3, 4], pos: 1 }],
    ['流標重拍', { queue: [1, 2, 3, 4], pos: 3, passed: [4] }],
    ['看結果', { queue: [1, 2, 3, 4], pos: 3 }],
  ] as const)('tells the sold and passed screens the host › reads %s', (label, lots) => {
    for (const phase of ['sold', 'passed'] as const) {
      const s = at(g, { phase, ...lots, queue: [...lots.queue], passed: 'passed' in lots ? [...lots.passed] : [] });
      expect(toPublic(s).next).toBe(label);
      expect(hydratePublic(rtdbRoundTrip(toPublic(s))).next).toBe(label);
    }
  });

  it('says nothing on any other screen', () => {
    for (const phase of ['lobby', 'numbers', 'auctionStart', 'giftUp', 'bidding', 'results'] as const) {
      expect(toPublic(at(g, { phase })).next, phase).toBeNull();
    }
  });
});

describe('toPrivate', () => {
  it('reports joined players', () => {
    expect(toPrivate(lobby(), 'p1')).toEqual({ ...NO_GAME, status: 'joined' });
  });

  it('reports kicked players', () => {
    const s = host(lobby(), { type: 'kick', playerId: 'p1' });
    expect(toPrivate(s, 'p1')).toEqual({ ...NO_GAME, status: 'kicked' });
  });

  it('reports rejected joins with the failure', () => {
    const s = join(lobby(), 'p4', '新人', 'a01');
    expect(toPrivate(s, 'p4')).toEqual({
      ...NO_GAME,
      status: 'none',
      joinError: { error: 'avatar-taken', attempt: 't1' },
    });
  });

  it('reports unknown ids as none', () => {
    expect(toPrivate(lobby(), 'zz')).toEqual({ ...NO_GAME, status: 'none' });
  });
});

describe('privateIds', () => {
  it('includes joined, rejected and kicked ids', () => {
    let s = lobby();
    s = host(s, { type: 'kick', playerId: 'p1' });
    s = join(s, 'p4', '新人', 'a02');
    const ids = privateIds(s);
    expect(ids).toEqual(expect.arrayContaining(['p1', 'p2', 'p3', 'p4']));
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('projections contain no undefined', () => {
  it('holds for public and every private projection', () => {
    let s = lobby();
    s = host(s, { type: 'kick', playerId: 'p1' });
    s = join(s, 'p4', '新人', 'a02');
    expect(hasUndefined(toPublic(s))).toBe(false);
    for (const id of [...privateIds(s), 'zz']) expect(hasUndefined(toPrivate(s, id))).toBe(false);
  });
});

describe('projections purity', () => {
  it('does not mutate the state', () => {
    const s = lobby();
    const copy = structuredClone(s);
    toPublic(s);
    toPrivate(s, 'p1');
    privateIds(s);
    expect(s).toEqual(copy);
  });
});

// ---- Phase 2 views ----
const soldState = () => {
  let s = bidding(4);
  const [a] = bidders(s);
  s = bid(s, a, 'plus50');
  return hostEv(s, { type: 'closeLot', seed: 1 });
};
const passedState = () => hostEv(bidding(4), { type: 'closeLot', seed: 1 });
const resultsState = () => {
  let s = bidding(3);
  const [a] = bidders(s);
  s = hostEv(bid(s, a, 'plus100'), { type: 'closeLot', seed: 1 });
  return { ...s, progress: { ...s.progress, phase: 'results' as const, bid: null, result: null } };
};
// Swap the stage gift's owner with another player: the two states differ only in who brought what.
const swapOwner = (s: GameState): GameState => {
  const gift = stageGift(s.progress)!;
  const owner = ownerOf(s, gift)!;
  const other = Object.keys(s.players).find((id) => id !== owner)!;
  return { ...s, giftNo: { ...s.giftNo, [owner]: s.giftNo[other], [other]: gift } };
};

describe('toPublic, Phase 2 fields', () => {
  it('lobby: no lot, bid, result, holders or reveal', () => {
    expect(toPublic(lobby())).toMatchObject({
      amount: 1000, banked: false, giftCount: 3, lot: null, bid: null, result: null, holders: {}, reveal: null,
    });
  });
  it('numbers and auctionStart: banked, no lot yet', () => {
    const s = started(4, 500);
    expect(toPublic(s)).toMatchObject({ phase: 'numbers', amount: 500, banked: true, giftCount: 4, lot: null });
    expect(toPublic(next(s))).toMatchObject({ phase: 'auctionStart', lot: null });
  });
  it('giftUp: the lot on stage, n is 1-based', () => {
    const s = toGiftUp(started(4));
    const p = toPublic(s);
    expect(p.phase).toBe('giftUp');
    expect(p.lot).toEqual({ giftNo: s.progress.queue[0], round: 1, n: 1, total: 4 });
    expect(p.bid).toBeNull();
  });
  it('bidding: price, count, deadline, tiedCount and open', () => {
    const s = bidding(4);
    expect(toPublic(s).bid).toEqual({ seq: 1, price: 0, count: 0, deadline: 15000, tiedCount: 0, open: true });
    const [a, b] = bidders(s);
    expect(toPublic(bid(s, a, 'plus50')).bid).toMatchObject({ price: 50, count: 1, tiedCount: 0 });
    expect(toPublic(bid(bid(s, a, 'allin'), b, 'allin')).bid).toMatchObject({ price: 1000, count: 2, tiedCount: 2 });
  });
  it('sold: the winner is named, the lot stays, bid is gone, holders list the gift', () => {
    const s = soldState();
    const p = toPublic(s);
    const [winner] = Object.keys(s.progress.won);
    expect(p.phase).toBe('sold');
    expect(p.result).toEqual({ kind: 'sold', winner, price: 50, tiedCount: 0 });
    expect(p.bid).toBeNull();
    expect(p.lot).not.toBeNull();
    expect(p.holders).toEqual({ [winner]: s.progress.queue[0] });
  });
  it('passed: result passed and no holders', () => {
    const p = toPublic(passedState());
    expect(p).toMatchObject({ phase: 'passed', result: { kind: 'passed' }, bid: null, holders: {} });
    expect(p.lot).not.toBeNull();
  });
  it('results: reveal cards in joining order, unsold in number order', () => {
    const s = resultsState();
    const p = toPublic(s);
    const [winner] = Object.keys(s.progress.won);
    const gift = s.progress.won[winner].giftNo;
    expect(p.phase).toBe('results');
    expect(p.lot).toBeNull();
    expect(p.reveal!.cards.map((c) => c.playerId)).toEqual([pid(1), pid(2), pid(3)]);
    const card = p.reveal!.cards.find((c) => c.playerId === winner)!;
    expect(card.got).toEqual({ giftNo: gift, owner: ownerOf(s, gift), price: 100, byDraw: false });
    expect(p.reveal!.cards.filter((c) => c.playerId !== winner).every((c) => c.got === null)).toBe(true);
    const rest = Object.entries(s.giftNo).filter(([, g]) => g !== gift).map(([owner, giftNo]) => ({ giftNo, owner }));
    expect(p.reveal!.unsold).toEqual(rest.sort((a, b) => a.giftNo - b.giftNo));
  });
});

describe('anti-peek', () => {
  it.each([
    ['giftUp', () => toGiftUp(started(4))],
    ['bidding', () => bidding(4)],
    ['sold', soldState],
    ['passed', passedState],
  ])('%s: who brought the stage gift does not show', (_n, make) => {
    const s = make();
    expect(toPublic(swapOwner(s))).toEqual(toPublic(s));
  });

  it('bidding: the bid view does not depend on whose gift is on stage', () => {
    // P and O own no won gift; P is all-in. The stage gift is O's, or a third player's.
    const s = bidding(4);
    const [o, p, third, fourth] = Object.keys(s.players);
    const gift = stageGift(s.progress)!;
    const base: GameState = {
      ...s,
      giftNo: { ...s.giftNo, [o]: gift, [third]: s.giftNo[o] },
      progress: {
        ...s.progress,
        won: { [third]: { giftNo: 90, price: 1, byDraw: false }, [fourth]: { giftNo: 91, price: 1, byDraw: false } },
        money: { ...s.progress.money, [p]: 1000, [o]: 1000 },
        bid: { ...s.progress.bid!, price: 1000, count: 1, leaders: [p], mine: { [p]: 1000 }, outbid: {} },
      },
    };
    const thirds: GameState = { ...base, giftNo: { ...base.giftNo, [o]: base.giftNo[third], [third]: gift } };
    expect(ownerOf(base, gift)).toBe(o);
    expect(ownerOf(thirds, gift)).toBe(third);
    expect(toPublic(base).bid!.open).toBe(true); // O alone could still match, and O owns the gift
    expect(toPublic(thirds).bid).toEqual(toPublic(base).bid);
  });

  it.each([
    ['giftUp', () => toGiftUp(started(4))],
    ['bidding', () => { const s = bidding(4); return bid(s, bidders(s)[0], 'plus50'); }],
    ['sold', soldState],
    ['passed', passedState],
  ])('%s: no money, leaders, mine, outbid or per-player gift map in the JSON', (_n, make) => {
    const keys: string[] = [];
    const walk = (v: unknown) => {
      if (!v || typeof v !== 'object') return;
      for (const [k, x] of Object.entries(v)) {
        keys.push(k);
        // lot.giftNo is a number; a per-player map would be an object
        if (k === 'giftNo') expect(typeof x).toBe('number');
        walk(x);
      }
    };
    walk(JSON.parse(JSON.stringify(toPublic(make()))));
    for (const bad of ['money', 'leaders', 'mine', 'outbid']) expect(keys).not.toContain(bad);
  });
});

describe('toPrivate, Phase 2 fields', () => {
  it('money and own gift number', () => {
    const s = bidding(4);
    expect(toPrivate(s, pid(1))).toMatchObject({ money: 1000, giftNo: s.giftNo[pid(1)] });
  });
  it('bidStatus: none, top, tied, outbid; myBid only during bidding', () => {
    const s = bidding(5);
    const [a, b, c] = bidders(s);
    expect(toPrivate(s, a)).toMatchObject({ bidStatus: 'none', myBid: null });
    const top = bid(s, a, 'plus50');
    expect(toPrivate(top, a)).toMatchObject({ bidStatus: 'top', myBid: 50 });
    const tie = bid(bid(s, a, 'allin'), b, 'allin');
    expect(toPrivate(tie, a).bidStatus).toBe('tied');
    expect(toPrivate(tie, b).bidStatus).toBe('tied');
    const out = bid(top, b, 'plus100');
    expect(toPrivate(out, a)).toMatchObject({ bidStatus: 'outbid', myBid: 50 });
    expect(toPrivate(out, b).bidStatus).toBe('top');
    expect(toPrivate(out, c).bidStatus).toBe('none');
    const sold = hostEv(out, { type: 'closeLot', seed: 1 });
    expect(toPrivate(sold, a)).toMatchObject({ bidStatus: 'none', myBid: null });
    expect(toPrivate(sold, b)).toMatchObject({ bidStatus: 'none', myBid: null });
  });
  it('drawLost is true only for the losers of a draw while sold', () => {
    const s = bidding(5);
    const [a, b, c] = bidders(s);
    const tie = bid(bid(s, a, 'allin'), b, 'allin');
    expect(toPrivate(tie, a).drawLost).toBe(false);
    const sold = hostEv(tie, { type: 'closeLot', seed: 1 });
    const winner = Object.keys(sold.progress.won)[0];
    const loser = winner === a ? b : a;
    expect(toPrivate(sold, winner).drawLost).toBe(false);
    expect(toPrivate(sold, loser).drawLost).toBe(true);
    expect(toPrivate(sold, c).drawLost).toBe(false);
    const plain = soldState();
    for (const id of Object.keys(plain.players)) expect(toPrivate(plain, id).drawLost).toBe(false);
    expect(toPrivate(next(sold), loser).drawLost).toBe(false);
  });
  it('the stage gift owner and a non-owner differ only in giftNo', () => {
    const s = bidding(4);
    const owner = ownerOf(s, stageGift(s.progress)!)!;
    const { giftNo: _a, ...o } = toPrivate(s, owner);
    const { giftNo: _b, ...n } = toPrivate(s, bidders(s)[0]);
    expect(o).toEqual(n);
  });
});

describe('hydrate round trips', () => {
  const cases: [string, () => GameState][] = [
    ['lobby', lobby],
    ['bidding without bids', () => bidding(4)],
    ['giftUp', () => toGiftUp(started(4))],
    ['bidding with a tie', () => { const s = bidding(5); const [a, b] = bidders(s); return bid(bid(s, a, 'allin'), b, 'allin'); }],
    ['sold', soldState],
    ['passed', passedState],
    ['results', resultsState],
  ];
  it.each(cases)('public: %s', (_n, make) => {
    const s = make();
    expect(hydratePublic(rtdbRoundTrip(toPublic(s)))).toEqual(toPublic(s));
  });
  it.each(cases)('private: %s', (_n, make) => {
    const s = make();
    for (const id of [...privateIds(s), 'zz']) expect(hydratePrivate(rtdbRoundTrip(toPrivate(s, id)))).toEqual(toPrivate(s, id));
  });
  it('results where every gift was won: empty unsold survives', () => {
    const s = resultsState();
    const ids = Object.keys(s.players);
    const won = Object.fromEntries(ids.map((id, i) => [id, { giftNo: s.giftNo[ids[(i + 1) % 3]], price: 1, byDraw: false }]));
    const p = toPublic({ ...s, progress: { ...s.progress, won } });
    expect(p.reveal!.unsold).toEqual([]);
    expect(hydratePublic(rtdbRoundTrip(p))).toEqual(p);
  });
});
