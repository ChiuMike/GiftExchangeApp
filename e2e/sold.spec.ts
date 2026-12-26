/// <reference lib="dom" /> // page.evaluate() callbacks run in the browser
import { expect, test, type Page } from '@playwright/test';
import { adminDb, allIn, bidButton, biddingRoom, closeNow, linesOf, playerIdOf, publicOf, sellAt50, type BiddingRoom } from './helpers';

const WAIT = { timeout: 15_000 };

const sale = (page: Page) => page.getByTestId('sale-text');
const mine = (page: Page) => page.getByTestId('mine');
const confetti = (page: Page) => page.getByTestId('confetti');
const wallet = (page: Page, money: string) => page.getByText(`💰 ${money}`, { exact: true });
const next = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

async function inRoom(room: Promise<BiddingRoom>, body: (r: BiddingRoom) => Promise<void>) {
  const r = await room;
  try {
    await body(r);
  } finally {
    await r.close();
  }
}

const nameOf = (room: BiddingRoom, phone: BiddingRoom['owner']) => room.names[room.phones.indexOf(phone)];

const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight);

test('a sale: the sentence on the host and all four phones, the wallet, the roster tag, confetti once', async ({ browser, page: host }) => {
  await inRoom(biddingRoom(browser, host, undefined, 4), async (room) => {
    const [a, b] = room.bidders;
    await bidButton(a.page, '+50').click();
    await expect(host.getByTestId('bid-price')).toHaveAttribute('data-price', '50', WAIT);
    await bidButton(b.page, '+100').click();
    await expect(host.getByTestId('bid-price')).toHaveAttribute('data-price', '150', WAIT);
    await closeNow(host, '提早成交');

    const gift = room.queue[0];
    const sentence = `${gift} 號禮物由 ${nameOf(room, b)} 得標，150 元！`;
    await expect(sale(host)).toHaveText(sentence, WAIT);
    await expect(host.getByText(/抽籤/)).toHaveCount(0);
    await expect(confetti(host)).toHaveAttribute('data-played', 'true');
    await expect(host.getByTestId(`roster-${await playerIdOf(b.page)}`)).toContainText(`${gift} 號禮物`);
    await expect(next(host, '下一件')).toBeVisible();

    for (const phone of room.phones) {
      await expect(sale(phone.page)).toHaveText(sentence, WAIT);
      await expect(confetti(phone.page)).toHaveAttribute('data-played', 'true');
      await expect(phone.page.getByText(/抽籤|沒搶到/)).toHaveCount(0);
    }
    await expect(mine(b.page)).toContainText('你得標了！剩 850 元');
    await expect(mine(b.page)).toContainText('等主持人按下一件（想當場拆的可以先拆）');
    await expect(wallet(b.page, '850')).toBeVisible();
    const others = room.phones.filter((p) => p !== b);
    for (const phone of others) {
      await expect(mine(phone.page)).toHaveText('⏳等主持人按下一件');
      await expect(wallet(phone.page, '1,000')).toBeVisible();
    }
    // the phone of whoever brought the gift looks like any other loser's
    expect(await room.owner.page.getByTestId('screen-sold').innerText()).toBe(await a.page.getByTestId('screen-sold').innerText());

    for (const size of [{ width: 390, height: 664 }, { width: 375, height: 548 }]) {
      for (const phone of [b, a]) {
        await phone.page.setViewportSize(size);
        expect(await fits(phone.page), `${size.width}x${size.height}`).toBe(true);
      }
    }
  });
});

