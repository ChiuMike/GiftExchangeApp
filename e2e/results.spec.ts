/// <reference lib="dom" /> // page.evaluate() callbacks run in the browser
import { expect, test, type Locator, type Page } from '@playwright/test';
import { toPrivate, toPublic } from '../src/game/projections';
import { createInitialState } from '../src/game/reducer';
import type { GameState, Win } from '../src/game/types';
import { adminDb, allIn, bidButton, biddingRoom, connectionSwitch, linesOf, newPhone, playerIdOf } from './helpers';

const WAIT = { timeout: 15_000 };

const card = (host: Page, id: string) => host.getByTestId(`result-${id}`);
const cards = (host: Page) => host.locator('[data-testid^="result-"]');
const mine = (page: Page) => page.getByTestId('mine');
const others = (page: Page) => page.getByRole('list', { name: '大家拿到的禮物' }).getByRole('listitem');
const cue = (page: Page) => page.getByTestId('more-cue');
const toResults = (host: Page) => host.getByRole('button', { name: '看結果', exact: true });
const backBtn = (host: Page) => host.getByRole('button', { name: /回到最後一件/ });

async function closeNow(host: Page, kind: '提早成交' | '提早流標') {
  await host.getByRole('button', { name: kind === '提早成交' ? '提早成交（目前最高價）' : '提早流標' }).click();
  await host.getByRole('alertdialog', { name: `${kind}？` }).getByRole('button', { name: kind }).click();
  await expect(host.getByTestId('sale-text')).toBeVisible(WAIT);
}

// The whole of `loc` is inside the viewport as the page stands (nothing scrolled).
async function inView(page: Page, loc: Locator, what: string) {
  const b = (await loc.boundingBox())!;
  const view = page.viewportSize()!;
  expect(b.y, `${what} top`).toBeGreaterThanOrEqual(0);
  expect(b.y + b.height, `${what} bottom`).toBeLessThanOrEqual(view.height);
  expect(b.x, `${what} left`).toBeGreaterThanOrEqual(0);
  expect(b.x + b.width, `${what} right`).toBeLessThanOrEqual(view.width);
}

const scrollToEnd = (page: Page) => page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));

