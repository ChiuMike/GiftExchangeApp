# End Party and Room Cleanup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The host can end the party from an icon in the top-right corner of every game screen, which deletes the room and shows 「派對結束了」 on the phones. Creating a room also deletes rooms idle for more than a day, and the database refuses writes that would bring a deleted room back.

**Architecture:**
- Every `persistDiff` also stamps `activity/{code}` with the server time. That is the room's last activity, and a top-level node that the sweep can query: rules cannot list `rooms`.
- `deleteRoom` nulls `rooms/{code}` and `activity/{code}` in one update.
- New rules accept a write to `rooms/{code}` only if the room already has `meta`, the write creates `meta/hostKey`, or the write deletes. So a late write from a phone or an old host window is refused once the room is gone.
- On the host, a toolbar component (icon, tooltip, confirm) sits in `HostApp`'s running screen. Confirming stops the referee, goes home, then deletes.
- On the phone, `playerScreen` tells "ended" from "missing" by whether this phone knew the room.

**Tech Stack:** React 19, TypeScript, Vite 8, Firebase RTDB + anonymous auth, Vitest 5 (node env), Playwright 1.66 (chrome + webkit), Firebase emulators (project `demo-gift-auction`).

**Spec:** `docs/superpowers/specs/2026-12-19-gift-auction-design.md`, §7 「右上角工具列」 and 「結束派對並刪除房間」, and §9 「房間清理」. Style guide: `docs/design/style-guide.md` §5 「右上角保留給工具列」. Mockups:
- `docs/design/phase-1/lobby-host.html` with `?v=end-party` and `?v=tip`
- `docs/design/phase-1/host-started.html`
- `docs/design/phase-0/bidding-host.html` with `?v=mute`
- `docs/design/phase-1/kicked-phone.html` with `?v=ended`

## Global Constraints

**Copy (verbatim):**
- Toolbar group label 「主持人工具」. Button name and tooltip 「結束派對」.
- Confirm: question 「結束派對並刪除房間？」. Note 「房間和所有資料都會立刻刪除，無法復原。」, a line break, then 「大家的手機會顯示「派對結束了」。」. Buttons 「取消」 and 「結束並刪除」.
- Phone: 「派對結束了，謝謝參加！」 and 「回首頁」. Unknown code: 「找不到這個房間」 (unchanged).

**Toolbar geometry (stage px):**
- Top `calc(40px + var(--space-4))` (56), right `var(--space-7)` (32), gap `var(--space-3)`.
- Button 44×44, icon only. White `--color-card`, `--stroke-md` outline, `--radius-md`, `--shadow-sm`, `--sink: 3px`. Icon 22px: the exit-door SVG from the mockup.
- Tooltip: below the button at `top: calc(100% + var(--space-2))`, centred, `padding: 4px 10px`, `--radius-sm`, `--color-text` background, `--color-text-on-dark` text, 16/800, `white-space: nowrap`, `pointer-events: none`.
  - It shows (opacity 0 → 1, 120ms) on `:hover` inside `@media (hover: hover)`, and on `:focus-visible`.

**Where the toolbar shows:** only where `HostApp` is `running`, that is the lobby and every game step. Never on 連線中, 連不上, 主畫面已經在其他視窗開啟, 沒有主持人權限 (NoHostKey) or 找不到這個房間.

**Buttons:** every `<button>` in `src` carries `data-press` (`sink` with a `--sink`, or `shrink`).

**Staleness:** a room is stale when `activity/{code}` is older than `STALE_AFTER_MS = 86_400_000` (24 h), measured against server time (`.info/serverTimeOffset`), never the bare client clock. A room with no `activity` entry (made before this feature) is never swept.

**Deploy order (finish step, not a task):**
1. Rules go first: `npx firebase deploy --only database --project giftexchangeappdatabase`. The new client writes `activity/`, which the old rules refuse.
2. Then push the client to Master.
3. Before both, list the existing rooms read-only with `npx firebase database:get /rooms --shallow --project giftexchangeappdatabase`. Delete any of them only with the user's consent.

Every push or deploy needs the user's fresh consent.

