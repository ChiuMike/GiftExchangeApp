import { expect, test, type Browser, type Page } from '@playwright/test';
import type { AvatarId } from '../src/game/types';
import { joinAs, newPhone, playerIdOf, startGame } from './helpers';

const WAIT = { timeout: 15_000 };
type Phone = Awaited<ReturnType<typeof newPhone>>;

async function createRoom(host: Page): Promise<string> {
  await host.goto('');
  await host.getByRole('button', { name: '建立房間' }).click();
  return ((await host.getByTestId('room-code').textContent()) ?? '').trim();
}

async function joinPhone(browser: Browser, code: string, nickname: string, n: number): Promise<Phone> {
  const phone = await newPhone(browser);
  await joinAs(phone.page, code, nickname, `a${String(n).padStart(2, '0')}` as AvatarId);
  return phone;
}

async function joinFour(browser: Browser, host: Page, code: string): Promise<Phone[]> {
  const phones: Phone[] = [];
  for (const [i, name] of ['阿明', '小美', '大雄', '靜香'].entries()) phones.push(await joinPhone(browser, code, name, i + 1));
  await expect(host.getByTestId('joined-count')).toHaveText('已加入 4 人', WAIT);
  return phones;
}

const closeAll = (phones: Phone[]) => Promise.all(phones.map((p) => p.context.close()));
const gotoStep = (host: Page, label: string | RegExp) => host.getByRole('button', { name: label });

test('from the lobby to the first gift', async ({ browser, page: host }) => {
  const code = await createRoom(host);
  const phones: Phone[] = [];
  try {
    phones.push(...(await joinFour(browser, host, code)));
    await startGame(host);

    // numbers: the host shows the count only, each phone its own number, 1..4 without a repeat
    await expect(host.getByText('共 4 件禮物')).toBeVisible(WAIT);
    await expect(host.getByText('看自己的手機，把號碼寫在便利貼上！')).toBeVisible();
    await expect(host.getByText(/號禮物/)).toHaveCount(0); // nothing on the host says who brought what
    const numbers: number[] = [];
    for (const p of phones) {
      const mine = p.page.getByTestId('my-gift-no');
      await expect(mine).toBeVisible(WAIT);
      await expect(p.page.getByText('你的禮物是')).toBeVisible();
      await expect(p.page.getByText('誰帶幾號只有自己知道')).toBeVisible();
      numbers.push(Number(await mine.textContent()));
    }
    expect([...numbers].sort()).toEqual([1, 2, 3, 4]);

    // auction start: every phone shows its money
    await gotoStep(host, /拍賣開始/).click();
    await expect(host.getByText('拍賣會開始，各位準備好了嗎？')).toBeVisible(WAIT);
    for (const p of phones) {
      await expect(p.page.getByTestId('screen-auctionStart')).toBeVisible(WAIT);
      await expect(p.page.getByText('準備好血拚了嗎？')).toBeVisible();
      await expect(p.page.getByTestId('my-money')).toHaveText('1,000');
    }

    // the first gift: the host and every phone show the same lot and the same gift number
    await gotoStep(host, /抽第一件/).click();
    await expect(host.getByTestId('lot-label')).toHaveText('第 1 件／共 4 件', WAIT);
    const giftNo = (await host.getByTestId('gift-title').getAttribute('data-gift-no')) ?? '';
    expect(Number(giftNo)).toBeGreaterThanOrEqual(1);
    expect(Number(giftNo)).toBeLessThanOrEqual(4);
    for (const p of phones) {
      await expect(p.page.getByTestId('lot-label')).toHaveText('第 1 件／共 4 件', WAIT);
      await expect(p.page.getByTestId('gift-title')).toHaveAttribute('data-gift-no', giftNo);
    }

    // ‹ goes back to the auction start; › draws the same first gift again
    await expect(gotoStep(host, /回到拍賣開始/)).toBeVisible();
    await gotoStep(host, /回到拍賣開始/).click();
    await expect(host.getByText('拍賣會開始，各位準備好了嗎？')).toBeVisible(WAIT);
    for (const p of phones) await expect(p.page.getByTestId('screen-auctionStart')).toBeVisible(WAIT);
    await gotoStep(host, /抽第一件/).click();
    await expect(host.getByTestId('lot-label')).toHaveText('第 1 件／共 4 件', WAIT);
    await expect(host.getByTestId('gift-title')).toHaveAttribute('data-gift-no', giftNo);
    for (const p of phones) await expect(p.page.getByTestId('gift-title')).toHaveAttribute('data-gift-no', giftNo, WAIT);
  } finally {
    await closeAll(phones);
  }
});

