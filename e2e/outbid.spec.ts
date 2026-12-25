/// <reference lib="dom" /> // page.evaluate() callbacks run in the browser
import { expect, test, type Page } from '@playwright/test';
import { adminDb, bidButton, biddingRoom, place, playerIdOf, type BiddingRoom } from './helpers';

const WAIT = { timeout: 15_000 };
const SHORT = { width: 375, height: 548 }; // hardly any free height: a sign that took room would move the buttons
// 616 and 732: the full gift card with little free height. From 701 to 765 the page has its full-size buttons and
// the least free height for the sign.
const SCREENS = [{ width: 390, height: 664 }, SHORT, { width: 375, height: 616 }, { width: 412, height: 732 },
  { width: 360, height: 701 }, { width: 375, height: 701 }, { width: 390, height: 701 }, { width: 412, height: 701 },
  { width: 360, height: 716 }, { width: 390, height: 716 }, { width: 360, height: 720 }, { width: 375, height: 740 },
  { width: 360, height: 765 }, { width: 360, height: 766 }];
const KINDS = ['+50', '+100', '+500', 'allin'] as const;

const sign = (page: Page) => page.getByTestId('outbid-sign');
const rope = (page: Page) => page.getByTestId('outbid-rope');
const santa = (page: Page) => page.getByTestId('outbid-santa');
const price = (page: Page) => page.getByTestId('bid-price');
const places = (page: Page) => Promise.all(KINDS.map((k) => place(page, k)));
// the entrance is over: the sway has ended and the rope has gone up
const settled = (page: Page) => expect.poll(() => sign(page).evaluate(
  (el) => el.getAnimations({ subtree: true }).filter((a) => a.playState !== 'finished').length,
)).toBe(0);

async function inRoom(room: Promise<BiddingRoom>, body: (r: BiddingRoom) => Promise<void>) {
  const r = await room;
  try {
    await body(r);
  } finally {
    await r.close();
  }
}

// a bids +50, then b: a is outbid at 100
async function outbid({ bidders: [a, b] }: BiddingRoom) {
  await bidButton(a.page, '+50').click();
  await expect(price(b.page)).toHaveAttribute('data-price', '50', WAIT);
  await bidButton(b.page, '+50').click();
  await expect(a.page.getByRole('status').filter({ hasText: '你被超過了！' })).toBeVisible(WAIT);
}

test('outbid: the sign comes down over the page and goes when the player bids again; the buttons never move', async ({ browser, page: host }) => {
  await inRoom(biddingRoom(browser, host, '2,000'), async (r) => {
    const [a, b] = r.bidders;
    await a.page.setViewportSize(SHORT);
    await bidButton(a.page, '+50').click();
    await expect(a.page.getByText('你現在出價最高！')).toBeVisible(WAIT);
    await expect(sign(a.page)).toHaveCount(0);
    const before = await places(a.page);

    await expect(price(b.page)).toHaveAttribute('data-price', '50');
    await bidButton(b.page, '+50').click();
    await expect(a.page.getByRole('status').filter({ hasText: '你被超過了！' })).toBeVisible(WAIT);
    await expect(sign(a.page)).toHaveAttribute('data-entered', 'true');
    await expect(rope(a.page)).toHaveCount(1);
    expect(await places(a.page)).toEqual(before);
    await settled(a.page);
    expect(await places(a.page)).toEqual(before);
    await expect(sign(b.page)).toHaveCount(0); // only the outbid phone has it

    // the two halves only exist while the sign breaks: note them as they appear
    await a.page.evaluate(() => {
      const w = window as unknown as { __halves: number };
      w.__halves = 0;
      new MutationObserver(() => {
        w.__halves = Math.max(w.__halves, document.querySelectorAll('[data-testid="outbid-half"]').length);
      }).observe(document.body, { childList: true, subtree: true });
    });
    await bidButton(a.page, '+100').click();
    await expect(sign(a.page)).toHaveCount(0, { timeout: 2_000 });
    expect(await a.page.evaluate(() => (window as unknown as { __halves: number }).__halves)).toBe(2);
    expect(await places(a.page)).toEqual(before);
  });
});