// 4 players, gifts g1…g4 in auction order, brought by o1…o4. g1 passes. g2 is a draw between o3 and o4; g3 and g4
// go to the two of o1, o3, o4 still without a gift (never their own). o2 wins nothing. g1 passes again: unsold.
test('4 phones play to the end: the cards, the unsold gift, each phone, and ‹ and 看結果', async ({ browser, page: host }) => {
  const room = await biddingRoom(browser, host, undefined, 4);
  try {
    const gifts = room.queue;
    const [g1] = gifts;
    const seat = (gift: number) => room.giftNos.indexOf(gift); // whoever brought it
    const [o1, o2, o3, o4] = gifts.map(seat);
    const page = (i: number) => room.phones[i].page;
    const ids = await Promise.all(room.phones.map((p) => playerIdOf(p.page)));
    const ledger = new Map<number, { gift: number; price: number; byDraw: boolean }>(); // winner's seat → what
    const startLot = async (label: string) => {
      await host.getByRole('button', { name: label, exact: true }).click();
      await host.getByRole('button', { name: /開始出價/ }).click();
      await expect(host.getByTestId('bid-board')).toBeVisible(WAIT);
    };
    const sell = async (i: number, kind: '+50' | '+100', price: number, gift: number) => {
      await bidButton(page(i), kind).click();
      await expect(host.getByTestId('bid-price')).toHaveAttribute('data-price', String(price), WAIT);
      await closeNow(host, '提早成交');
      ledger.set(i, { gift, price, byDraw: false });
    };

    await closeNow(host, '提早流標');

    await startLot('下一件');
    await allIn(page(o3));
    await expect(bidButton(page(o4), 'allin')).toHaveText('全押跟價 1,000', WAIT);
    await allIn(page(o4));
    await expect(host.getByTestId('bid-status')).toHaveText('2 個人同價！', WAIT);
    await closeNow(host, '提早成交');
    const full = (await adminDb(`rooms/${room.code}/full`)) as { progress: { result: { winner: string } } };
    const drawn = ids.indexOf(full.progress.result.winner);
    ledger.set(drawn, { gift: gifts[1], price: 1000, byDraw: true });

    await startLot('下一件');
    await sell(drawn === o3 ? o4 : o1, '+50', 50, gifts[2]);
    await startLot('下一件');
    await sell(drawn === o3 ? o1 : o3, '+100', 100, gifts[3]);

    await startLot('流標重拍');
    await closeNow(host, '提早流標');
    await toResults(host).click();
    await expect(host.getByRole('heading', { name: '拍賣結果' })).toBeVisible(WAIT);

    const giftLine = (w: { gift: number; byDraw: boolean }) => `拿到 ${w.gift} 號禮物${w.byDraw ? '同價抽籤' : ''}`;
    const by = (gift: number) => `（${room.names[seat(gift)]} 帶的）`;
    await expect(cards(host)).toHaveCount(4);
    // joining order
    expect(await cards(host).evaluateAll((els) => els.map((e) => e.getAttribute('data-testid'))))
      .toEqual(ids.map((id) => `result-${id}`));
    for (const [i, id] of ids.entries()) {
      const won = ledger.get(i);
      await expect(card(host, id)).toContainText(room.names[i]);
      if (won) {
        await expect(card(host, id)).toContainText(`${giftLine(won)}${by(won.gift)}`);
        await expect(card(host, id)).toContainText(`花了 ${won.price.toLocaleString('en-US')} 元`);
      } else {
        await expect(card(host, id)).toContainText('沒拿到禮物');
        await expect(card(host, id)).not.toContainText('花了');
      }
    }
    expect(ledger.has(o2)).toBe(false);
    await expect(host.getByText('沒拿到禮物', { exact: true })).toHaveCount(1);
    await expect(host.getByText('同價抽籤', { exact: true })).toHaveCount(1);
    await expect(host.getByTestId('unsold')).toHaveText(`沒拍出去：${g1} 號${by(g1)}`);
    await expect(host.getByText(/剩 /)).toHaveCount(0);
    await expect(host.getByRole('button', { name: /下一|看結果|開始/ })).toHaveCount(0);
    await expect(host.locator('nav button')).toHaveCount(1);
    await expect(backBtn(host)).toBeVisible();

    for (const [i, id] of ids.entries()) {
      const phone = page(i);
      await expect(phone.getByRole('heading', { name: /拍賣結束！/ })).toBeVisible(WAIT);
      const won = ledger.get(i);
      const left = (await adminDb(`rooms/${room.code}/private/${id}/money`)) as number;
      expect(left).toBe(1000 - (won?.price ?? 0));
      const money = left.toLocaleString('en-US');
      await expect(mine(phone)).toContainText(room.names[i]);
      await expect(mine(phone)).toContainText(won ? `你拿到 ${won.gift} 號禮物${by(won.gift)}` : '你沒拿到禮物');
      await expect(mine(phone)).toContainText(`花了 ${(won?.price ?? 0).toLocaleString('en-US')} 元`);
      await expect(mine(phone)).toContainText(`剩 ${money} 元`);
      await expect(phone.getByText(`💰 ${money}`, { exact: true })).toBeVisible();
      // own card first, then everyone else in joining order, with no money
      const rest = ids.map((_, j) => j).filter((j) => j !== i);
      await expect(others(phone)).toHaveCount(3);
      for (const [row, j] of rest.entries()) {
        const w = ledger.get(j);
        await expect(others(phone).nth(row)).toContainText(room.names[j]);
        await expect(others(phone).nth(row)).toContainText(w ? `拿到 ${w.gift} 號禮物${by(w.gift)}` : '沒拿到禮物');
        await expect(others(phone).nth(row)).not.toContainText(/花了|剩|元/);
        await expect(others(phone).nth(row).getByText('同價抽籤')).toHaveCount(w?.byDraw ? 1 : 0);
      }
      expect((await mine(phone).boundingBox())!.y).toBeLessThan((await others(phone).first().boundingBox())!.y);
      await expect(phone.getByTestId('unsold')).toHaveText(`沒拍出去：${g1} 號${by(g1)}`);
    }

    // short phones: the page scrolls, the own card and wallet do not need to
    const short = page(drawn);
    await short.setViewportSize({ width: 375, height: 548 });
    await inView(short, mine(short), 'own card');
    await inView(short, short.getByText('💰 0', { exact: true }), 'wallet');
    await expect(cue(short)).toBeVisible();
    await scrollToEnd(short);
    await expect(cue(short)).toBeHidden();
    await short.evaluate(() => window.scrollTo(0, 0));
    await expect(cue(short)).toBeVisible();
    // tall enough for everything: no cue
    await short.setViewportSize({ width: 390, height: 1400 });
    await expect(cue(short)).toBeHidden();

    // ‹ to the last lot, › 看結果 back
    await backBtn(host).click();
    await expect(host.getByTestId('sale-text')).toContainText(`${g1} 號禮物重拍還是沒人出價`, WAIT);
    await expect(short.getByTestId('sale-text')).toBeVisible(WAIT);
    await expect(short.getByText(/帶的/)).toHaveCount(0);
    await toResults(host).click();
    await expect(cards(host)).toHaveCount(4, WAIT);
    await expect(mine(short)).toBeVisible(WAIT);
  } finally {
    await room.close();
  }
});

