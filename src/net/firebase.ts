import { initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInAnonymously, type Auth } from 'firebase/auth';
import { connectDatabaseEmulator, getDatabase, type Database } from 'firebase/database';
import { emulatorHost, emulatorPorts } from './urls';

export const DEMO_PROJECT_ID = 'demo-gift-auction';

export interface FirebaseHandles { app: FirebaseApp; db: Database; auth: Auth }

export function initFirebase(opts: {
  name?: string;
  emulatorHost: string | null;
  ports?: { database: number; auth: number };
}): FirebaseHandles {
  const config = opts.emulatorHost !== null
    ? {
        projectId: DEMO_PROJECT_ID,
        databaseURL: 'https://demo-gift-auction-default-rtdb.firebaseio.com',
        apiKey: 'demo-api-key',
      }
    : {
        apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
        authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
        databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
        projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
        appId: import.meta.env.VITE_FIREBASE_APP_ID,
      };
  const app = initializeApp(config, opts.name);
  const db = getDatabase(app);
  const auth = getAuth(app);
  if (opts.emulatorHost !== null) {
    const ports = opts.ports ?? { database: 9000, auth: 9099 };
    connectDatabaseEmulator(db, opts.emulatorHost, ports.database);
    connectAuthEmulator(auth, 'http://' + opts.emulatorHost + ':' + ports.auth, { disableWarnings: true });
  }
  return { app, db, auth };
}

let singleton: FirebaseHandles | null = null;

// Browser-only singleton (uses window and import.meta.env).
export function getFirebase(): FirebaseHandles {
  singleton ??= import.meta.env.VITE_USE_EMULATOR === 'true'
    ? initFirebase({ emulatorHost: emulatorHost(window.location), ports: emulatorPorts(import.meta.env) })
    : initFirebase({ emulatorHost: null });
  return singleton;
}

// A browser can remember a user the server no longer knows (a deleted anonymous account, a restarted
// emulator). Its token can never be refreshed, and every database call then waits for ever. So each
// remembered user is checked by refreshing its token, and replaced if that is refused. The forced refresh
// also catches a deleted account whose token is still inside its hour. A changed uid locks nobody out:
// players and hosts are known by the ids in localStorage.
//
// Only these answers are a refusal of the user. user-token-expired is also what a deleted account gives:
// the SDK's name for USER_NOT_FOUND on a refresh. Anything else (no network, a busy or broken server, a
// quota) says nothing about the user, who is kept: signing out reaches this browser's other tabs too, a
// running host screen among them.
const REFUSED = new Set([
  'auth/user-token-expired',
  'auth/user-disabled',
  'auth/invalid-refresh-token',
  'auth/invalid-user-token',
  'auth/user-not-found',
]);

export async function ensureSignedIn(auth: Auth): Promise<string> {
  await auth.authStateReady(); // the remembered user is loaded from storage first
  const remembered = auth.currentUser;
  if (remembered) {
    try {
      await remembered.getIdToken(true);
      return remembered.uid;
    } catch (e) {
      // the app says it cannot connect
      if (!REFUSED.has((e as { code?: string }).code ?? '')) throw e;
      // two callers at once (StrictMode): the other may already have put a new user in its place
      if (auth.currentUser === remembered) await auth.signOut();
    }
  }
  const cred = await signInAnonymously(auth);
  return cred.user.uid;
}

// The app's sign-in. A broken config makes getFirebase throw (getDatabase needs a databaseURL); inside
// the promise chain that is a rejection too, so App shows 連不上伺服器 instead of a blank page.
export function signIn(handles: () => FirebaseHandles = getFirebase): Promise<string> {
  return Promise.resolve().then(() => ensureSignedIn(handles().auth));
}
