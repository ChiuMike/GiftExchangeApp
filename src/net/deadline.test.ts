import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FIRST_WRITE_MS, withDeadline } from './deadline';

describe('withDeadline', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('rejects a promise that never settles', async () => {
    const result = expect(withDeadline(new Promise(() => {}))).rejects.toThrow('no answer from the server');
    await vi.advanceTimersByTimeAsync(FIRST_WRITE_MS);
    await result;
  });

  it('passes a result or a rejection through, and leaves no timer behind', async () => {
    await expect(withDeadline(Promise.resolve(7))).resolves.toBe(7);
    await expect(withDeadline(Promise.reject(new Error('refused')))).rejects.toThrow('refused');
    expect(vi.getTimerCount()).toBe(0);
  });
});
