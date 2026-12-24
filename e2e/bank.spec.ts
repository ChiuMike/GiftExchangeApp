/// <reference lib="dom" /> // page.evaluate() callbacks run in the browser
import { expect, test, type Browser, type Page } from '@playwright/test';
import type { AvatarId } from '../src/game/types';
import { bank, joinAs, newPhone } from './helpers';

const WAIT = { timeout: 15_000 };
type Phone = Awaited<ReturnType<typeof newPhone>>;

async function createRoom(host: Page): Promise<string> {
  await host.goto('');
  await host.getByRole('button', { name: '建立房間' }).click();
  return ((await host.getByTestId('room-code').textContent()) ?? '').trim();
}

async function joinPhone(browser: Browser, code: string, nickname: string, n: number): Promise<Phone> {
  const phone = await newPhone(browser);
  await joinAs(phone.page, code, nickname, `a${String(n).padStart(2, '0')}` as AvatarId);
  return phone;
}

const wallet = (page: Page, text: string) => page.getByText(`💰 ${text}`, { exact: true });
const arrived = (page: Page, text: string) => page.getByRole('status').filter({ hasText: `${text} 元到手！` });
const bankButton = (host: Page) => host.getByRole('button', { name: /銀行|已發錢/ });
const bankTip = (host: Page, text: string) => host.getByRole('tooltip').filter({ hasText: text });
const amountOption = (host: Page, amount: string) => host.getByRole('radio', { name: new RegExp(amount) });

async function openSettings(host: Page) {
  await host.getByRole('button', { name: '設定' }).click();
  await expect(host.getByRole('dialog', { name: '設定' })).toBeVisible();
}
async function closeSettings(host: Page) {
  await host.keyboard.press('Escape');
  await expect(host.getByRole('dialog')).toBeHidden();
}

test('the bank is blocked below 3 players, with its reason', async ({ browser, page: host }) => {
  const code = await createRoom(host);
  const phones: Phone[] = [];
  try {
    phones.push(await joinPhone(browser, code, '阿明', 1), await joinPhone(browser, code, '小美', 2));
    await expect(host.getByTestId('joined-count')).toHaveText('已加入 2 人', WAIT);
    await expect(bankButton(host)).toHaveText('🏦 銀行');
    await expect(bankButton(host)).toBeDisabled(); // aria-disabled counts
    await bankButton(host).hover();
    await expect(bankTip(host, '至少 3 人才能發錢')).toHaveCSS('opacity', '1');

    phones.push(await joinPhone(browser, code, '大雄', 3));
    await expect(host.getByTestId('joined-count')).toHaveText('已加入 3 人', WAIT);
    await expect(bankButton(host)).toBeEnabled();
    await expect(bankTip(host, '至少 3 人才能發錢')).toHaveCount(0);
  } finally {
    await Promise.all(phones.map((p) => p.context.close()));
  }
});

test('the amount setting, the summary and the bank pay every phone', async ({ browser, page: host }) => {
  const code = await createRoom(host);
  const phones: Phone[] = [];
  try {
    for (const [i, name] of ['阿明', '小美', '大雄'].entries()) phones.push(await joinPhone(browser, code, name, i + 1));
    await expect(host.getByTestId('joined-count')).toHaveText('已加入 3 人', WAIT);
    for (const p of phones) await expect(wallet(p.page, '0')).toBeVisible();
    await expect(host.getByTestId('settings-summary')).toHaveText('每人 1,000 元');

    await openSettings(host);
    await expect(amountOption(host, '1,000')).toHaveAttribute('aria-checked', 'true');
    await amountOption(host, '2,000').click();
    await expect(amountOption(host, '2,000')).toHaveAttribute('aria-checked', 'true');
    await closeSettings(host);
    await expect(host.getByTestId('settings-summary')).toHaveText('每人 2,000 元');

    await bank(host);
    for (const p of phones) {
      await expect(wallet(p.page, '2,000')).toBeVisible(WAIT);
      await expect(arrived(p.page, '2,000')).toBeVisible();
    }
    // the host's coins: one per player, measured and placed inside the stage, and each reaches its avatar
    // (its +2,000 pops up: opacity 1, not just present in the DOM)
    const coins = host.getByTestId('bank-coin');
    await expect(coins).toHaveCount(3);
    const stage = (await host.locator('main').boundingBox())!;
    for (const coin of await coins.all()) {
      const b = (await coin.boundingBox())!;
      expect(b.width).toBeGreaterThan(0);
      expect(b.height).toBeGreaterThan(0);
      expect(b.x).toBeGreaterThanOrEqual(stage.x);
      expect(b.y).toBeGreaterThanOrEqual(stage.y);
      expect(b.x + b.width).toBeLessThanOrEqual(stage.x + stage.width);
      expect(b.y + b.height).toBeLessThanOrEqual(stage.y + stage.height);
    }
    for (const gain of await host.getByText('+2,000').all()) await expect(gain).toHaveCSS('opacity', '1', WAIT);
    await expect(host.getByText('+2,000')).toHaveCount(3);
    await expect(bankButton(host)).toHaveText('🏦 已發錢', WAIT);
    await expect(bankButton(host)).toBeDisabled();
    await bankButton(host).hover();
    await expect(bankTip(host, '要重發的話，先按 ‹ 收回')).toHaveCSS('opacity', '1');
    await expect(host.getByText('+2,000')).toHaveCount(0); // gone once the bank reads 已發錢
    // the toast goes away and the card keeps a quiet note
    await expect(arrived(phones[0].page, '2,000')).toBeHidden(WAIT);
    await expect(phones[0].page.getByText('🪙 2,000 元到手！')).toBeVisible();
  } finally {
    await Promise.all(phones.map((p) => p.context.close()));
  }
});

