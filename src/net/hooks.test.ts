import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describe, it, expect } from 'vitest';
import { isOffline, normalizeMeta, normalizePrivate, normalizePublic, usePresence, type Presence } from './hooks';

describe('hook normalizers', () => {
  it('public: missing players becomes {}; missing node is missing', () => {
    expect(normalizePublic({ code: 'ABCD', phase: 'lobby', joinOpen: true })).toEqual({
      status: 'ready',
      data: {
        code: 'ABCD', phase: 'lobby', joinOpen: true, players: {}, amount: 1000, banked: false, giftCount: 0,
        lot: null, bid: null, result: null, holders: {}, next: null, reveal: null,
      },
    });
    expect(normalizePublic(null)).toEqual({ status: 'missing' });
  });

  it('private: missing joinError becomes null; missing node is missing', () => {
    expect(normalizePrivate({ status: 'joined' })).toEqual({
      status: 'ready',
      data: { status: 'joined', joinError: null, money: 0, giftNo: null, bidStatus: 'none', myBid: null, drawLost: false },
    });
    expect(normalizePrivate(null)).toEqual({ status: 'missing' });
  });

  it('meta: missing hostSession becomes null; missing node is missing', () => {
    expect(normalizeMeta({ createdAt: 1, hostKey: 'k' })).toEqual({
      status: 'ready',
      data: { createdAt: 1, hostKey: 'k', hostSession: null },
    });
    expect(normalizeMeta(null)).toEqual({ status: 'missing' });
  });
});

describe('presence', () => {
  it('is loading before its first snapshot', () => {
    let seen: Presence | undefined;
    // a server render runs no effects, so this is the value before anything has been subscribed
    renderToString(createElement(() => {
      seen = usePresence('K7PQ');
      return null;
    }));
    expect(seen).toEqual({ status: 'loading' });
  });

  it('calls nobody offline until it has loaded', () => {
    expect(isOffline({ status: 'loading' }, 'p1')).toBe(false);
    expect(isOffline({ status: 'ready', data: {} }, 'p1')).toBe(true);
    expect(isOffline({ status: 'ready', data: { p1: true } }, 'p1')).toBe(false);
  });
});