**Test commands** (Bash: prefix emulator runs with `export PATH="/c/Program Files/Eclipse Adoptium/jdk-21.0.13.10002-hotspot/bin:$PATH";`):
- unit: `npm run test:unit`
- build: `npm run build`
- emulator subset: `npx firebase emulators:exec --only auth,database --project demo-gift-auction "npx vitest run <file>"`
- e2e subset: `npx firebase emulators:exec --only auth,database --project demo-gift-auction "npx playwright test <file>"`
- whole: `npm run test:unit && npm run build && npm run test:emu && npm run test:e2e`

## Review Focus

1. **A phone on the join page (not yet joined) when the party ends** should show 「派對結束了」, not 「找不到這個房間」: it saw the room alive. Task 4, e2e phone B.
2. **Reloading or reopening the room URL after the end** on a phone that had joined shows 「派對結束了」. A phone that never knew the room shows 「找不到這個房間」. Task 4, e2e reload and fresh phone.
3. **Late writes after deletion never bring the room back.** This covers the referee's persist, a pushed intent, a presence mark on reconnect and a lease claim. Task 2, emulator test.
4. **The host screen never flashes** 「找不到這個房間」 or 「主畫面已經在其他視窗開啟」 between 「結束並刪除」 and the home page. Task 5, e2e with a MutationObserver.
5. **The sweep deletes only stale rooms.** It keeps a room with recent activity, a legacy room with no activity, and the room just created. Task 3, emulator test and e2e.

---

### Task 1: Every button declares its press

**Files:**
- Create: `src/components/buttonScan.ts`: test-only helper; nothing in the app imports it.
- Test: `src/components/buttonScan.test.ts`

**Interfaces:**
- Produces: `buttonsWithoutPress(source: string): string[]`. It returns the text of each `<button …>` opening tag in `source` that has no `data-press=` attribute.
  - A tag may span lines.
  - A `>` inside `=>` does not end the tag. Match with `/<button\b(?:=>|[^>])*>/g`.

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from 'vitest';
import { buttonsWithoutPress } from './buttonScan';

describe('buttonsWithoutPress', () => {
  it('finds a button with no data-press, across lines and past arrow functions', () => {
    const src = `<button data-press="sink" onClick={() => go()}>a</button>
      <button
        className={x}
        onClick={() => stop()}
      >b</button>`;
    expect(buttonsWithoutPress(src)).toHaveLength(1);
    expect(buttonsWithoutPress(src)[0]).toContain('stop()');
  });
  it('accepts shrink and multi-line tags that have it', () => {
    expect(buttonsWithoutPress('<button\n  data-press="shrink"\n  type="button"\n>✕</button>')).toEqual([]);
  });
});

