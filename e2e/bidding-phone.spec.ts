/// <reference lib="dom" /> // page.evaluate() callbacks run in the browser
import { expect, test, type Page } from '@playwright/test';
import { adminDb, bidButton, biddingRoom, place, playerIdOf, publicOf, type BiddingRoom } from './helpers';

const WAIT = { timeout: 15_000 };
const KINDS = ['+50', '+100', '+500', 'allin'] as const;
// the two short sizes, a larger phone's just over the 700 px where the page changes its sizes, and 600: the full
// gift card does not fit there
const SCREENS = [{ width: 390, height: 664 }, { width: 375, height: 548 }, { width: 412, height: 732 },
  { width: 375, height: 600 }];
// with the welcome-back strip on the page, one more size in the 700s
const RESUMED_SCREENS = [...SCREENS, { width: 393, height: 750 }];

const price = (page: Page) => page.getByTestId('bid-price');
const myBid = (page: Page) => page.getByTestId('my-bid');
const toast = (page: Page) => page.getByText('這是你帶的，不能標喔');
const confirmAllIn = (page: Page) => page.getByRole('alertdialog', { name: '確定全押 1,000 元？' });

const intents = async (code: string): Promise<{ playerId: string; kind: string }[]> =>
  Object.values(((await adminDb(`rooms/${code}/intents`)) ?? {}) as Record<string, { playerId: string; kind: string }>);

// With the host's page gone nothing answers the phones: what they send stays in `intents`, to be counted,
// and the price cannot move.
const hostLeaves = (host: Page) => host.goto('about:blank');

async function expectEnabled(page: Page, enabled: readonly boolean[]) {
  for (const [i, kind] of KINDS.entries()) await expect(bidButton(page, kind)).toBeEnabled({ enabled: enabled[i] });
}

async function inRoom(room: Promise<BiddingRoom>, body: (r: BiddingRoom) => Promise<void>) {
  const r = await room;
  try {
    await body(r);
  } finally {
    await r.close();
  }
}

test('one bid: the bidder is told they are top, the others see the price and can still bid', async ({ browser, page: host }) => {
  await inRoom(biddingRoom(browser, host), async ({ bidders: [a, b] }) => {
    await expect(a.page.getByText('還沒有人出價')).toBeVisible(WAIT);
    await expect(myBid(a.page)).toBeHidden();
    const before = await place(a.page, '+50');

    await bidButton(a.page, '+50').click();
    await expect(a.page.getByText('你現在出價最高！')).toBeVisible(WAIT);
    await expectEnabled(a.page, [false, false, false, false]);
    await expect(myBid(a.page)).toHaveText('你出到 50 元，得標才扣錢');
    await expect(myBid(a.page)).toBeVisible();
    expect(await place(a.page, '+50')).toEqual(before); // the line kept its place

    await expect(price(b.page)).toHaveAttribute('data-price', '50');
    await expect(price(b.page)).toContainText('50 元');
    await expectEnabled(b.page, [true, true, true, true]);
    await expect(myBid(b.page)).toBeHidden();
    await expect(b.page.getByText(/最高|領先/)).toHaveCount(0); // nothing says who is leading
  });
});

test('取消 on the all-in question sends nothing', async ({ browser, page: host }) => {
  await inRoom(biddingRoom(browser, host), async ({ code, bidders: [a] }) => {
    await expect(bidButton(a.page, 'allin')).toBeVisible(WAIT);
    await hostLeaves(host);
    await bidButton(a.page, 'allin').click();
    await confirmAllIn(a.page).getByRole('button', { name: '取消' }).click();
    await expect(confirmAllIn(a.page)).toBeHidden();
    await bidButton(a.page, '+50').click(); // sent after anything 取消 sent
    await expect.poll(async () => (await intents(code)).some((i) => i.kind === 'plus50')).toBe(true);
    expect((await intents(code)).map((i) => i.kind)).toEqual(['plus50']);
  });
});

test('全押 asks first: confirming bids the wallet, and 全押跟價 ties it', async ({ browser, page: host }) => {
  await inRoom(biddingRoom(browser, host), async ({ code, bidders: [a, b] }) => {
    await bidButton(a.page, 'allin').click();
    await expect(confirmAllIn(a.page)).toContainText('拍到就花光，不能再標別的了');
    await confirmAllIn(a.page).getByRole('button', { name: '確定全押' }).click();
    await expect(price(a.page)).toHaveAttribute('data-price', '1000', WAIT);
    await expect.poll(async () => ((await publicOf(code, 'bid')) as { count: number }).count).toBe(1);

    await expect(b.page.getByText('錢不夠再加價了')).toBeVisible(WAIT);
    await expect(bidButton(b.page, 'allin')).toHaveText('全押跟價 1,000');
    await expectEnabled(b.page, [false, false, false, true]);
    await bidButton(b.page, 'allin').click();
    await confirmAllIn(b.page).getByRole('button', { name: '確定全押' }).click();
    for (const phone of [a, b]) {
      await expect(phone.page.getByText('你跟別人同價，等倒數結束抽籤')).toBeVisible(WAIT);
      await expectEnabled(phone.page, [false, false, false, false]);
    }
  });
});

