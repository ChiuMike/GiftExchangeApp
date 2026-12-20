import { describe, it, expect } from 'vitest';
import { emulatorHost, joinUrl, hostUrl, takeoverUrl } from './urls';

describe('urls', () => {
  it('uses the page hostname as the emulator host', () => {
    expect(emulatorHost({ hostname: '192.168.1.23' })).toBe('192.168.1.23');
  });
  it('builds join, host and takeover urls', () => {
    const lan = { origin: 'http://192.168.1.23:5173' };
    expect(joinUrl('K7PQ', lan, '/GiftExchangeApp/')).toBe('http://192.168.1.23:5173/GiftExchangeApp/?room=K7PQ');
    expect(hostUrl('K7PQ', lan, '/GiftExchangeApp/')).toBe('http://192.168.1.23:5173/GiftExchangeApp/?room=K7PQ&role=host');
    expect(takeoverUrl('K7PQ', 'abc', { origin: 'https://chiumike.github.io' }, '/GiftExchangeApp/'))
      .toBe('https://chiumike.github.io/GiftExchangeApp/?room=K7PQ&hostKey=abc');
  });
});
