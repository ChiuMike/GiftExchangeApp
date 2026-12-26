/// <reference lib="dom" /> // page.evaluate() callbacks run in the browser
import { expect, test, type Locator, type Page } from '@playwright/test';
import { adminDb, biddingRoom, joinAs, newPhone, startGame, type Phone } from './helpers';

const WAIT = { timeout: 15_000 };
const strip = (page: Page) => page.getByRole('region', { name: '歡迎回來' });
const itsMe = (page: Page) => strip(page).getByRole('button', { name: '是我', exact: true });
const notMe = (page: Page) => strip(page).getByRole('button', { name: '不是我／離開房間' });
const query = (page: Page) => new URL(page.url()).search;

async function createRoom(host: Page): Promise<string> {
  await host.goto('');
  await host.getByRole('button', { name: '建立房間' }).click();
  return ((await host.getByTestId('room-code').textContent()) ?? '').trim();
}

// reopened on the home page, the phone is brought back into its room
async function comeBack(page: Page, code: string) {
  await page.goto('');
  await expect(strip(page)).toBeVisible(WAIT);
  expect(query(page)).toBe(`?room=${code}&resumed=1`);
}

type Box = { x: number; y: number; width: number; height: number };
const box = async (loc: Locator): Promise<Box> => (await loc.boundingBox())!;
const apart = (a: Box, b: Box) =>
  a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;

test('是我 removes the welcome strip for good; it fits a 375 wide phone with a eight-character nickname', async ({ browser, page: host }) => {
  const code = await createRoom(host);
  const a = await newPhone(browser, undefined, { width: 375, height: 548 });
  try {
    const name = '超級無敵聖誕老人'; // NICKNAME_MAX
    await joinAs(a.page, code, name, 'a01');
    await comeBack(a.page, code);

    const parts = [strip(a.page).getByText(`歡迎回來，${name}`), notMe(a.page), itsMe(a.page),
      strip(a.page).getByText(/^如果你不是/)];
    const outer = await box(strip(a.page));
    const boxes = await Promise.all(parts.map(box));
    for (const [i, one] of boxes.entries()) {
      expect(one.x, `part ${i} left`).toBeGreaterThanOrEqual(outer.x);
      expect(one.x + one.width, `part ${i} right`).toBeLessThanOrEqual(outer.x + outer.width);
      for (const [j, other] of boxes.entries()) if (j > i) expect(apart(one, other), `parts ${i} and ${j}`).toBe(true);
    }
    expect(boxes[1].y).toBe(boxes[2].y); // the two buttons sit together
    expect(await a.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(itsMe(a.page)).not.toHaveAttribute('aria-describedby'); // the note is about the other button
    await a.page.screenshot({ path: `test-results/welcome/${test.info().project.name}-strip.png` });

    const entries = await a.page.evaluate(() => history.length);
    await itsMe(a.page).click();
    await expect(strip(a.page)).toHaveCount(0);
    expect(query(a.page)).toBe(`?room=${code}`);
    expect(await a.page.evaluate(() => history.length)).toBe(entries);
    await a.page.reload();
    await expect(a.page.getByTestId('screen-waiting')).toBeVisible(WAIT);
    await expect(strip(a.page)).toHaveCount(0);

    await comeBack(a.page, code); // brought back again: asked again
  } finally {
    await a.context.close();
  }
});

test('left alone, the strip goes when the phone moves to its next screen, and stays gone', async ({ browser, page: host }) => {
  const code = await createRoom(host);
  const phones: Phone[] = [await newPhone(browser), await newPhone(browser), await newPhone(browser)];
  const [a, b, c] = phones;
  try {
    await joinAs(a.page, code, '阿明', 'a01');
    await joinAs(b.page, code, '小美', 'a02');
    await comeBack(a.page, code);
    await joinAs(c.page, code, '大雄', 'a03');
    await expect(a.page.getByText('已加入 3 人')).toBeVisible(WAIT);
    await expect(strip(a.page)).toBeVisible(); // news on the same screen

    await startGame(host);
    await expect(a.page.getByTestId('screen-numbers')).toBeVisible(WAIT);
    await expect(strip(a.page)).toHaveCount(0);
    expect(query(a.page)).toBe(`?room=${code}`);

    await host.getByRole('button', { name: /拍賣開始/ }).click();
    await expect(a.page.getByTestId('screen-auctionStart')).toBeVisible(WAIT);
    await expect(strip(a.page)).toHaveCount(0);
    await a.page.reload();
    await expect(a.page.getByTestId('screen-auctionStart')).toBeVisible(WAIT);
    await expect(strip(a.page)).toHaveCount(0);
  } finally {
    await Promise.all(phones.map((p) => p.context.close()));
  }
});

test('a strip that appeared on the bidding screen stays through a new price and goes when the lot ends', async ({ browser, page: host }) => {
  const room = await biddingRoom(browser, host);
  try {
    const { code, bidders: [a] } = room;
    await comeBack(a.page, code);
    await expect(a.page.getByTestId('screen-bidding')).toBeAttached();
    await host.goto('about:blank'); // the lot stays as it is
    await adminDb(`rooms/${code}/public/bid/price`, { method: 'PUT', body: 600 });
    await expect(a.page.getByTestId('bid-price')).toHaveAttribute('data-price', '600', WAIT);
    await expect(strip(a.page)).toBeAttached();

    await adminDb(`rooms/${code}/public/phase`, { method: 'PUT', body: 'auctionStart' });
    await expect(a.page.getByTestId('screen-auctionStart')).toBeVisible(WAIT);
    await expect(strip(a.page)).toHaveCount(0);
  } finally {
    await room.close();
  }
});
