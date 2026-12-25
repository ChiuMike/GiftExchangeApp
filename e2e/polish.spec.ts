import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { fillJoin, joinAs, newPhone, playerIdOf, startGame } from './helpers';

// The eight UI touches the user adopted on 2026-12-21 (spec §11, additions after Phase 1).

const WAIT = { timeout: 30_000 };

async function createRoom(host: Page): Promise<string> {
  await host.goto('');
  await host.getByRole('button', { name: '建立房間' }).click();
  const code = host.getByTestId('room-code');
  await expect(code).toHaveText(/^[A-Z0-9]{4}$/, WAIT);
  return (await code.textContent())!.trim();
}

const contexts: BrowserContext[] = [];
test.afterEach(async () => {
  for (const c of contexts.splice(0)) await c.close().catch(() => {});
});

test('the join page points a returning player to the claim list', async ({ browser, page: host }) => {
  const code = await createRoom(host);
  const a = await newPhone(browser);
  contexts.push(a.context);
  await joinAs(a.page, code, '小明', 'a01');

  // nobody offline: no pointer
  const c = await newPhone(browser);
  contexts.push(c.context);
  await c.page.goto(`?room=${code}`);
  await expect(c.page.getByTestId('screen-join')).toBeVisible();
  await expect(c.page.getByRole('button', { name: '之前加入過？點這裡找回自己' })).toBeHidden();

  // 小明 drops offline: the open join page grows the pointer
  const aId = await playerIdOf(a.page);
  await a.context.close();
  await expect(host.getByTestId(`player-${aId}`)).toHaveAttribute('data-offline', 'true', WAIT);
  await expect(c.page.getByRole('button', { name: '之前加入過？點這裡找回自己' })).toBeVisible(WAIT);

  // a small phone: the claim list starts below the fold; the pointer brings it into view
  const b = await newPhone(browser);
  contexts.push(b.context);
  await b.page.setViewportSize({ width: 375, height: 667 });
  await b.page.goto(`?room=${code}`);
  const pointer = b.page.getByRole('button', { name: '之前加入過？點這裡找回自己' });
  await expect(pointer).toBeVisible(WAIT);
  const claim = b.page.getByRole('button', { name: '我是 小明' });
  await expect(claim).not.toBeInViewport({ ratio: 1 });
  await pointer.click();
  await expect(claim).toBeInViewport({ ratio: 1 });
  await expect(b.page.getByText('已經加入過？點你的名字回到房間')).toBeFocused();
});

test('a disabled 加入 says what is missing', async ({ browser, page: host }) => {
  const code = await createRoom(host);
  const b = await newPhone(browser);
  contexts.push(b.context);
  await b.page.goto(`?room=${code}`);
  const join = b.page.getByRole('button', { name: '加入', exact: true });
  const hint = async (text: string) => {
    await expect(b.page.getByText(text, { exact: true })).toBeVisible();
    const id = await join.getAttribute('aria-describedby');
    expect(id).not.toBeNull();
    await expect(b.page.locator(`[id="${id}"]`)).toHaveText(text);
  };

  await expect(join).toBeDisabled();
  await hint('先選頭像，再取暱稱');
  await b.page.getByRole('button', { name: '頭像 a05' }).click();
  await hint('再取個暱稱就能加入');

  // another phone takes a05 first: the hint asks for an avatar again, not just a nickname
  const d = await newPhone(browser);
  contexts.push(d.context);
  await joinAs(d.page, code, '搶先', 'a05');
  await hint('先選頭像，再取暱稱');

  await b.page.getByRole('button', { name: '頭像 a06' }).click();
  await b.page.getByLabel('暱稱').fill('小華');
  await expect(join).toBeEnabled();
  await expect(b.page.getByText(/^(先選頭像|再取個暱稱|再選一個頭像)/)).toHaveCount(0);
  expect(await join.getAttribute('aria-describedby')).toBeNull();

  // a name first
  const e = await newPhone(browser);
  contexts.push(e.context);
  await e.page.goto(`?room=${code}`);
  await e.page.getByLabel('暱稱').fill('小美');
  await expect(e.page.getByText('再選一個頭像就能加入', { exact: true })).toBeVisible();

  // a taken name typed first: the bubble says so at once, rather than a hint promising a join
  const f = await newPhone(browser);
  contexts.push(f.context);
  await f.page.goto(`?room=${code}`);
  await f.page.getByLabel('暱稱').fill('搶先');
  await expect(f.page.getByRole('alert')).toHaveText(/這個暱稱有人用了/);
  await expect(f.page.getByText(/^(先選頭像|再取個暱稱|再選一個頭像)/)).toHaveCount(0);

  // the error bubble and the hint never show together
  await fillJoin(e.page, '搶先', 'a07');
  await expect(e.page.getByRole('alert')).toHaveText(/這個暱稱有人用了/);
  await expect(e.page.getByText(/^(先選頭像|再取個暱稱|再選一個頭像)/)).toHaveCount(0);
});