test('the all-in question closes by itself when the lot ends', async ({ browser, page: host }) => {
  await inRoom(biddingRoom(browser, host), async ({ bidders: [a] }) => {
    await bidButton(a.page, 'allin').click();
    await expect(confirmAllIn(a.page)).toBeVisible();
    await host.getByRole('button', { name: '提早流標' }).click();
    await host.getByRole('alertdialog', { name: '提早流標？' }).getByRole('button', { name: '提早流標' }).click();
    await expect(confirmAllIn(a.page)).toBeHidden({ timeout: 5_000 });
  });
});

test('the all-in question closes when 全押 can no longer be bid, and stays closed', async ({ browser, page: host }) => {
  await inRoom(biddingRoom(browser, host), async ({ code, bidders: [a] }) => {
    await bidButton(a.page, 'allin').click();
    await expect(confirmAllIn(a.page)).toBeVisible();
    // the price passes the wallet: with equal wallets no real bid can do that on a first lot
    await adminDb(`rooms/${code}/public/bid/price`, { method: 'PUT', body: 1100 });
    await expect(bidButton(a.page, 'allin')).toBeDisabled();
    await expect(confirmAllIn(a.page)).toBeHidden();
    await adminDb(`rooms/${code}/public/bid/price`, { method: 'PUT', body: 0 });
    await expect(bidButton(a.page, 'allin')).toBeEnabled();
    await expect(confirmAllIn(a.page)).toBeHidden();
  });
});

test('the owner looks like anyone, and a press only shows the private toast: nothing is sent', async ({ browser, page: host }) => {
  await inRoom(biddingRoom(browser, host), async ({ code, owner, bidders: [a] }) => {
    const controls = (page: Page) => page.getByRole('region', { name: '我的出價' });
    const boxes = (page: Page) => Promise.all(KINDS.map((k) => place(page, k)));
    await expect(controls(owner.page)).toBeVisible(WAIT);
    await expect(controls(a.page)).toBeVisible(WAIT);
    expect(await controls(owner.page).innerText()).toBe(await controls(a.page).innerText());
    const before = await boxes(a.page);
    expect(await boxes(owner.page)).toEqual(before);
    await expectEnabled(owner.page, [true, true, true, true]);
    await hostLeaves(host);

    for (const kind of KINDS) {
      await bidButton(owner.page, kind).click();
      await expect(toast(owner.page)).toBeVisible();
    }
    await expect(owner.page.getByRole('alertdialog')).toHaveCount(0);
    expect(await boxes(owner.page)).toEqual(before); // the toast takes no room
    await expect(toast(owner.page)).toBeHidden({ timeout: 5_000 }); // about 2.6 s, long after a write would have landed
    await expect(price(owner.page)).toHaveAttribute('data-price', '0');
    expect(await intents(code)).toEqual([]);
    await expect(toast(a.page)).toHaveCount(0);

    // the same look at `intents` does see a bid from someone else
    await bidButton(a.page, '+50').click();
    await expect.poll(async () => (await intents(code)).map((i) => i.playerId)).toEqual([await playerIdOf(a.page)]);
  });
});

test('one tap on a plus button sends one bid', async ({ browser, page: host }) => {
  await inRoom(biddingRoom(browser, host), async ({ code, bidders: [a] }) => {
    await expect(bidButton(a.page, '+50')).toBeVisible(WAIT);
    await hostLeaves(host);
    await bidButton(a.page, '+50').tap();
    await bidButton(a.page, '+100').tap(); // sent after anything the first tap sent
    await expect.poll(async () => (await intents(code)).some((i) => i.kind === 'plus100')).toBe(true);
    expect((await intents(code)).map((i) => i.kind).sort()).toEqual(['plus100', 'plus50']);
  });
});

