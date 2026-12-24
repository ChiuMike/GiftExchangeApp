/// <reference lib="dom" /> // page.evaluate() callbacks run in the browser
import { expect, test, type Browser, type Page } from '@playwright/test';
import { joinAs, newPhone, pressRecords, recordPresses } from './helpers';

const WAIT = { timeout: 15_000 };

// A host screen with a room and three phones waiting in the lobby (not banked yet).
async function roomWithThreePhones(browser: Browser, host: Page) {
  await host.goto('');
  await host.getByRole('button', { name: '建立房間' }).click();
  const code = (await host.getByTestId('room-code').textContent())!.trim();
  const phones: Awaited<ReturnType<typeof newPhone>>[] = [];
  for (const [nickname, avatar] of [['阿明', 'a01'], ['小美', 'a02'], ['大雄', 'a03']] as const) {
    const phone = await newPhone(browser);
    await joinAs(phone.page, code, nickname, avatar);
    phones.push(phone);
  }
  await expect(host.getByTestId('joined-count')).toHaveText('已加入 3 人', WAIT);
  return { code, phones, close: () => Promise.all(phones.map((p) => p.context.close())) };
}

const startButton = (host: Page) => host.getByRole('button', { name: '開始遊戲' });
const startTip = (host: Page) => host.getByRole('tooltip').filter({ hasText: '先按銀行發錢' });

test('a blocked 開始遊戲 gives its reason in a tooltip, on hover only', async ({ browser, page: host }) => {
  const room = await roomWithThreePhones(browser, host);
  try {
    const start = startButton(host);
    await expect(start).toBeDisabled(); // aria-disabled counts
    await expect(host.getByText('先按銀行發錢')).toHaveCSS('opacity', '0'); // nothing on show
    await start.hover();
    await expect(startTip(host)).toHaveCSS('opacity', '1');
    await host.mouse.move(5, 5);
    await expect(startTip(host)).toHaveCSS('opacity', '0');
  } finally {
    await room.close();
  }
});

test('pressing → on a blocked 開始遊戲 shows the tooltip, then it goes away', async ({ browser, page: host }) => {
  const room = await roomWithThreePhones(browser, host);
  try {
    await host.mouse.move(5, 5);
    await expect(startTip(host)).toHaveCSS('opacity', '0');
    await host.keyboard.press('ArrowRight');
    await expect(startTip(host)).toHaveCSS('opacity', '1');
    await expect(startTip(host)).toHaveCSS('opacity', '0', { timeout: 3_000 });
    await expect(startButton(host)).toBeVisible(); // still the lobby
  } finally {
    await room.close();
  }
});

test('with a confirm dialog open, ← and → do nothing', async ({ browser, page: host }) => {
  const room = await roomWithThreePhones(browser, host);
  try {
    await host.getByRole('button', { name: '移出 阿明' }).click();
    const dialog = host.getByRole('alertdialog');
    await expect(dialog).toBeVisible();
    await host.keyboard.press('ArrowLeft');
    await host.keyboard.press('ArrowRight');
    await host.keyboard.press('PageDown');
    await expect(dialog).toBeVisible();
    await expect(startTip(host)).toHaveCSS('opacity', '0'); // → did not even show the reason
    await dialog.getByRole('button', { name: '取消' }).click();
    await expect(dialog).toBeHidden();
  } finally {
    await room.close();
  }
});

// Needs a screen with ‹, which an unbanked lobby does not have: enable once Task 9 adds the bank button.
test.fixme('ArrowLeft twice within 150 ms steps back once', async ({ browser, page: host }) => {
  const room = await roomWithThreePhones(browser, host);
  try {
    // TODO(Task 9): press 🏦 銀行 here so that ‹ 「收回發的錢」 shows
    await recordPresses(host);
    await host.keyboard.press('ArrowLeft');
    await host.keyboard.press('ArrowLeft');
    await expect(host.getByRole('button', { name: /收回發的錢/ })).toBeHidden(WAIT);
    const presses = (await pressRecords(host)).filter((p) => p.name.includes('上一步'));
    expect(presses).toHaveLength(1);
  } finally {
    await room.close();
  }
});

// Needs a lot in `bidding`: enable once Task 11 draws a lot and opens bidding on the host screen.
test.fixme('in bidding, ‹ asks before cancelling the bids', async ({ browser, page: host }) => {
  const room = await roomWithThreePhones(browser, host);
  try {
    // TODO(Task 11): bank, start the game, go to bidding
    await host.getByRole('button', { name: /上一步/ }).click();
    const dialog = host.getByRole('alertdialog', { name: '取消這件的出價？' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: '取消出價' })).toBeVisible();
    await dialog.getByRole('button', { name: '先不要' }).click();
    await expect(dialog).toBeHidden();
    await expect(host.getByRole('button', { name: /上一步/ })).toBeVisible();
  } finally {
    await room.close();
  }
});
