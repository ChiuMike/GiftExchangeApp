import { describe, expect, it } from 'vitest';
import { nextPick } from './claimPick';

// Feeds the offline lists one render at a time, carrying the pick over the way ClaimList's state does.
const run = (picked: string | null, lists: string[][]) => lists.map((ids) => (picked = nextPick(picked, ids)));

describe('nextPick', () => {
  it('keeps nothing when nothing is picked', () => {
    expect(nextPick(null, ['amin'])).toBeNull();
  });

  it('keeps a pick that is still offline', () => {
    expect(nextPick('amin', ['amin', 'hua'])).toBe('amin');
  });

  it('drops a pick that is no longer listed (back online, kicked, left)', () => {
    expect(nextPick('amin', ['hua'])).toBeNull();
    expect(nextPick('amin', [])).toBeNull();
  });

  it('does not bring the question back when that player drops offline again', () => {
    // tapped 阿明 → 阿明 comes back online → 阿明 goes offline again
    expect(run('amin', [['amin', 'hua'], ['hua'], ['amin', 'hua']])).toEqual(['amin', null, null]);
  });

  it('is settled after one step, so a reset during render cannot loop', () => {
    for (const picked of [null, 'amin', 'hua']) {
      for (const ids of [[], ['amin'], ['hua'], ['amin', 'hua']]) {
        const once = nextPick(picked, ids);
        expect(nextPick(once, ids)).toBe(once);
      }
    }
  });
});
