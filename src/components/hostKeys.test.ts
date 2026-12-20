import { describe, it, expect } from 'vitest';
import { keyToNav } from './hostKeys';

describe('keyToNav', () => {
  it('maps the right arrow and Page Down to next', () => {
    expect(keyToNav('ArrowRight')).toBe('next');
    expect(keyToNav('PageDown')).toBe('next');
  });
  it('maps the left arrow and Page Up to back', () => {
    expect(keyToNav('ArrowLeft')).toBe('back');
    expect(keyToNav('PageUp')).toBe('back');
  });
  it('ignores every other key', () => {
    expect(keyToNav('Enter')).toBe(null);
    expect(keyToNav(' ')).toBe(null);
    expect(keyToNav('ArrowUp')).toBe(null);
  });
});
