// Test helpers: only for *.emu.test.ts.
import { ensureSignedIn, initFirebase, type FirebaseHandles } from './firebase';

let counter = 0;

export async function testFirebase(): Promise<FirebaseHandles> {
  const handles = initFirebase({ name: `test-${Date.now()}-${counter++}`, emulatorHost: '127.0.0.1' });
  await ensureSignedIn(handles.auth);
  return handles;
}

export async function waitFor(check: () => boolean | Promise<boolean>, timeoutMs = 5000): Promise<void> {
  const start = Date.now();
  while (!(await check())) {
    if (Date.now() - start > timeoutMs) throw new Error(`waitFor timed out after ${timeoutMs}ms`);
    await new Promise((r) => setTimeout(r, 25));
  }
}