// Style guide §3: every button presses. A new button without data-press fails here.
describe('every <button> in src declares data-press', () => {
  const sources = import.meta.glob<string>('../**/*.tsx', { query: '?raw', import: 'default', eager: true });
  it.each(Object.entries(sources))('%s', (_file, src) => {
    expect(buttonsWithoutPress(src)).toEqual([]);
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run src/components/buttonScan.test.ts`
Expected: FAIL. Vite cannot resolve `./buttonScan`.

- [ ] **Step 3: Implement `buttonsWithoutPress` in `src/components/buttonScan.ts`**

- [ ] **Step 4: Run to verify it passes**

Run: `npx vitest run src/components/buttonScan.test.ts`
Expected: PASS. The two sample tests pass, and every `.tsx` file under `src` passes, because all buttons have `data-press` today.

- [ ] **Step 5: Commit**

```bash
git add src/components/buttonScan.ts src/components/buttonScan.test.ts
git commit -m "test: every button in src declares how it presses"
```

---

### Task 2: Activity stamp, deleteRoom and the rules fence

**Files:**
- Modify: `database.rules.json`
- Modify: `src/net/paths.ts`
- Modify: `src/net/room.ts`. `persistDiff` stamps activity; add `deleteRoom`.
- Test: `src/net/roomEnd.emu.test.ts` (new)
- Modify (fixtures): `src/net/room.emu.test.ts`, `src/net/hostLease.emu.test.ts` and `src/net/presence.emu.test.ts`. Some of their tests write to a code with no room, which the new rules refuse. Those tests must first call `createRoom(db, () => code)`:
  - room: 'back removes the history entry' and 'unchanged private records are not rewritten';
  - hostLease: its one test;
  - presence: all three tests.

**Interfaces:**
- Produces:
  - `P.room(code: string): string` returns `rooms/{code}`.
  - `P.activity(code: string): string` returns `activity/{code}`.
  - `ACTIVITY_ROOT = 'activity'`, exported from `paths.ts`.
  - `deleteRoom(db: Database, code: string): Promise<void>` makes one `update(ref(db), { [P.room(code)]: null, [P.activity(code)]: null })`.
  - `persistDiff` adds `updates[P.activity(code)] = serverTimestamp()` on every call, including `createRoom`'s first one.

- [ ] **Step 1: Write the failing emulator tests** in `src/net/roomEnd.emu.test.ts`

Use `testFirebase()` and a fresh `generateRoomCode()` code per test. Match rejections with `/permission_denied/i`.
- `persistDiff stamps activity/CODE with the server time`:
  1. Take `before = Date.now()`, then run `createRoom(db, () => code)`.
  2. The value at `P.activity(code)` is a number within `[before - 5000, Date.now() + 5000]`.
- `deleteRoom removes the room and its activity`:
  1. Create the room, then run `deleteRoom`.
  2. `get(P.room(code))` and `get(P.activity(code))` both do not exist.
- `a deleted room cannot be written back`:
  1. Create the room, run `claimHostLease(db, code, 's1')`, then `loadRoom`.
  2. Run `deleteRoom`.
  3. Each of these rejects with permission_denied:
     - `persistDiff(db, state, reduce(state, { from: 'host', event: { type: 'next' } }), { writer: 's1' })`
     - `sendIntent(db, code, { type: 'join', attempt: 'a', playerId: 'p1', nickname: '阿明', avatar: 'a01' })`
     - `set(ref(db, \`${P.presence(code)}/p1/c1\`), true)`
     - `claimHostLease(db, code, 's2')`
  4. Afterwards `get(P.room(code)).exists()` is `false`.
- `deleting under a deleted room is allowed` (a presence cleanup): `remove(ref(db, \`${P.presence(code)}/p1/c1\`))` resolves after `deleteRoom`.
- `activity cannot be written for a room that does not exist`: `set(ref(db, P.activity(unusedCode)), serverTimestamp())` rejects.

- [ ] **Step 2: Run to verify they fail**

Run: `npx firebase emulators:exec --only auth,database --project demo-gift-auction "npx vitest run src/net/roomEnd.emu.test.ts"`
Expected: FAIL. `deleteRoom` and `P.room` are not exported, and activity is `null`. Once those compile, the write-back cases fail with "promise resolved instead of rejecting", because the old rules allow them.

- [ ] **Step 3: Add the paths, `deleteRoom` and the activity stamp; replace `database.rules.json` with:**

```json
{
  "rules": {
    "rooms": {
      "$code": {
        ".read": "auth != null",
        ".write": "auth != null && (data.child('meta').exists() || newData.child('meta/hostKey').exists() || !newData.exists())",
        "full": {
          ".validate": "newData.child('writer').val() === root.child('rooms').child($code).child('meta').child('hostSession').val()"
        }
      }
    },
    "activity": {
      ".read": "auth != null",
      ".indexOn": ".value",
      "$code": {
        ".write": "auth != null",
        ".validate": "newData.isNumber() && newData.parent().parent().child('rooms').child($code).child('meta').exists()"
      }
    }
  }
}
```

Why each clause:
- An existing room keeps today's rules.
- `createRoom`'s meta transaction is the only write that creates `meta/hostKey`. A late `meta/hostSession` claim creates no `hostKey`, so it is refused.
- A delete is always allowed: it can only remove data.
- `activity` entries can exist only beside a live room, and `.validate` does not run on deletes.

- [ ] **Step 4: Run to verify they pass, then the existing emulator tests**

Run: the Step 2 command, then `npm run test:emu`.
Expected: the new tests PASS. Before the fixture change, `npm run test:emu` fails with permission_denied in the tests listed under Files. Watch that happen once: it is proof the rules refuse room-less writes.

- [ ] **Step 5: Create the room first in those fixtures, then run `npm run test:emu` again**

Expected: PASS, including `room`, `referee`, `leaseClobber`, `presence` and `hostLease`.

- [ ] **Step 6: Commit**

```bash
git add database.rules.json src/net/paths.ts src/net/room.ts src/net/roomEnd.emu.test.ts src/net/room.emu.test.ts src/net/hostLease.emu.test.ts src/net/presence.emu.test.ts
git commit -m "feat: rooms record their last activity, and a deleted room cannot be written back"
```

---

### Task 3: Creating a room sweeps rooms idle for a day

**Files:**
- Create: `src/net/sweep.ts`
- Test: `src/net/sweep.emu.test.ts`
- Modify: `src/screens/home/HomePage.tsx`, the `create` handler.
- Modify: `e2e/helpers.ts` to add the emulator REST helper.
- Test: `e2e/cleanup.spec.ts` (new)

**Interfaces:**
- Consumes: `P.room`, `P.activity`, `ACTIVITY_ROOT`, and the rules (Task 2).
- Produces:
  - `STALE_AFTER_MS = 86_400_000`.
  - `serverNow(db: Database): Promise<number>` returns `Date.now()` plus `.info/serverTimeOffset`, read once with `onValue(..., { onlyOnce: true })`.
  - `sweepStaleRooms(db: Database, now: number): Promise<string[]>`:
    1. Query `activity` with `orderByValue()` and `endAt(now - STALE_AFTER_MS)`.
    2. Null `rooms/{c}` and `activity/{c}` for every hit in one `update`. Skip the update when there are no hits.
    3. Return the codes.
  - `adminDb(path: string, init?: { method: 'GET' | 'PUT' | 'DELETE'; body?: unknown }): Promise<unknown>`, in `e2e/helpers.ts`:
    - It calls `fetch` on `http://127.0.0.1:9000/${path}.json?ns=demo-gift-auction-default-rtdb` with `Authorization: Bearer owner`, which bypasses the rules.
    - It returns the parsed JSON.

- [ ] **Step 1: Write the failing emulator tests** in `src/net/sweep.emu.test.ts`

Use `now = Date.now()`, never a future time: other emulator test files run in parallel, and their rooms have activity of about now.
- `deletes a room idle for more than a day, keeps a recent one and one with no activity`:
  1. Create three rooms with `createRoom(db, () => code)`.
  2. Set `P.activity(stale)` to `now - STALE_AFTER_MS - 60_000` and `P.activity(recent)` to `now - STALE_AFTER_MS + 60_000`. Remove `P.activity(legacy)`.
  3. `await sweepStaleRooms(db, now)` contains `stale` and contains neither `recent` nor `legacy`.
  4. `rooms/stale` and `activity/stale` are gone. `rooms/recent` and `rooms/legacy` remain.
- `serverNow is the server's clock`: the result is within 5000 ms of `Date.now()`, since the emulator offset is about 0.

- [ ] **Step 2: Run to verify they fail**

Run: `npx firebase emulators:exec --only auth,database --project demo-gift-auction "npx vitest run src/net/sweep.emu.test.ts"`
Expected: FAIL, because `./sweep` does not exist.

- [ ] **Step 3: Implement `src/net/sweep.ts`**

- [ ] **Step 4: Run to verify they pass**

Expected: PASS.

- [ ] **Step 5: Write the failing e2e** `e2e/cleanup.spec.ts`: `creating a room deletes rooms idle for more than a day`

1. Make three distinct codes with `generateRoomCode()` from `../src/game/roomCode`, unique per run because chrome and webkit share one emulator.
2. Seed them with `adminDb`:
   - each gets `rooms/{c}/meta = { createdAt: 1, hostKey: 'k' }`;
   - `activity/{stale} = Date.now() - 2 * 86_400_000`;
   - `activity/{recent} = Date.now() - 3_600_000`;
   - legacy gets no activity.
3. The host page runs `goto('')`, then clicks 建立房間, then waits for `room-code`.
4. `expect.poll(() => adminDb(\`rooms/${stale}\`), { timeout: 10_000 }).toBeNull()`, and the same for `activity/${stale}`.
5. `rooms/${recent}` and `rooms/${legacy}` are not null.
6. A `finally` deletes the seeded paths.

- [ ] **Step 6: Run to verify it fails**

Run: `npx firebase emulators:exec --only auth,database --project demo-gift-auction "npx playwright test e2e/cleanup.spec.ts"`
Expected: FAIL. The poll times out with `rooms/{stale}` still present.

- [ ] **Step 7: Wire the sweep into `HomePage.create`**

After `createRoom` resolves and before `navigate`, call `void serverNow(db).then((now) => sweepStaleRooms(db, now)).catch((e: unknown) => console.error('home: could not sweep old rooms', e))`.
- It is fire-and-forget: a failed sweep never blocks the new room.
- The new room's fresh activity keeps it out of the sweep.

- [ ] **Step 8: Run the e2e again**

Expected: PASS on chrome and webkit.

- [ ] **Step 9: Commit**

```bash
git add src/net/sweep.ts src/net/sweep.emu.test.ts src/screens/home/HomePage.tsx e2e/helpers.ts e2e/cleanup.spec.ts
git commit -m "feat: creating a room deletes rooms idle for more than a day"
```

---

### Task 4: Phones show 「派對結束了」

**Files:**
- Modify: `src/screens/player/playerScreen.ts` and `playerScreen.test.ts`
- Modify: `src/screens/player/PlayerApp.tsx`
- Modify: `src/screens/player/KickedPage.tsx`
- Modify: `src/screens/player/player.module.css`
- Create: `src/assets/gift-box.svg`, a byte-for-byte copy of `docs/design/assets/gift-box.svg`.
- Test: `e2e/partyOver.spec.ts` (new)

**Interfaces:**
- Consumes: `adminDb` (Task 3).
- Produces:
  - `PlayerScreen` gains `'ended'`.
  - `playerScreen(pub, priv, known: boolean): PlayerScreen`. When `pub` is `missing`, it returns `known ? 'ended' : 'missing-room'`. Everything else is unchanged.
  - `KickedPage` `reason` gains `'ended'`, with testId `screen-ended`.

**Decisions** (spec §7: a phone that knew the room sees 「派對結束了」):
- `known` is `session !== null || seen`.
  - `seen` latches true the first render `pub.status === 'ready'`. Use the set-state-while-rendering pattern, guarded by `!seen`.
  - So a phone still on the join page counts as knowing the room.
- The saved player is kept on the ended screen, so a reload shows it again. 回首頁 forgets it, as today. The home page's resume check already forgets a player whose room is gone.
- The presence effect does not run while the screen is `'ended'`. A reconnect would otherwise try to write a mark the rules refuse. Move the effect below the `screen` computation, with deps `[code, playerId, ended]`.
- The ended art follows `kicked-phone.html?v=ended`:
  - a 120px `gift-box.svg` (import the URL) with a `♥` span centred at left 50% / top 68%, 18px, `--color-primary`;
  - `aria-hidden`, placed before the text;
  - the mockup's negative bottom margin.

- [ ] **Step 1: Update `playerScreen.test.ts`**

Existing rows pass `known = false`. Add these rows:
- `missing` / `missing` / known → `'ended'`
- `loading` / `missing` / known → `'loading'`
- `pub('lobby')` / `missing` / known → `'join'`

- [ ] **Step 2: Run to verify it fails**

Run: `npx vitest run src/screens/player/playerScreen.test.ts`
Expected: FAIL. The known row gets `'missing-room'`.

- [ ] **Step 3: Implement the `playerScreen` change**

- [ ] **Step 4: Run to verify it passes**

Expected: PASS.

- [ ] **Step 5: Write the failing e2e** `e2e/partyOver.spec.ts`: `phones that knew the room show 派對結束了 after it is deleted`

1. The host creates a room through the UI.
2. Phone A joins with `joinAs`. Phone B only opens `?room=CODE` and sees the join page.
3. Delete with `adminDb(\`rooms/${code}\`, { method: 'DELETE' })`.
4. A and B show `screen-ended` containing 「派對結束了，謝謝參加！」 and a 回首頁 button.
5. After `reload()`, A still shows `screen-ended`.
6. A fresh phone C opens `?room=CODE` and shows `screen-missing-room`.
7. A's 回首頁 lands on the home page, and the saved player is gone: `localStorage.getItem('gift-auction:player')` is null.

- [ ] **Step 6: Run to verify it fails**

Run: `npx firebase emulators:exec --only auth,database --project demo-gift-auction "npx playwright test e2e/partyOver.spec.ts"`
Expected: FAIL. A and B show `screen-missing-room`.

- [ ] **Step 7: Implement PlayerApp, KickedPage, the CSS and the asset**

- [ ] **Step 8: Run the e2e and the unit suite**

Expected: PASS on both browsers. `npm run test:unit` passes.

- [ ] **Step 9: Commit**

```bash
git add src/screens/player src/assets/gift-box.svg e2e/partyOver.spec.ts
git commit -m "feat: phones that knew a deleted room show 派對結束了"
```

---

### Task 5: The host's toolbar and 結束派對

**Files:**
- Create: `src/components/ConfirmDialog.tsx` and `ConfirmDialog.module.css`
- Modify: `src/screens/host/HostLobby.tsx` and `HostLobby.module.css`. KickConfirm uses ConfirmDialog. Delete `.confirm`, `.question`, `.note` and `.confirmActions`, which nothing else uses. Keep `.btnDialog` and `.btnPrimary`: SettingsModal uses them.
- Create: `src/components/HostToolbar.tsx` and `HostToolbar.module.css`
- Modify: `src/screens/host/HostApp.tsx`
- Modify: `src/session/storage.ts` and `storage.test.ts`
- Test: `e2e/endParty.spec.ts` (new), and `e2e/phase1.roleplay.spec.ts` (one assertion)

**Interfaces:**
- Consumes: `deleteRoom` (Task 2).
- Produces:
  - `clearHostKey(code: string, st?: Storage): void`, in the style of `saveHostKey`.
  - `ConfirmDialog(props: { question: string; note: ReactNode; art: ReactNode; confirmLabel: string; onCancel: () => void; onConfirm: () => void })`:
    - It renders `Modal headless alert` with `title={question}` and `describedBy` set to the note's id.
    - It moves in the kick dialog's styles unchanged: 600px card, 30/900 question, 22/700 muted note, `.btnDialog` buttons, confirm in `--color-primary`.
    - Buttons are 「取消」 then `confirmLabel`, both `data-press="sink"`.
  - `HostToolbar(props: { onEndParty: () => void })`:
    - A `div role="group" aria-label="主持人工具"`. Not `role="toolbar"`: that role promises arrow-key movement, and the arrows already drive ‹ ›.
    - One `button data-press="sink" aria-label="結束派對"` with the door SVG and a tooltip `<span aria-hidden="true">結束派對</span>`.
    - It opens `ConfirmDialog`. The art is a 72px `--color-warning` circle with a 44px Fredoka 「!」, `--stroke-md` and `--shadow-sm`. Copy and geometry are in Global Constraints.
    - 結束並刪除 calls `onEndParty`.

**Decisions:**
- `HostApp` renders `<>{screen}<HostToolbar onEndParty={endParty} /></>` only in the `running` case.
- `endParty` runs inside the click handler, in this order:
  1. `referee.current?.stop(); referee.current = null`
  2. `clearHostKey(code)`
  3. `navigate('', true)`
  4. `deleteRoom(getFirebase().db, code).catch((e: unknown) => console.error('host: could not delete the room', e))`
- Why this order:
  - React batches the route change with the local delete events, so HostApp unmounts in that same render and never shows MissingRoom or HostElsewhere.
  - `replace` keeps Back from landing on the dead room.
  - An offline delete stays queued while the page is open. If the tab closes first, the sweep removes the room after a day.

- [ ] **Step 1: Write the failing `clearHostKey` unit test** in `storage.test.ts`: save, clear, then `loadHostKey` is null. A blocked storage does not throw. Follow the existing saveHostKey tests.

- [ ] **Step 2: Run it**

Run: `npx vitest run src/session/storage.test.ts`
Expected: FAIL with `clearHostKey` not exported.

- [ ] **Step 3: Implement `clearHostKey`, then run it**

Expected: PASS.

- [ ] **Step 4: Extract `ConfirmDialog` and switch KickConfirm to it (refactor)**

Run: `npx firebase emulators:exec --only auth,database --project demo-gift-auction "npx playwright test e2e/phase1.roleplay.spec.ts"`
Expected: PASS. Step 3 of that test kicks 玩家11 through the dialog.

- [ ] **Step 5: Write the failing e2e** `e2e/endParty.spec.ts`

Setup: the host creates a room through the UI; phone A joins. Let `end = host.getByRole('button', { name: '結束派對' })` and `dialog = host.getByRole('alertdialog', { name: '結束派對並刪除房間？' })`.

- `the toolbar shows an icon whose name appears on hover`:
  1. `end` is visible and `toHaveText('結束派對')`: the tooltip is its only text. A text label would read 結束派對結束派對.
  2. `tip = end.getByText('結束派對', { exact: true })` has `toHaveCSS('opacity', '0')`.
  3. After `end.hover()`, it has `toHaveCSS('opacity', '1')`.
- `取消 and Escape keep the room`:
  1. Click `end`. The dialog is visible and contains 「大家的手機會顯示「派對結束了」。」.
  2. Click 取消: the dialog is hidden.
  3. Click `end` again and press Escape: the dialog is hidden.
  4. `joined-count` still reads 已加入 1 人, and phone A still shows `screen-waiting`.
- `結束並刪除 deletes the room, sends the host home and ends the party on the phones`:
  1. Install a MutationObserver on the host through `page.evaluate`. It sets `window.__flashed = true` if the body text ever contains 找不到這個房間 or 主畫面已經在其他視窗開啟.
  2. Click `end`, then 結束並刪除.
  3. The host shows the 建立房間 button, and `new URL(host.url()).search` is `''`.
  4. `__flashed` is not true.
  5. `localStorage['gift-auction:host:' + code]` is null.
  6. `adminDb(\`rooms/${code}\`)` is null.
  7. Phone A shows `screen-ended`.
- `a host screen with no room has no toolbar`:
  1. Open `?room=<unused code>&role=host`.
  2. It shows 找不到這個房間, and `getByRole('button', { name: '結束派對' })` has count 0.

- [ ] **Step 6: Run to verify it fails**

Run: `npx firebase emulators:exec --only auth,database --project demo-gift-auction "npx playwright test e2e/endParty.spec.ts"`
Expected: FAIL. There is no 結束派對 button. The last test may already pass.

- [ ] **Step 7: Implement `HostToolbar` and wire `HostApp`**

- [ ] **Step 8: Run the e2e**

Expected: PASS on chrome and webkit.

- [ ] **Step 9: Pin the started screen**

In `e2e/phase1.roleplay.spec.ts` step 6, right after the phones show `screen-started`, add `await expect(host.getByRole('button', { name: '結束派對' })).toBeVisible();`.

- [ ] **Step 10: Run the whole suite**

Run: `npm run test:unit && npm run build && npm run test:emu && npm run test:e2e`
Expected: all pass. The `buttonScan` test covers the new buttons.

- [ ] **Step 11: Commit**

```bash
git add src/components/ConfirmDialog.tsx src/components/ConfirmDialog.module.css src/components/HostToolbar.tsx src/components/HostToolbar.module.css src/screens/host/HostLobby.tsx src/screens/host/HostLobby.module.css src/screens/host/HostApp.tsx src/session/storage.ts src/session/storage.test.ts e2e/endParty.spec.ts e2e/phase1.roleplay.spec.ts
git commit -m "feat: the host can end the party from the top-right corner"
```