// ── seeded rooms ──

const idOf = (i: number) => `player-${String(i + 1).padStart(2, '0')}`;
const DIGITS = '〇一二三四五六七八九';
// 8 full-width characters, the nickname limit: the widest a name gets
const nameOf = (i: number) => `八個字的暱稱${DIGITS[Math.floor((i + 1) / 10)]}${DIGITS[(i + 1) % 10]}`;

// A finished auction in room `code`: player i brought gift i+1; the first `winners` players each won the gift of
// the player `shift` places on, the first of them by draw.
function finished(code: string, count: number, winners: number): GameState {
  const state = createInitialState(code);
  const ids = Array.from({ length: count }, (_, i) => idOf(i));
  const won: Record<string, Win> = {};
  ids.slice(0, winners).forEach((id, i) => {
    won[id] = { giftNo: ((i + 1) % count) + 1, price: i === 1 ? 1950 : 1000 + i * 50, byDraw: i === 0 };
  });
  return {
    ...state,
    players: Object.fromEntries(ids.map((id, i) =>
      [id, { id, nickname: nameOf(i), avatar: `a${String(i + 1).padStart(2, '0')}`, order: i }])),
    nextOrder: count,
    settings: { amount: 2000 },
    giftNo: Object.fromEntries(ids.map((id, i) => [id, i + 1])),
    order: ids.map((_, i) => i + 1),
    progress: {
      ...state.progress,
      phase: 'results',
      banked: true,
      money: Object.fromEntries(ids.map((id) => [id, 2000 - (won[id]?.price ?? 0)])),
      won,
      queue: ids.map((_, i) => i + 1),
      pos: count - 1,
    },
  };
}

// A new room made by this host, then overwritten with a finished auction, as the database would hold it.
async function seededRoom(host: Page, count: number, winners: number): Promise<{ code: string; state: GameState }> {
  await host.setViewportSize({ width: 1280, height: 720 });
  await host.goto('');
  await host.getByRole('button', { name: '建立房間' }).click();
  const code = ((await host.getByTestId('room-code').textContent()) ?? '').trim();
  const state = finished(code, count, winners);
  const { history: _history, ...full } = state;
  await adminDb(`rooms/${code}/full`, { method: 'PUT', body: full });
  await adminDb(`rooms/${code}/public`, { method: 'PUT', body: toPublic(state) });
  for (const id of Object.keys(state.players)) {
    await adminDb(`rooms/${code}/private/${id}`, { method: 'PUT', body: toPrivate(state, id) });
  }
  await host.reload();
  await expect(host.getByRole('heading', { name: '拍賣結果' })).toBeVisible(WAIT);
  return { code, state };
}

