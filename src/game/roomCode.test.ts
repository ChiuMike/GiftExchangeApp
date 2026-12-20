import { describe, it, expect } from 'vitest';
import { generateRoomCode, isRoomCode } from './roomCode';

describe('roomCode', () => {
  it('uses only the allowed alphabet', () => {
    for (let i = 0; i < 200; i++) expect(generateRoomCode()).toMatch(/^[A-HJ-NP-Z2-9]{4}$/);
  });
  it('maps random() to both ends of the alphabet', () => {
    expect(generateRoomCode(() => 0)).toBe('AAAA');
    expect(generateRoomCode(() => 0.999999)).toBe('9999');
  });
  it('isRoomCode accepts K7PQ only', () => {
    expect(isRoomCode('K7PQ')).toBe(true);
    for (const bad of ['K7P', 'K0PQ', 'KIPQ', 'k7pq', 'K7PQ1']) expect(isRoomCode(bad)).toBe(false);
  });
});