test('a reopened phone shows the sign already hanging, and it does not come down again', async ({ browser, page: host }) => {
  await inRoom(biddingRoom(browser, host, '2,000'), async (r) => {
    const [a] = r.bidders;
    await outbid(r);
    await host.goto('about:blank'); // the lot stays as it is
    await a.page.reload();
    await expect(sign(a.page)).toBeVisible(WAIT);
    await expect(sign(a.page)).toHaveAttribute('data-entered', 'false');
    await expect(rope(a.page)).toHaveCount(0);

    // a higher price while it hangs: the same sign, still. (With 3 phones nobody is left to bid it for real.)
    await sign(a.page).evaluate((el) => el.setAttribute('data-seen', ''));
    await adminDb(`rooms/${r.code}/public/bid/price`, { method: 'PUT', body: 600 });
    await expect(price(a.page)).toHaveAttribute('data-price', '600');
    await expect(sign(a.page)).toHaveAttribute('data-seen', '');
    await expect(sign(a.page)).toHaveAttribute('data-entered', 'false');
  });
});

test('outbid again while the sign is still breaking: one new sign comes down, and nothing is left over', async ({ browser, page: host }) => {
  await inRoom(biddingRoom(browser, host, '2,000'), async (r) => {
    const [a] = r.bidders;
    await outbid(r);
    await settled(a.page);
    await host.goto('about:blank');
    // the status is written directly: no real bidding round trip is sure to fit inside the 0.7 s of leaving
    const path = `rooms/${r.code}/private/${await playerIdOf(a.page)}/bidStatus`;
    const status = (value: 'top' | 'outbid') => adminDb(path, { method: 'PUT', body: value });

    await a.page.evaluate(() => {
      const w = window as unknown as { __log: { left?: number; back?: number } };
      w.__log = {};
      new MutationObserver(() => {
        const halves = document.querySelector('[data-testid="outbid-half"]');
        if (halves) w.__log.left ??= performance.now();
        else if (w.__log.left !== undefined && document.querySelector('[data-testid="outbid-sign"]')) w.__log.back ??= performance.now();
      }).observe(document.body, { childList: true, subtree: true });
    });
    await status('top');
    await expect(a.page.getByTestId('outbid-half')).toHaveCount(2);
    await status('outbid');
    await expect(a.page.getByTestId('outbid-half')).toHaveCount(0);
    const log = await a.page.evaluate(() => (window as unknown as { __log: { left: number; back: number } }).__log);
    expect(log.back - log.left).toBeLessThan(700); // it did come back mid-leave
    await expect(sign(a.page)).toHaveCount(1);
    await expect(sign(a.page)).toHaveAttribute('data-entered', 'true');
    await expect(santa(a.page)).toHaveCount(1);
    await settled(a.page);
    await expect(sign(a.page)).toBeVisible();

    // and leaving while it is still on its way down ends with no sign at all
    await status('top');
    await expect(sign(a.page)).toHaveCount(0);
    await status('outbid');
    await expect.poll(() => sign(a.page).evaluate((el) => el.getAnimations().some(
      (a) => (a as CSSAnimation).animationName.includes('santa-drop') && a.playState === 'running',
    ))).toBe(true); // still on its way down
    await status('top');
    await expect(sign(a.page)).toHaveCount(0);
    await expect(santa(a.page)).toHaveCount(0);
  });
});

// The outbid sign on a at a four-figure price, at rest, with the countdown stopped. Real presses, b last.
async function outbidAt1950({ bidders: [a, b] }: BiddingRoom, host: Page) {
  const presses = [[a, '+500', 500], [b, '+500', 1000], [a, '+500', 1500], [b, '+100', 1600],
    [a, '+100', 1700], [b, '+50', 1750], [a, '+100', 1850], [b, '+100', 1950]] as const;
  for (const [phone, kind, after] of presses) {
    await bidButton(phone.page, kind).click();
    await expect(price(phone.page)).toHaveAttribute('data-price', String(after), WAIT);
  }
  await expect(sign(a.page)).toBeVisible();
  await host.goto('about:blank'); // the countdown would end the lot under the measurements
  await settled(a.page);
}

type Box = { x: number; y: number; width: number; height: number };
const apart = (a: Box, b: Box) =>
  a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;

async function expectSantaClear(page: Page, sizes: readonly { width: number; height: number }[]) {
  for (const size of sizes) {
    await page.setViewportSize(size);
    await page.evaluate(() => window.scrollTo(0, 0));
    const hat = (await santa(page).boundingBox())!;
    for (const [name, target] of [['price', price(page)], ['countdown', page.getByTestId('countdown')]] as const) {
      const box = (await target.boundingBox())!;
      expect(apart(hat, box), `${size.width}x${size.height} ${name}: santa ${JSON.stringify(hat)}, ${JSON.stringify(box)}`).toBe(true);
    }
  }
}

