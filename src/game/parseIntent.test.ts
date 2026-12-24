import { describe, it, expect } from 'vitest';
import { parseIntent } from './parseIntent';

const good = { type: 'join', playerId: 'player-01', nickname: '阿明', avatar: 'a01', attempt: 'try-1' };

describe('parseIntent', () => {
  it('keeps recognised fields and drops extras such as at', () => {
    expect(parseIntent({ ...good, at: 123, junk: 1 })).toEqual(good);
  });
  it('rejects missing nickname or attempt', () => {
    expect(parseIntent({ ...good, nickname: undefined })).toBeNull();
    expect(parseIntent({ ...good, attempt: undefined })).toBeNull();
  });
  it('keeps empty nickname/avatar so the reducer can report a joinError', () => {
    expect(parseIntent({ ...good, nickname: '' })).toEqual({ ...good, nickname: '' });
    expect(parseIntent({ ...good, avatar: '' })).toEqual({ ...good, avatar: '' });
    expect(parseIntent({ ...good, playerId: '' })).toBeNull();
    expect(parseIntent({ ...good, attempt: '' })).toBeNull();
  });
  it('rejects unknown type and non-objects', () => {
    expect(parseIntent({ type: 'bogus' })).toBeNull();
    expect(parseIntent(null)).toBeNull();
    expect(parseIntent('join')).toBeNull();
    expect(parseIntent([good])).toBeNull();
  });
});

describe('parseIntent: bid and player ids', () => {
  const bid = { type: 'bid', playerId: 'player-01', kind: 'plus50', seq: 3, at: 1700000000000 };
  it('parses a bid', () => {
    expect(parseIntent(bid)).toEqual(bid);
    expect(parseIntent({ ...bid, kind: 'allin', junk: 1 })).toEqual({ ...bid, kind: 'allin' });
  });
  it('rejects an unknown kind, a non-integer seq or a missing at', () => {
    expect(parseIntent({ ...bid, kind: 'plus1' })).toBeNull();
    expect(parseIntent({ ...bid, seq: 1.5 })).toBeNull();
    expect(parseIntent({ ...bid, at: undefined })).toBeNull();
  });
  it('rejects a playerId that is too short, has odd characters or is all digits', () => {
    for (const playerId of ['p1', 'player_01', 'player 01', '12345678', 'x'.repeat(65)]) {
      expect(parseIntent({ ...bid, playerId })).toBeNull();
      expect(parseIntent({ ...good, playerId })).toBeNull();
    }
  });
});
