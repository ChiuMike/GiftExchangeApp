# Phase 2: Auction Core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A plain but complete auction: the host hands out money, everyone gets a gift number, gifts go up one at a time, phones bid against a 15-second countdown, lots sell or pass, passed lots are re-auctioned once, and a results page reveals who brought what. Every step can be undone with ‹.

**Architecture:**
- The host screen stays the referee. The rules grow inside the pure `reduce(state, event)`; phones only send intents (`join`, and now `bid`).
- Undo stays a snapshot stack: every › press and the 🏦 press push `progress`; ‹ pops. Bids and the automatic close of a lot do not push, so ‹ from a sold lot lands on that lot's 上場 screen.
- Things that must survive undo live outside `progress`: settings, gift numbers, the drawn auction order, and the bidding sequence number that marks stale bids.
- Randomness and time enter through events (`seed`, `now`), so the reducer stays deterministic. The countdown is a server-time deadline in the state; the host fires `expire` 0.5 s after it.
- Host game screens render from `PublicState` only, so the host screen cannot show who brought a gift.

**Tech Stack:** React 19, TypeScript, CSS Modules, Vite 8, Firebase RTDB + anonymous auth, Vitest 5, Playwright 1.66 (chrome + webkit), Firebase emulators (project `demo-gift-auction`).

**Spec:**
- `docs/superpowers/specs/2026-12-22-phase-2-auction-core-design.md` ("the design doc"). It is the authority for rules and copy; section numbers below (§4.5 and so on) refer to it.
- `docs/superpowers/specs/2026-12-19-gift-auction-design.md` ("the main spec"), §4 architecture and undo, §10 testing.
- `docs/design/style-guide.md` and `docs/design/tokens.css`.
- Mockups in `docs/design/phase-2/` (open `index.html`). Each task names its mockup and `?v=` variants. The mockup is the authority for layout, sizes and animation timing.

## Global Constraints

- Copy is 繁體中文, taken verbatim from the design doc and the mockups. Numbers show with thousands separators (`toLocaleString('en-US')`).
- Constants (in `src/game/constants.ts`): `AMOUNTS = [500, 1000, 2000]`, `DEFAULT_AMOUNT = 1000`, `BID_MS = 15_000`, `GRACE_MS = 500`, `BID_STEP = { plus50: 50, plus100: 100, plus500: 500 }`. `MIN_PLAYERS = 3` is unchanged.
- `src/game/**` stays pure: no Firebase, no React, no `Date.now()`, no `Math.random()`.
- RTDB drops `null`, `{}` and `[]`, and turns an object with integer-like keys into an array. So: no record is keyed by a gift number (key by player id, or use an array), and everything read back goes through a hydrate function that restores the empties.
- Host screens from 禮物號碼 onward take `PublicState` and `online` as props, never `GameState`.
- Nothing public before the results page may depend on who brought a gift, on anyone's money, or on who placed a bid (design doc §7).
- Every `<button>` in `src` declares `data-press` (`sink` or `shrink`); `src/components/buttonScan.test.ts` enforces it.
- The host stage is 1280×720. Light UI on the green backdrop carries `data-light-ui`. Leave the top-right corner to the toolbar (style guide §5).
- Colours, radii, strokes and shadows come from `tokens.css` variables only.
- Animations are the simple version (design doc §11) and each has a `prefers-reduced-motion: reduce` fallback that only fades.
- No vibration (style guide), no sound, no danmaku bar in this phase.
- Phones are checked at two real browser viewports, not full-screen sizes: 390×664 and 375×548.
- The client and `database.rules.json` deploy together, rules first (see the last task). Do not deploy without the user's go-ahead.

## Review Focus

1. A host reload while a lot is counting down, with a bid still queued: the bid counts and the countdown restarts; the lot must not close first.
2. Two phones bidding in the same instant: both count, each priced on the price at the moment it is processed; the second one is rejected only if its bidder can no longer afford it.
3. A bid sent just before ‹ 取消這件的出價, arriving after bidding restarts on the same gift: it is ignored.
4. A player whose phone is closed during bidding and reopened: wallet, 「你出到 X 元」, and the outbid sign come back as they were, without replaying the Santa drop-in.
5. A room state read back from RTDB with every empty collection dropped (no bids yet, nobody has won, empty history): the host reloads without a crash and the phones render.

---

## File Structure

New or reshaped files, by responsibility:

| File | Responsibility |
|---|---|
| `src/game/types.ts` | all state, event and intent types (Task 1) |
| `src/game/rng.ts` | `shuffle`, `pick` from a seed |
| `src/game/auction.ts` | read-only questions about the auction: who can bid, what a bid reaches, what comes after a lot |
| `src/game/reducer.ts` | dispatch only; rules split into `reduceLobby.ts`, `reduceFlow.ts`, `reduceBid.ts` |
| `src/game/hydrate.ts` | restore a `Progress` / `PublicState` / `PrivateState` read from RTDB |
| `src/game/projections.ts` | `toPublic`, `toPrivate` |
| `src/game/nav.ts` | ‹ › labels, blocked reasons, back-confirm copy |
| `src/net/serverTime.ts` | server clock offset |
| `src/screens/host/useLotExpiry.ts` | fires `expire` after the deadline |
| `src/components/TipButton.tsx` | a control button that can be "disabled with a reason" (tooltip) |
| `src/components/Countdown.tsx` | the 15-second ring, host and phone sizes |
| `src/components/GiftBadge.tsx` | gift box with a number on it |
| `src/screens/host/Roster.tsx` | the left-hand player list used from 禮物號碼 onward |
| `src/screens/host/Host{Numbers,AuctionStart,GiftUp,Bidding,Sold,Results}.tsx` | one host screen each, with a CSS module each |
| `src/screens/player/{Numbers,AuctionStart,GiftUp,Bidding,Sold,Results}Page.tsx` | one phone screen each |
| `src/screens/player/bidView.ts` | which bid buttons are live and what the hint bubble says |
| `src/screens/player/OutbidSign.tsx` | the Santa sign |

`HostStarted.tsx`, `StartedPage.tsx` and the `'started'` phase are deleted in Task 3.

---

### Task 1: State model, random helpers, storage round-trip

**Files:**
- Modify: `src/game/types.ts`, `src/game/constants.ts`, `src/game/reducer.ts` (`createInitialState` only), `src/game/parseIntent.ts`, `src/net/rtdb.ts`, `src/net/hooks.ts`
- Create: `src/game/rng.ts`, `src/game/hydrate.ts`, `src/game/testing.ts`
- Test: `src/game/rng.test.ts`, `src/game/hydrate.test.ts`, `src/game/parseIntent.test.ts`

**Interfaces — Produces** (every later task uses these names):

```ts
export type Phase = 'lobby' | 'numbers' | 'auctionStart' | 'giftUp' | 'bidding' | 'sold' | 'passed' | 'results';
export type GiftNo = number;
export type Amount = 500 | 1000 | 2000;
export type BidKind = 'plus50' | 'plus100' | 'plus500' | 'allin';
export interface Settings { amount: Amount }
export interface Win { giftNo: GiftNo; price: number; byDraw: boolean }
export interface Bidding {
  seq: number;                        // GameState.bidSeq when this bidding started
  price: number; count: number;       // current price, accepted bids so far
  leaders: PlayerId[];                // one = sole highest; two or more = the tie list
  deadline: number;                   // server ms
  mine: Record<PlayerId, number>;     // each bidder's latest accepted amount on this lot
  outbid: Record<PlayerId, true>;     // was a leader, has been passed, has not bid again
}
export type LotResult = { kind: 'sold'; winner: PlayerId; price: number; tied: PlayerId[] } | { kind: 'passed' };
export interface Progress {            // undoable
  phase: Phase;
  banked: boolean;
  money: Record<PlayerId, number>;    // empty until the bank pays out
  won: Record<PlayerId, Win>;
  round: 1 | 2;                       // 2 = 流標重拍
  queue: GiftNo[]; pos: number;       // this round's lots; pos = the one on stage, -1 before the first
  passed: GiftNo[];                   // passed in round 1, in order
  unsold: GiftNo[];                   // passed again in round 2
  bid: Bidding | null;                // set only in 'bidding'
  result: LotResult | null;           // set only in 'sold' / 'passed'
}
export interface GameState {
  code: string;
  players: Record<PlayerId, Player>; kicked: Record<PlayerId, true>; joinErrors: Record<PlayerId, JoinFailure>;
  nextOrder: number;
  settings: Settings;                 // never undone
  giftNo: Record<PlayerId, GiftNo>;   // never undone: a number stays with its person
  order: GiftNo[] | null;             // never undone: round 1's drawn order; null = draw again
  bidSeq: number;                     // never undone: +1 each time bidding starts
  progress: Progress; history: Progress[];
}
export type HostEvent =
  | { type: 'next'; seed: number; now: number }
  | { type: 'back' }
  | { type: 'kick'; playerId: PlayerId }
  | { type: 'bank' }
  | { type: 'setAmount'; amount: Amount }
  | { type: 'closeLot'; seed: number }               // 提早成交／提早流標
  | { type: 'expire'; seed: number; now: number };   // the deadline passed
export type Intent =
  | ({ type: 'join'; attempt: string } & JoinRequest)
  | { type: 'bid'; playerId: PlayerId; kind: BidKind; seq: number; at: number }; // at = server time of the write
```

