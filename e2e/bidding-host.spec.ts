import { expect, test, type Browser, type Page } from '@playwright/test';
import type { AvatarId } from '../src/game/types';
import { adminBid, joinAs, newPhone, publicOf, startBidding } from './helpers';

const WAIT = { timeout: 15_000 };
// For what 提早成交／提早流標 does: well short of the 15 s countdown, which would otherwise close the lot itself
// inside the wait and pass the test with the button doing nothing.
const AT_ONCE = { timeout: 5_000 };
type Phone = Awaited<ReturnType<typeof newPhone>>;

// A host on the bidding screen of the first lot, with three phones in the room.
async function biddingRoom(browser: Browser, host: Page) {
  await host.goto('');
  await host.getByRole('button', { name: '建立房間' }).click();
  const code = ((await host.getByTestId('room-code').textContent()) ?? '').trim();
  const phones: Phone[] = [];
  for (const [i, name] of ['阿明', '小美', '大雄'].entries()) {
    const phone = await newPhone(browser);
    await joinAs(phone.page, code, name, `a${String(i + 1).padStart(2, '0')}` as AvatarId);
    phones.push(phone);
  }
  await expect(host.getByTestId('joined-count')).toHaveText('已加入 3 人', WAIT);
  await startBidding(host);
  return { code, close: () => Promise.all(phones.map((p) => p.context.close())) };
}

const closeNow = (host: Page, name: string | RegExp) => host.getByRole('button', { name });

test('bidding starts with no bids, one bid changes the lines and the price, › is blocked', async ({ browser, page: host }) => {
  const room = await biddingRoom(browser, host);
  try {
    await expect(host.getByTestId('bid-count')).toHaveText('還沒有人出價');
    await expect(host.getByTestId('bid-status')).toHaveText('沒人出價就流標');
    await expect(host.getByTestId('bid-price')).toHaveAttribute('data-price', '0');
    await expect(host.getByTestId('countdown')).toBeVisible();

    const next = host.getByRole('button', { name: /下一件/ });
    await expect(next).toHaveAttribute('aria-disabled', 'true');
    await next.hover();
    await expect(host.getByRole('tooltip').filter({ hasText: '倒數結束後才能按下一件' })).toHaveCSS('opacity', '1');

    await adminBid(room.code);
    await expect(host.getByTestId('bid-count')).toHaveText('1 次出價', WAIT);
    await expect(host.getByTestId('bid-status')).toHaveText('還可以加價！');
    await expect(host.getByTestId('bid-price')).toHaveAttribute('data-price', '50');
    await expect(host.getByTestId('bid-price')).toContainText('50 元');
    // nothing on the screen says who is leading
    await expect(host.getByText(/領先|最高價的人/)).toHaveCount(0);
  } finally {
    await room.close();
  }
});

test('提早成交 asks first with the live price, then sells the lot', async ({ browser, page: host }) => {
  const room = await biddingRoom(browser, host);
  try {
    await adminBid(room.code);
    await expect(host.getByTestId('bid-count')).toHaveText('1 次出價', WAIT);
    await closeNow(host, '提早成交（目前最高價）').click();
    const dialog = host.getByRole('alertdialog', { name: '提早成交？' });
    await expect(dialog).toContainText('現在就以 50 元成交，不等倒數');

    // the text follows the live state while the question is open
    await adminBid(room.code, 'plus100', 1);
    await expect(dialog).toContainText('現在就以 150 元成交，不等倒數', WAIT);

    await dialog.getByRole('button', { name: '先不要' }).click();
    await expect(dialog).toBeHidden();
    expect(await publicOf(room.code, 'phase')).toBe('bidding');

    await closeNow(host, '提早成交（目前最高價）').click();
    await host.getByRole('alertdialog', { name: '提早成交？' }).getByRole('button', { name: '提早成交' }).click();
    await expect.poll(() => publicOf(room.code, 'phase'), AT_ONCE).toBe('sold');
  } finally {
    await room.close();
  }
});

test('no bids: 提早流標 asks first, then passes the lot', async ({ browser, page: host }) => {
  const room = await biddingRoom(browser, host);
  try {
    await closeNow(host, '提早流標').click();
    const dialog = host.getByRole('alertdialog', { name: '提早流標？' });
    await expect(dialog).toContainText('這件沒人出價，現在結束就是流標，最後會再拿出來拍');
    await dialog.getByRole('button', { name: '提早流標' }).click();
    await expect.poll(() => publicOf(room.code, 'phase'), AT_ONCE).toBe('passed');
  } finally {
    await room.close();
  }
});

// The countdown legitimately takes about 16-20 s: 15 s plus the grace before the host closes the lot.
test('the countdown runs out with a bid in: the lot sells without a press, and an open question closes by itself', async ({ browser, page: host }) => {
  test.setTimeout(60_000);
  const room = await biddingRoom(browser, host);
  try {
    await adminBid(room.code);
    await expect(host.getByTestId('bid-count')).toHaveText('1 次出價', WAIT);
    const seconds = async () => Number(await host.getByTestId('countdown').getAttribute('data-seconds'));
    await expect.poll(seconds, { timeout: 5_000 }).toBeLessThanOrEqual(14);
    await closeNow(host, '提早成交（目前最高價）').click();
    const dialog = host.getByRole('alertdialog', { name: '提早成交？' });
    await expect(dialog).toBeVisible();
    // nobody presses anything: the lot ends under the open question and the question goes with it
    await expect.poll(() => publicOf(room.code, 'phase'), { timeout: 25_000 }).toBe('sold');
    await expect(dialog).toBeHidden();
  } finally {
    await room.close();
  }
});