test('the welcome-back banner says what 不是我 does', async ({ browser, page: host }) => {
  const code = await createRoom(host);
  const a = await newPhone(browser);
  contexts.push(a.context);
  await joinAs(a.page, code, '小明', 'a01');
  await a.page.goto(''); // the home page brings the phone back (resumed=1)
  const banner = a.page.getByRole('region', { name: '歡迎回來' });
  await expect(banner).toBeVisible(WAIT);
  await expect(banner).toContainText('如果你不是 小明，按「不是我／離開房間」回到加入頁。小明 會留在房間裡，之後可以再找回來。');
  await expect(banner.getByRole('button', { name: '不是我／離開房間' }))
    .toHaveAccessibleDescription('如果你不是 小明，按「不是我／離開房間」回到加入頁。小明 會留在房間裡，之後可以再找回來。');
});

test('改在這裡控制 says what happens to the other window', async ({ browser, page: host }) => {
  await createRoom(host);
  await host.getByRole('button', { name: '設定' }).click();
  const url = (await host.getByTestId('takeover-url').getAttribute('data-url'))!;
  await host.keyboard.press('Escape');
  const other = await browser.newContext();
  contexts.push(other);
  await (await other.newPage()).goto(url);
  await expect(host.getByText('主畫面已經在其他視窗開啟')).toBeVisible(WAIT);
  await expect(host.getByText('按下後由這個視窗控制，另一個視窗會停止控制。')).toBeVisible();
});

test('a successful copy says so, and a later failure takes it back', async ({ page: host, browserName }) => {
  test.skip(browserName !== 'chromium', 'clipboard permissions are granted only on chrome');
  await host.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await createRoom(host);
  await host.getByRole('button', { name: '設定' }).click();
  const url = await host.getByTestId('takeover-url').getAttribute('data-url');
  await host.getByRole('button', { name: '複製' }).click();
  const done = host.getByRole('status');
  await expect(done).toContainText('已複製。在另一台電腦的瀏覽器貼上，就能在那裡接手主畫面。');
  expect(await host.evaluate(() => navigator.clipboard.readText())).toBe(url);

  await host.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('refused'));
  });
  await host.getByRole('button', { name: '複製' }).click();
  await expect(host.getByRole('alert')).toHaveText(/請手動複製/);
  await expect(done).toBeHidden();
});

test('a copy that works after a failed one masks the URL again, announced in the same status line', async ({ page: host }) => {
  await createRoom(host);
  await host.getByRole('button', { name: '設定' }).click();
  const status = host.getByRole('dialog').getByRole('status');
  await expect(status).toHaveText(''); // there before any copy, so a screen reader hears the change
  await status.evaluate((el) => el.setAttribute('data-seen', ''));
  const urlBox = host.getByTestId('takeover-url');
  const clipboard = (works: boolean) => host.evaluate((ok) => {
    navigator.clipboard.writeText = () => (ok ? Promise.resolve() : Promise.reject(new Error('refused')));
  }, works);

  await clipboard(false);
  await host.getByRole('button', { name: '複製' }).click();
  await expect(host.getByRole('alert')).toHaveText(/請手動複製/);
  await expect(urlBox).not.toHaveText(/••••/);

  await clipboard(true);
  await host.getByRole('button', { name: '複製' }).click();
  await expect(status).toContainText('已複製。');
  await expect(status).toHaveAttribute('data-seen', '');
  await expect(urlBox).toHaveText(/hostKey=••••$/);
  await expect(host.getByRole('alert')).toHaveCount(0);
});