test('a late phone cannot join a started game, and can once the host is back in the lobby', async ({ browser, page: host }) => {
  const code = await createRoom(host);
  const phones: Phone[] = [];
  try {
    phones.push(...(await joinFour(browser, host, code)));
    await startGame(host);
    const late = await newPhone(browser);
    phones.push(late);
    await late.page.goto(`?room=${code}`);
    await expect(late.page.getByText('遊戲已經開始了，等下一場吧')).toBeVisible(WAIT);

    await gotoStep(host, /回到大廳/).click();
    await expect(host.getByTestId('joined-count')).toBeVisible(WAIT);
    await late.page.getByRole('button', { name: '頭像 a05' }).click();
    await late.page.getByLabel('暱稱').fill('阿德');
    await late.page.getByRole('button', { name: '加入', exact: true }).click();
    await expect(late.page.getByTestId('screen-waiting')).toBeVisible(WAIT);
    await expect(host.getByTestId('joined-count')).toHaveText('已加入 5 人', WAIT);
  } finally {
    await closeAll(phones);
  }
});

test('a phone that closes at the numbers screen is marked 離線 on the roster', async ({ browser, page: host }) => {
  const code = await createRoom(host);
  const phones: Phone[] = [];
  try {
    phones.push(...(await joinFour(browser, host, code)));
    await startGame(host);
    const gone = phones[3];
    const goneId = await playerIdOf(gone.page);
    const row = host.getByTestId(`roster-${goneId}`);
    await expect(row).toHaveAttribute('data-offline', 'false', WAIT);
    await expect(row.getByText('離線')).toHaveCount(0);
    await gone.context.close();
    await expect(row).toHaveAttribute('data-offline', 'true', WAIT);
    await expect(row.getByText('離線')).toBeVisible();
    await expect(host.getByText('離線', { exact: true })).toHaveCount(1);
  } finally {
    await closeAll(phones);
  }
});

// The roster is two columns of 10 rows at 17–20 players; nothing may leave the 1280×720 stage or
// overlap ‹ ›, on the numbers screen as on the two after it.
test('20 players: the numbers, auction start and gift-up screens fit the stage', async ({ browser, page: host }) => {
  test.setTimeout(300_000);
  await host.setViewportSize({ width: 1280, height: 720 });
  const code = await createRoom(host);
  const phones: Phone[] = [];
  try {
    for (let n = 1; n <= 20; n++) phones.push(await joinPhone(browser, code, n === 20 ? '十個字的暱稱一二三四' : `玩家${n}`, n));
    await expect(host.getByTestId('joined-count')).toHaveText('已加入 20 人', { timeout: 30_000 });
    await startGame(host);

    const box = async (loc: ReturnType<Page['locator']>) => {
      const b = await loc.boundingBox();
      expect(b).not.toBeNull();
      return b!;
    };
    type Box = Awaited<ReturnType<typeof box>>;
    const overlap = (a: Box, b: Box) =>
      a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
    const fits = async (screen: string, extra: Record<string, ReturnType<Page['locator']>>) => {
      const stage = await box(host.locator('main'));
      const boxes: Record<string, Box> = {
        lastRow: await box(host.locator('[data-testid^="roster-"]').last()),
        back: await box(host.getByRole('button', { name: /上一步/ })),
        next: await box(host.locator('nav button').last()),
        toolbar: await box(host.getByRole('group', { name: '主持人工具' })),
      };
      for (const [name, loc] of Object.entries(extra)) boxes[name] = await box(loc);
      const names = Object.keys(boxes);
      for (const name of names) {
        const b = boxes[name];
        expect(b.x, `${screen}: ${name} inside the stage`).toBeGreaterThanOrEqual(stage.x);
        expect(b.y, `${screen}: ${name} inside the stage`).toBeGreaterThanOrEqual(stage.y);
        expect(b.x + b.width, `${screen}: ${name} inside the stage`).toBeLessThanOrEqual(stage.x + stage.width + 0.5);
        expect(b.y + b.height, `${screen}: ${name} inside the stage`).toBeLessThanOrEqual(stage.y + stage.height + 0.5);
      }
      for (let i = 0; i < names.length; i++) {
        for (let j = i + 1; j < names.length; j++) {
          expect(overlap(boxes[names[i]], boxes[names[j]]), `${screen}: ${names[i]} overlaps ${names[j]}`).toBe(false);
        }
      }
    };

    await expect(host.getByText('共 20 件禮物')).toBeVisible(WAIT);
    await fits('numbers', { title: host.getByRole('heading'), steps: host.getByTestId('numbers-steps') });
    // the roster has two columns of 10: the first row of the second column starts at row 11
    const rows = host.locator('[data-testid^="roster-"]');
    await expect(rows).toHaveCount(20);
    expect((await box(rows.nth(1))).x).toBeGreaterThan((await box(rows.nth(0))).x);
    expect((await box(rows.nth(2))).y).toBeGreaterThan((await box(rows.nth(0))).y);

    await gotoStep(host, /拍賣開始/).click();
    await expect(host.getByText('拍賣會開始，各位準備好了嗎？')).toBeVisible(WAIT);
    await fits('auction start', { card: host.getByTestId('start-card') });
    await gotoStep(host, /抽第一件/).click();
    await expect(host.getByTestId('lot-label')).toHaveText('第 1 件／共 20 件', WAIT);
    await fits('gift up', { lot: host.getByTestId('lot-label'), title: host.getByTestId('gift-title'), board: host.getByTestId('ready-board') });
  } finally {
    await closeAll(phones);
  }
});
