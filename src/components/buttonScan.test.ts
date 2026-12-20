import { describe, expect, it } from 'vitest';
import { buttonsWithoutPress } from './buttonScan';

describe('buttonsWithoutPress', () => {
  it('finds a button with no data-press, across lines and past arrow functions', () => {
    const src = `<button data-press="sink" onClick={() => go()}>a</button>
      <button
        className={x}
        onClick={() => stop()}
      >b</button>`;
    expect(buttonsWithoutPress(src)).toHaveLength(1);
    expect(buttonsWithoutPress(src)[0]).toContain('stop()');
  });
  it('accepts shrink and multi-line tags that have it', () => {
    expect(buttonsWithoutPress('<button\n  data-press="shrink"\n  type="button"\n>✕</button>')).toEqual([]);
  });
});

// Style guide §3: every button presses. A new button without data-press fails here.
describe('every <button> in src declares data-press', () => {
  const sources = import.meta.glob<string>('../**/*.tsx', { query: '?raw', import: 'default', eager: true });
  it('finds the sources', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(10);
  });
  it.each(Object.entries(sources))('%s', (_file, src) => {
    expect(buttonsWithoutPress(src)).toEqual([]);
  });
});