type Box = { x: number; y: number; width: number; height: number };
const overlap = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

for (const { count, winners, columns, name } of [
  { count: 16, winners: 14, columns: 4, name: '16 players, two unsold' },
  { count: 20, winners: 18, columns: 5, name: '20 players, two unsold' },
  { count: 20, winners: 17, columns: 5, name: '20 players, three unsold' },
  { count: 20, winners: 0, columns: 5, name: '20 players, nothing sold' },
]) {
  test(`the host fits ${name} without scrolling`, async ({ page: host }) => {
    await seededRoom(host, count, winners);
    await host.evaluate(() => document.fonts.ready);
    await expect(cards(host)).toHaveCount(count);
    await expect(host.getByText('沒拿到禮物', { exact: true })).toHaveCount(count - winners);
    await expect(host.getByText('同價抽籤', { exact: true })).toHaveCount(winners > 0 ? 1 : 0);
    const unsold = host.getByTestId('unsold');
    for (let i = winners; i < count; i++) {
      const gift = winners === 0 ? i + 1 : ((i + 1) % count) + 1;
      await expect(unsold.filter({ hasText: `${gift} 號（${nameOf(gift - 1)} 帶的）` })).toHaveCount(1);
    }

    const stage = (await host.locator('main').boundingBox())!;
    await host.screenshot({ path: `test-results/results/host-${count}-${winners}.png` });
    const parts: [string, Locator][] = [
      ['back', backBtn(host)],
      ['toolbar', host.getByRole('group', { name: '主持人工具' })],
      ['title', host.getByRole('heading', { name: '拍賣結果' })],
    ];
    (await cards(host).all()).forEach((c, i) => parts.push([`card ${i + 1}`, c]));
    (await unsold.all()).forEach((u, i) => parts.push([`unsold ${i + 1}`, u]));
    const boxes: [string, Box][] = [];
    for (const [what, loc] of parts) boxes.push([what, (await loc.boundingBox())!]);
    for (const [what, b] of boxes) {
      expect(b.x, `${what} inside the stage`).toBeGreaterThanOrEqual(stage.x);
      expect(b.y, `${what} inside the stage`).toBeGreaterThanOrEqual(stage.y);
      expect(b.x + b.width, `${what} inside the stage`).toBeLessThanOrEqual(stage.x + stage.width + 0.5);
      expect(b.y + b.height, `${what} inside the stage`).toBeLessThanOrEqual(stage.y + stage.height + 0.5);
    }
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        expect(overlap(boxes[i][1], boxes[j][1]), `${boxes[i][0]} overlaps ${boxes[j][0]}`).toBe(false);
      }
    }
    // nothing spills out of its card
    const spilled = await cards(host).evaluateAll((els) => els.flatMap((el, i) => {
      const r = el.getBoundingClientRect();
      const out = [...el.querySelectorAll('*')].some((child) => {
        const c = child.getBoundingClientRect();
        return c.top < r.top || c.bottom > r.bottom || c.left < r.left || c.right > r.right;
      });
      return out ? [i + 1] : [];
    }));
    expect(spilled, 'cards whose content spills out').toEqual([]);
    const lefts = await cards(host).evaluateAll((els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().left))).size);
    expect(lefts).toBe(columns);
    // the cards do nothing
    await expect(cards(host).getByRole('button')).toHaveCount(0);
    await expect(host.locator('nav button')).toHaveCount(1);
  });
}

