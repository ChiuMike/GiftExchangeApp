import { describe, it, expect } from 'vitest';
import { parseIntent } from './parseIntent';

const good = { type: 'join', playerId: 'p1', nickname: '阿明', avatar: 'a01', attempt: 'try-1' };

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
