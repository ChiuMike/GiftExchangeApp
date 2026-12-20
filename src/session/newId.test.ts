import { describe, it, expect } from 'vitest';
import { newId } from './newId';

describe('newId', () => {
  it('formats a v4 UUID from the random bytes', () => {
    expect(newId((a) => a.fill(0))).toBe('00000000-0000-4000-8000-000000000000');
    expect(newId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});