test('a phone that already won watches the next lot', async ({ browser, page: host }) => {
  await inRoom(biddingRoom(browser, host), async ({ code, bidders: [a, b] }) => {
    await bidButton(a.page, '+50').click();
    await expect(host.getByTestId('bid-count')).toHaveText('1 次出價', WAIT);
    const won = ((await publicOf(code, 'lot')) as { giftNo: number }).giftNo;
    await host.getByRole('button', { name: '提早成交（目前最高價）' }).click();
    await host.getByRole('alertdialog', { name: '提早成交？' }).getByRole('button', { name: '提早成交' }).click();
    await host.getByRole('button', { name: /下一件/ }).click();
    await host.getByRole('button', { name: /開始出價/ }).click();

    await expect(a.page.getByText(`你已經拿到 ${won} 號禮物了，接下來看戲吧！`)).toBeVisible(WAIT);
    await expect(a.page.getByTestId('screen-bidding')).toBeVisible();
    await expect(a.page.getByRole('button', { name: /^(\+|全押)/ })).toHaveCount(0);
    await expect(a.page.getByText('💰 950')).toBeVisible();
    await expect(bidButton(b.page, '+50')).toBeVisible(WAIT);
  });
});

// Everything needed to bid is on screen without scrolling, at sizes real phones have.
async function expectFits(page: Page, screens = SCREENS) {
  for (const size of screens) {
    await page.setViewportSize(size);
    await page.evaluate(() => window.scrollTo(0, 0));
    for (const kind of KINDS) {
      await expect(bidButton(page, kind)).toBeInViewport({ ratio: 1 });
      expect((await bidButton(page, kind).boundingBox())?.height).toBeGreaterThanOrEqual(56);
    }
    await expect(myBid(page)).toBeInViewport({ ratio: 1 });
    // below 616 px of height the gift card is one line of text, without the picture
    await expect(page.getByTestId('gift-picture')).toBeVisible({ visible: size.height >= 616 });
    await expect(page.getByTestId('gift-title')).toBeVisible();
    await expect(page.getByTestId('lot-label')).toBeVisible();
  }
}

test('short screens: the four buttons and 「你出到」 fit, with and without the hint', async ({ browser, page: host }) => {
  await inRoom(biddingRoom(browser, host), async ({ owner, bidders: [a, b] }) => {
    await expect(bidButton(owner.page, '+50')).toBeVisible(WAIT);
    await expectFits(owner.page); // no hint, no bid of one's own

    await bidButton(b.page, '+500').click();
    await expect(price(a.page)).toHaveAttribute('data-price', '500', WAIT);
    await bidButton(a.page, '+50').click();

    await expect(a.page.getByText('你現在出價最高！')).toBeVisible(WAIT);
    await expectFits(a.page); // top, with the line
    await expect(b.page.getByText('出到 1,050 元，錢不夠')).toBeVisible(WAIT);
    await expect(myBid(b.page)).toBeVisible();
    await expectFits(b.page); // hint under +500, with the line
    await expect(owner.page.getByText('出到 1,050 元，錢不夠')).toBeVisible(WAIT);
    await expectFits(owner.page); // the hint without the line
  });
});

test('a reopened phone is where it was', async ({ browser, page: host }) => {
  await inRoom(biddingRoom(browser, host), async ({ code, bidders: [a] }) => {
    await bidButton(a.page, '+50').click();
    await expect(a.page.getByText('你現在出價最高！')).toBeVisible(WAIT);
    await a.page.close();

    const again = await a.context.newPage();
    await again.goto(`?room=${code}`);
    await expect(again.getByText('你現在出價最高！')).toBeVisible(WAIT);
    await expect(myBid(again)).toHaveText('你出到 50 元，得標才扣錢');
    await expect(again.getByText('💰 1,000')).toBeVisible();
    await expectEnabled(again, [false, false, false, false]);

    const layout = async () => {
      const places = [];
      for (const size of RESUMED_SCREENS) {
        await again.setViewportSize(size);
        places.push(await Promise.all(KINDS.map((k) => place(again, k))));
      }
      return places;
    };
    const plain = await layout();

    // brought back by the home page: the welcome strip comes after the first screenful and moves nothing in it
    await again.goto(`?room=${code}&resumed=1`);
    const welcome = again.getByText('歡迎回來');
    await expect(welcome).toBeAttached(WAIT);
    await expect(again.getByText('你現在出價最高！')).toBeVisible(WAIT);
    await expectFits(again, RESUMED_SCREENS);
    expect(await layout()).toEqual(plain);
    for (const size of RESUMED_SCREENS) {
      await again.setViewportSize(size);
      await again.evaluate(() => window.scrollTo(0, 0));
      await expect(welcome).not.toBeInViewport();
      await again.getByRole('button', { name: '不是我／離開房間' }).scrollIntoViewIfNeeded();
      await expect(again.getByRole('button', { name: '不是我／離開房間' })).toBeInViewport({ ratio: 1 });
    }
  });
});
