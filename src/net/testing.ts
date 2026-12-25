// Test helpers: only for *.emu.test.ts.
import { ensureSignedIn, initFirebase, type FirebaseHandles } from './firebase';

let counter = 0;

export async function testFirebase(): Promise<FirebaseHandles> {
  const handles = initFirebase({ name: `test-${Date.now()}-${counter++}`, emulatorHost: '127.0.0.1' });
  await ensureSignedIn(handles.auth);
  return handles;
}

// A write as the emulator's owner, which skips database.rules.json: for seeding what no client may write.
export async function adminSet(path: string, value: unknown): Promise<void> {
  const res = await fetch(`http://127.0.0.1:9000/${path}.json?ns=demo-gift-auction-default-rtdb`, {
    method: 'PUT',
    headers: { Authorization: 'Bearer owner' },
    body: JSON.stringify(value),
  });
  if (!res.ok) throw new Error(`PUT ${path}: ${res.status} ${await res.text()}`);
}

export async function waitFor(check: () => boolean | Promise<boolean>, timeoutMs = 5000): Promise<void> {
  const start = Date.now();
  while (!(await check())) {
    if (Date.now() - start > timeoutMs) throw new Error(`waitFor timed out after ${timeoutMs}ms`);
    await new Promise((r) => setTimeout(r, 25));
  }
}