test('a draw: the tie line, the loser is told the money stays, the winner pays', async ({ browser, page: host }) => {
  await inRoom(biddingRoom(browser, host), async (room) => {
    const [a, b] = room.bidders;
    await allIn(a.page);
    await expect(bidButton(b.page, 'allin')).toHaveText('全押跟價 1,000', WAIT);
    await allIn(b.page);
    await expect(host.getByTestId('bid-status')).toHaveText('2 個人同價！', WAIT);
    await closeNow(host, '提早成交');

    await expect(sale(host)).toBeVisible(WAIT);
    const result = (await publicOf(room.code, 'result')) as { winner: string };
    const aWon = result.winner === (await playerIdOf(a.page));
    const [winner, loser] = aWon ? [a, b] : [b, a];
    const sentence = `${room.queue[0]} 號禮物由 ${nameOf(room, winner)} 得標，1,000 元！`;
    await expect(sale(host)).toHaveText(sentence);
    await expect(host.getByText('2 個人同價，抽籤決定！')).toBeVisible();

    for (const phone of room.phones) {
      await expect(sale(phone.page)).toHaveText(sentence, WAIT);
      await expect(phone.page.getByText('2 個人同價，抽籤決定！')).toBeVisible();
    }
    await expect(mine(winner.page)).toContainText('你得標了！剩 0 元');
    await expect(wallet(winner.page, '0')).toBeVisible();
    await expect(mine(loser.page)).toHaveText('😅這次沒搶到，錢沒扣等主持人按下一件', WAIT);
    await expect(wallet(loser.page, '1,000')).toBeVisible();
    await expect(mine(room.owner.page)).toHaveText('⏳等主持人按下一件');
    await winner.page.setViewportSize({ width: 375, height: 548 }); // the tallest of these screens
    expect(await fits(winner.page)).toBe(true);
  });
});