test('on a 375-wide phone the join error does not end on a lone character', async ({ browser, page: host }) => {
  const code = await createRoom(host);
  const a = await newPhone(browser);
  contexts.push(a.context);
  await joinAs(a.page, code, '小明', 'a01');
  const b = await newPhone(browser);
  contexts.push(b.context);
  await b.page.setViewportSize({ width: 375, height: 667 });
  await b.page.goto(`?room=${code}`);
  await fillJoin(b.page, '小明', 'a02');
  const alert = b.page.getByRole('alert');
  await expect(alert).toHaveText(/這個暱稱有人用了，換一個吧/);
  const lastLine = await alert.evaluate(async (el) => {
    await document.fonts.ready;
    const text = el.lastChild!; // the sentence, after the 「!」 mark
    const tops = Array.from({ length: text.textContent!.length }, (_, i) => {
      const range = document.createRange();
      range.setStart(text, i);
      range.setEnd(text, i + 1);
      return Math.round(range.getBoundingClientRect().top);
    });
    return tops.filter((top) => top === tops[tops.length - 1]).length;
  });
  expect(lastLine).toBeGreaterThan(1);
});

test('the numbers page does not scroll on a 375×548 phone', async ({ browser, page: host }) => {
  const code = await createRoom(host);
  const phones: Page[] = [];
  for (const [i, name] of ['阿明', '小美', '大雄'].entries()) {
    const p = await newPhone(browser);
    contexts.push(p.context);
    phones.push(p.page);
    await joinAs(p.page, code, name, `a0${i + 1}`);
  }
  await startGame(host);
  await expect(phones[0].getByTestId('screen-numbers')).toBeVisible(WAIT);
  await phones[0].setViewportSize({ width: 375, height: 548 });
  await phones[0].evaluate(() => document.fonts.ready);
  expect(await phones[0].evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
});

test('the lobby counts offline players', async ({ browser, page: host }) => {
  const code = await createRoom(host);
  const a = await newPhone(browser);
  const b = await newPhone(browser);
  contexts.push(a.context, b.context);
  await joinAs(a.page, code, '小明', 'a01');
  await joinAs(b.page, code, '小華', 'a02');
  await expect(host.getByTestId('joined-count')).toHaveText('已加入 2 人', WAIT);
  await expect(host.getByText(/人離線/)).toHaveCount(0);
  await a.context.close();
  await expect(host.getByText('1 人離線', { exact: true })).toBeVisible(WAIT);
  await expect(host.getByTestId('joined-count')).toHaveText('已加入 2 人');
});

test('20 players fit the lobby', async ({ browser, page: host }) => {
  test.setTimeout(240_000);
  const code = await createRoom(host);
  const phones: BrowserContext[] = [];
  for (let i = 1; i <= 20; i++) {
    const p = await newPhone(browser);
    phones.push(p.context);
    contexts.push(p.context);
    const n = String(i).padStart(2, '0');
    await joinAs(p.page, code, i === 3 ? '十個字的長暱稱名字啊' : `玩家${n}`, `a${n}`);
  }
  await expect(host.getByTestId('joined-count')).toHaveText('已加入 20 人', WAIT);
  await phones[1].close();
  await phones[4].close();
  await expect(host.locator('[data-offline="true"]')).toHaveCount(2, WAIT);
  const offlineCount = host.getByText('2 人離線', { exact: true });
  await expect(offlineCount).toBeVisible(WAIT);

  const box = async (l: ReturnType<Page['locator']>) => (await l.boundingBox())!;
  // the 10-character name is on an online card, and all of its text is inside that card
  const longCard = host.locator('[data-testid^="player-"]').filter({ hasText: '十個字的長暱稱名字啊' });
  await expect(longCard).toHaveAttribute('data-offline', 'false');
  const spill = await longCard.evaluate((el) => {
    const card = el.getBoundingClientRect();
    const name = [...el.querySelectorAll('*')].find((c) => c.textContent === '十個字的長暱稱名字啊')!;
    const range = document.createRange();
    range.selectNodeContents(name);
    const text = range.getBoundingClientRect();
    return Math.max(card.left - text.left, card.top - text.top, text.right - card.right, text.bottom - card.bottom);
  });
  expect(spill).toBeLessThanOrEqual(0);
  const stage = await box(host.locator('main'));
  const cards = await Promise.all((await host.locator('[data-testid^="player-"]').all()).map(box));
  expect(cards).toHaveLength(20);
  for (const c of cards) {
    expect(c.x).toBeGreaterThanOrEqual(stage.x);
    expect(c.y).toBeGreaterThanOrEqual(stage.y);
    expect(c.x + c.width).toBeLessThanOrEqual(stage.x + stage.width);
    expect(c.y + c.height).toBeLessThanOrEqual(stage.y + stage.height);
  }
  for (let i = 0; i < cards.length; i++) {
    for (let j = i + 1; j < cards.length; j++) {
      const [p, q] = [cards[i], cards[j]];
      const apart = p.x + p.width <= q.x || q.x + q.width <= p.x || p.y + p.height <= q.y || q.y + q.height <= p.y;
      expect(apart, `cards ${i} and ${j} overlap`).toBe(true);
    }
  }
  const tools = await box(host.getByRole('group', { name: '主持人工具' }));
  const count = await box(offlineCount);
  expect(count.x + count.width).toBeLessThan(tools.x);
  const next = await box(host.getByRole('button', { name: /開始遊戲/ }));
  expect(Math.max(...cards.map((c) => c.y + c.height))).toBeLessThan(next.y);

  // the room card: the code-and-QR block centred above the settings button; the settings row has a dashed divider (lobby-host.html, phase 2)
  const room = await host.evaluate(() => {
    const main = document.querySelector('[data-testid="room-main"]');
    if (!main) return null;
    const card = main.parentElement!;
    const settings = main.nextElementSibling!;
    const m = main.getBoundingClientRect();
    const c = card.getBoundingClientRect();
    const cs = getComputedStyle(card);
    return {
      above: m.top - (c.top + parseFloat(cs.borderTopWidth) + parseFloat(cs.paddingTop)),
      below: settings.getBoundingClientRect().top - m.bottom,
      divider: getComputedStyle(settings).borderTopStyle,
    };
  });
  expect(room).not.toBeNull();
  expect(Math.abs(room!.above - room!.below)).toBeLessThanOrEqual(2);
  expect(room!.divider).toBe('dashed');
});

test('the join form does not move when someone else drops offline or comes back', async ({ browser, page: host }) => {
  const code = await createRoom(host);
  const a = await newPhone(browser);
  contexts.push(a.context);
  await joinAs(a.page, code, '小明', 'a01');
  const aState = test.info().outputPath('a-state.json');
  await a.context.storageState({ path: aState });
  const pointerOf = (p: Page) => p.getByRole('button', { name: '之前加入過？點這裡找回自己' });
  // the form's top, not a just-pressed avatar's: a press shrinks the avatar for a moment
  const topOf = async (p: Page) => (await p.getByRole('form', { name: '加入房間' }).boundingBox())!.y;

  // B starts on the form while nobody is offline; then 小明's phone locks
  const b = await newPhone(browser);
  contexts.push(b.context);
  await b.page.goto(`?room=${code}`);
  await b.page.getByRole('button', { name: '頭像 a05' }).click();
  const bTop = await topOf(b.page);
  await a.context.close();
  await expect(b.page.getByRole('button', { name: '我是 小明' })).toBeVisible(WAIT);
  await expect(pointerOf(b.page)).toBeHidden();
  expect(await topOf(b.page)).toBe(bTop);

  // C opens with 小明 offline (the pointer shows), starts on the form; then 小明 comes back
  const c = await newPhone(browser);
  contexts.push(c.context);
  await c.page.goto(`?room=${code}`);
  await expect(pointerOf(c.page)).toBeVisible(WAIT);
  await c.page.getByLabel('暱稱').fill('小華');
  const cTop = await topOf(c.page);
  const back = await newPhone(browser, aState);
  contexts.push(back.context);
  await back.page.goto(`?room=${code}`);
  await expect(back.page.getByTestId('screen-waiting')).toBeVisible(WAIT);
  await expect(c.page.getByRole('button', { name: '我是 小明' })).toBeHidden(WAIT);
  await expect(pointerOf(c.page)).toBeHidden(); // never pointing at an empty list
  expect(await topOf(c.page)).toBe(cTop);
});
