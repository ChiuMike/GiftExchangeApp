import { describe, expect, it } from 'vitest';
import { testFirebase } from './testing';
import { watchServerOffset } from './serverTime';

describe('watchServerOffset (emulator)', () => {
  it('reports the emulator\'s offset as a finite number', async () => {
    const { db } = await testFirebase();
    const offset = await new Promise<number>((resolve) => {
      const stop = watchServerOffset(db, (o) => {
        stop();
        resolve(o);
      });
    });
    expect(Number.isFinite(offset)).toBe(true);
  });
});
