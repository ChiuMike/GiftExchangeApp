/// <reference lib="dom" /> // page.evaluate() callbacks run in the browser
import { expect, test, type Locator, type Page } from '@playwright/test';
import { newPhone, pressRecords, recordPresses } from './helpers';

// Button press feedback (style guide §3 「按下和滑過」): pressed buttons sink by their shadow,
// hovered ones lift 2px, a quick tap still shows the press, disabled buttons never move.

const WAIT = { timeout: 10_000 };

// The button's own transform (translate y and scale) and the y offset of its first box-shadow.
const look = (l: Locator) =>
  l.evaluate((e) => {
    const s = getComputedStyle(e);
    const m = new DOMMatrixReadOnly(s.transform === 'none' ? undefined : s.transform);
    const shadow = /(-?[\d.]+)px (-?[\d.]+)px/.exec(s.boxShadow);
    return {
      y: Math.round(m.m42 * 100) / 100,
      scale: Math.round(m.m11 * 100) / 100,
      shadowY: shadow ? Number(shadow[2]) : 0,
      shadow: s.boxShadow,
    };
  });

async function createRoom(host: Page): Promise<string> {
  await host.goto('');
  await host.getByRole('button', { name: '建立房間' }).click();
  const code = host.getByTestId('room-code');
  await expect(code).toHaveText(/^[A-Z0-9]{4}$/, WAIT);
  return (await code.textContent())!.trim();
}

test('host home: hover lifts, press sinks by the shadow, a drag-off release does not click', async ({ page }) => {
  await page.goto('');
  const create = page.getByRole('button', { name: '建立房間' });
  await expect.poll(() => look(create), WAIT).toMatchObject({ y: 0, shadowY: 8 });

  await create.hover();
  await expect.poll(() => look(create), WAIT).toMatchObject({ y: -2, shadowY: 10 });

  await page.mouse.down();
  await expect.poll(() => look(create), WAIT).toMatchObject({ y: 8, shadowY: 0 });

  await page.mouse.move(5, 5);
  await page.mouse.up();
  await expect.poll(() => look(create), WAIT).toMatchObject({ y: 0, shadowY: 8 });
  expect(new URL(page.url()).search).toBe('');
});

test('host lobby: a disabled › does not move', async ({ page }) => {
  await createRoom(page);
  const next = page.getByRole('button', { name: /開始遊戲/ });
  await expect(next).toBeDisabled();
  const box = (await next.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(200);
  expect((await look(next)).y).toBe(0);
  await page.mouse.down();
  await page.waitForTimeout(200);
  expect((await look(next)).y).toBe(0);
  await page.mouse.up();
});

test('phone: a quick tap shows the press for at least 100 ms, and there is no hover', async ({ browser }) => {
  const phone = await newPhone(browser);
  try {
    await phone.page.goto('');
    await recordPresses(phone.page);
    await phone.page.getByRole('button', { name: '加入', exact: true }).tap();
    await expect
      .poll(async () => (await pressRecords(phone.page)).find((r) => r.name === '加入' && r.off !== undefined), WAIT)
      .toBeTruthy();
    const rec = (await pressRecords(phone.page)).find((r) => r.name === '加入')!;
    expect(rec.off! - rec.on).toBeGreaterThanOrEqual(95);
    if (test.info().project.name === 'chrome') {
      expect(await phone.page.evaluate(() => matchMedia('(hover: hover)').matches)).toBe(false);
    }
  } finally {
    await phone.context.close();
  }
});

test('phone join: a pressed avatar shrinks and keeps its chosen ring', async ({ browser, page: host }) => {
  const code = await createRoom(host);
  const phone = await newPhone(browser);
  try {
    await phone.page.goto(`?room=${code}`);
    const pick = phone.page.getByRole('button', { name: '頭像 a01' });
    await pick.click();
    await expect(pick).toHaveAttribute('aria-pressed', 'true');

    await pick.dispatchEvent('pointerdown', { pointerId: 1, bubbles: true });
    await expect.poll(() => look(pick), WAIT).toMatchObject({ scale: 0.94 });
    expect((await look(pick)).shadow).toContain('3px');

    await pick.dispatchEvent('pointerup', { pointerId: 1, bubbles: true });
    await expect.poll(() => look(pick), WAIT).toMatchObject({ scale: 1 });
  } finally {
    await phone.context.close();
  }
});