test('nothing covered on a tall phone: Santa clears a four-figure price and the countdown', async ({ browser, page: host }) => {
  await inRoom(biddingRoom(browser, host, '2,000'), async (r) => {
    await outbidAt1950(r, host);
    await expectSantaClear(r.bidders[0].page, [{ width: 390, height: 844 }]);
  });
});

// The box of the price's digits, without 「元」, as tall as their glyphs (the comma's tail hangs lowest): the
// line box has empty room below them.
const digitsBox = (page: Page) => price(page).evaluate(async (el) => {
  await document.fonts.ready;
  const text = el.firstChild!;
  const range = document.createRange();
  range.selectNodeContents(text);
  const { left, width } = range.getBoundingClientRect();
  const mark = document.createElement('span'); // an empty inline block sits on the baseline
  mark.style.display = 'inline-block';
  el.appendChild(mark);
  const baseline = mark.getBoundingClientRect().top;
  mark.remove();
  const style = getComputedStyle(el);
  const canvas = document.createElement('canvas').getContext('2d')!;
  canvas.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const ink = canvas.measureText(text.textContent!);
  return {
    x: left, width,
    y: baseline - ink.actualBoundingBoxAscent, height: ink.actualBoundingBoxAscent + ink.actualBoundingBoxDescent,
  };
});

// the seconds number inside the ring, not the ring
const secondsBox = (page: Page) => page.getByTestId('countdown').locator('span').evaluate((el) => {
  const range = document.createRange();
  range.selectNodeContents(el);
  const { x, y, width, height } = range.getBoundingClientRect();
  return { x, y, width, height };
});

// On a short screen Santa may cover 「元」 and the ring's left edge (the user's decision, design doc §4.5), never
// the price's digits or the seconds. resumed: brought back by the home page, with the welcome strip on the page.
test('neither Santa nor the sign covers the price or the seconds, on a resumed phone too', async ({ browser, page: host }) => {
  await inRoom(biddingRoom(browser, host, '2,000'), async (r) => {
    await outbidAt1950(r, host);
    const [a] = r.bidders;
    const put = (key: string, body: number) => adminDb(`rooms/${r.code}/public/bid/${key}`, { method: 'PUT', body });
    for (const resumed of ['', '&resumed=1']) {
      await a.page.goto(`?room=${r.code}${resumed}`);
      await expect(sign(a.page)).toBeVisible(WAIT);
      if (resumed) await expect(a.page.getByText('歡迎回來')).toBeAttached();
      for (const amount of [1950, 2000]) { // 2,000: the widest price there is with this money
        await put('price', amount);
        await expect(price(a.page)).toHaveAttribute('data-price', String(amount));
        for (const size of SCREENS) {
          await a.page.setViewportSize(size);
          await a.page.evaluate(() => window.scrollTo(0, 0));
          // two digits, the widest the seconds get
          await put('deadline', Date.now() + 14_000);
          await expect(a.page.getByTestId('countdown')).toHaveAttribute('data-seconds', /^1\d$/);
          const targets = { digits: await digitsBox(a.page), seconds: await secondsBox(a.page) };
          const covers = {
            santa: santa(a.page),
            'left mitten': sign(a.page).locator('i').first(),
            'right mitten': sign(a.page).locator('i').last(),
            board: sign(a.page).getByRole('status'),
          };
          for (const [who, locator] of Object.entries(covers)) {
            const top = (await locator.boundingBox())!;
            for (const [what, box] of Object.entries(targets)) {
              expect.soft(apart(top, box), `${resumed} ${amount} ${size.width}x${size.height} ${who} over ${what}: ${JSON.stringify(top)}, ${JSON.stringify(box)}`).toBe(true);
            }
          }
        }
      }
    }
  });
});

test('reduced motion: the sign only fades, with no rope', async ({ browser, page: host }) => {
  await inRoom(biddingRoom(browser, host, '2,000'), async (r) => {
    const [a] = r.bidders;
    await a.page.emulateMedia({ reducedMotion: 'reduce' });
    await outbid(r);
    await expect(sign(a.page)).toHaveAttribute('data-entered', 'true'); // it did arrive while the page was open
    await expect(santa(a.page)).toBeVisible();
    await expect(rope(a.page)).toHaveCount(0);
    await bidButton(a.page, '+100').click();
    await expect(sign(a.page)).toHaveCount(0, { timeout: 2_000 });
  });
});
