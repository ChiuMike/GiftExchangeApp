/// <reference lib="dom" /> // page.evaluate() callbacks run in the browser
import { expect, test, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test';
import type { AvatarId } from '../src/game/types';
import { SETS, baseUrlOf, type BrowserName, type EmulatorSet } from './sets';

// The set of the browser this test runs in (see sets.ts). Only inside a test.
export function currentSet(): EmulatorSet {
  const name = test.info().project.name;
  if (!Object.hasOwn(SETS, name)) throw new Error(`no emulator set for project "${name}"`);
  return SETS[name as BrowserName];
}

// Same as the project's baseURL in playwright.config.ts: contexts made with browser.newContext() do not inherit it.
export function baseUrl(): string {
  return baseUrlOf(currentSet());
}

// This set's database socket, for page.routeWebSocket().
export function dbSocket(): RegExp {
  return new RegExp(`:${currentSet().database}/\\.ws`);
}

// `path` has no leading slash.
export function authEmulatorUrl(path: string): string {
  return `http://127.0.0.1:${currentSet().auth}/${path}`;
}

export async function newPhone(
  browser: Browser,
  storageState?: string,
  viewport: { width: number; height: number } = { width: 390, height: 664 },
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({
    baseURL: baseUrl(),
    viewport,
    isMobile: true,
    hasTouch: true,
    locale: 'zh-TW',
    storageState,
  });
  const page = await context.newPage();
  return { context, page };
}

export async function shot(page: Page, phase: 'phase-1' | 'phase-2', step: string, who: string): Promise<void> {
  const project = test.info().project.name;
  await page.screenshot({ path: `test-results/roleplay/${phase}/${project}/${step}__${who}.png` });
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

// A switch for this page's connection to the database: true cuts it, false brings it back. Call before the page
// opens its socket (before goto). setOffline makes the SDK drop its socket, but WebKit still lets a new WebSocket
// open while "offline": the route refuses those, as a real cut would.
export async function connectionSwitch(page: Page): Promise<(cut: boolean) => Promise<void>> {
  let cutOff = false;
  await page.routeWebSocket(dbSocket(), (ws) => {
    if (cutOff) void ws.close();
    else ws.connectToServer();
  });
  return async (cut) => {
    cutOff = cut;
    await page.context().setOffline(cut);
  };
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
  const res = await fetch(`http://127.0.0.1:${currentSet().database}/${path}.json?ns=demo-gift-auction-default-rtdb`, {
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

// From the lobby with every phone joined: bank, start, and step to the first lot's 上場 screen.
export async function startGiftUp(host: Page): Promise<void> {
  await startGame(host);
  await host.getByRole('button', { name: /拍賣開始/ }).click();
  await host.getByRole('button', { name: /抽第一件/ }).click();
  await expect(host.getByTestId('ready-board')).toBeVisible();
}

// 開始出價: the host shows the countdown from here.
export async function openBidding(host: Page): Promise<void> {
  await host.getByRole('button', { name: /開始出價/ }).click();
  await expect(host.getByTestId('bid-board')).toBeVisible();
}

// Both: from the lobby to the first lot's bidding screen.
export async function startBidding(host: Page): Promise<void> {
  await startGiftUp(host);
  await openBidding(host);
}

export type Phone = Awaited<ReturnType<typeof newPhone>>;

export interface BiddingRoom {
  code: string;
  bidders: [Phone, Phone]; // the two who did not bring the gift on stage
  owner: Phone; // the one who did
  phones: Phone[]; // everyone, in joining order
  names: string[]; // their nicknames, same order
  giftNos: number[]; // the gift each brought, same order
  queue: number[]; // the order the gifts are auctioned in
  close: () => Promise<unknown>;
}

// A host on the 上場 screen of the first lot, with three phones in the room (阿明, 小美, 大雄; 靜香 too when
// `count` is 4). Which of them brought the gift on stage is read from the room's
// full state, which only a test may do. `amount` is each player's money, as the settings modal writes it (1,000
// when left out).
export async function giftUpRoom(
  browser: Browser,
  host: Page,
  amount?: '500' | '2,000',
  count: 3 | 4 = 3,
): Promise<BiddingRoom> {
  await host.goto('');
  await host.getByRole('button', { name: '建立房間' }).click();
  const code = ((await host.getByTestId('room-code').textContent()) ?? '').trim();
  const phones: Phone[] = [];
  const names = ['阿明', '小美', '大雄', '靜香'].slice(0, count);
  for (const [i, name] of names.entries()) {
    const phone = await newPhone(browser);
    await joinAs(phone.page, code, name, `a0${i + 1}`);
    phones.push(phone);
  }
  await expect(host.getByTestId('joined-count')).toHaveText(`已加入 ${count} 人`, { timeout: 15_000 });
  if (amount !== undefined) {
    await host.getByRole('button', { name: '設定' }).click();
    await host.getByRole('radio', { name: new RegExp(amount) }).click();
    await host.keyboard.press('Escape');
    await expect(host.getByTestId('settings-summary')).toHaveText(`每人 ${amount} 元`);
  }
  await startGiftUp(host);
  const full = (await adminDb(`rooms/${code}/full`)) as {
    giftNo: Record<string, number>;
    progress: { queue: number[]; pos: number };
  };
  const onStage = full.progress.queue[full.progress.pos];
  const ids = await Promise.all(phones.map((p) => playerIdOf(p.page)));
  const owns = ids.map((id) => full.giftNo[id] === onStage);
  const [first, second] = phones.filter((_, i) => !owns[i]);
  return {
    code,
    bidders: [first, second],
    owner: phones[owns.indexOf(true)],
    phones,
    names,
    giftNos: ids.map((id) => full.giftNo[id]),
    queue: full.progress.queue,
    close: () => Promise.all(phones.map((p) => p.context.close())),
  };
}

// giftUpRoom with 開始出價 pressed: the host on the bidding screen, each phone on its own bidding page.
export async function biddingRoom(...args: Parameters<typeof giftUpRoom>): Promise<BiddingRoom> {
  const room = await giftUpRoom(...args);
  await openBidding(args[1]);
  return room;
}

// 提早成交 / 提早流標, confirmed.
export async function closeNow(host: Page, kind: '提早成交' | '提早流標'): Promise<void> {
  await host.getByRole('button', { name: kind === '提早成交' ? '提早成交（目前最高價）' : '提早流標' }).click();
  await host.getByRole('alertdialog', { name: `${kind}？` }).getByRole('button', { name: kind }).click();
}

// One +50 from `page`, then 提早成交: the host is on the sold screen.
export async function sellAt50(host: Page, page: Page): Promise<void> {
  await bidButton(page, '+50').click();
  await expect(host.getByTestId('bid-price')).toHaveAttribute('data-price', '50', { timeout: 15_000 });
  await closeNow(host, '提早成交');
  await expect(host.getByTestId('sale-text')).toBeVisible({ timeout: 15_000 });
}

// 全押, confirmed.
export async function allIn(page: Page): Promise<void> {
  await bidButton(page, 'allin').click();
  await page.getByRole('alertdialog').getByRole('button', { name: '確定全押' }).click();
}

// One of the bid buttons on a phone: '+50', '+100', '+500' or 'allin' (全押／全押跟價).
export function bidButton(page: Page, kind: '+50' | '+100' | '+500' | 'allin') {
  return kind === 'allin'
    ? page.getByRole('button', { name: /^全押/ })
    : page.getByRole('button', { name: kind, exact: true });
}

// Where the layout puts a button. Unlike boundingBox() this ignores transforms, so a button still easing back
// from its press reads the same as one at rest.
export const place = (page: Page, kind: '+50' | '+100' | '+500' | 'allin') => bidButton(page, kind).evaluate((el: HTMLElement) => {
  let x = 0;
  let y = 0;
  for (let at: HTMLElement | null = el; at; at = at.offsetParent as HTMLElement | null) {
    x += at.offsetLeft;
    y += at.offsetTop;
  }
  return { x, y, width: el.offsetWidth, height: el.offsetHeight };
});

// How many lines `text` is on: the first text node under `loc` that holds it.
export const linesOf = (loc: Locator, text: string) => loc.evaluate((el, text) => {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    const at = node.data.indexOf(text);
    if (at < 0) continue;
    const range = document.createRange();
    range.setStart(node, at);
    range.setEnd(node, at + text.length);
    return new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top))).size;
  }
  throw new Error(`no text node holds ${text}`);
}, text);

// What the room's public node says right now (e.g. `phase`).
export const publicOf = (code: string, key: string): Promise<unknown> => adminDb(`rooms/${code}/public/${key}`);
