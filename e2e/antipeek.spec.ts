/// <reference lib="dom" /> // page.evaluate() callbacks run in the browser
import { expect, test, type APIResponse, type Browser, type Page, type TestInfo } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import {
  allIn, bidButton, biddingRoom, closeNow, giftUpRoom, openBidding, publicOf, sellAt50, type BiddingRoom,
} from './helpers';

// Nothing a phone or the host screen shows may tell who brought the gift on stage (design doc §7). Who did is
// known here only from the room's full state in the database (helpers: giftUpRoom), never from a page.

const WAIT = { timeout: 15_000 };

async function inRoom(room: Promise<BiddingRoom>, body: (r: BiddingRoom) => Promise<void>) {
  const r = await room;
  try {
    await body(r);
  } finally {
    await r.close();
  }
}

// ── pixels ──

// Google Fonts does not always answer two phones alike: one can get other font files, and then its digits, and the
// edges around them, differ by a few pixels. So these phones all get the first answer to each request, and are
// loaded again to take their fonts that way.
async function sameFonts(pages: Page[]) {
  const answers = new Map<string, Promise<{ response: APIResponse; body: Buffer }>>();
  for (const page of pages) {
    await page.context().route(/fonts\.(googleapis|gstatic)\.com/, async (route) => {
      const url = route.request().url();
      let answer = answers.get(url);
      if (!answer) {
        answer = route.fetch().then(async (response) => ({ response, body: await response.body() }));
        answers.set(url, answer);
      }
      await route.fulfill(await answer);
    });
    await page.reload();
  }
}

// The page as a PNG, with the snow gone (data-test-still) and the other animations stopped.
async function still(page: Page): Promise<Buffer> {
  await page.evaluate(async () => {
    document.documentElement.setAttribute('data-test-still', '');
    await document.fonts.ready;
    await Promise.all([...document.images].map((img) => img.decode()));
  });
  return page.screenshot({ animations: 'disabled', fullPage: true });
}

// Byte for byte: no mask, no tolerance. When they differ the two PNGs are left in test-results.
async function expectSamePixels(info: TestInfo, when: string, owner: Page, other: Page) {
  const [a, b] = [await still(owner), await still(other)];
  if (!a.equals(b)) {
    for (const [who, png] of [['owner', a], ['other', b]] as const) {
      const path = info.outputPath(`${when}-${who}.png`);
      writeFileSync(path, png);
      await info.attach(`${when}-${who}`, { path, contentType: 'image/png' });
    }
  }
  expect(a.equals(b), `${when}: the owner's phone and another's are the same pixels`).toBe(true);
}

// Makes Date.now(), all the countdown reads of this device's clock, say `ms` before the deadline, and waits for
// the countdown to show it. Timers and the database connection run on. (Playwright's page.clock replaces the timers
// too, and under it the countdown was seen to settle on other seconds.)
async function pinBefore(page: Page, deadline: number, ms: number) {
  await page.evaluate((now) => { Date.now = () => now; }, deadline - ms);
  await expect(page.getByTestId('countdown')).toHaveAttribute('data-seconds', String(Math.ceil(ms / 1000)));
}

// Gives the phones the same instant, so their countdowns both read 7.
async function sameInstant(code: string, pages: Page[]) {
  const deadline = (await publicOf(code, 'bid/deadline')) as number;
  for (const page of pages) {
    // First a 15, which only this deadline can give: a phone shows a new price a moment before it counts from the
    // new deadline, and a 7 read in that moment would be the old one, about to change.
    await pinBefore(page, deadline, 14_500);
    await pinBefore(page, deadline, 6_500);
  }
}

test('上場 and bidding: the owner\'s phone is pixel-identical to another\'s, before and after someone bids', async (
  { browser, page: host },
  info,
) => {
  await inRoom(giftUpRoom(browser, host, undefined, 4), async ({ code, owner, bidders: [other, third] }) => {
    const pair = [owner.page, other.page];
    await sameFonts([...pair, third.page]);
    for (const page of pair) await expect(page.getByTestId('screen-giftUp')).toBeVisible(WAIT);
    await expectSamePixels(info, 'giftUp', owner.page, other.page);

    await openBidding(host);
    for (const page of pair) await expect(bidButton(page, '+50')).toBeEnabled(WAIT);
    await sameInstant(code, pair);
    await expectSamePixels(info, 'bidding', owner.page, other.page);

    await bidButton(third.page, '+50').click();
    for (const page of pair) await expect(page.getByTestId('bid-price')).toHaveAttribute('data-price', '50', WAIT);
    await sameInstant(code, pair);
    await expectSamePixels(info, 'after-a-bid', owner.page, other.page);

    // the comparison can tell two phones apart: the bidder's own says they are top
    await expect(third.page.getByText('你現在出價最高！')).toBeVisible(WAIT);
    await sameInstant(code, [third.page]);
    expect((await still(third.page)).equals(await still(other.page))).toBe(false);
  });
});

// ── the host's status line ──

// Lot 1 goes to one of the three, so the other two (P and O) have no gift. On lot 2 P goes all-in; returns what
// the host then says about the bids. `stage` says whose gift lot 2 is: O's, or that of the one who already won.
async function statusAfterAllIn(browser: Browser, host: Page, stage: 'o' | 'third') {
  let lines: string[] = [];
  await inRoom(biddingRoom(browser, host), async ({ phones, giftNos, queue }) => {
    const [first, second] = queue.map((gift) => giftNos.indexOf(gift)); // who brought lots 1 and 2, by seat
    const winner = stage === 'third' ? second : [0, 1, 2].find((i) => i !== first && i !== second)!;
    const rest = [0, 1, 2].filter((i) => i !== winner);
    const o = stage === 'o' ? second : rest[1];
    const p = rest.find((i) => i !== o)!;

    await sellAt50(host, phones[winner].page);
    await host.getByRole('button', { name: '下一件', exact: true }).click();
    await openBidding(host);
    await allIn(phones[p].page);
    await expect(host.getByTestId('bid-price')).toHaveAttribute('data-price', '1000', WAIT);
    lines = [
      await host.getByTestId('bid-count').innerText(),
      await host.getByTestId('bid-status').innerText(),
    ];
  });
  return lines;
}

test('the host\'s status lines do not depend on whether the only other bidder left brought the gift', async (
  { browser, page: host },
) => {
  const ownersGift = await statusAfterAllIn(browser, host, 'o'); // O cannot bid, and the screen must not say so
  const thirdsGift = await statusAfterAllIn(browser, host, 'third');
  expect(ownersGift).toEqual(thirdsGift);
  expect(ownersGift).toEqual(['1 次出價', '還可以加價！']);
});

// ── the host screen ──

test('the host screen never says who brought the gift: 上場, bidding, sold', async ({ browser, page: host }) => {
  await inRoom(giftUpRoom(browser, host), async ({ bidders: [a] }) => {
    // all of the page's text, shown or not
    const noOwner = async (screen: string) =>
      expect(await host.locator('body').textContent(), screen).not.toContain('帶的');

    await noOwner('上場');
    await openBidding(host);
    await noOwner('bidding');
    await bidButton(a.page, '+50').click();
    await expect(host.getByTestId('bid-price')).toHaveAttribute('data-price', '50', WAIT);
    await noOwner('bidding, one bid');
    await closeNow(host, '提早成交');
    await expect(host.getByTestId('sale-text')).toBeVisible(WAIT);
    await noOwner('sold');
  });
});