test('with the connection down, the notice covers nothing on the results', async ({ page: host }) => {
  const cutHost = await connectionSwitch(host);
  await seededRoom(host, 16, 14);
  await host.evaluate(() => document.fonts.ready);
  await cutHost(true);
  const notice = host.getByText('連線中斷，重新連線中…');
  await expect(notice).toBeVisible(WAIT);
  const pill = (await notice.boundingBox())!;
  const parts = [...(await cards(host).all()), host.getByRole('group', { name: '主持人工具' }),
    host.getByRole('heading', { name: '拍賣結果' }), host.getByText('誰帶了哪件禮物，現在揭曉！')];
  for (const [i, part] of parts.entries()) {
    expect(overlap(pill, (await part.boundingBox())!), `part ${i + 1}`).toBe(false);
  }
  await cutHost(false);
});

test('a phone among 16 long names: own card and wallet in view, the cue until the bottom', async ({ browser, page: host }) => {
  const { code, state } = await seededRoom(host, 16, 14);
  const { context, page } = await newPhone(browser);
  try {
    // this phone is player 1, who won by draw the gift player 2 brought
    await context.addInitScript(
      (saved) => localStorage.setItem('gift-auction:player', saved),
      JSON.stringify({ room: code, playerId: idOf(0) }),
    );
    // resumed=1: the home page brought the phone back, and the welcome strip is on the page
    for (const resumed of ['', '&resumed=1']) {
      for (const size of [{ width: 375, height: 548 }, { width: 390, height: 664 }]) {
        await page.setViewportSize(size);
        await page.goto(`?room=${code}${resumed}`);
        await expect(mine(page)).toContainText(`你拿到 2 號禮物（${nameOf(1)} 帶的）`, WAIT);
        await expect(mine(page)).toContainText('花了 1,000 元');
        await expect(mine(page)).toContainText(`剩 ${state.progress.money[idOf(0)].toLocaleString('en-US')} 元`);
        await page.evaluate(() => document.fonts.ready);
        await expect(page.getByRole('region', { name: '歡迎回來' })).toHaveCount(resumed ? 1 : 0);
        const lines = await linesOf(mine(page), nameOf(1));
        if (!resumed) console.log(`results ${test.info().project.name} ${size.width}: owner's name on ${lines} line(s)`);
        expect(lines, `lines the owner's name is on at ${size.width}`).toBe(1);
        await inView(page, mine(page), `own card ${size.height}${resumed}`);
        await inView(page, page.getByText('💰 1,000', { exact: true }), `wallet ${size.height}`);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        await expect(others(page)).toHaveCount(15);
        await expect(page.getByTestId('unsold')).toHaveCount(2);
        await expect(cue(page)).toBeVisible();
        await page.screenshot({ path: `test-results/results/phone-${size.height}${resumed}.png` });
        await scrollToEnd(page);
        await expect(cue(page)).toBeHidden();
        await page.screenshot({ path: `test-results/results/phone-${size.height}${resumed}-end.png` });
        await page.evaluate(() => window.scrollTo(0, 0));
      }
    }
  } finally {
    await context.close();
  }
});

// The results page is long and people scroll it: news on the same screen must not take them back to the top.
test('a change of data on the results page keeps the scroll position', async ({ browser, page: host }) => {
  const { code } = await seededRoom(host, 16, 14);
  const { context, page } = await newPhone(browser);
  try {
    await context.addInitScript(
      (saved) => localStorage.setItem('gift-auction:player', saved),
      JSON.stringify({ room: code, playerId: idOf(0) }),
    );
    await page.goto(`?room=${code}`);
    await expect(others(page)).toHaveCount(15, WAIT);
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => window.scrollTo(0, 300));
    expect(await page.evaluate(() => window.scrollY)).toBe(300);
    await adminDb(`rooms/${code}/private/${idOf(0)}/money`, { method: 'PUT', body: 123 });
    await expect(page.getByText('💰 123', { exact: true })).toBeAttached(WAIT);
    expect(await page.evaluate(() => window.scrollY)).toBe(300);
  } finally {
    await context.close();
  }
});
