/// <reference lib="dom" /> // page.evaluate() callbacks run in the browser
import { expect, test, type Page } from '@playwright/test';
import { authEmulatorUrl, connectionSwitch, fillJoin, newPhone } from './helpers';

const FAILED = '連不上伺服器，請檢查網路後重新整理';

// The user Firebase Auth remembers in this browser. With `expire`, its token is also marked as past its
// hour, so that the app has to refresh it.
function rememberedUid(page: Page, expire = false): Promise<string> {
  return page.evaluate((expire) => new Promise<string>((resolve, reject) => {
    const open = indexedDB.open('firebaseLocalStorageDb');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction('firebaseLocalStorage', 'readwrite');
      const store = tx.objectStore('firebaseLocalStorage');
      let uid = '';
      const all = store.getAll();
      all.onsuccess = () => {
        for (const row of all.result) {
          if (!row.fbase_key.startsWith('firebase:authUser:')) continue;
          uid = row.value.uid;
          if (!expire) continue;
          row.value.stsTokenManager.expirationTime = Date.now() - 1000;
          store.put(row);
        }
      };
      tx.oncomplete = () => {
        open.result.close();
        resolve(uid);
      };
    };
  }), expire);
}

// The owner's trial: the auth emulator was restarted, so it does not know the user this browser remembers,
// and that user's token is too old to use. Clearing every account is safe: each browser has its own emulators and runs one test at a time, and
// every other one starts in a browser with no user.
test('a remembered user the server no longer knows is replaced, and a room can be made', async ({ page: host }) => {
  await host.goto('');
  await host.getByRole('button', { name: '建立房間' }).click();
  await expect(host.getByTestId('room-code')).toBeVisible();
  await host.goto('');
  await expect(host.getByRole('button', { name: '建立房間' })).toBeVisible();

  const res = await fetch(authEmulatorUrl('emulator/v1/projects/demo-gift-auction/accounts'), { method: 'DELETE' });
  expect(res.ok).toBe(true);
  const before = await rememberedUid(host, true);
  expect(before).not.toBe('');

  await host.reload();
  await host.getByRole('button', { name: '建立房間' }).click();
  await expect(host.getByTestId('room-code')).toHaveText(/^[A-Z0-9]{4}$/);
  expect(await rememberedUid(host)).not.toBe(before);
});

test('建立房間 gives up with the error line when the database never answers', async ({ page: host }) => {
  const cut = await connectionSwitch(host);
  await host.goto('');
  const create = host.getByRole('button', { name: '建立房間' });
  await expect(create).toBeVisible();
  await cut(true);
  await create.click();
  await expect(create).toBeDisabled();
  await expect(host.getByRole('alert')).toContainText(FAILED, { timeout: 25_000 });
  await expect(create).toBeEnabled();
});

test('加入 can be pressed again when the join can never be sent', async ({ page: host, browser }) => {
  await host.goto('');
  await host.getByRole('button', { name: '建立房間' }).click();
  const code = ((await host.getByTestId('room-code').textContent()) ?? '').trim();
  const phone = await newPhone(browser);
  const cut = await connectionSwitch(phone.page);
  await phone.page.goto(`?room=${code}`);
  await fillJoin(phone.page, '阿明', 'a01');
  await cut(true);
  await phone.page.getByRole('button', { name: '加入', exact: true }).click();
  await expect(phone.page.getByRole('button', { name: '加入中…' })).toBeVisible();
  await expect(phone.page.getByRole('button', { name: '加入', exact: true })).toBeEnabled({ timeout: 25_000 });
  const line = phone.page.getByRole('alert').filter({ hasText: '連不上，再試一次' });
  await expect(line).toBeVisible();

  // pressing 加入 again takes the line away until that one is given up on too
  await phone.page.getByRole('button', { name: '加入', exact: true }).click();
  await expect(phone.page.getByRole('button', { name: '加入中…' })).toBeVisible();
  await expect(line).toHaveCount(0);
  await expect(line).toBeVisible({ timeout: 25_000 });

  // so does editing the form, which stays on screen
  await phone.page.getByLabel('暱稱').fill('阿明明');
  await expect(line).toHaveCount(0);
  await expect(phone.page.getByTestId('screen-join')).toBeVisible();

  // the connection is back: the same player joins, once
  await cut(false);
  await expect(phone.page.getByTestId('screen-waiting')).toBeVisible({ timeout: 60_000 });
  await expect(host.getByTestId('joined-count')).toHaveText('已加入 1 人');
  await phone.context.close();
});
