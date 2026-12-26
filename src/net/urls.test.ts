import { describe, it, expect } from 'vitest';
import { emulatorHost, emulatorPorts, joinUrl, hostUrl, takeoverUrl } from './urls';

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

describe('emulatorPorts', () => {
  it('defaults to 9000 and 9099', () => {
    expect(emulatorPorts({})).toEqual({ database: 9000, auth: 9099 });
  });
  it('reads both ports', () => {
    expect(emulatorPorts({ VITE_EMULATOR_DB_PORT: '9001', VITE_EMULATOR_AUTH_PORT: '9098' }))
      .toEqual({ database: 9001, auth: 9098 });
  });
  it.each(['', 'abc', '9001.5', '0', '-1', '70000'])('falls back to the default for %j', (bad) => {
    expect(emulatorPorts({ VITE_EMULATOR_DB_PORT: bad, VITE_EMULATOR_AUTH_PORT: bad }))
      .toEqual({ database: 9000, auth: 9099 });
  });
});
