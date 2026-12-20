import { describe, expect, it } from 'vitest';
import { signIn } from './firebase';

describe('signIn', () => {
  it('reports a broken Firebase config as a rejection, not a throw', async () => {
    // what getDatabase throws when .env.production has no databaseURL
    const broken = () => {
      throw new Error("FIREBASE FATAL ERROR: Can't determine Firebase Database URL.");
    };
    let result: Promise<string> | undefined;
    expect(() => { result = signIn(broken); }).not.toThrow();
    await expect(result).rejects.toThrow('Database URL');
  });
});