- `rng.ts`: `shuffle<T>(items: readonly T[], seed: number): T[]` and `pick<T>(items: readonly T[], seed: number): T`, both built on mulberry32. Move `seeded` from `src/components/decor/seeded.ts` to `src/game/rng.ts` and re-export it from the old path.
- `hydrate.ts`: `emptyProgress(): Progress` (the lobby start: `phase 'lobby'`, `banked false`, `round 1`, `pos -1`, empties elsewhere), `hydrateProgress(raw: unknown): Progress`, `hydratePublic(raw: unknown): PublicState`, `hydratePrivate(raw: unknown): PrivateState`. The last two get their types in Task 6; in this task they exist for the fields Phase 1 already has.
- `testing.ts`: `rtdbRoundTrip<T>(v: T): unknown`, which returns what RTDB would give back: `undefined`, `null`, `{}` and `[]` removed recursively.

- [ ] **Step 1: Write the failing tests.**
  - `rng`: `shuffle([1,2,3,4,5], 7)` is a permutation of the input; the same seed gives the same order; seeds 1..20 give at least 5 different orders; `pick(['a','b','c'], seed)` returns a member and is stable per seed.
  - `hydrate`: for a `Progress` in each of these shapes, `hydrateProgress(rtdbRoundTrip(p))` deep-equals `p`: `emptyProgress()`; a `bidding` progress with `count 0`, `leaders []`, empty `mine` and `outbid`; a `sold` progress; a `results` progress with empty `passed` and `unsold`.
  - `hydrate`: `hydrateProgress({ phase: 'started' })` (a Phase 1 room) returns `emptyProgress()`.
  - `hydrateState` (in `rtdb.ts`): a full state round-trips, including `history` of two snapshots whose `money` is empty; missing `settings` becomes `{ amount: 1000 }`, missing `giftNo` `{}`, missing `order` `null`, missing `bidSeq` `0`.
  - `parseIntent`: a bid `{ type:'bid', playerId:'p1', kind:'plus50', seq:3, at:1700000000000 }` parses; an unknown `kind`, a non-integer `seq`, or a missing `at` gives `null`.
  - `parseIntent`: for both intent types, a `playerId` that is not `/^[A-Za-z0-9-]{8,64}$/`, or that is all digits, gives `null`.
- [ ] **Step 2: Run `npm run test:unit`.** Expected: the new tests fail (missing modules, missing fields).
- [ ] **Step 3: Implement.** `createInitialState` fills the new fields with the defaults above. `hydrateState` runs `hydrateProgress` on `progress` and on every history entry. `normalizePublic` / `normalizePrivate` in `hooks.ts` delegate to `hydratePublic` / `hydratePrivate`. Keep the old `'started'` handling compiling for now: Task 3 removes it.
- [ ] **Step 4: Run `npm run test:unit` and `npm run build`.** Expected: pass.
- [ ] **Step 5: Commit** — `feat: phase 2 state model, seeded shuffle, storage round-trip`.

---

### Task 2: Lobby rules — amount setting, bank, the start gate

**Files:**
- Create: `src/game/reduceLobby.ts`
- Modify: `src/game/reducer.ts`, `src/game/nav.ts`
- Test: `src/game/reduceLobby.test.ts`, `src/game/nav.test.ts`

**Interfaces:**
- Consumes: Task 1 types.
- Produces: `reduce` handles `setAmount`, `bank`, and the lobby cases of `kick`, `join`, `back`. `NavLabels` becomes:

```ts
export interface BackConfirm { question: string; note: string; confirmLabel: string }
export interface NavLabels {
  back: string | null; next: string | null; nextBlockedReason: string | null;
  backConfirm: BackConfirm | null;
  stepKey: string;            // changes whenever a confirm dialog must close by itself
}
```
- Produces: `bankState(s: GameState): 'ready' | 'too-few' | 'done'`.

**Rules (design doc §4.1):**
- `setAmount`: only in the lobby before the bank; otherwise no change. Never pushes history.
- `bank`: only in the lobby, not yet banked, at least 3 players. Pushes a snapshot, then gives every player `settings.amount`.
- `join` while banked: the new player gets the full amount at once.
- `kick` (lobby only, as now): also removes the player's money, frees their gift number, and sets `order` to `null`.
- `back` in the banked lobby pops to the unbanked lobby: every wallet is 0 again.
- `next` in the lobby does nothing unless there are at least 3 players and the bank has paid. Where it goes is Task 3.

**Labels:** lobby unbanked: back `null`, next 「開始遊戲」, blocked 「至少 3 人才能開始」 under 3 players, else 「先按銀行發錢」. Lobby banked: back 「收回發的錢」, next 「開始遊戲」 (blocked only under 3 players, with the same reason). `backConfirm` is `null` in the lobby. `stepKey` is `` `${phase}:${pos}:${bidSeq}:${history.length}` ``.

- [ ] **Step 1: Write the failing tests** (state built by reducing events from `createInitialState('TEST')` with a `join3()` helper):
  - before the bank, `next` changes nothing; `bankState` is `'ready'`; with 2 players `bank` changes nothing and `bankState` is `'too-few'`.
  - `setAmount 2000` then `bank`: all three wallets are 2,000, `banked` is true, `bankState` is `'done'`, history length 1.
  - `setAmount 500` after the bank changes nothing.
  - a fourth player joining after the bank has 2,000.
  - kicking a banked player removes their `money` entry.
  - `back` after the bank: `money` is `{}`, `banked` false; a second `bank` pays everyone present, including the late joiner.
  - `setAmount` then `back`: the amount stays (settings are not undone).
  - `navLabels` for: 2 players; 3 players unbanked; 3 players banked.
- [ ] **Step 2: Run.** Expected: fail.
- [ ] **Step 3: Implement** in `reduceLobby.ts`; `reducer.ts` routes by event type and phase.
- [ ] **Step 4: Run `npm run test:unit`.** Expected: pass (the old Phase 1 reducer tests that press `next` from the lobby now need a `bank` first: update them).
- [ ] **Step 5: Commit** — `feat: bank payout, amount setting and the start gate`.

---

### Task 3: Flow rules — numbers, auction order, walking the lots

**Files:**
- Create: `src/game/auction.ts`, `src/game/reduceFlow.ts`
- Modify: `src/game/reducer.ts`, `src/game/nav.ts`, `src/game/projections.ts` (phase names only)
- Delete: `src/screens/host/HostStarted.tsx`, `src/screens/player/StartedPage.tsx`; in `HostApp.tsx`, `PlayerApp.tsx` and `playerScreen.ts` replace them with a temporary "phase name" placeholder screen so the app builds (Tasks 10–15 replace it)
- Test: `src/game/reduceFlow.test.ts`, `src/game/auction.test.ts`, `src/game/nav.test.ts`

**Interfaces — Produces** (`auction.ts`):

```ts
export function stageGift(p: Progress): GiftNo | null;                 // queue[pos]
export function ownerOf(s: GameState, giftNo: GiftNo): PlayerId | null;
export function canBid(s: GameState, id: PlayerId, giftNo: GiftNo): boolean;
  // joined, has not won, money > 0, is not the owner
export function afterLot(s: GameState): 'nextLot' | 'reauction' | 'results';
```