test('after the bank: locked amount, taking the money back, a late joiner, a reload', async ({ browser, page: host }) => {
  const code = await createRoom(host);
  const phones: Phone[] = [];
  try {
    for (const [i, name] of ['阿明', '小美', '大雄'].entries()) phones.push(await joinPhone(browser, code, name, i + 1));
    await expect(host.getByTestId('joined-count')).toHaveText('已加入 3 人', WAIT);
    await openSettings(host);
    await amountOption(host, '2,000').click();
    await closeSettings(host);
    await bank(host);
    await expect(bankButton(host)).toHaveText('🏦 已發錢', WAIT);

    // settings after the bank: locked, with the reason
    await openSettings(host);
    for (const a of ['500', '1,000', '2,000']) await expect(amountOption(host, a)).toBeDisabled();
    await expect(amountOption(host, '2,000')).toHaveAttribute('aria-checked', 'true');
    await expect(host.getByText('已經發錢了。要改的話，先按 ‹ 收回')).toBeVisible();
    await closeSettings(host);

    // ‹ 收回發的錢: wallets back to 0, the amount can change again
    await host.getByRole('button', { name: /收回發的錢/ }).click();
    for (const p of phones) await expect(wallet(p.page, '0')).toBeVisible(WAIT);
    await expect(bankButton(host)).toHaveText('🏦 銀行');
    await openSettings(host);
    await expect(amountOption(host, '500')).toBeEnabled();
    await expect(host.getByText('已經發錢了。要改的話，先按 ‹ 收回')).toHaveCount(0);
    await amountOption(host, '500').click();
    await expect(amountOption(host, '500')).toHaveAttribute('aria-checked', 'true');
    await closeSettings(host);
    await bank(host);
    // a different amount than the first time: the arrival plays again with the new one
    for (const p of phones) {
      await expect(wallet(p.page, '500')).toBeVisible(WAIT);
      await expect(arrived(p.page, '500')).toBeVisible();
    }
    // taking it back while the bubble is still up: no 「0 元」 bubble, no note, wallets back to 0
    await host.getByRole('button', { name: /收回發的錢/ }).click();
    for (const p of phones) {
      await expect(wallet(p.page, '0')).toBeVisible(WAIT);
      await expect(p.page.getByRole('status')).toHaveCount(0);
      await expect(p.page.getByTestId('money-note')).toHaveCount(0);
    }
    await expect(bankButton(host)).toHaveText('🏦 銀行', WAIT);
    await openSettings(host);
    await amountOption(host, '2,000').click();
    await closeSettings(host);
    await bank(host);
    for (const p of phones) {
      await expect(wallet(p.page, '2,000')).toBeVisible(WAIT);
      await expect(arrived(p.page, '2,000')).toBeVisible();
    }

    // a fourth phone joining after the bank has the money, and sees it arrive once
    const late = await joinPhone(browser, code, '阿德', 4);
    phones.push(late);
    await expect(wallet(late.page, '2,000')).toBeVisible(WAIT);
    await expect(arrived(late.page, '2,000')).toBeVisible();

    // a reload keeps the wallet, does not play the arrival again, and the quiet note is there
    const first = phones[0].page;
    await first.reload();
    await expect(wallet(first, '2,000')).toBeVisible(WAIT);
    await expect(first.getByTestId('screen-waiting')).toBeVisible();
    await expect(first.getByTestId('money-note')).toHaveText('🪙 2,000 元到手！');
    await expect(first.getByRole('status')).toHaveCount(0); // no bubble
    await first.waitForTimeout(500);
    await expect(first.getByRole('status')).toHaveCount(0);
    await expect(first.getByTestId('money-note')).toBeVisible();
  } finally {
    await Promise.all(phones.map((p) => p.context.close()));
  }
});

