/// <reference lib="dom" /> // page.evaluate() callbacks run in the browser
import { expect, test, type Browser, type Page } from '@playwright/test';
import { bank, joinAs, newPhone, pressRecords, recordPresses, startBidding, startGame } from './helpers';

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

// In a banked lobby ‹ and a dialog are both there: the arrows must leave the game alone.
test('with a confirm dialog open in a banked lobby, ← and → do nothing', async ({ browser, page: host }) => {
  const room = await roomWithThreePhones(browser, host);
  try {
    await bank(host);
    await host.getByRole('button', { name: '移出 阿明' }).click();
    const dialog = host.getByRole('alertdialog');
    await expect(dialog).toBeVisible();
    await host.keyboard.press('ArrowLeft'); // would take the money back
    await host.keyboard.press('ArrowRight'); // would start the game
    await host.waitForTimeout(500);
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: '取消' }).click();
    await expect(dialog).toBeHidden();
    await expect(host.getByRole('button', { name: /收回發的錢/ })).toBeVisible(); // still banked
    await expect(startButton(host)).toBeVisible(); // still the lobby
  } finally {
    await room.close();
  }
});

test('ArrowLeft twice within 150 ms steps back once', async ({ browser, page: host }) => {
  const room = await roomWithThreePhones(browser, host);
  try {
    await startGame(host); // the numbers screen: ‹ goes back to the banked lobby
    await recordPresses(host);
    await host.keyboard.press('ArrowLeft');
    await host.keyboard.press('ArrowLeft');
    // one step: the banked lobby (a second would have taken the money back and hidden ‹ 收回發的錢)
    await expect(host.getByRole('button', { name: /收回發的錢/ })).toBeVisible(WAIT);
    await host.waitForTimeout(500);
    await expect(host.getByRole('button', { name: /收回發的錢/ })).toBeVisible();
    const presses = (await pressRecords(host)).filter((p) => p.name.includes('上一步'));
    expect(presses).toHaveLength(1);
  } finally {
    await room.close();
  }
});

test('in bidding, ‹ asks before cancelling the bids', async ({ browser, page: host }) => {
  const room = await roomWithThreePhones(browser, host);
  try {
    await startBidding(host);
    await host.getByRole('button', { name: /上一步/ }).click();
    const dialog = host.getByRole('alertdialog', { name: '取消這件的出價？' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('button', { name: '取消出價' })).toBeVisible();
    await dialog.getByRole('button', { name: '先不要' }).click();
    await expect(dialog).toBeHidden();
    await expect(host.getByTestId('bid-board')).toBeVisible(); // bidding goes on
    await expect(host.getByRole('button', { name: /上一步/ })).toBeVisible();

    await host.getByRole('button', { name: /上一步/ }).click();
    await dialog.getByRole('button', { name: '取消出價' }).click();
    await expect(host.getByTestId('ready-board')).toBeVisible(WAIT); // back on the gift-up screen
    await expect(host.getByTestId('bid-board')).toHaveCount(0);
  } finally {
    await room.close();
  }
});
