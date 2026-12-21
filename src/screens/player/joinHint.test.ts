import { describe, expect, it } from 'vitest';
import { joinHint } from './joinHint';

describe('joinHint', () => {
  it('asks for an avatar, then a nickname, on an empty form', () => {
    expect(joinHint(false, true)).toBe('先選頭像，再取暱稱');
  });
  it('asks for the nickname once an avatar is picked', () => {
    expect(joinHint(true, true)).toBe('再取個暱稱就能加入');
  });
  it('asks for an avatar once a nickname is typed', () => {
    expect(joinHint(false, false)).toBe('再選一個頭像就能加入');
  });
  it('has nothing to say on a finished form', () => {
    expect(joinHint(true, false)).toBeNull();
  });
});
