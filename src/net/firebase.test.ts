import { describe, expect, it, vi } from 'vitest';
import type { Auth } from 'firebase/auth';
import { ensureSignedIn, signIn } from './firebase';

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

describe('ensureSignedIn', () => {
  it('rejects, and keeps the remembered user, when the server cannot be reached', async () => {
    const offline = Object.assign(new Error('offline'), { code: 'auth/network-request-failed' });
    const signOut = vi.fn();
    const auth = {
      authStateReady: () => Promise.resolve(),
      currentUser: { uid: 'remembered', getIdToken: () => Promise.reject(offline) },
      signOut,
    } as unknown as Auth;
    await expect(ensureSignedIn(auth)).rejects.toBe(offline);
    expect(signOut).not.toHaveBeenCalled();
  });
});
