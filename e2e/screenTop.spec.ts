/// <reference lib="dom" /> // page.evaluate() callbacks run in the browser
import { expect, test, type Page } from '@playwright/test';
import { fillJoin, joinAs, newPhone, startGame } from './helpers';

const WAIT = { timeout: 15_000 };
// a phone with its keyboard up: short enough that the join, waiting and numbers pages all scroll, so the browser
// cannot bring a new page to its top by itself
const KEYBOARD_UP = { width: 390, height: 320 };

const scrollY = (page: Page) => page.evaluate(() => window.scrollY);
async function scrollToBottom(page: Page): Promise<number> {
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const y = await scrollY(page);
  expect(y, 'the page scrolls').toBeGreaterThan(0);
  return y;
}

test('each new screen of a phone opens at its top; a change of data does not scroll', async ({ browser, page: host }) => {
  await host.goto('');
  await host.getByRole('button', { name: '建立房間' }).click();
  const code = ((await host.getByTestId('room-code').textContent()) ?? '').trim();
  const a = await newPhone(browser, undefined, KEYBOARD_UP);
  const others = [await newPhone(browser), await newPhone(browser)];
  try {
    await a.page.goto(`?room=${code}`);
    await fillJoin(a.page, '阿明', 'a01');
    await scrollToBottom(a.page);
    await a.page.getByRole('button', { name: '加入', exact: true }).click();
    await expect(a.page.getByTestId('screen-waiting')).toBeVisible(WAIT);
    await expect.poll(() => scrollY(a.page)).toBe(0);

    // others join: the same screen
    const at = await scrollToBottom(a.page);
    await joinAs(others[0].page, code, '小美', 'a02');
    await joinAs(others[1].page, code, '大雄', 'a03');
    await expect(a.page.getByText('已加入 3 人')).toBeAttached(WAIT);
    expect(await scrollY(a.page)).toBe(at);

    // one host step
    await startGame(host);
    await expect(a.page.getByTestId('screen-waiting')).toHaveCount(0, WAIT);
    await expect(a.page.getByTestId('screen-numbers')).toBeVisible(WAIT);
    await expect.poll(() => scrollY(a.page)).toBe(0);
    await scrollToBottom(a.page); // it could have been left scrolled
  } finally {
    await Promise.all([a, ...others].map((p) => p.context.close()));
  }
});

// On iOS 100vh is the height with the browser bars hidden: a body that tall scrolls while they show. Desktop
// engines cannot show the difference, so the rule itself is read.
test('the body is as tall as the screen that shows, not 100vh', async ({ page }) => {
  await page.goto('');
  await expect(page.getByRole('button', { name: '加入' })).toBeVisible();
  const minHeight = await page.evaluate(() => [...document.styleSheets]
    .flatMap((sheet) => [...sheet.cssRules])
    .flatMap((rule) => (rule instanceof CSSStyleRule && rule.selectorText === 'body' ? [rule.style.minHeight] : [])));
  expect(minHeight).toEqual(['100dvh']);
});
