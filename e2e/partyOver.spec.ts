import { expect, test } from '@playwright/test';
import { adminDb, joinAs, newPhone } from './helpers';

const WAIT = { timeout: 15_000 };

// Spec §7: when the room is deleted (結束派對, or swept as idle), a phone that knew the room shows
// 派對結束了; only a code that never led anywhere shows 找不到這個房間.
test('phones that knew the room show 派對結束了 after it is deleted', async ({ browser, page: host }) => {
  const phones = [await newPhone(browser), await newPhone(browser), await newPhone(browser)];
  const [a, b, c] = phones.map((p) => p.page);
  try {
    await host.goto('');
    await host.getByRole('button', { name: '建立房間' }).click();
    const code = (await host.getByTestId('room-code').textContent())!.trim();

    await joinAs(a, code, '阿明', 'a01'); // joined
    await b.goto(`?room=${code}`); // only looking at the join page
    await expect(b.getByLabel('暱稱')).toBeVisible();

    await adminDb(`rooms/${code}`, { method: 'DELETE' });

    for (const p of [a, b]) {
      await expect(p.getByTestId('screen-ended')).toBeVisible(WAIT);
      await expect(p.getByTestId('screen-ended')).toContainText('派對結束了，謝謝參加！');
      await expect(p.getByRole('button', { name: '回首頁' })).toBeVisible();
    }

    await a.screenshot({ path: `test-results/party-over/${test.info().project.name}-ended.png` });
    await a.reload();
    await expect(a.getByTestId('screen-ended')).toBeVisible(WAIT);

    await c.goto(`?room=${code}`); // never knew the room
    await expect(c.getByTestId('screen-missing-room')).toBeVisible(WAIT);

    await a.getByRole('button', { name: '回首頁' }).click();
    await expect(a.getByLabel('房間代碼')).toBeVisible();
    expect(await a.evaluate(() => localStorage.getItem('gift-auction:player'))).toBeNull();
  } finally {
    for (const p of phones) await p.context.close();
  }
});