test('the host coins play once: not on a reload, not on coming back from the numbers screen', async ({ browser, page: host }) => {
  const code = await createRoom(host);
  const phones: Phone[] = [];
  try {
    for (const [i, name] of ['阿明', '小美', '大雄'].entries()) phones.push(await joinPhone(browser, code, name, i + 1));
    await expect(host.getByTestId('joined-count')).toHaveText('已加入 3 人', WAIT);
    await bank(host);
    await expect(host.getByTestId('bank-coin')).toHaveCount(3);
    await expect(bankButton(host)).toHaveText('🏦 已發錢', WAIT);

    const quiet = async () => {
      // checked the moment the lobby is up (a replay would read 銀行 and have coins for ~3 s), then again later
      await expect(host.getByRole('button', { name: /收回發的錢/ })).toBeVisible(WAIT);
      expect(await bankButton(host).textContent()).toBe('🏦 已發錢');
      await expect(host.getByTestId('bank-coin')).toHaveCount(0);
      await host.waitForTimeout(500);
      await expect(host.getByText(/^\+1,000$/)).toHaveCount(0);
      await expect(host.getByTestId('bank-coin')).toHaveCount(0);
    };
    await host.reload(); // a banked host lobby that just loaded
    await quiet();

    await host.getByRole('button', { name: '開始遊戲' }).click();
    await expect(host.getByRole('button', { name: /回到大廳/ })).toBeVisible(WAIT);
    await host.getByRole('button', { name: /回到大廳/ }).click(); // ‹: the banked lobby mounts again
    await expect(host.getByRole('button', { name: /收回發的錢/ })).toBeVisible(WAIT);
    await quiet();
  } finally {
    await Promise.all(phones.map((p) => p.context.close()));
  }
});

test('20 players, not banked: nothing overlaps and nothing leaves the stage', async ({ browser, page: host }) => {
  test.setTimeout(240_000);
  await host.setViewportSize({ width: 1280, height: 720 });
  const code = await createRoom(host);
  const phones: Phone[] = [];
  try {
    for (let n = 1; n <= 20; n++) phones.push(await joinPhone(browser, code, n === 20 ? '十個字的暱稱一二三四' : `玩家${n}`, n));
    await expect(host.getByTestId('joined-count')).toHaveText('已加入 20 人', { timeout: 30_000 });

    const box = async (loc: ReturnType<Page['locator']>) => {
      const b = await loc.boundingBox();
      expect(b).not.toBeNull();
      return b!;
    };
    const stage = await box(host.locator('main'));
    const boxes = {
      lastCard: await box(host.locator('[data-testid^="player-"]').last()),
      bank: await box(bankButton(host)),
      next: await box(host.getByRole('button', { name: '開始遊戲' })),
      toolbar: await box(host.getByRole('group', { name: '主持人工具' })),
      room: await box(host.getByRole('region', { name: '房間' })),
    };
    const names = Object.keys(boxes) as (keyof typeof boxes)[];
    for (const name of names) {
      const b = boxes[name];
      expect(b.x, `${name} inside the stage`).toBeGreaterThanOrEqual(stage.x);
      expect(b.y, `${name} inside the stage`).toBeGreaterThanOrEqual(stage.y);
      expect(b.x + b.width, `${name} inside the stage`).toBeLessThanOrEqual(stage.x + stage.width + 0.5);
      expect(b.y + b.height, `${name} inside the stage`).toBeLessThanOrEqual(stage.y + stage.height + 0.5);
    }
    const overlap = (a: typeof stage, b: typeof stage) =>
      a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
    for (let i = 0; i < names.length; i++) {
      for (let j = i + 1; j < names.length; j++) {
        expect(overlap(boxes[names[i]], boxes[names[j]]), `${names[i]} overlaps ${names[j]}`).toBe(false);
      }
    }
  } finally {
    await Promise.all(phones.map((p) => p.context.close()));
  }
});
