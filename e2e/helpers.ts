/// <reference lib="dom" /> // page.evaluate() callbacks run in the browser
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

// Button presses: from now on, log when each element gets and loses data-pressed (the press
// feedback), with the element's text at the moment it was pressed. Read it with pressRecords().
export interface PressRecord { name: string; on: number; off?: number }

export async function recordPresses(page: Page): Promise<void> {
  await page.evaluate(() => {
    const log: { name: string; on: number; off?: number }[] = [];
    const open = new Map<Element, { name: string; on: number; off?: number }>();
    (window as unknown as { __presses: typeof log }).__presses = log;
    new MutationObserver((records) => {
      for (const r of records) {
        const el = r.target as Element;
        if (el.hasAttribute('data-pressed')) {
          if (!open.has(el)) {
            const rec = { name: (el.textContent ?? '').trim(), on: performance.now() };
            open.set(el, rec);
            log.push(rec);
          }
        } else {
          const rec = open.get(el);
          if (rec) {
            rec.off = performance.now();
            open.delete(el);
          }
        }
      }
    }).observe(document, { attributes: true, subtree: true, attributeFilter: ['data-pressed'] });
  });
}

export async function pressRecords(page: Page): Promise<PressRecord[]> {
  return page.evaluate(() => (window as unknown as { __presses?: { name: string; on: number; off?: number }[] }).__presses ?? []);
}

// This phone's saved player id (localStorage `gift-auction:player`).
export async function playerIdOf(page: Page): Promise<string> {
  const raw = await page.evaluate(() => localStorage.getItem('gift-auction:player'));
  expect(raw).not.toBeNull();
  return (JSON.parse(raw as string) as { playerId: string }).playerId;
}

// The emulator's database over REST as the owner, which skips database.rules.json: for seeding rooms
// and reading what the app left behind. `path` has no leading slash, e.g. `rooms/K7PQ`.
export async function adminDb(
  path: string,
  init: { method: 'GET' | 'PUT' | 'DELETE'; body?: unknown } = { method: 'GET' },
): Promise<unknown> {
  const res = await fetch(`http://127.0.0.1:9000/${path}.json?ns=demo-gift-auction-default-rtdb`, {
    method: init.method,
    headers: { Authorization: 'Bearer owner' },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  if (!res.ok) throw new Error(`${init.method} ${path}: ${res.status} ${await res.text()}`);
  return res.json();
}

// The host presses 🏦 銀行: every player is paid. Returns once ‹ 「收回發的錢」 shows (the coin
// animation is still running then).
export async function bank(host: Page): Promise<void> {
  await host.getByRole('button', { name: '銀行' }).click();
  await expect(host.getByRole('button', { name: /收回發的錢/ })).toBeVisible();
}

// Bank, then 開始遊戲: the host is on the numbers screen.
export async function startGame(host: Page): Promise<void> {
  await bank(host);
  await host.getByRole('button', { name: '開始遊戲' }).click();
  await expect(host.getByRole('button', { name: /回到大廳/ })).toBeVisible();
}