**Rules (design doc §4.2–4.4, 4.7):**
- `next` in the lobby (gate passed): push; assign numbers; `phase 'numbers'`.
  - Nobody has a number yet: numbers 1..N in a shuffled order (`shuffle` with the event's `seed`).
  - Otherwise players who already have one keep it, and each player without one takes the lowest number not in use, in `order` of joining. Any new assignment sets `order` to `null`.
- `next` in `numbers`: push; `phase 'auctionStart'`.
- `next` in `auctionStart`: push; if `order` is `null`, set it to the shuffled list of every assigned number; then `round 1`, `queue = order`, `pos 0`, `phase 'giftUp'`.
- `next` in `giftUp`: Task 4 (start bidding).
- `next` in `sold` / `passed`: push; then by `afterLot`:
  - `'nextLot'`: `pos + 1`, `phase 'giftUp'`, clear `result`.
  - `'reauction'`: `round 2`, `queue = passed`, `pos 0`, `phase 'giftUp'`.
  - `'results'`: `phase 'results'`.
- `afterLot`:
  1. Collect the gifts not yet settled: the rest of this round's queue, plus `passed` when in round 1.
  2. If none of them has a player who `canBid` it, the answer is `'results'` (the early end of §4.7).
  3. Else if the queue has a next lot, `'nextLot'`.
  4. Else if round 1 and `passed` is not empty, `'reauction'`.
  5. Else `'results'`.
- `next` in `results` does nothing. `back` everywhere is the existing pop.

**Labels:**

| phase | back | next |
|---|---|---|
| numbers | 回到大廳 | 拍賣開始 |
| auctionStart | 回到禮物號碼 | 抽第一件 |
| giftUp | 回到上一件 (first lot of round 1: 回到拍賣開始) | 開始出價 |
| bidding | 取消這件的出價 | 下一件, blocked: 「倒數結束後才能按下一件」 |
| sold | 取消這次成交 | 下一件 / 流標重拍 / 看結果 (by `afterLot`) |
| passed | 這件重新出價 | same as sold |
| results | 回到最後一件 | `null` |

`backConfirm`:
- bidding: 「取消這件的出價？」 / 「這件的出價會全部取消，回到上場畫面」 / 「取消出價」
- sold: 「取消這次成交？」 / 「剛剛這件的成交會取消，錢退回去，這件重新介紹、重新出價」 / 「取消成交」
- passed: 「這件重新出價？」 / 「回到這件的上場畫面，重新出價」 / 「重新出價」

- [ ] **Step 1: Write the failing tests.** Add `src/game/testing.ts` helpers `started(n, amount?)` (n players joined, banked, at `numbers`) and `toGiftUp(s)`.
  - numbers: after start with 5 players the numbers are a permutation of 1..5.
  - numbers stick: `back` to the lobby and `next` again with another seed gives the same `giftNo`.
  - back to the lobby, a 6th player joins, start: the five keep theirs and the new one has 6.
  - back to the lobby, kick the holder of 2, a new player joins, start: the new one has 2.
  - back to the lobby, kick the holder of 2, start with nobody new: numbers skip 2.
  - order sticks: from `giftUp` lot 1, `back` then `next` with another seed puts the same gift on stage.
  - order redraws: after a kick in the lobby `order` is `null`, and the next draw contains exactly the current numbers.
  - `afterLot` on hand-built states: mid-round → `'nextLot'`; round 1 ended with `passed [4]` → `'reauction'`; round 1 ended with nothing passed → `'results'`; round 2 ended → `'results'`; one player without a gift and the only gift left is theirs → `'results'`; two players left, two gifts left, each brought one → `'nextLot'`.
  - `navLabels` for every row of the table, and `backConfirm` for bidding, sold and passed.
- [ ] **Step 2: Run.** Expected: fail.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `npm run test:unit` and `npm run build`.** Expected: pass. The e2e suite is expected to be red from here until Task 10; do not fix it yet.
- [ ] **Step 5: Commit** — `feat: gift numbers, auction order and the walk through the lots`.

---

### Task 4: Bidding rules

**Files:**
- Create: `src/game/reduceBid.ts`
- Modify: `src/game/auction.ts`, `src/game/reducer.ts`
- Test: `src/game/reduceBid.test.ts`

**Interfaces — Produces** (`auction.ts`):

```ts
export interface BidSeat { money: number; price: number; count: number; isLeader: boolean; leaderCount: number }
export function bidReach(kind: BidKind, seat: BidSeat): number;        // the amount this press would bid
export function bidAccepted(kind: BidKind, seat: BidSeat): boolean;    // money and leadership only; not ownership, not winners
export function someoneCanStillBid(s: GameState): boolean;             // public status line; ignores ownership
```

**Rules (design doc §4.5):**
- `next` in `giftUp`: push; `bidSeq + 1`; `phase 'bidding'`; `bid = { seq: bidSeq, price 0, count 0, leaders [], deadline: now + BID_MS, mine {}, outbid {} }`.
- A `bid` intent is accepted only if all hold: the phase is `bidding`; `intent.seq === bid.seq`; `intent.at <= bid.deadline`; the player `canBid` the stage gift; `bidAccepted`. A rejected bid changes nothing.
- `bidReach`: plus kinds reach `price + step`; `allin` reaches `money`.
- `bidAccepted`:
  - a sole leader (`isLeader && leaderCount === 1`): never.
  - plus kinds: `reach <= money`.
  - `allin`: `money > price`; or `money === price && count > 0 && !isLeader` (全押跟價).
- On acceptance: `count + 1`; `mine[id] = reach`; `deadline = intent.at + BID_MS`; remove `outbid[id]`.
  - `reach > price`: every former leader other than the bidder goes into `outbid`; `leaders = [id]`; `price = reach`.
  - `reach === price` (全押跟價): `leaders` gains the bidder.
- `someoneCanStillBid`: some player who has not won and has money > 0, for whom `allin` or any plus kind is `bidAccepted`. It must not look at who owns the gift (§4.5 「還能出價」怎麼算).

- [ ] **Step 1: Write the failing tests.** Helper `bidding(n, amount)` returns a state in `bidding` with a known owner of the stage gift, and `bid(s, id, kind, at?)` reduces a bid intent with the current `seq`.
  - +50 from 0: price 50, count 1, leaders `[A]`, deadline `at + 15000`.
  - A +50 and B +50 reduced one after the other (two presses in the same instant): both count, price 100, leaders `[B]`.
  - A +50, B +100: price 150, leaders `[B]`, `outbid` has A, `mine` is `{A: 50, B: 150}`.
  - the sole leader's +50 and all-in are both rejected.
  - +500 at price 600 with 1,000: rejected.
  - all-in at price 300 with 1,000: price 1,000, leaders `[A]`.
  - 全押跟價: A all-in (1,000), B all-in: leaders `[A, B]`, price 1,000, count 2, deadline restarted; C all-in: three leaders.
  - a tie-list member cannot all-in again.
  - a tie-list member with more money can raise: A has 1,500 and bids up to 1,000, B (1,000) all-in ties, A +50 → price 1,050, leaders `[A]`, `outbid` has B.
  - all-in below the price is rejected.
  - the owner's bid is rejected and the state is unchanged (`toBe` the same object).
  - a player who already won is rejected.
  - `at` one ms after the deadline is rejected; `at` equal to the deadline is accepted.
  - a bid with the previous `seq` is rejected after `back` and `next` restart the bidding.
  - a bid arriving in `sold` is rejected.
  - `someoneCanStillBid`: true with no bids; false once a sole leader holds a price nobody else can reach; **two players P and O left, O brought the stage gift, P all-in → still true** (design doc §4.5 example).
- [ ] **Step 2: Run.** Expected: fail.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `npm run test:unit`.** Expected: pass.
- [ ] **Step 5: Commit** — `feat: bidding rules`.

---

### Task 5: Closing a lot, the draw, undo through everything

**Files:**
- Modify: `src/game/reduceBid.ts`, `src/game/reducer.ts`
- Test: `src/game/reduceClose.test.ts`, `src/game/undo.test.ts`

**Rules (design doc §4.6, 4.7, §5):**
- `expire` closes the lot only in `bidding` and only when `now >= bid.deadline`. `closeLot` closes it in `bidding` at any time. Neither pushes history.
- Closing with `count === 0`: `phase 'passed'`, `result { kind: 'passed' }`; the gift goes to `passed` in round 1, to `unsold` in round 2.
- Closing with bids: the winner is the sole leader, or `pick(leaders, seed)`. The winner pays `price`. `won[winner] = { giftNo, price, byDraw: leaders.length > 1 }`. `phase 'sold'`, `result { kind: 'sold', winner, price, tied: leaders }`. `bid` becomes `null`.

- [ ] **Step 1: Write the failing tests.**
  - `expire` before the deadline changes nothing; at the deadline it closes.
  - sold: the winner's money drops by the price; nobody else's changes; `won` is recorded.
  - the draw: three leaders; over seeds 1..30 every winner is one of the three and at least two different players win; the two losers keep their money; `byDraw` is true.
  - passed in round 1 lands in `passed`; in round 2 in `unsold` and not back in `passed`.
  - a full game with 3 players reduced end to end (each gift sold to a non-owner) reaches `results`, and `next` there does nothing.
  - re-auction: lot 1 passes, the others sell, `next` after the last lot starts round 2 with `queue [thatGift]`.
  - undo, each as its own test:
    - `back` in `bidding` returns to `giftUp` with `bid` null;
    - `back` in `sold` returns to that lot's `giftUp`, the money is refunded and `won` no longer has the winner;
    - `back` in `giftUp` of lot 2 returns to lot 1's `sold` screen with its result intact, and a second `back` cancels that sale;
    - `back` from `results` returns to the last lot's `sold` / `passed`;
    - pressing `back` until it stops ends in the unbanked lobby with `money {}`, while `giftNo`, `order` and `settings` are unchanged.
- [ ] **Step 2: Run.** Expected: fail.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `npm run test:unit`.** Expected: pass.
- [ ] **Step 5: Commit** — `feat: closing lots, the tie draw, undo across the auction`.

---

### Task 6: What phones may see — public and private projections

**Files:**
- Modify: `src/game/projections.ts`, `src/game/hydrate.ts`
- Test: `src/game/projections.test.ts`

**Interfaces — Produces:**

```ts
export interface PublicLot { giftNo: GiftNo; round: 1 | 2; n: number; total: number }   // n is 1-based
export interface PublicBid { seq: number; price: number; count: number; deadline: number; tiedCount: number; open: boolean }
export type PublicResult = { kind: 'sold'; winner: PlayerId; price: number; tiedCount: number } | { kind: 'passed' };
export interface ResultCard { playerId: PlayerId; got: { giftNo: GiftNo; owner: PlayerId; price: number; byDraw: boolean } | null }
export interface Reveal { cards: ResultCard[]; unsold: { giftNo: GiftNo; owner: PlayerId }[] }
export interface PublicState {
  code: string; phase: Phase; players: Record<PlayerId, Player>; joinOpen: boolean;
  amount: Amount; banked: boolean; giftCount: number;
  lot: PublicLot | null; bid: PublicBid | null; result: PublicResult | null;
  holders: Record<PlayerId, GiftNo>;      // who has won which gift so far
  reveal: Reveal | null;                  // only in 'results'
}
export type BidStatus = 'none' | 'top' | 'tied' | 'outbid';
export interface PrivateState {
  status: PlayerStatus; joinError: JoinFailure | null;
  money: number; giftNo: GiftNo | null;
  bidStatus: BidStatus; myBid: number | null;
  drawLost: boolean;                      // was in the tie list of the sale on screen and did not win
}
```

- `tiedCount` is the number of leaders when there are two or more, else 0. `open` is `someoneCanStillBid`.
- The › label after a lot (`afterLot`) is not in `PublicState`: it depends on who brought the remaining gifts. Only the host computes it, through `navLabels`.
- `giftCount` is the number of players. `joinOpen` is still "the phase is `lobby`".
- `reveal.cards` are in joining order; `reveal.unsold` is in number order.
- `hydratePublic` / `hydratePrivate` restore every empty collection and every `null`.

- [ ] **Step 1: Write the failing tests.**
  - snapshots of `toPublic` for one hand-built state per phase, asserting the fields above.
  - **owner blindness:** build two `bidding` states that differ only in who brought the stage gift (swap two players' `giftNo`); `toPublic` of the two are deep-equal. The same for `giftUp`, `sold` and `passed`.
  - **status blindness:** two players P and O left without gifts, P all-in. `toPublic(...).bid` is deep-equal whether the stage gift is O's or a third player's.
  - before `results`, `JSON.stringify(toPublic(s))` contains none of: any money value key (`"money"`), `"giftNo"` as a per-player map, `"leaders"`, `"mine"`, `"outbid"`.
  - `reveal` in `results`: a winner's card has the right owner and price; a player with no gift has `got: null`; an unsold gift is listed with its owner.
  - `toPrivate`: money and own gift number; `bidStatus` is `'top'` for the sole leader, `'tied'` for a tie-list member, `'outbid'` for someone in `outbid`, `'none'` otherwise and outside `bidding`; `myBid` only during `bidding`; `drawLost` true only for the losers of a draw while the phase is `sold`.
  - the owner of the stage gift and a non-owner with the same money and no bid have deep-equal `toPrivate` apart from `giftNo`.
  - `hydratePublic(rtdbRoundTrip(toPublic(s)))` deep-equals `toPublic(s)` for a lobby state and a `bidding` state with no bids; the same for `hydratePrivate`.
- [ ] **Step 2: Run.** Expected: fail.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `npm run test:unit` and `npm run build`.** Expected: pass.
- [ ] **Step 5: Commit** — `feat: public and private views of the auction`.

---

### Task 7: Net — server time, queued bids before expiry, the expiry timer

**Files:**
- Create: `src/net/serverTime.ts`, `src/screens/host/useLotExpiry.ts`
- Modify: `src/net/referee.ts`, `src/net/intents.ts`, `src/net/hooks.ts`, `src/net/sweep.ts` (reuse the offset reader), `src/screens/host/HostApp.tsx`
- Test: `src/net/referee.emu.test.ts`, `src/net/serverTime.test.ts`

**Interfaces — Produces:**
- `watchServerOffset(db: Database, cb: (offsetMs: number) => void): () => void` and the hook `useServerOffset(): number` (0 until known). `serverNow(db)` in `sweep.ts` keeps its signature.
- `sendBid(db: Database, code: string, bid: { playerId: PlayerId; kind: BidKind; seq: number }): Promise<void>` writes the intent with `at: serverTimestamp()`.
- `Referee.dispatchHost` waits for `Referee.settled` before queueing: `settled: Promise<void>` resolves once every intent that existed when the referee started has been queued, in key order. Implement with one `get` of the intents before attaching `onChildAdded`; the `seen` set removes duplicates.
- `useLotExpiry(state: GameState, offset: number, dispatch: (e: HostEvent) => void): void`: while the phase is `bidding`, one timer at `deadline + GRACE_MS` in server time (at once if that is past), re-armed whenever the deadline changes, dispatching `{ type: 'expire', now, seed }`.
- `HostApp.dispatch` fills `seed` (a random 32-bit integer) and `now` (server time) itself: screens call `onNext()` and `onCloseLot()` with no arguments.

- [ ] **Step 1: Write the failing tests** (emulator, in `referee.emu.test.ts`).
  - a bid intent from a second client is reduced: `public.bid.price` becomes 50 and the bidder's private `bidStatus` is `'top'`.
  - **reload during a countdown:** seed a room in `bidding` whose deadline is 5 s in the past and one queued bid whose `at` is before that deadline. Start a referee and call `dispatchHost({ type: 'expire', ... })` at once. Expected final state: still `bidding`, `count 1`, a new deadline.
  - the same room without the queued bid: the same `expire` leaves the room in `passed`.
  - a bid written after the deadline is removed from `intents` and changes nothing.
  - `serverTime.test.ts`: `watchServerOffset` reports the emulator's offset as a finite number.
- [ ] **Step 2: Run `npm run test:emu`.** Expected: fail.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `npm run test`.** Expected: pass.
- [ ] **Step 5: Commit** — `feat: bids over the wire, queued bids before expiry, the lot timer`.

---

### Task 8: Host controls — reasons in a tooltip, extra buttons, confirm before ‹

**Files:**
- Create: `src/components/TipButton.tsx`, `src/components/TipButton.module.css`, `src/components/keyPress.ts` (holds `KEY_PRESS_MS`, moved out of `HostControls.tsx`)
- Modify: `src/components/HostControls.tsx`, `src/components/HostControls.module.css`, `src/components/ConfirmDialog.tsx`
- Test: `e2e/controls.spec.ts` (new)

**Mockups:** `lobby-host.html?v=next-tip`, `?v=bank-tip`, `?v=banked-tip`; `bidding-host.html?v=next-tip`, `?v=cancel`. Style guide §4.2 for the tooltip and the button sizes.

**Interfaces — Produces:**
- `TipButton` props: `label: ReactNode; tip: string | null; blocked: boolean; onPress: () => void; variant: 'next' | 'tool'; showTip?: number` plus a forwarded ref.
  - `blocked` sets `aria-disabled="true"` (not `disabled`, so it still takes hover and focus) and ignores presses.
  - The tooltip shows on hover (inside `@media (hover: hover)`), on `:focus-visible`, and for 2 s each time `showTip` changes.
- `HostControls` props: `labels: NavLabels; onBack: () => void; onNext: () => void; children?: ReactNode`. `children` render to the left of ‹ (the bank button, 提早成交).
  - A blocked › no longer shows a permanent bubble. Pressing → / Page Down while it is blocked shows its tooltip for 2 s.
  - With `labels.backConfirm` set, ‹ (click or key) opens a `ConfirmDialog` instead of stepping. The dialog closes by itself when `labels.stepKey` changes.
- `ConfirmDialog` gains `cancelLabel?: string` (default 「取消」). The back confirms and the early-close confirm pass 「先不要」.

- [ ] **Step 1: Write the failing e2e tests** (a room with 3 phones joined through `joinAs`).
  - unbanked lobby: 「開始遊戲」 is `toBeDisabled()`; no reason text is visible; hovering it shows 「先按銀行發錢」; moving away hides it.
  - pressing `ArrowRight` shows the same tooltip, and it is hidden again within 3 s.
  - pressing `ArrowLeft` twice within 150 ms on a screen with ‹ steps back once (the deferred Phase 1 check).
  - with a confirm dialog open, `ArrowLeft` and `ArrowRight` do nothing (the deferred Phase 1 check).
  - (uses Task 9's bank; mark `test.fixme` until Task 9, then enable) in `bidding`, ‹ opens 「取消這件的出價？」 with 「先不要」 and 「取消出價」; 「先不要」 closes it and bidding continues.
- [ ] **Step 2: Run.** Expected: fail.
- [ ] **Step 3: Implement.** Keep the existing key handling (`KEY_PRESS_MS` press feedback, ignored while a modal is open or a field has focus).
- [ ] **Step 4: Run `npm run test:unit` and `npm run test:e2e -- controls`.** Expected: pass.
- [ ] **Step 5: Commit** — `feat: blocked reasons in tooltips, confirm before undoing a lot`.

---

### Task 9: Lobby — amount setting, settings summary, the bank; the phone wallet

**Files:**
- Modify: `src/screens/host/HostLobby.tsx`, `HostLobby.module.css`, `SettingsModal.tsx`, `HostApp.tsx`, `src/screens/player/WaitingPage.tsx`, `player.module.css`, `PlayerApp.tsx`, `src/components/PhoneShell.tsx`
- Create: `src/screens/host/BankButton.tsx`, `src/screens/player/useMoneyArrival.ts`
- Test: `e2e/bank.spec.ts` (new), `e2e/helpers.ts`

**Mockups:** `lobby-host.html` (default, `few`, `bank`, `banked`, `settings`, `settings-locked`, `twenty`), `waiting-phone.html` (default, `bank`, `banked`).

**Interfaces:**
- Consumes: `bankState`, `TipButton`, `HostControls` children, `PrivateState.money`.
- Produces: `HostLobby` props gain `onBank: () => void` and `onSetAmount: (a: Amount) => void`. `PhoneShell`'s `wallet` is now the player's real money on every joined screen. e2e helpers `bank(host)` and `startGame(host)` (bank, then 開始遊戲).

**Behaviour:**
- Room card: fills the left column; under the QR code a dashed divider and the summary 「每人 1,000 元」; then 設定.
- Settings: 「每人金額」 with 500 / 1,000 / 2,000 above 主持人網址. After the bank it is locked, with 「已經發錢了。要改的話，先按 ‹ 收回」.
- Bank button, bottom right, left of ‹ ›:
  - `ready`: 「🏦 銀行」.
  - `too-few`: blocked, tooltip 「至少 3 人才能發錢」.
  - `done`: grey 「🏦 已發錢」, blocked, tooltip 「要重發的話，先按 ‹ 收回」.
- Bank animation on the host: coins fly to each avatar and 「+1,000」 pops under it, once, when `banked` turns true while the lobby is on screen. A reload of a banked lobby does not replay it.
- Phone: the wallet shows 💰 0 until paid. When this phone's money goes from 0 to more while the waiting page is open, play the coin animation and 「🪙 1,000 元到手！」 once. A player who joins after the bank sees it once on arrival. A reload does not replay it (`useMoneyArrival` keeps the last seen amount per player id in `sessionStorage`).

- [ ] **Step 1: Write the failing e2e tests.**
  - 2 phones: the bank button is disabled with its tooltip; a third joins and it enables.
  - settings: pick 2,000; the summary reads 「每人 2,000 元」; press the bank; each phone's wallet reads 「💰 2,000」 and shows 「2,000 元到手！」; the button reads 「🏦 已發錢」.
  - settings after the bank: the amount buttons are disabled and the locked note shows.
  - ‹ 「收回發的錢」: every wallet is back to 「💰 0」 and the amount can be changed again.
  - a fourth phone joining after the bank has 「💰 2,000」.
  - reload a banked phone: the wallet is right and 「到手」 is not shown.
  - 20 players, unbanked: nothing overlaps (compare bounding boxes of the last player card, the bank button, ‹ › and the toolbar), nothing leaves the 1280×720 stage.
- [ ] **Step 2: Run.** Expected: fail.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `npm run test:unit` and `npm run test:e2e -- bank controls`.** Expected: pass; un-fixme the Task 8 test.
- [ ] **Step 5: Commit** — `feat: the bank, the amount setting and the phone wallet`.

---

### Task 10: Numbers, auction start and gift-up screens

**Files:**
- Create: `src/components/GiftBadge.tsx`, `src/screens/host/Roster.tsx`, `HostNumbers.tsx`, `HostAuctionStart.tsx`, `HostGiftUp.tsx` (CSS modules alongside), `src/screens/player/NumbersPage.tsx`, `AuctionStartPage.tsx`, `GiftUpPage.tsx`
- Modify: `HostApp.tsx`, `PlayerApp.tsx`, `playerScreen.ts`, `playerScreen.test.ts`
- Test: `e2e/flow.spec.ts` (new), and repair the Phase 1 e2e specs

**Mockups:** `numbers-host.html` (+`twenty`), `numbers-phone.html`, `auction-start-host.html` (+`twenty`), `auction-start-phone.html`, `gift-up-host.html` (default, `first`, `reauction`), `gift-up-phone.html` (+`reauction`).

**Interfaces — Produces:**
- `Roster` props: `players: Record<PlayerId, Player>; online: Record<PlayerId, true>; holders: Record<PlayerId, GiftNo>`. Avatar, name, 離線 tag, and 「N 號禮物」 for holders. Two columns; 10 rows each at 17–20 players.
- `GiftBadge` props: `no: GiftNo; size: number`.
- `PlayerScreen` becomes `'loading' | 'missing-room' | 'ended' | 'join' | 'kicked' | Phase` with `'lobby'` shown as the waiting page. Remove `'waiting'` and `'started'`.
- `lotLabel(lot: PublicLot): string` in `src/game/nav.ts`: 「第 3 件／共 16 件」, and 「流標重拍 第 1 件／共 2 件」 in round 2.

**Copy:**
- Numbers host: 「看自己的手機，把號碼寫在便利貼上！」, 「把便利貼貼在禮物上」, 「共 N 件禮物」, 「貼好後把禮物集中到前面」.
- Numbers phone: 「你的禮物是 N 號」, 「把號碼寫在便利貼上」 / 「貼好後把禮物集中到前面」, 「誰帶幾號只有自己知道」.
- Auction start host: 「拍賣會開始，各位準備好了嗎？」. Phone: 「準備好血拚了嗎？」 and 「你有 1,000 元」.
- Gift up, host and phone: the lot label, the gift badge, 「N 號禮物」. Round 2 adds the 「流標重拍」 tag and 「只有還沒拿到禮物的人能出價」.

- [ ] **Step 1: Write the failing tests.**
  - unit `playerScreen`: each phase maps to its screen for a joined player.
  - unit `lotLabel`: both rounds.
  - e2e `'from the lobby to the first gift'`: 4 phones; `startGame`; the host shows 「共 4 件禮物」; each phone shows a number, and the four numbers are 1..4 with no repeat; › 拍賣開始; each phone shows its money; › 抽第一件; host and every phone show 「第 1 件／共 4 件」 and the same gift number; ‹ shows 「回到拍賣開始」 and works; › again shows the same gift.
  - e2e: a late phone opening the room after 開始遊戲 sees 「遊戲已經開始了，等下一場吧」; after the host goes back to the lobby it can join.
  - e2e: close one phone at 禮物號碼; the roster marks it 離線.
- [ ] **Step 2: Run.** Expected: fail.
- [ ] **Step 3: Implement.** Then repair the Phase 1 specs that assumed 「遊戲開始了！」: they now use `startGame` and assert the numbers screen.
- [ ] **Step 4: Run `npm run test:unit` and `npm run test:e2e`.** Expected: the whole e2e suite is green again.
- [ ] **Step 5: Commit** — `feat: numbers, auction start and gift-up screens`.

---

### Task 11: Host bidding screen and early close

**Files:**
- Create: `src/components/Countdown.tsx`, `src/components/useCountdown.ts`, `src/screens/host/HostBidding.tsx` (+ CSS module)
- Modify: `HostApp.tsx`
- Test: `src/components/useCountdown.test.ts`, `e2e/bidding-host.spec.ts`

**Mockup:** `bidding-host.html` (default, `none`, `tie`, `closed`, `reauction`, `confirm-sell`, `confirm-tie`, `confirm-nobid`, `twenty`). Layout per design doc §9: lot label to the right of the gift box above 「N 號禮物」; 提早成交 bottom left, 56 high; ‹ › 68 high.

**Interfaces — Produces:**
- `secondsLeft(deadline: number, nowMs: number): number` — `ceil` of the remaining seconds, clamped to 0..15. `useCountdown(deadline, offset)` re-renders on each change.
- `Countdown` props: `seconds: number; size: 'host' | 'phone'`.
- `HostBidding` props: `pub: PublicState; online; labels; onBack; onNext; onCloseLot: () => void`.

**Status text (design doc §4.5 table):**

| condition | lines |
|---|---|
| `count === 0` | 「還沒有人出價」 / 「沒人出價就流標」 |
| `tiedCount >= 2` | 「N 次出價」 / 「N 個人同價！」 |
| `open` | 「N 次出價」 / 「還可以加價！」 |
| otherwise | 「N 次出價」 / 「沒有人能再加價了」 |

**Early close:** the button reads 「提早成交（目前最高價）」, or 「提早流標」 with no bids. It always confirms first, with 「先不要」 and the button's own verb:
- bids, no tie: 「提早成交？」 / 「現在就以 650 元成交，不等倒數」
- tie: 「提早成交？」 / 「現在就結束，3 個人同價，抽籤決定」
- no bids, round 1: 「提早流標？」 / 「這件沒人出價，現在結束就是流標，最後會再拿出來拍」
- no bids, round 2: 「提早流標？」 / 「這件沒人出價，現在結束就是流標，這件就不再拍了」

The confirm closes by itself when `stepKey` changes (the lot ended under it) and its text follows the live state while open.

- [ ] **Step 1: Write the failing tests.**
  - unit `secondsLeft`: 15,000 ms left → 15; 14,001 → 15; 14,000 → 14; 1 → 1; 0 and negative → 0; 20,000 → 15.
  - e2e (3 phones, bidding driven through the UI once Task 12 lands; until then drive bids with `adminDb` writes to `intents`): 「還沒有人出價」 at start; after one bid 「1 次出價」 and 「還可以加價！」 and the price; › is disabled with its tooltip.
  - e2e: 提早成交 → confirm text has the live price → confirm → the sold screen placeholder (Task 14) is reached, i.e. `public.phase` is `sold` (read with `adminDb`).
  - e2e: no bids → 「提早流標」 → `public.phase` is `passed`.
  - e2e: let one countdown run out with a bid placed: within 20 s the phase is `sold` without any host press.
- [ ] **Step 2: Run.** Expected: fail.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `npm run test:unit` and `npm run test:e2e -- bidding-host`.** Expected: pass.
- [ ] **Step 5: Commit** — `feat: host bidding screen and early close`.

---

### Task 12: Phone bidding screen

**Files:**
- Create: `src/screens/player/bidView.ts`, `BiddingPage.tsx`, `bidding.module.css`, `OwnerToast.tsx`
- Modify: `PlayerApp.tsx`
- Test: `src/screens/player/bidView.test.ts`, `e2e/bidding-phone.spec.ts`

**Mockup:** `bidding-phone.html` (default, `none`, `top`, `tied`, `follow`, `confirm`, `own`, `own-before`, `won`, `reauction`). The `outbid` variant is Task 13.

**Interfaces — Produces:**

```ts
export interface BidViewInput { money: number; price: number; count: number; status: BidStatus }
export interface BidView {
  enabled: Record<BidKind, boolean>;
  allinLabel: string;                          // 「全押 1,000」 or 「全押跟價 1,000」
  hint: { text: string; at: 'plus100' | 'plus500' | 'all'; tone: 'plain' | 'top' | 'tied' } | null;
}
export function bidView(i: BidViewInput): BidView;
```

- `enabled` is `bidAccepted` from Task 4, with `isLeader` / `leaderCount` derived from `status` (`top` → sole leader, `tied` → a tie-list member).
- `allinLabel` is 「全押跟價 X」 when `money === price && count > 0`, else 「全押 X」, X being the money.
- `hint`, first match wins:
  1. `top` → 「你現在出價最高！」, at `all`, tone `top`.
  2. `tied` → 「你跟別人同價，等倒數結束抽籤」, at `all`, tone `tied`.
  3. no plus button enabled → 「錢不夠再加價了」, at `all`.
  4. some plus button disabled → 「出到 X 元，錢不夠」 under the cheapest disabled one, X being what that button would reach (`at` is `plus100` or `plus500`).
  5. else `null`.
- **`bidView` never takes ownership as an input.** The owner's phone renders exactly like anyone's.

**Behaviour:**
- A plus button sends `sendBid` at once. 全押 (and 全押跟價) first asks 「確定全押 1,000 元？」 / 「拍到就花光，不能再標別的了」; the dialog closes by itself if the lot ends or `seq` changes.
- The owner pressing any bid button, 全押 included, gets only the private toast 「🤫 這是你帶的，不能標喔」 for about 2.6 s. Nothing is sent and no dialog opens. The phone knows it is the owner from its private `giftNo` and the public `lot.giftNo`.
- 「你出到 X 元，得標才扣錢」 shows once `myBid` is set. The line keeps its height when empty, so nothing moves.
- A player in `holders` sees no bid buttons: 「你已經拿到 N 號禮物了，接下來看戲吧！」.
- Rejected bids give no feedback.
- **Short screens:** at 390×664 and at 375×548, the three plus buttons, 全押 and the 「你出到」 line are all inside the viewport without scrolling, in every state. Below 600 px of height the gift card collapses to one line of text (lot label and 「N 號禮物」, no picture). Bid buttons never go under 56 px high.

- [ ] **Step 1: Write the failing tests.**
  - unit `bidView`, one case per mockup variant with its exact numbers: default (650, money 1,000: +500 disabled, hint 「出到 1,150 元，錢不夠」 at `plus500`); `none`; `top`; `tied`; `follow` (price 1,000, money 1,000, count 1: only 全押 live, label 「全押跟價 1,000」, hint 「錢不夠再加價了」); plus a case with +100 and +500 both disabled (hint at `plus100`), and a tied member with spare money (plus buttons live).
  - e2e: A presses +50 → A sees 「你現在出價最高！」, all four buttons disabled, 「你出到 50 元，得標才扣錢」; B sees price 50 and live buttons.
  - e2e: 全押 opens the confirm; 取消 sends nothing; confirming sets the price to the wallet amount.
  - e2e: the owner presses +50: the toast shows, the price stays 0, no intent is left in `intents` (`adminDb`).
  - e2e: a phone that already won shows the 看戲 line and no bid buttons on the next lot.
  - e2e at 390×664 and 375×548: all four buttons and the 「你出到」 line are `toBeInViewport({ ratio: 1 })`, with and without the hint bubble.
  - e2e: close a phone mid-bidding and reopen it: the wallet, 「你出到」 and the top status are as before.
- [ ] **Step 2: Run.** Expected: fail.
- [ ] **Step 3: Implement.** Replace the `adminDb` bid seeding in Task 11's e2e with real phone presses.
- [ ] **Step 4: Run `npm run test:unit` and `npm run test:e2e -- bidding`.** Expected: pass.
- [ ] **Step 5: Commit** — `feat: phone bidding screen`.

---

### Task 13: The outbid sign — Santa drops in, snaps the sign on the way out

**Files:**
- Create: `src/screens/player/OutbidSign.tsx`, `OutbidSign.module.css`, `src/assets/santa-peek.svg`
- Modify: `BiddingPage.tsx`
- Test: `e2e/outbid.spec.ts`

**Mockup:** `bidding-phone.html?v=outbid` and `?v=outbid&play` (the full sequence). Copy its CSS: geometry, keyframes and timings are the spec (design doc §4.5).

**Behaviour:**
- Shown while `bidStatus === 'outbid'`. The sign is 3/4 of the controls' width, centred, above the bid buttons, raised 16 px by an offset that takes no layout space. Below 700 px of viewport height the raise is 0: checked on the mockup with a price of 1,950, the raise makes Santa's hat cover part of 「元」 at 390×664, 375×600 and 375×548, and without it he clears both 「元」 and the countdown at all three.
- The bid buttons do not move when it appears or leaves.
- Enter (the status turns to `outbid` while the page is open): Santa holds the sign and comes down from above the screen on a candy-cane rope (0.55 s down, 0.65 s settle and sway), then the rope pulls away (0.25 s).
- Leave (the status stops being `outbid`: the player bid again, or the lot ended): Santa snaps the sign where he holds it; the two halves and Santa fade (0.7 s). Then the element is removed.
- No replay: if the status is already `outbid` when the page mounts (a reload, or coming back to the tab), show the settled sign with no entrance. Another higher bid from someone else while it hangs does not replay it.
- `prefers-reduced-motion`: fade in and out only.
- The sign has `role="status"`; Santa, rope, mittens and the two halves are `aria-hidden`.

- [ ] **Step 1: Write the failing e2e tests** (3 phones, amount 2,000 so prices reach four digits).
  - A +50, B +50: A shows 「你被超過了！」; record the bounding boxes of +50 and 全押 on A before and after: unchanged.
  - A presses +100: within 2 s the sign is gone, and the buttons' boxes are still unchanged.
  - with the sign showing, reload A: the sign is there and the element carries no entrance class (`data-entered="false"`).
  - **nothing covered:** push the price to 1,950 with the sign showing on A; at 390×664 and at 375×548, Santa's box intersects neither the price text's box nor the countdown's box.
  - with `page.emulateMedia({ reducedMotion: 'reduce' })`: the sign appears and the rope element is not rendered.
- [ ] **Step 2: Run.** Expected: fail.
- [ ] **Step 3: Implement.** If the "nothing covered" test fails at 375×548, move Santa's horizontal position within the sign for that height only; do not shrink the price or the countdown.
- [ ] **Step 4: Run `npm run test:e2e -- outbid bidding`.** Expected: pass.
- [ ] **Step 5: Commit** — `feat: the outbid sign with Santa`.

---

### Task 14: Sold and passed screens

**Files:**
- Create: `src/components/Confetti.tsx` (+ CSS module), `src/screens/host/HostSold.tsx` (+ CSS module), `src/screens/player/SoldPage.tsx`
- Modify: `HostApp.tsx`, `PlayerApp.tsx`
- Test: `e2e/sold.spec.ts`

**Mockups:** `sold-host.html` (default, `tie`, `unsold`, `unsold-again`, `reauction-next`, `last`, `undo`, `undo-unsold`), `sold-phone.html` (default, `others`, `tie-won`, `tie-lost`, `unsold`, `unsold-again`).

**Copy:**
- Sold, host and every phone: 「7 號禮物由 小美 得標，650 元！」, with confetti once.
- After a draw add 「3 個人同價，抽籤決定！」.
- The winner's phone: 「你得標了！剩 350 元」 and 「等主持人按下一件（想當場拆的可以先拆）」.
- A draw loser's phone (`drawLost`): 「這次沒搶到，錢沒扣」.
- Everyone else's phone: 「等主持人按下一件」.
- Passed in round 1: 「14 號禮物這次沒人出價，最後會再拿出來拍」. Passed in round 2: 「14 號禮物重拍還是沒人出價」 and 「這件就不再拍了」. No confetti.
- The roster shows 「N 號禮物」 beside every holder.
- Never show who brought the gift.

- [ ] **Step 1: Write the failing e2e tests** (4 phones).
  - a normal sale: the sentence on the host and on all four phones; the winner's wallet and 「剩 … 元」 agree; the roster tags the winner.
  - a draw: two phones all-in at the same price, host 提早成交: the sentence, 「2 個人同價，抽籤決定！」, the loser's phone says 「這次沒搶到，錢沒扣」 and its wallet is unchanged.
  - passed: the round 1 sentence, and › reads 「下一件」.
  - ‹ on the sold screen: the confirm 「取消這次成交？」; confirming returns to 上場, the winner's wallet is refunded and the roster tag is gone.
  - ‹ on the passed screen: 「這件重新出價？」.
  - the last lot of round 1 with one passed gift: › reads 「流標重拍」, and the next screen carries the 「流標重拍」 tag.
  - reload a phone on the sold screen: the same screen, and the confetti element is not replayed (`data-played="false"`).
- [ ] **Step 2: Run.** Expected: fail.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `npm run test:e2e -- sold`.** Expected: pass.
- [ ] **Step 5: Commit** — `feat: sold and passed screens`.

---

### Task 15: Results page

**Files:**
- Create: `src/screens/host/HostResults.tsx` (+ CSS module), `src/screens/player/ResultsPage.tsx`
- Modify: `HostApp.tsx`, `PlayerApp.tsx`
- Test: `e2e/results.spec.ts`

**Mockups:** `results-host.html` (+`twenty`), `results-phone.html` (default, `nogift`, `end`).

**Behaviour (design doc §4.8):**
- Host: one card per player, in joining order: avatar, name, 「拿到 7 號禮物（阿傑 帶的）」, 「花了 650 元」. A draw winner's card has the 「同價抽籤」 tag. A player with no gift: 「沒拿到禮物」. Below the cards: 「沒拍出去：14 號（志豪 帶的）」 for each unsold gift. 16 players fit as 4×4 and 20 as 5×4, without scrolling. Cards are not clickable. No ›; ‹ is 「回到最後一件」.
- Phone: your own card first, framed: 「你拿到 7 號禮物（阿傑 帶的）」 / 「花了 650 元」 / 「剩 350 元」, or 「你沒拿到禮物」 / 「花了 0 元」 / 「剩 1,000 元」. Then everyone else's cards with only the gift and who brought it; then the unsold list. A 「往下滑看更多」 cue that hides once the bottom is reached.

- [ ] **Step 1: Write the failing e2e tests.**
  - 4 phones play to the end with one unsold gift and one player left without a gift (script the bids so that happens): the host shows four cards with the right owners, prices and tags, 「沒拿到禮物」 once, and the unsold line; there is no › button.
  - each phone's own card is first and its 「剩 … 元」 equals its wallet.
  - ‹ returns to the last lot's screen and › 看結果 comes back.
  - a host-screen test with 20 players reaching results through `adminDb`-seeded state: every card is inside the stage and none overlaps the toolbar or ‹.
- [ ] **Step 2: Run.** Expected: fail.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `npm run test:e2e -- results`.** Expected: pass.
- [ ] **Step 5: Commit** — `feat: results page`.

---

### Task 16: Anti-peek checks

**Files:**
- Test: `e2e/antipeek.spec.ts`

No production code is expected. A failure here is a bug in an earlier task: fix it there.

- [ ] **Step 1: Write the tests.**
  - **Bidding pixels:** 4 phones, nobody has bid. Screenshot the owner's phone and a non-owner's phone (same money) on the bidding screen with animations disabled (`animations: 'disabled'`) and the snow hidden by a test-only `data-test-still` attribute on `<html>`: the two PNGs are byte-identical, with no mask and no tolerance. Repeat on the 上場 screen.
  - **Bidding pixels after someone else bids:** a third player bids +50; the owner's and the non-owner's screenshots are identical again.
  - **Status text:** play until two players P and O have no gift. Case 1, the stage gift is O's: P goes all-in. Case 2 (a second room), the stage gift is a third player's and P goes all-in at the same price. The host's status lines are the same text in both.
  - **Host screen:** on 上場, bidding and sold, the host page's text contains no 「帶的」.
- [ ] **Step 2: Run `npm run test:e2e -- antipeek`.** Expected: pass on chrome and webkit. If the snow or the countdown makes the screenshots differ, freeze them through `data-test-still`, not by loosening the comparison.
- [ ] **Step 3: Commit** — `test: owner and non-owner phones are pixel-identical while bidding`.

---

### Task 17: Phase 1 carries — robustness

**Files:**
- Create: `src/components/ConnectionNotice.tsx` (+ CSS module), `src/net/connection.ts`
- Modify: `src/net/room.ts`, `src/session/storage.ts`, `src/net/hooks.ts`, `database.rules.json`, `HostApp.tsx`, `index.html`, `public/favicon.svg` (new)
- Test: `src/net/room.emu.test.ts`, `src/session/storage.test.ts`, `src/net/hooks.test.ts`, `e2e/cleanup.spec.ts`

- [ ] **Step 1: Write the failing tests.**
  - `createRoom`: when the first `persistDiff` fails (inject a failing persist through a parameter), the room's `meta` is deleted again and the call rejects.
  - `storage`: with a `Storage` whose every method throws, `saveHostKey` then `loadHostKey` returns the key (an in-memory fallback for this page load).
  - rules (emulator): writing `activity/{code}` with a number other than the server's `now` is refused; `persistDiff` still succeeds.
  - `usePresence` returns `{ status: 'loading' }` before its first snapshot (`Loadable<Record<PlayerId, true>>`); the claim list, the 找回自己 pointer and the host's 離線 tags render nothing presence-dependent while loading.
  - `e2e/cleanup.spec.ts`: the room just created is still there after the sweep.
  - e2e: with the host page's network cut (`context.setOffline(true)`) for 3 s, the host shows 「連線中斷，重新連線中…」; back online, it goes away.
- [ ] **Step 2: Run.** Expected: fail.
- [ ] **Step 3: Implement.**
  - `watchConnected(db, cb)` reads `.info/connected`. `ConnectionNotice` shows after 2 s of `false`, as a pill under the toolbar with `data-light-ui`. Copy is the designer's proposal.
  - `loadRoom` reads meta through `normalizeMeta` instead of repeating it.
  - Move `LoadingPage` from `KickedPage.tsx` to its own file.
  - `activity` rule: `.validate` requires `newData.val() === now`.
  - A favicon (the gift box), so `/favicon.ico` no longer 404s.
- [ ] **Step 4: Run `npm run test` and `npm run test:e2e`.** Expected: pass.
- [ ] **Step 5: Commit** — `fix: phase 1 carries: orphan rooms, blocked storage, presence loading, the offline notice`.

---

### Task 18: Phase 1 carries — UI and test minors

**Files:**
- Modify: `src/styles/global.css`, `src/screens/host/SettingsModal.tsx`, `HostLobby.module.css`, `src/components/ConfirmDialog.module.css`, `src/screens/player/JoinPage.tsx`, `ResumeBanner.tsx`, `player.module.css`, `e2e/feedback.spec.ts`, `e2e/polish.spec.ts`, `e2e/phase1.roleplay.spec.ts`
- Create: `src/components/dialogButtons.module.css`

- [ ] **Step 1: Write or tighten the tests first.**
  - `feedback.spec`: the drag-off test asserts 「建立房間」 is still enabled after the mouse is released outside, instead of reading the URL after 100 ms.
  - `polish.spec`: a copy that succeeds after a failed one shows the masked URL again; the copy-success line's `role="status"` element exists before the copy and only its text changes; the 20-player test puts the 10-character name on an online card and checks that the name's text box is inside its card.
  - `polish.spec`: on a 375-wide phone, the join error bubble's last line has more than one character.
  - `phase1.roleplay.spec`: the "two phones race for one avatar" step no longer depends on timing: both phones fill the form while the room is paused (the host page offline via `context.setOffline(true)`), both press 加入, then the host comes back; exactly one joins and the other sees the avatar-taken error.
- [ ] **Step 2: Run.** Expected: the new assertions fail.
- [ ] **Step 3: Implement.**
  - `text-wrap: pretty` on the phone error bubble.
  - One `button {}` block in `global.css`.
  - `dialogButtons.module.css` holds the dialog button styles that `ConfirmDialog` and `SettingsModal` both use.
  - `.toClaim` after `.btnSmall` in the CSS; `JoinPage` scrolls the claim section by a ref, not `title.parentElement`; the banner note is the button's `aria-describedby`.
- [ ] **Step 4: Run `npm run test:unit` and `npm run test:e2e`.** Expected: pass on both browsers, three runs in a row for the role-play spec.
- [ ] **Step 5: Commit** — `fix: phase 1 carries: copy feedback, error bubble wrapping, a steady avatar race test`.

---

### Task 19: Role-play acceptance and release

**Files:**
- Create: `e2e/phase2.roleplay.spec.ts`
- Modify: `e2e/helpers.ts` (`shot` takes the phase folder; `newPhone` takes a viewport, default 390×664)

**Script (1 host + 12 phones, amount 1,000; `test.setTimeout(900_000)`).** Screenshot the host and all phones after every numbered step into `test-results/roleplay/phase-2/<project>/`.

1. 11 phones join; the bank; a 12th joins after the bank and has 1,000. One phone uses 375×548.
2. 開始遊戲, 拍賣開始, 抽第一件.
3. Lot 1: two phones press +50 in the same tick (`Promise.all`); both count. Then a normal bidding war; let the countdown run out by itself.
4. Lot 2: nobody bids; 提早流標.
5. Lot 3: one phone goes all-in, two others 全押跟價; let the countdown run out; the draw picks one.
6. Lot 4: during the countdown, reload the host page; the countdown continues and a bid placed during the reload counts.
7. Lot 5: close one phone's whole browser context after it bids and reopen it from its saved state; it is still the top bidder.
8. Lot 6: sell, then ‹ 取消這次成交, then sell it to someone else.
9. Lots 7 to 12: sell with 提早成交 so that, by the end, one player has no gift and the last unsold gift is their own: the auction ends early and › reads 「看結果」.
10. Somewhere in step 9, bring the game to two players without gifts while the stage gift belongs to one of them; the other goes all-in; screenshot the host status line.
11. The re-auction of lot 2's gift happens if a player who can bid it is left; otherwise the early end skips it. Assert whichever the script produces, deliberately.
12. 看結果: check every card against the script's own ledger of who won what and for how much.

- [ ] **Step 1: Write the spec and run it on both browsers** — `npm run test:e2e -- phase2.roleplay`. Expected: pass, twice in a row.
- [ ] **Step 2: Review the screenshots with two fresh agents**, one as the host and one as a guest, each given the screenshots, `Task/Task.md`, both specs and the mockups, and asked to list every mismatch (as in Phase 1). Fix what is a bug; bring anything that is a design question to the user.
- [ ] **Step 3: Full verification** — `npm run build`, `npm run test`, `npm run test:e2e`. Expected: all pass.
- [ ] **Step 4: Ask the user before deploying.** When they agree:
  1. `npx firebase deploy --only database --project giftexchangeappdatabase` (rules first).
  2. Merge to `Master` and push; GitHub Pages deploys the client.
  3. Live smoke test: create a room, join with two browser profiles and one real phone, bank, play one lot to a sale, 結束派對.
- [ ] **Step 5: Hand over to the user for the real-phone trial**, with the list of open design points from Step 2.
