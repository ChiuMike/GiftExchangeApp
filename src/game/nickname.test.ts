import { describe, it, expect } from 'vitest';
import { normalizeNickname, nicknameLength } from './nickname';

describe('nickname', () => {
  it('trims surrounding whitespace', () => {
    expect(normalizeNickname('  阿明 ')).toBe('阿明');
  });
  it('counts a ZWJ family emoji as one character', () => {
    expect(nicknameLength('👨‍👩‍👧阿明')).toBe(3);
  });
  it('counts 10 emoji as 10', () => {
    expect(nicknameLength('🎅🎄🎁🦌🔔🍪🧦🎀🌟🍰')).toBe(10);
  });
});
