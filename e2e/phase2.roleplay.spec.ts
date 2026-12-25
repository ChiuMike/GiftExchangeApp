/// <reference lib="dom" /> // page.evaluate() callbacks run in the browser
import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import {
  adminDb, allIn, bank, bidButton, closeNow, joinAs, newPhone, openBidding, playerIdOf, publicOf, shot,
  type Phone,
} from './helpers';

// One host and twelve phones play a whole evening, with a screenshot of every screen after every step.
// Who brought which gift, and who won a draw, are random: they are read from rooms/{code}/full, which only a
// test may do, and the script picks the other winners around them. Its own ledger of sales is what the results
// are checked against.

const WAIT = { timeout: 30_000 };
const AMOUNT = 1000;
const NAMES = ['阿明', '小美', '大雄', '靜香', '胖虎', '這是十個字的超長暱稱', '王', '小夫', 'Amy', '阿嬤', 'David陳', '花媽'];
const SHORT = 5; // the 375×548 phone, with the longest name
const TALL = { width: 390, height: 664 };
const SMALL = { width: 375, height: 548 };
const sizeOf = (i: number) => (i === SHORT ? SMALL : TALL);
const nn = (n: number) => String(n).padStart(2, '0');
const yuan = (n: number) => n.toLocaleString('en-US');

interface Full {
  giftNo: Record<string, number>;
  progress: {
    queue: number[];
    money: Record<string, number>;
    result?: { kind: string; winner: string; price: number; tied: string[] };
  };
}

interface Lot {
  round: 1 | 2;
  lot: number; // 1-based place in its round
  giftNo: number;
  owner: string;
  outcome: 'sold' | 'passed';
  winner?: string;
  price?: number;
  draw?: boolean;
  tied?: string[];
}

// lots → winners, one lot each, nobody their own gift. null when there is no way.
function assign(lots: number[], pool: number[], ownerAt: (lot: number) => number): Map<number, number> | null {
  if (lots.length === 0) return new Map();
  const [lot, ...rest] = lots;
  for (const who of pool) {
    if (who === ownerAt(lot)) continue;
    const found = assign(rest, pool.filter((w) => w !== who), ownerAt);
    if (found) return found.set(lot, who);
  }
  return null;
}

