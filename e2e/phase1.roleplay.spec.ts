import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { baseUrl, bank, connectionSwitch, fillJoin, joinAs, newPhone, playerIdOf, pressRecords, recordPresses, shot } from './helpers';

const nn = (n: number) => String(n).padStart(2, '0');
const WAIT = { timeout: 30_000 };
const savedPlayer = (p: Page) => p.evaluate(() => localStorage.getItem('gift-auction:player'));

test('phase 1 role-play: one host screen, 12 phones', async ({ browser, page: host }) => {
  test.setTimeout(300_000);
  const phones = new Map<string, { context: BrowserContext; page: Page }>();
  const shootAll = async (step: string) => {
    await shot(host, 'phase-1', step, 'host');
    for (const [who, p] of phones) await shot(p.page, 'phase-1', step, who);
  };
  const extra: BrowserContext[] = [];

  const cutHost = await connectionSwitch(host);
  try {
    // 1. host creates the room
    await host.goto('');
    await expect(host.getByText('要當主持人嗎？')).toBeHidden(); // the phone-only host hint
    await host.getByRole('button', { name: '建立房間' }).click();
    const roomCode = host.getByTestId('room-code');
    await expect(roomCode).toHaveText(/^[A-Z0-9]{4}$/);
    const code = (await roomCode.textContent())!.trim();
    await expect(host.getByRole('img', { name: '加入房間的 QR code' })).toBeVisible();
    await shootAll('01-room-created');

    // 1b. a phone saved as a player the room does not list (a join the host never answered) stays home
    const stray = await newPhone(browser);
    extra.push(stray.context);
    await stray.page.goto('');
    await stray.page.evaluate(
      (room) => localStorage.setItem('gift-auction:player', JSON.stringify({ room, playerId: 'never-answered' })),
      code,
    );
    await stray.page.reload();
    await expect.poll(() => savedPlayer(stray.page), WAIT).toBeNull();
    // phone home: no 建立房間 (the host screen is for a projector); a hint to create on a computer
    await expect(stray.page.getByText('要當主持人嗎？')).toBeVisible();
    await expect(stray.page.getByRole('button', { name: '建立房間' })).toBeHidden();
    await expect(stray.page.getByRole('button', { name: '加入', exact: true })).toBeVisible();
    expect(new URL(stray.page.url()).search).toBe('');
    await shot(stray.page, 'phase-1', '01b-stray-session-stays-home', 'stray');
    await stray.context.close();

    // 2. joining; p01-p10 sequentially, p11 and p12 race for a11
    for (let i = 1; i <= 10; i++) {
      const p = await newPhone(browser);
      phones.set(`p${nn(i)}`, p);
      await joinAs(p.page, code, `玩家${nn(i)}`, `a${nn(i)}`);
    }
    await expect(host.getByTestId('joined-count')).toHaveText('已加入 10 人', WAIT);
    const p11 = await newPhone(browser);
    const p12 = await newPhone(browser);
    phones.set('p11', p11);
    phones.set('p12', p12);
    await p11.page.goto(`?room=${code}`);
    await p12.page.goto(`?room=${code}`);
    await expect(p11.page.getByTestId('screen-join')).toBeVisible(WAIT);
    await expect(p12.page.getByTestId('screen-join')).toBeVisible(WAIT);
    // the room is paused (the host screen is offline), so neither phone can hear of the other's pick
    await cutHost(true);
    await fillJoin(p11.page, '玩家11', 'a11');
    await fillJoin(p12.page, '玩家12', 'a11');
    const join = (p: Page) => p.getByRole('button', { name: '加入', exact: true }).click();
    await Promise.all([join(p11.page), join(p12.page)]);
    await expect(p11.page.getByRole('button', { name: '加入中…' })).toBeVisible();
    await expect(p12.page.getByRole('button', { name: '加入中…' })).toBeVisible();
    await cutHost(false);
    const waiting = (p: Page) => p.getByTestId('screen-waiting').waitFor({ timeout: 30_000 }).then(() => true, () => false);
    const loserIsP11 = await Promise.race([
      waiting(p12.page).then((ok) => (ok ? true : new Promise<boolean>(() => {}))),
      waiting(p11.page).then((ok) => (ok ? false : new Promise<boolean>(() => {}))),
    ]);
    const loser = loserIsP11 ? p11 : p12;
    const winner = loserIsP11 ? p12 : p11;
    const loserNick = loserIsP11 ? '玩家11' : '玩家12';
    await expect(winner.page.getByTestId('screen-waiting')).toBeVisible();
    await expect(loser.page.getByRole('alert')).toContainText('這個頭像被選走了，換一個吧', WAIT);
    await expect(loser.page.getByLabel('暱稱')).toHaveValue(loserNick);
    await shootAll('02a-avatar-race');
    await loser.page.getByRole('button', { name: '頭像 a12' }).click();
    await join(loser.page);
    await expect(loser.page.getByTestId('screen-waiting')).toBeVisible();
    await expect(host.getByTestId('joined-count')).toHaveText('已加入 12 人', WAIT);
    await shootAll('02b-twelve-joined');

    // 3. kick 玩家11
    await host.getByRole('button', { name: '移出 玩家11' }).click();
    await host.getByRole('button', { name: '確定', exact: true }).click();
    await expect(p11.page.getByTestId('screen-kicked')).toBeVisible(WAIT);
    await expect(host.getByTestId('joined-count')).toHaveText('已加入 11 人', WAIT);
    await shootAll('03-kicked');
    // the kicked phone forgets its player but keeps the kicked screen; a re-scan starts at the join page
    await expect.poll(() => savedPlayer(p11.page), WAIT).toBeNull();
    await expect(p11.page.getByTestId('screen-kicked')).toBeVisible();
    await p11.page.goto(`?room=${code}`);
    await expect(p11.page.getByTestId('screen-join')).toBeVisible(WAIT);
    await shot(p11.page, 'phase-1', '03b-kicked-rescan', 'p11');

    // 4. p03 drops and comes back with its saved storage
    const p03 = phones.get('p03')!;
    const p03Id = await playerIdOf(p03.page);
    const statePath = test.info().outputPath('p03-state.json');
    await p03.context.storageState({ path: statePath });
    await p03.context.close();
    phones.delete('p03');
    await expect(host.getByTestId(`player-${p03Id}`)).toHaveAttribute('data-offline', 'true', WAIT);
    await shot(host, 'phase-1', '04a-p03-offline', 'host');
    const back = await newPhone(browser, statePath);
    phones.set('p03', back);
    await back.page.goto('');
    await expect(back.page.getByTestId('screen-waiting')).toBeVisible(WAIT);
    await expect(back.page.getByText('歡迎回來，玩家03')).toBeVisible();
    await expect(host.getByTestId(`player-${p03Id}`)).toHaveAttribute('data-offline', 'false', WAIT);
    await shootAll('04b-p03-back');

    // 5. p05 is lost for good; a fresh phone claims it
    const p05Id = await playerIdOf(phones.get('p05')!.page);
    await phones.get('p05')!.context.close();
    phones.delete('p05');
    await expect(host.getByTestId(`player-${p05Id}`)).toHaveAttribute('data-offline', 'true', WAIT);
    const fresh = await newPhone(browser);
    phones.set('p05', fresh);
    await fresh.page.goto(`?room=${code}`);
    await expect(fresh.page.getByRole('button', { name: '我是 玩家05' })).toBeVisible(WAIT);
    await shootAll('05a-claim-list');
    await fresh.page.getByRole('button', { name: '我是 玩家05' }).click();
    await fresh.page.getByRole('button', { name: '是我', exact: true }).click();
    await expect(fresh.page.getByTestId('screen-waiting')).toBeVisible(WAIT);
    await expect(host.getByTestId(`player-${p05Id}`)).toHaveAttribute('data-offline', 'false', WAIT);
    await shootAll('05b-claimed');

    // 6. after the bank, ArrowRight starts (the numbers screen), ArrowLeft returns to the lobby
    // (each key also plays the press on the matching on-screen ‹ › for about 150 ms)
    const joined = [...phones.entries()].filter(([who]) => who !== 'p11');
    const keyPressShown = (label: string) =>
      expect
        .poll(async () => (await pressRecords(host)).some((r) => r.name.includes(label) && r.off !== undefined && r.off - r.on >= 140), WAIT)
        .toBe(true);
    await bank(host);
    await recordPresses(host);
    await host.keyboard.press('ArrowRight');
    await keyPressShown('開始遊戲');
    for (const [, p] of joined) await expect(p.page.getByTestId('screen-numbers')).toBeVisible(WAIT);
    await expect(host.getByText('看自己的手機，把號碼寫在便利貼上！')).toBeVisible();
    await expect(host.getByRole('button', { name: '結束派對' })).toBeVisible(); // the toolbar on every game step
    await shootAll('06a-numbers');
    await host.keyboard.press('ArrowLeft');
    await keyPressShown('上一步');
    for (const [, p] of joined) await expect(p.page.getByTestId('screen-waiting')).toBeVisible(WAIT);
    await expect(host.getByTestId('joined-count')).toHaveText('已加入 11 人', WAIT);
    await shootAll('06b-back-to-lobby');

    // 7. host reload
    await host.reload();
    await expect(host.getByTestId('room-code')).toHaveText(code, WAIT);
    await expect(host.getByTestId('joined-count')).toHaveText('已加入 11 人', WAIT);
    await shootAll('07-host-reloaded');

    // 8. takeover from another computer
    await host.getByRole('button', { name: '設定' }).click();
    const urlBox = host.getByTestId('takeover-url');
    const url = await urlBox.getAttribute('data-url');
    expect(url).toContain('hostKey=');
    // on the projector the key is masked; data-url holds the real one
    const hostKey = new URL(url!).searchParams.get('hostKey')!;
    await expect(urlBox).toHaveText(/hostKey=••••$/);
    expect(await urlBox.innerText()).not.toContain(hostKey);
    await shot(host, 'phase-1', '08a-settings', 'host');
    const other = await browser.newContext({ baseURL: baseUrl() });
    extra.push(other);
    const otherHost = await other.newPage();
    await otherHost.goto(url!);
    await expect(otherHost.getByTestId('room-code')).toHaveText(code, WAIT);
    await expect(otherHost.getByTestId('joined-count')).toHaveText('已加入 11 人', WAIT);
    await expect(host.getByText('主畫面已經在其他視窗開啟')).toBeVisible(WAIT);
    await shootAll('08b-takeover');
    await shot(otherHost, 'phase-1', '08b-takeover', 'host2');

    // 9. no host key
    const keyless = await browser.newContext({ baseURL: baseUrl() });
    extra.push(keyless);
    const nokey = await keyless.newPage();
    await nokey.goto(`?room=${code}&role=host`);
    await expect(nokey.getByText('這台電腦沒有主持人權限')).toBeVisible(WAIT);
    await shootAll('09-no-host-key');
    await shot(nokey, 'phase-1', '09-no-host-key', 'host-nokey');
  } finally {
    for (const c of extra) await c.close().catch(() => {});
    for (const p of phones.values()) await p.context.close().catch(() => {});
  }
});
