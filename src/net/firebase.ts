import { initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInAnonymously, type Auth } from 'firebase/auth';
import { connectDatabaseEmulator, getDatabase, type Database } from 'firebase/database';
import { emulatorHost } from './urls';

export const DEMO_PROJECT_ID = 'demo-gift-auction';

export interface FirebaseHandles { app: FirebaseApp; db: Database; auth: Auth }

export function initFirebase(opts: { name?: string; emulatorHost: string | null }): FirebaseHandles {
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
    connectDatabaseEmulator(db, opts.emulatorHost, 9000);
    connectAuthEmulator(auth, 'http://' + opts.emulatorHost + ':9099', { disableWarnings: true });
  }
  return { app, db, auth };
}

let singleton: FirebaseHandles | null = null;

// Browser-only singleton (uses window and import.meta.env).
export function getFirebase(): FirebaseHandles {
  singleton ??= initFirebase({
    emulatorHost: import.meta.env.VITE_USE_EMULATOR === 'true' ? emulatorHost(window.location) : null,
  });
  return singleton;
}

export async function ensureSignedIn(auth: Auth): Promise<string> {
  if (auth.currentUser) return auth.currentUser.uid;
  const cred = await signInAnonymously(auth);
  return cred.user.uid;
}

// The app's sign-in. A broken config makes getFirebase throw (getDatabase needs a databaseURL); inside
// the promise chain that is a rejection too, so App shows 連不上伺服器 instead of a blank page.
export function signIn(handles: () => FirebaseHandles = getFirebase): Promise<string> {
  return Promise.resolve().then(() => ensureSignedIn(handles().auth));
}
