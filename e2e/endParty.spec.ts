/// <reference lib="dom" /> // page.evaluate() callbacks run in the browser
import { expect, test, type Browser, type Page } from '@playwright/test';
import { generateRoomCode } from '../src/game/roomCode';
import { adminDb, joinAs, newPhone } from './helpers';

const WAIT = { timeout: 15_000 };

// A host screen with a room and one phone (阿明) waiting in the lobby.
async function partyWithOnePhone(browser: Browser, host: Page) {
  await host.goto('');
  await host.getByRole('button', { name: '建立房間' }).click();
  const code = (await host.getByTestId('room-code').textContent())!.trim();
  const phone = await newPhone(browser);
  await joinAs(phone.page, code, '阿明', 'a01');
  await expect(host.getByTestId('joined-count')).toHaveText('已加入 1 人', WAIT);
  return { code, phone };
}

const endButton = (host: Page) => host.getByRole('button', { name: '結束派對' });
const endDialog = (host: Page) => host.getByRole('alertdialog', { name: '結束派對並刪除房間？' });

// Spec §7 右上角工具列, style guide §5: an icon only; its name shows below it on hover.
test('the toolbar shows an icon whose name appears on hover', async ({ browser, page: host }) => {
  const { phone } = await partyWithOnePhone(browser, host);
  try {
    const end = endButton(host);
    await expect(end).toBeVisible();
    await expect(end).toHaveText('結束派對'); // only the tooltip: a text label would read 結束派對結束派對
    const tip = end.getByText('結束派對', { exact: true });
    await expect(tip).toHaveCSS('opacity', '0');
    await end.hover();
    await expect(tip).toHaveCSS('opacity', '1');
    await host.screenshot({ path: `test-results/end-party/${test.info().project.name}-tip.png` });
  } finally {
    await phone.context.close();
  }
});

test('取消 and Escape keep the room', async ({ browser, page: host }) => {
  const { phone } = await partyWithOnePhone(browser, host);
  try {
    await endButton(host).click();
    await expect(endDialog(host)).toBeVisible();
    await expect(endDialog(host)).toContainText('房間和所有資料都會立刻刪除，無法復原。');
    await expect(endDialog(host)).toContainText('大家的手機會顯示「派對結束了」。');
    await host.screenshot({ path: `test-results/end-party/${test.info().project.name}-confirm.png` });
    await endDialog(host).getByRole('button', { name: '取消' }).click();
    await expect(endDialog(host)).toBeHidden();

    await endButton(host).click();
    await expect(endDialog(host)).toBeVisible();
    await host.keyboard.press('Escape');
    await expect(endDialog(host)).toBeHidden();
    // The dialog hands focus back to the button. Its name must not stay on the projector once the
    // mouse has left it.
    await host.mouse.move(400, 400);
    await expect(endButton(host).getByText('結束派對', { exact: true })).toHaveCSS('opacity', '0');

    await expect(host.getByTestId('joined-count')).toHaveText('已加入 1 人');
    await expect(phone.page.getByTestId('screen-waiting')).toBeVisible();
  } finally {
    await phone.context.close();
  }
});

test('結束並刪除 deletes the room, sends the host home and ends the party on the phones', async ({ browser, page: host }) => {
  const { code, phone } = await partyWithOnePhone(browser, host);
  try {
    // The host screen must go straight home: never 找不到這個房間 or 主畫面已經在其他視窗開啟 on the way.
    await host.evaluate(() => {
      const flashed = () => /找不到這個房間|主畫面已經在其他視窗開啟/.test(document.body.textContent ?? '');
      new MutationObserver(() => {
        if (flashed()) (window as unknown as { __flashed: boolean }).__flashed = true;
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    });

    await endButton(host).click();
    await endDialog(host).getByRole('button', { name: '結束並刪除' }).click();

    await expect(host.getByRole('button', { name: '建立房間' })).toBeVisible(WAIT);
    expect(new URL(host.url()).search).toBe('');
    expect(await host.evaluate(() => (window as unknown as { __flashed?: boolean }).__flashed)).toBeFalsy();
    expect(await host.evaluate((c) => localStorage.getItem('gift-auction:host:' + c), code)).toBeNull();
    await expect.poll(() => adminDb(`rooms/${code}`), WAIT).toBeNull();
    await expect(phone.page.getByTestId('screen-ended')).toBeVisible(WAIT);
  } finally {
    await phone.context.close();
  }
});

// Spec §7: only screens in control of a room have the toolbar.
test('a host screen with no room has no toolbar', async ({ page: host }) => {
  await host.goto(`?room=${generateRoomCode()}&role=host`);
  await expect(host.getByText('找不到這個房間')).toBeVisible(WAIT);
  await expect(endButton(host)).toHaveCount(0);
});
