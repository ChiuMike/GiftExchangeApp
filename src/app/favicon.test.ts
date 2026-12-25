import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Without a linked icon every browser asks for /favicon.ico and gets a 404.
describe('favicon', () => {
  it('index.html links the gift box icon, and the file is there', () => {
    const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
    expect(html).toContain('<link rel="icon" type="image/svg+xml" href="/favicon.svg" />');
    expect(existsSync(new URL('../../public/favicon.svg', import.meta.url))).toBe(true);
  });
});
