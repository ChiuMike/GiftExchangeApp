import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import type { AvatarId } from '../src/game/types';

// Same as playwright.config.ts: contexts made with browser.newContext() do not inherit it.
export const BASE_URL = 'http://127.0.0.1:5173/GiftExchangeApp/';

export async function newPhone(
  browser: Browser,
  storageState?: string,
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({
    baseURL: BASE_URL,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: 'zh-TW',
    storageState,
  });
  const page = await context.newPage();
  return { context, page };
}

export async function shot(page: Page, step: string, who: string): Promise<void> {
  const project = test.info().project.name;
  await page.screenshot({ path: `test-results/roleplay/phase-1/${project}/${step}__${who}.png` });
}

export async function fillJoin(page: Page, nickname: string, avatar: AvatarId): Promise<void> {
  await page.getByRole('button', { name: `頭像 ${avatar}` }).click();
  await page.getByLabel('暱稱').fill(nickname);
}

export async function joinAs(page: Page, code: string, nickname: string, avatar: AvatarId): Promise<void> {
  await page.goto(`?room=${code}`);
  await fillJoin(page, nickname, avatar);
  await page.getByRole('button', { name: '加入', exact: true }).click();
  await expect(page.getByTestId('screen-waiting')).toBeVisible();
}

// This phone's saved player id (localStorage `gift-auction:player`).
export async function playerIdOf(page: Page): Promise<string> {
  const raw = await page.evaluate(() => localStorage.getItem('gift-auction:player'));
  expect(raw).not.toBeNull();
  return (JSON.parse(raw as string) as { playerId: string }).playerId;
}