// The longest sold screens: a draw at 2,000 between two 8-character names.
test('a draw between 8-character names: the name stays whole on the host, and neither phone scrolls', async ({ browser, page: host }) => {
  await inRoom(biddingRoom(browser, host, '2,000'), async (room) => {
    const [a, b] = room.bidders;
    await allIn(a.page);
    await expect(bidButton(b.page, 'allin')).toHaveText('全押跟價 2,000', WAIT);
    await allIn(b.page);
    await expect(host.getByTestId('bid-status')).toHaveText('2 個人同價！', WAIT);
    await closeNow(host, '提早成交');
    await expect(sale(host)).toBeVisible(WAIT);
    const names = ['八個字的長暱稱啊', '另八個字的暱稱啊'];
    for (const [i, phone] of [a, b].entries()) {
      // both copies: the host shows its own state, the phones the public one, which a reload does not republish
      const id = await playerIdOf(phone.page);
      for (const node of ['full', 'public']) {
        await adminDb(`rooms/${room.code}/${node}/players/${id}/nickname`, { method: 'PUT', body: names[i] });
      }
    }
    await host.setViewportSize({ width: 1280, height: 720 });
    await host.reload(); // the host reads the names back
    await expect(sale(host)).toContainText(/個字的/, WAIT);
    await expect(sale(host)).toContainText('2,000 元！');
    await host.evaluate(() => document.fonts.ready);

    expect(await sale(host).locator('b').evaluate((el) => el.getClientRects().length), 'lines the name is on').toBe(1);
    const board = (await host.getByTestId('result-board').boundingBox())!;
    for (const part of [sale(host).locator('b'), sale(host).locator(':scope > span').last(), host.getByText('2 個人同價，抽籤決定！')]) {
      const box = (await part.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(board.x);
      expect(box.y).toBeGreaterThanOrEqual(board.y);
      expect(box.x + box.width).toBeLessThanOrEqual(board.x + board.width);
      expect(box.y + box.height).toBeLessThanOrEqual(board.y + board.height);
    }

    for (const phone of [a, b]) {
      await expect(sale(phone.page)).toContainText(/個字的/, WAIT);
      // 616: where the gift card stops being one line
      for (const size of [{ width: 375, height: 548 }, { width: 375, height: 600 }, { width: 375, height: 616 },
        { width: 375, height: 640 }, { width: 390, height: 664 }]) {
        await phone.page.setViewportSize(size);
        await phone.page.evaluate(() => document.fonts.ready);
        expect(await fits(phone.page), `${size.width}x${size.height}`).toBe(true);
        const winner = names[[a, b].findIndex((p) => p === phone)];
        const text = (await sale(phone.page).textContent()) ?? '';
        const name = names.find((n) => text.includes(`由 ${n} 得標`)) ?? winner;
        const lines = await linesOf(sale(phone.page), name);
        if (size.width === 375 && size.height === 548) console.log(`sold ${test.info().project.name}: name on ${lines} line(s)`);
        expect(lines, `lines the name is on at ${size.width}x${size.height}`).toBe(1);
      }
    }

    // the widest sentence: a two-digit gift number, on a narrow phone
    await adminDb(`rooms/${room.code}/public/lot/giftNo`, { method: 'PUT', body: 20 });
    for (const phone of [a, b]) {
      await expect(sale(phone.page)).toContainText('20 號禮物由', WAIT);
      await phone.page.setViewportSize({ width: 375, height: 548 });
      const text = (await sale(phone.page).textContent()) ?? '';
      const name = names.find((n) => text.includes(`由 ${n} 得標`))!;
      const lines = await linesOf(sale(phone.page), name);
      console.log(`sold ${test.info().project.name}, gift 20: name on ${lines} line(s)`);
      expect(lines, 'lines the name is on after a two-digit number').toBe(1);
    }
  });
});

test('passed: the round 1 sentence, › reads 下一件, ‹ asks 這件重新出價？', async ({ browser, page: host }) => {
  await inRoom(biddingRoom(browser, host), async (room) => {
    await closeNow(host, '提早流標');
    const sentence = `${room.queue[0]} 號禮物這次沒人出價，最後會再拿出來拍`;
    await expect(sale(host)).toHaveText(sentence, WAIT);
    for (const phone of room.phones) {
      await expect(sale(phone.page)).toHaveText(sentence, WAIT);
      await expect(mine(phone.page)).toHaveText('⏳等主持人按下一件');
      await expect(confetti(phone.page)).toHaveCount(0);
    }
    await expect(confetti(host)).toHaveCount(0);
    await expect(next(host, '下一件')).toBeVisible();

    await host.getByRole('button', { name: /這件重新出價/ }).click();
    const dialog = host.getByRole('alertdialog', { name: '這件重新出價？' });
    await expect(dialog).toContainText('回到這件的上場畫面，重新出價');
    await dialog.getByRole('button', { name: '重新出價' }).click();
    await expect(host.getByTestId('ready-board')).toBeVisible(WAIT);
  });
});

test('‹ on the sold screen: asks, refunds and untags; the sale redone throws confetti again', async ({ browser, page: host }) => {
  await inRoom(biddingRoom(browser, host), async (room) => {
    const [a] = room.bidders;
    const id = await playerIdOf(a.page);
    await sellAt50(host, a.page);
    await expect(wallet(a.page, '950')).toBeVisible(WAIT);
    await expect(confetti(a.page)).toHaveAttribute('data-played', 'true');

    await host.getByRole('button', { name: /取消這次成交/ }).click();
    const dialog = host.getByRole('alertdialog', { name: '取消這次成交？' });
    await expect(dialog).toContainText('剛剛這件的成交會取消，錢退回去，這件重新介紹、重新出價');
    await dialog.getByRole('button', { name: '取消成交' }).click();
    await expect(host.getByTestId('ready-board')).toBeVisible(WAIT);
    await expect(wallet(a.page, '1,000')).toBeVisible(WAIT);
    await expect(host.getByTestId(`roster-${id}`)).not.toContainText('號禮物');

    await host.getByRole('button', { name: /開始出價/ }).click();
    await sellAt50(host, a.page);
    await expect(confetti(host)).toHaveAttribute('data-played', 'true');
    await expect(confetti(a.page)).toHaveAttribute('data-played', 'true', WAIT);
  });
});

test('a reload on the sold screen shows the same screen without replaying the confetti', async ({ browser, page: host }) => {
  await inRoom(biddingRoom(browser, host), async (room) => {
    const [a] = room.bidders;
    await sellAt50(host, a.page);
    const sentence = `${room.queue[0]} 號禮物由 ${nameOf(room, a)} 得標，50 元！`;
    await expect(sale(a.page)).toHaveText(sentence, WAIT);
    await expect(confetti(a.page)).toHaveAttribute('data-played', 'true');

    await a.page.reload();
    await expect(sale(a.page)).toHaveText(sentence, WAIT);
    await expect(mine(a.page)).toContainText('你得標了！剩 950 元');
    await expect(confetti(a.page)).toHaveAttribute('data-played', 'false');

    await host.reload();
    await expect(sale(host)).toHaveText(sentence, WAIT);
    await expect(confetti(host)).toHaveAttribute('data-played', 'false');
  });
});

test('the last lot of round 1 with a passed gift: › reads 流標重拍, and a pass there is final', async ({ browser, page: host }) => {
  await inRoom(biddingRoom(browser, host), async (room) => {
    const [g1, g2, g3] = room.queue;
    const ownerOf = (gift: number) => room.phones[room.giftNos.indexOf(gift)];
    // the one-line gift card of a short phone, on the bidding page of a phone that did not bring this gift
    const short = ownerOf(g2).page;
    const card = short.getByRole('region', { name: '台上的禮物' });
    const cardHeight = () => card.evaluate((el) => el.getBoundingClientRect().height);
    await short.setViewportSize({ width: 375, height: 548 });
    await expect(card.getByTestId('gift-picture')).toBeHidden(WAIT);
    const roundOne = await cardHeight();

    const startLot = async (label: string) => {
      await next(host, label).click();
      await host.getByRole('button', { name: /開始出價/ }).click();
      await expect(host.getByTestId('bid-board')).toBeVisible(WAIT);
    };
    // gift 1 passes; its owner wins lot 2 and gift 2's owner wins lot 3, so one player can still bid on gift 1
    await closeNow(host, '提早流標');
    await expect(sale(host)).toContainText(`${g1} 號禮物`, WAIT);
    await startLot('下一件');
    await sellAt50(host, ownerOf(g1).page);
    await expect(sale(host)).toContainText(`${g2} 號禮物`);
    await startLot('下一件');
    await sellAt50(host, ownerOf(g2).page);
    await expect(sale(host)).toContainText(`${g3} 號禮物`);
    // the phones name the host's next step
    await expect(mine(ownerOf(g2).page)).toContainText('等主持人按流標重拍（想當場拆的可以先拆）', WAIT);
    for (const phone of room.phones.filter((p) => p !== ownerOf(g2))) {
      await expect(mine(phone.page)).toContainText('等主持人按流標重拍', WAIT);
    }

    await next(host, '流標重拍').click();
    await expect(host.getByTestId('gift-row').getByText('流標重拍', { exact: true })).toBeVisible(WAIT);
    await expect(host.getByTestId('lot-label')).toHaveText('流標重拍 第 1 件／共 1 件');

    await host.getByRole('button', { name: /開始出價/ }).click();
    // the one-line card keeps the tag, and is no taller than in round one
    const tagged = async () => {
      const tag = card.getByTestId('lot-label').getByText('流標重拍', { exact: true });
      await expect(tag).toBeVisible(WAIT);
      await expect(tag).toHaveCSS('border-top-style', 'solid');
      await expect(card.getByText('只有還沒拿到禮物的人能出價')).toBeHidden();
      await short.evaluate(() => document.fonts.ready);
      expect(await cardHeight()).toBe(roundOne);
    };
    await expect(short.getByTestId('screen-bidding')).toBeVisible(WAIT);
    await tagged();
    // the longest line there can be: two-digit numbers throughout
    await adminDb(`rooms/${room.code}/public/lot`, { method: 'PUT', body: { giftNo: 20, round: 2, n: 19, total: 19 } });
    await expect(card.locator('[data-gift-no="20"]')).toBeVisible(WAIT);
    await tagged();
    expect(await linesOf(card, '號禮物'), 'lines of the gift title').toBe(1);
    const [lotBox, titleBox, cardBox] = await Promise.all(
      [card.getByTestId('lot-label'), card.getByTestId('gift-title'), card].map(async (l) => (await l.boundingBox())!));
    expect(lotBox.x + lotBox.width, 'the lot text ends before the title').toBeLessThanOrEqual(titleBox.x);
    expect(titleBox.x + titleBox.width, 'the title is inside the card').toBeLessThanOrEqual(cardBox.x + cardBox.width);
    await short.screenshot({ path: `test-results/sold/${test.info().project.name}-reauction-short.png` });

    await closeNow(host, '提早流標');
    await expect(short.getByTestId('screen-passed')).toBeVisible(WAIT);
    await tagged();
    const again = `${g1} 號禮物重拍還是沒人出價`;
    await expect(sale(host)).toHaveText(`${again}這件就不再拍了`, WAIT);
    for (const phone of room.phones) {
      await expect(sale(phone.page)).toHaveText(again, WAIT);
      await expect(mine(phone.page)).toHaveText('⏳等主持人按看結果');
    }
    await expect(next(host, '看結果')).toBeVisible();
  });
});
