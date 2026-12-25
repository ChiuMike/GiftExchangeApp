import { expect, test } from '@playwright/test';
import { generateRoomCode } from '../src/game/roomCode';
import { adminDb } from './helpers';

const DAY = 86_400_000;

// Spec §9 房間清理: 建立房間 also deletes rooms with no activity for more than a day.
test('creating a room deletes rooms idle for more than a day', async ({ page: host }) => {
  // fresh codes each run: the chrome and webkit runs share one emulator
  const picked = new Set<string>();
  while (picked.size < 3) picked.add(generateRoomCode());
  const [stale, recent, legacy] = [...picked];
  try {
    for (const c of [stale, recent, legacy]) {
      await adminDb(`rooms/${c}/meta`, { method: 'PUT', body: { createdAt: 1, hostKey: 'k' } });
    }
    await adminDb(`activity/${stale}`, { method: 'PUT', body: Date.now() - 2 * DAY });
    await adminDb(`activity/${recent}`, { method: 'PUT', body: Date.now() - 3_600_000 });

    await host.goto('');
    await host.getByRole('button', { name: '建立房間' }).click();
    await expect(host.getByTestId('room-code')).toHaveText(/^[A-Z0-9]{4}$/);
    const made = ((await host.getByTestId('room-code').textContent()) ?? '').trim();

    await expect.poll(() => adminDb(`rooms/${stale}`), { timeout: 10_000 }).toBeNull();
    expect(await adminDb(`activity/${stale}`)).toBeNull();
    expect(await adminDb(`rooms/${recent}`)).not.toBeNull();
    expect(await adminDb(`rooms/${legacy}`)).not.toBeNull();
    // the sweep runs right after 建立房間: the new room's own activity keeps it
    expect(await adminDb(`rooms/${made}/meta`)).not.toBeNull();
    expect(await adminDb(`activity/${made}`)).not.toBeNull();
  } finally {
    for (const c of [stale, recent, legacy]) {
      await adminDb(`rooms/${c}`, { method: 'DELETE' });
      await adminDb(`activity/${c}`, { method: 'DELETE' });
    }
  }
});
