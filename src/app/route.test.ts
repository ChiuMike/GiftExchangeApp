import { describe, expect, it } from 'vitest';
import { parseRoute } from './route';

describe('parseRoute', () => {
  it('maps query strings to routes', () => {
    expect(parseRoute('')).toEqual({ kind: 'home' });
    expect(parseRoute('?room=k7pq')).toEqual({ kind: 'player', code: 'K7PQ', resumed: false });
    expect(parseRoute('?room=K7PQ&resumed=1')).toEqual({ kind: 'player', code: 'K7PQ', resumed: true });
    expect(parseRoute('?room=K7PQ&role=host')).toEqual({ kind: 'host', code: 'K7PQ' });
    expect(parseRoute('?room=K7PQ&hostKey=abc')).toEqual({ kind: 'hostTakeover', code: 'K7PQ', hostKey: 'abc' });
  });

  it('falls back to home for bad room codes', () => {
    expect(parseRoute('?room=K0PQ')).toEqual({ kind: 'home' });
    expect(parseRoute('?room=K7P')).toEqual({ kind: 'home' });
  });
});
