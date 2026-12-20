import { describe, it, expect } from 'vitest';
import { AVATAR_IDS } from '../game/constants';
import { avatarUrl } from './avatarUrl';

describe('avatarUrl', () => {
  // a file URL, or a data: URL for an SVG small enough for Vite to inline
  it('has its own SVG for every avatar id', () => {
    const urls = AVATAR_IDS.map(avatarUrl);
    for (const url of urls) expect(url).toMatch(/\.svg$|^data:image\/svg\+xml,/);
    expect(new Set(urls).size).toBe(AVATAR_IDS.length);
  });
  it('gives an empty string for an unknown id', () => {
    expect(avatarUrl('a99')).toBe('');
  });
});
