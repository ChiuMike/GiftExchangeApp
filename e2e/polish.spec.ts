import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { fillJoin, joinAs, newPhone, playerIdOf } from './helpers';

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
  await expect(banner).toContainText('如果你不是小明，按「不是我／離開房間」回到加入頁。小明會留在房間裡，之後可以再找回來。');
});