test('phase 2 role-play: one host screen, 12 phones, a whole auction', async ({ browser, page: host }) => {
  test.setTimeout(900_000);
  const project = test.info().project.name;
  const dir = `test-results/roleplay/phase-2/${project}`;
  const phones: Phone[] = [];
  let ids: string[] = [];
  let code = '';

  const page = (i: number) => phones[i].page;
  const everyPhone = (check: (p: Page, i: number) => Promise<unknown>) =>
    Promise.all(phones.map((p, i) => check(p.page, i)));
  const who = (i: number) => `phone-${nn(i + 1)}-${NAMES[i]}`;

  // fonts in, and the entrance animations over
  const settle = async (p: Page) => {
    await p.evaluate(() => document.fonts.ready.then(() => undefined));
  };
  const shootAll = async (step: string, pause = 700) => {
    await host.mouse.move(0, 0); // left on ›, it would hold the button's tooltip open
    await host.waitForTimeout(Math.max(pause, 300));
    const pages = [host, ...phones.map((p) => p.page)];
    await Promise.all(pages.map(settle));
    await Promise.all(pages.map((p, k) => shot(p, 'phase-2', step, k === 0 ? 'host' : who(k - 1))));
  };

  const full = async () => (await adminDb(`rooms/${code}/full`)) as Full;
  const moneyOf = (i: number) => adminDb(`rooms/${code}/private/${ids[i]}/money`);

  // ── the script's own ledger ──
  const lots: Lot[] = [];
  const notes: string[] = [];
  const won = new Map<number, { giftNo: number; price: number; draw: boolean }>(); // player index → what
  let queue: number[] = []; // round 1's gifts, in auction order
  let ownerOfGift = new Map<number, number>(); // gift → player index
  const ownerAt = (lot: number) => ownerOfGift.get(queue[lot - 1])!; // round 1, lot 1…12
  const passed: number[] = []; // gifts passed in round 1
  const unsold: number[] = []; // passed again in round 2
  const walletOf = (i: number) => AMOUNT - (won.get(i)?.price ?? 0);

  const writeLedger = () => {
    mkdirSync(dir, { recursive: true });
    const gifts = queue.map((giftNo, k) => ({ giftNo, lot: k + 1, owner: NAMES[ownerOfGift.get(giftNo)!] }));
    const players = NAMES.map((nickname, i) => ({
      number: i + 1, nickname, phone: `phone-${nn(i + 1)}`, giftNo: queue.find((g) => ownerOfGift.get(g) === i),
      viewport: `${sizeOf(i).width}x${sizeOf(i).height}`, moneyLeft: walletOf(i),
    }));
    writeFileSync(`${dir}/ledger.json`, JSON.stringify({ code, amount: AMOUNT, players, gifts, lots, notes }, null, 2));
  };

  const record = (round: 1 | 2, lot: number, giftNo: number, sale?: { winner: number; price: number; tied?: number[] }) => {
    const owner = NAMES[ownerOfGift.get(giftNo)!];
    if (sale) {
      const draw = (sale.tied?.length ?? 0) >= 2;
      won.set(sale.winner, { giftNo, price: sale.price, draw });
      lots.push({
        round, lot, giftNo, owner, outcome: 'sold', winner: NAMES[sale.winner], price: sale.price, draw,
        ...(draw ? { tied: sale.tied!.map((i) => NAMES[i]) } : {}),
      });
    } else {
      (round === 1 ? passed : unsold).push(giftNo);
      lots.push({ round, lot, giftNo, owner, outcome: 'passed' });
    }
    writeLedger();
  };

  // What › must say on a finished lot, from the ledger and who brought what: the auction goes on only while
  // somebody without a gift can bid on some gift still to be settled.
  const expectedNext = (round: 1 | 2, lot: number): '下一件' | '流標重拍' | '看結果' => {
    const rest = (round === 1 ? queue : passed).slice(lot);
    const unsettled = round === 1 ? [...rest, ...passed] : rest;
    const anyone = NAMES.some((_, i) => !won.has(i) && unsettled.some((g) => ownerOfGift.get(g) !== i));
    if (!anyone) return '看結果';
    if (rest.length > 0) return '下一件';
    return round === 1 && passed.length > 0 ? '流標重拍' : '看結果';
  };

  // ── what the screens show ──
  const hostPrice = async (price: number, count: number) => {
    await expect(host.getByTestId('bid-price')).toHaveAttribute('data-price', String(price), WAIT);
    await expect(host.getByTestId('bid-count')).toHaveText(`${count} 次出價`, WAIT);
  };
  const phonesAt = (screen: string) =>
    everyPhone((p) => expect(p.getByTestId(`screen-${screen}`)).toBeVisible(WAIT));

  // From a finished lot (or 拍賣開始) to the next lot's 上場, then 開始出價.
  const nextLot = async (label: '下一件' | '流標重拍' | '抽第一件') => {
    await host.getByRole('button', { name: label === '抽第一件' ? /抽第一件/ : label, exact: label !== '抽第一件' }).click();
    await expect(host.getByTestId('ready-board')).toBeVisible(WAIT);
    await phonesAt('giftUp');
  };
  const openLot = async () => {
    await openBidding(host);
    await phonesAt('bidding');
  };

  // The finished lot on every screen: the sentence, the wallets, ›'s label.
  const expectSale = async (round: 1 | 2, lot: number, giftNo: number) => {
    const entry = lots.at(-1)!;
    const sentence = entry.outcome === 'sold'
      ? `${giftNo} 號禮物由 ${entry.winner} 得標，${yuan(entry.price!)} 元！`
      : round === 1
        ? `${giftNo} 號禮物這次沒人出價，最後會再拿出來拍`
        : `${giftNo} 號禮物重拍還是沒人出價`;
    await expect(host.getByTestId('sale-text')).toHaveText(sentence, WAIT);
    await everyPhone(async (p, i) => {
      await expect(p.getByTestId('sale-text')).toHaveText(sentence, WAIT);
      await expect(p.getByText(`💰 ${yuan(walletOf(i))}`, { exact: true })).toBeVisible(WAIT);
    });
    for (const i of NAMES.keys()) await expect.poll(() => moneyOf(i), WAIT).toBe(walletOf(i));
    for (const [i, w] of won) await expect(host.getByTestId(`roster-${ids[i]}`)).toContainText(`${w.giftNo} 號禮物`);
    await expect(host.getByRole('button', { name: expectedNext(round, lot), exact: true })).toBeVisible();
  };

  // Early close of a lot the leader is known to win.
  const sellNow = async (round: 1 | 2, lot: number, giftNo: number, winner: number, price: number) => {
    await closeNow(host, '提早成交');
    await expect(host.getByTestId('sale-text')).toBeVisible(WAIT);
    record(round, lot, giftNo, { winner, price });
    await expectSale(round, lot, giftNo);
  };

  try {
    // ── 1. 11 phones join, the bank, a 12th joins after it ──
    await host.goto('');
    await host.getByRole('button', { name: '建立房間' }).click();
    await expect(host.getByTestId('room-code')).toHaveText(/^[A-Z0-9]{4}$/);
    code = (await host.getByTestId('room-code').textContent())!.trim();
    const join = async (i: number) => {
      const phone = await newPhone(browser, undefined, sizeOf(i));
      phones.push(phone);
      await joinAs(phone.page, code, NAMES[i], `a${nn(i + 1)}`);
    };
    for (let i = 0; i < 11; i++) await join(i);
    await expect(host.getByTestId('joined-count')).toHaveText('已加入 11 人', WAIT);
    await bank(host);
    await expect(host.getByTestId('bank-coin')).toHaveCount(0, WAIT);
    await everyPhone((p) => expect(p.getByText('💰 1,000', { exact: true })).toBeVisible(WAIT));
    await join(11);
    await expect(host.getByTestId('joined-count')).toHaveText('已加入 12 人', WAIT);
    await expect(page(11).getByText('💰 1,000', { exact: true })).toBeVisible(WAIT);
    ids = await Promise.all(phones.map((p) => playerIdOf(p.page)));
    await expect.poll(() => moneyOf(11), WAIT).toBe(AMOUNT);
    // the phones' coins and 「到手」 bubble are over
    await shootAll('01-twelve-joined', 4000);

    // ── 2. 開始遊戲, 拍賣開始, 抽第一件 ──
    await host.getByRole('button', { name: '開始遊戲' }).click();
    await phonesAt('numbers');
    const numbers = (await full()).giftNo;
    expect(Object.values(numbers).sort((a, b) => a - b)).toEqual(NAMES.map((_, i) => i + 1));
    ownerOfGift = new Map(ids.map((id, i) => [numbers[id], i]));
    await everyPhone((p, i) => expect(p.getByTestId('my-gift-no')).toHaveText(String(numbers[ids[i]]), WAIT));
    await shootAll('02a-numbers');
    await host.getByRole('button', { name: /拍賣開始/ }).click();
    await phonesAt('auctionStart');
    await shootAll('02b-auction-start');
    await nextLot('抽第一件');
    queue = (await full()).progress.queue;
    expect(queue).toHaveLength(12);
    writeLedger();
    await shootAll('02c-first-gift');

    // ── who is to win what ──
    // At lot 12 two players have no gift: O, who brought lot 12's gift, and P. So O and P win none of lots 1 and
    // 3–11, which the other ten share, nobody their own.
    const O = ownerAt(12);
    const ownerLot2 = ownerAt(2);
    const P = NAMES.map((_, i) => i).find((i) => i !== O && i !== ownerLot2)!;
    const winners = NAMES.map((_, i) => i).filter((i) => i !== O && i !== P);
    const open = [1, 3, 4, 5, 6, 7, 8, 9, 10, 11]; // round 1's lots still to be sold
    let plan = assign(open, winners, ownerAt)!;
    expect(plan).not.toBeNull();
    // after a sale the plan did not choose (the draw), share the remaining lots out again
    const settled = (lot: number) => {
      open.splice(open.indexOf(lot), 1);
      plan = assign(open, winners.filter((i) => !won.has(i)), ownerAt)!;
      expect(plan, `lots ${open} can still be shared out`).not.toBeNull();
    };
    // n players who may bid on this lot and are not `not`; those meant to win later come first
    const others = (lot: number, n: number, ...not: number[]) => {
      const found = [...winners, P, O]
        .filter((i) => !won.has(i) && i !== ownerAt(lot) && !not.includes(i))
        .slice(0, n);
      expect(found).toHaveLength(n);
      return found;
    };

    // ── 3. lot 1: two +50 in the same tick, a bidding war, the countdown runs out ──
    {
      const gift = queue[0];
      const winner = plan.get(1)!;
      const [a, b] = others(1, 2, winner);
      await openLot();
      await shootAll('03a-lot01-bidding');
      await Promise.all([bidButton(page(a), '+50').click(), bidButton(page(b), '+50').click()]);
      await hostPrice(100, 2);
      await shootAll('03b-lot01-two-at-once');
      await bidButton(page(winner), '+100').click();
      await hostPrice(200, 3);
      await bidButton(page(a), '+500').click();
      await hostPrice(700, 4);
      await bidButton(page(b), '+50').click();
      await hostPrice(750, 5);
      await bidButton(page(winner), '+50').click();
      await hostPrice(800, 6);
      await expect(page(winner).getByText('你現在出價最高！')).toBeVisible(WAIT);
      await shootAll('03c-lot01-war');
      // nobody presses anything more: the 15 s run out
      await expect(host.getByTestId('sale-text')).toBeVisible(WAIT);
      record(1, 1, gift, { winner, price: 800 });
      await expectSale(1, 1, gift);
      settled(1);
      await shootAll('03d-lot01-sold', 1500);
    }

    // ── 4. lot 2: nobody bids, 提早流標 ──
    {
      const gift = queue[1];
      await nextLot('下一件');
      await openLot();
      await closeNow(host, '提早流標');
      await expect(host.getByTestId('sale-text')).toBeVisible(WAIT);
      record(1, 2, gift);
      await expectSale(1, 2, gift);
      await shootAll('04-lot02-passed');
    }

    // ── 5. lot 3: all-in, two 全押跟價, the countdown runs out, a draw ──
    {
      const gift = queue[2];
      const tied = others(3, 3);
      expect(tied.every((i) => winners.includes(i))).toBe(true);
      const [a, b, c] = tied;
      await nextLot('下一件');
      await openLot();
      await allIn(page(a));
      await hostPrice(1000, 1);
      for (const i of [b, c]) await expect(bidButton(page(i), 'allin')).toHaveText('全押跟價 1,000', WAIT);
      await allIn(page(b));
      await hostPrice(1000, 2);
      await allIn(page(c));
      await hostPrice(1000, 3);
      await expect(host.getByTestId('bid-status')).toHaveText('3 個人同價！', WAIT);
      await shootAll('05a-lot03-three-tied');
      await expect(host.getByTestId('sale-text')).toBeVisible(WAIT);
      const result = (await full()).progress.result!;
      const drawn = ids.indexOf(result.winner);
      expect(tied).toContain(drawn);
      record(1, 3, gift, { winner: drawn, price: 1000, tied });
      await expectSale(1, 3, gift);
      await expect(host.getByText('3 個人同價，抽籤決定！')).toBeVisible();
      for (const i of tied.filter((t) => t !== drawn)) {
        await expect(page(i).getByTestId('mine')).toContainText('這次沒搶到，錢沒扣', WAIT);
      }
      settled(3);
      await shootAll('05b-lot03-draw', 1500);
    }

    // ── 6. lot 4: the host page is reloaded during the countdown; a bid lands meanwhile ──
    {
      const gift = queue[3];
      const winner = plan.get(4)!;
      const [a] = others(4, 1, winner);
      await nextLot('下一件');
      await openLot();
      await bidButton(page(a), '+50').click();
      await hostPrice(50, 1);
      await expect
        .poll(async () => Number(await host.getByTestId('countdown').getAttribute('data-seconds')), { timeout: 8_000 })
        .toBeLessThanOrEqual(13);
      // the new page's app is held back, so that no host is running when the bid is sent
      let release = () => {};
      const held = new Promise<void>((resolve) => { release = resolve; });
      await host.route('**/src/main.tsx*', async (route) => {
        await held;
        await route.continue();
      });
      const reloading = host.reload();
      try {
        await host.waitForRequest('**/src/main.tsx*');
        await bidButton(page(winner), '+100').click();
        // it waits in the room: nobody has answered it
        await expect.poll(async () => Object.keys((await adminDb(`rooms/${code}/intents`)) ?? {}).length, { timeout: 5_000 })
          .toBe(1);
        expect(await publicOf(code, 'bid/count')).toBe(1);
      } finally {
        release();
      }
      await reloading;
      await host.unroute('**/src/main.tsx*');
      await hostPrice(150, 2);
      await expect(host.getByTestId('countdown')).toBeVisible();
      const seconds = async () => Number(await host.getByTestId('countdown').getAttribute('data-seconds'));
      const before = await seconds();
      expect(before).toBeGreaterThan(0);
      await expect.poll(seconds, { timeout: 5_000 }).toBeLessThan(before); // still running
      expect(await publicOf(code, 'phase')).toBe('bidding');
      notes.push(`lot 4: the host page was reloaded during the countdown; ${NAMES[winner]}'s +100 was sent while it was reloading`);
      await shootAll('06a-host-reloaded', 0);
      await sellNow(1, 4, gift, winner, 150);
      settled(4);
      await shootAll('06b-lot04-sold', 1500);
    }

    // ── 7. lot 5: the top bidder's browser is closed and reopened ──
    {
      const gift = queue[4];
      const winner = plan.get(5)!;
      const [a] = others(5, 1, winner);
      await nextLot('下一件');
      await openLot();
      await bidButton(page(a), '+50').click();
      await hostPrice(50, 1);
      await bidButton(page(winner), '+100').click();
      await hostPrice(150, 2);
      await expect(page(winner).getByText('你現在出價最高！')).toBeVisible(WAIT);
      const statePath = test.info().outputPath('lot05-state.json');
      await phones[winner].context.storageState({ path: statePath });
      await phones[winner].context.close();
      await expect(host.getByTestId(`roster-${ids[winner]}`)).toHaveAttribute('data-offline', 'true', { timeout: 8_000 });
      await shot(host, 'phase-2', '07a-phone-closed', 'host');
      phones[winner] = await newPhone(browser, statePath, sizeOf(winner));
      await page(winner).goto(`?room=${code}`);
      await expect(page(winner).getByTestId('screen-bidding')).toBeVisible(WAIT);
      await expect(page(winner).getByText('你現在出價最高！')).toBeVisible(WAIT);
      await expect(page(winner).getByTestId('my-bid')).toHaveText('你出到 150 元，得標才扣錢');
      await expect(host.getByTestId(`roster-${ids[winner]}`)).toHaveAttribute('data-offline', 'false', { timeout: 8_000 });
      notes.push(`lot 5: ${NAMES[winner]}'s browser was closed after the bid and reopened from its saved state`);
      await shootAll('07b-phone-reopened', 0);
      await sellNow(1, 5, gift, winner, 150);
      settled(5);
      await shootAll('07c-lot05-sold', 1500);
    }

    // ── 8. lot 6: sold, ‹ 取消這次成交, sold to someone else ──
    {
      const gift = queue[5];
      const winner = plan.get(6)!;
      const [first] = others(6, 1, winner);
      await nextLot('下一件');
      await openLot();
      await bidButton(page(first), '+500').click();
      await hostPrice(500, 1);
      await sellNow(1, 6, gift, first, 500);
      await shootAll('08a-lot06-sold', 1500);
      await host.getByRole('button', { name: /取消這次成交/ }).click();
      await host.getByRole('alertdialog').getByRole('button', { name: '取消成交' }).click();
      await expect(host.getByTestId('ready-board')).toBeVisible(WAIT);
      await phonesAt('giftUp');
      won.delete(first);
      lots.pop();
      notes.push(`lot 6: sold to ${NAMES[first]} for 500, then cancelled with ‹ 取消這次成交 (money back)`);
      writeLedger();
      await expect.poll(() => moneyOf(first), WAIT).toBe(AMOUNT);
      await expect(page(first).getByText('💰 1,000', { exact: true })).toBeVisible(WAIT);
      await expect(host.getByTestId(`roster-${ids[first]}`)).not.toContainText('號禮物');
      await shootAll('08b-sale-cancelled');
      await openLot();
      await bidButton(page(winner), '+100').click();
      await hostPrice(100, 1);
      await sellNow(1, 6, gift, winner, 100);
      settled(6);
      await shootAll('08c-lot06-resold', 1500);
    }

    // ── 9. lots 7–11: 提早成交 ──
    for (let lot = 7; lot <= 11; lot++) {
      const gift = queue[lot - 1];
      const winner = plan.get(lot)!;
      const [a] = others(lot, 1, winner);
      await nextLot('下一件');
      await openLot();
      let price = 100;
      if (lot % 2 === 1) {
        await bidButton(page(a), '+50').click();
        await hostPrice(50, 1);
        await bidButton(page(winner), '+100').click();
        price = 150;
        await hostPrice(price, 2);
      } else {
        await bidButton(page(winner), '+100').click();
        await hostPrice(price, 1);
      }
      if (lot === 9) await shootAll('09-lot09-bidding', 0); // several phones only watch by now
      await sellNow(1, lot, gift, winner, price);
      settled(lot);
      await shootAll(`09-lot${nn(lot)}-sold`, 1500);
    }

    // ── 10. lot 12: two players without a gift, one of them brought it; the other goes all-in ──
    {
      const gift = queue[11];
      expect(NAMES.map((_, i) => i).filter((i) => !won.has(i)).sort()).toEqual([O, P].sort());
      expect(ownerOfGift.get(gift)).toBe(O);
      await nextLot('下一件');
      await openLot();
      await allIn(page(P));
      await hostPrice(1000, 1);
      // O could follow by their money alone, and the screen must not say that they cannot
      await expect(host.getByTestId('bid-status')).toHaveText('還可以加價！');
      await expect(bidButton(page(O), 'allin')).toHaveText('全押跟價 1,000', WAIT);
      await expect(bidButton(page(O), 'allin')).toBeEnabled();
      await shootAll('10a-lot12-allin', 0);
      await bidButton(page(O), 'allin').click();
      await expect(page(O).getByText('這是你帶的，不能標喔')).toBeVisible();
      await shot(page(O), 'phase-2', '10b-owner-presses', who(O));
      // ‹ 取消這件的出價, and this time nobody bids: lot 12's gift waits for the re-auction
      await host.getByRole('button', { name: /取消這件的出價/ }).click();
      await host.getByRole('alertdialog').getByRole('button', { name: '取消出價' }).click();
      await expect(host.getByTestId('ready-board')).toBeVisible(WAIT);
      await phonesAt('giftUp');
      notes.push(`lot 12: ${NAMES[P]} went all-in (${NAMES[O]}, the gift's owner, also had no gift), then the host cancelled the bidding and passed the lot`);
      await openLot();
      await closeNow(host, '提早流標');
      await expect(host.getByTestId('sale-text')).toBeVisible(WAIT);
      record(1, 12, gift);
      await expectSale(1, 12, gift);
      await shootAll('10c-lot12-passed');
    }

    // ── 11. the re-auction: lot 2's gift sells, and the early end skips lot 12's ──
    {
      const lot2Gift = queue[1];
      expect(passed).toEqual([lot2Gift, queue[11]]);
      // O and P can each bid on a passed gift, so the re-auction must happen
      expect(expectedNext(1, 12)).toBe('流標重拍');
      await nextLot('流標重拍');
      await expect(host.getByTestId('lot-label')).toHaveText('流標重拍 第 1 件／共 2 件');
      await shootAll('11a-reauction-lot2-gift');
      await openLot();
      await bidButton(page(O), '+50').click();
      await hostPrice(50, 1);
      await bidButton(page(P), '+100').click();
      await hostPrice(150, 2);
      await expect(page(O).getByText('你被超過了！', { exact: true }).first()).toBeVisible(WAIT);
      await shootAll('11b-reauction-bidding', 1200);
      await sellNow(2, 1, lot2Gift, P, 150);
      // only O has no gift, and the only gift left is O's own: the auction is over one lot early
      expect([...NAMES.keys()].filter((i) => !won.has(i))).toEqual([O]);
      expect(expectedNext(2, 1)).toBe('看結果');
      await expect(host.getByRole('button', { name: '看結果', exact: true })).toBeVisible();
      notes.push(`the auction ended early: only ${NAMES[O]} has no gift and the only gift left (${queue[11]}) is their own`);
      writeLedger();
      await shootAll('11c-reauction-sold-see-results', 1500);
    }

    // ── 12. 看結果 ──
    {
      const last = queue[11];
      await host.getByRole('button', { name: '看結果', exact: true }).click();
      await expect(host.getByRole('heading', { name: '拍賣結果' })).toBeVisible(WAIT);
      const by = (giftNo: number) => `（${NAMES[ownerOfGift.get(giftNo)!]} 帶的）`;
      const cards = host.locator('[data-testid^="result-"]');
      await expect(cards).toHaveCount(12);
      expect(await cards.evaluateAll((els) => els.map((e) => e.getAttribute('data-testid'))))
        .toEqual(ids.map((id) => `result-${id}`));
      expect(won.size).toBe(11);
      for (const [i, id] of ids.entries()) {
        const card = host.getByTestId(`result-${id}`);
        const got = won.get(i);
        await expect(card).toContainText(NAMES[i]);
        if (got) {
          await expect(card).toContainText(`拿到 ${got.giftNo} 號禮物${got.draw ? '同價抽籤' : ''}${by(got.giftNo)}`);
          await expect(card).toContainText(`花了 ${yuan(got.price)} 元`);
        } else {
          await expect(card).toContainText('沒拿到禮物');
          await expect(card).not.toContainText('花了');
        }
      }
      await expect(host.getByTestId('unsold')).toHaveCount(1);
      await expect(host.getByTestId('unsold')).toHaveText(`沒拍出去：${last} 號${by(last)}`);

      for (const [i] of ids.entries()) {
        const phone = page(i);
        const got = won.get(i);
        await expect(phone.getByRole('heading', { name: /拍賣結束！/ })).toBeVisible(WAIT);
        const mine = phone.getByTestId('mine');
        await expect(mine).toContainText(NAMES[i]);
        await expect(mine).toContainText(got ? `你拿到 ${got.giftNo} 號禮物${by(got.giftNo)}` : '你沒拿到禮物');
        await expect(mine).toContainText(`花了 ${yuan(got?.price ?? 0)} 元`);
        await expect(mine).toContainText(`剩 ${yuan(walletOf(i))} 元`);
        const rows = phone.getByRole('list', { name: '大家拿到的禮物' }).getByRole('listitem');
        await expect(rows).toHaveCount(11);
        for (const [row, j] of [...ids.keys()].filter((j) => j !== i).entries()) {
          const w = won.get(j);
          await expect(rows.nth(row)).toContainText(NAMES[j]);
          await expect(rows.nth(row)).toContainText(w ? `拿到 ${w.giftNo} 號禮物${by(w.giftNo)}` : '沒拿到禮物');
          await expect(rows.nth(row).getByText('同價抽籤')).toHaveCount(w?.draw ? 1 : 0);
        }
        await expect(phone.getByTestId('unsold')).toHaveText(`沒拍出去：${last} 號${by(last)}`);
      }
      writeLedger();
      await shootAll('12a-results', 1500);
      // the whole list of each phone: a screen made tall enough for it, so that nothing floats over the middle
      await everyPhone(async (p, i) => {
        const height = await p.evaluate(() => document.documentElement.scrollHeight);
        await p.setViewportSize({ width: sizeOf(i).width, height });
        await expect(p.getByTestId('more-cue')).toBeHidden();
        await shot(p, 'phase-2', '12b-results-whole-list', who(i));
      });
    }
  } finally {
    await Promise.all(phones.map((p) => p.context.close().catch(() => {})));
  }
});
