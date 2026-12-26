import { describe, expect, it, vi } from 'vitest';
import { signInAnonymously, type Auth } from 'firebase/auth';
import { ensureSignedIn, signIn } from './firebase';

vi.mock('firebase/auth', async (original) => ({
  ...(await original<typeof import('firebase/auth')>()),
  signInAnonymously: vi.fn(),
}));

// A remembered user whose token refresh fails with this code. signOut forgets it, as the real one does.
function rememberedUser(code: string) {
  const error = Object.assign(new Error(code), { code });
  const auth = {
    authStateReady: () => Promise.resolve(),
    currentUser: { uid: 'remembered', getIdToken: () => Promise.reject(error) } as { uid: string } | null,
    signOut: vi.fn(async () => { auth.currentUser = null; }),
  };
  return { auth, error };
}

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
    const { auth, error } = rememberedUser('auth/network-request-failed');
    await expect(ensureSignedIn(auth as unknown as Auth)).rejects.toBe(error);
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  // a busy or broken server says nothing about the user: throwing the sign-in away would also sign out
  // this browser's other tabs, a running host screen among them
  it.each(['auth/too-many-requests', 'auth/quota-exceeded', 'auth/internal-error', 'auth/unavailable'])(
    'rejects, and keeps the remembered user, on a server error that is not a refusal (%s)',
    async (code) => {
      vi.mocked(signInAnonymously).mockReset();
      const { auth, error } = rememberedUser(code);
      await expect(ensureSignedIn(auth as unknown as Auth)).rejects.toBe(error);
      expect(auth.signOut).not.toHaveBeenCalled();
      expect(signInAnonymously).not.toHaveBeenCalled();
    },
  );

  // user-token-expired is what a deleted account gives (the SDK's name for USER_NOT_FOUND on a refresh)
  it.each(['auth/user-token-expired', 'auth/user-disabled', 'auth/invalid-refresh-token', 'auth/invalid-user-token', 'auth/user-not-found'])(
    'replaces a remembered user the server refuses (%s)',
    async (code) => {
      vi.mocked(signInAnonymously).mockReset().mockResolvedValue({ user: { uid: 'fresh' } } as never);
      const { auth } = rememberedUser(code);
      await expect(ensureSignedIn(auth as unknown as Auth)).resolves.toBe('fresh');
      expect(auth.signOut).toHaveBeenCalledTimes(1);
    },
  );

  it('does not sign out a user that another caller has already put in its place', async () => {
    vi.mocked(signInAnonymously).mockReset().mockResolvedValue({ user: { uid: 'fresh' } } as never);
    const { auth, error } = rememberedUser('auth/user-token-expired');
    // the other caller finished while this one was still waiting for its refusal
    auth.currentUser = {
      uid: 'remembered',
      getIdToken: async () => { auth.currentUser = { uid: 'fresh' }; throw error; },
    } as never;
    await expect(ensureSignedIn(auth as unknown as Auth)).resolves.toBe('fresh');
    expect(auth.signOut).not.toHaveBeenCalled();
  });
});
