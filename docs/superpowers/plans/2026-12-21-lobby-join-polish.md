# Lobby and Join Polish Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship eight of the nine optional UI suggestions from the Phase 1 role reviews. The user adopted them on 2026-12-21; the ninth, softer kicked copy, is declined.

**Architecture:** The changes are copy and layout on existing screens: the phone's join page and welcome-back banner, and the host's lobby, settings dialog and "already open elsewhere" notice. No data or rule changes. One pure function, `joinHint`, decides the disabled-加入 hint. Everything else is wiring, pinned by e2e tests.

**Tech Stack:** React 19, TypeScript, CSS Modules, Vitest, Playwright (chrome and webkit), Firebase emulators.

**Spec:** `docs/superpowers/specs/2026-12-19-gift-auction-design.md`. The spec says nothing on these eight items; Task 4 adds them.

## Global Constraints

- Copy is in 繁體中文, exactly as written in the tasks below.
- Every new `<button>` declares `data-press` (`sink` or `shrink`). `src/components/buttonScan.test.ts` enforces this.
- The host stage is a 1280×720 canvas. Light UI on the green backdrop carries `data-light-ui`.
- The lobby's `joined-count` element keeps its exact text 「已加入 N 人」. Existing e2e tests read it with `toHaveText`.
- Colours, radii, strokes and shadows come from `docs/design/tokens.css` variables only.
- The user said: once everything is done and tested with no problems, deploy without asking. This authorization covers this batch only.

## Review Focus

1. The 找回自己 pointer appears and disappears as players go offline and come back while the join page is open. It never points at an empty list.
2. The 加入 hint and the error bubble never show together. While waiting for the host (加入中…), neither shows.
3. A picked avatar that another phone takes before 加入: the hint must not say only a nickname is missing.
4. A copy that fails after an earlier success: the success line goes away and the manual-copy fallback shows.
5. 20 players with offline tags, a 10-character name and 「N 人離線」: nothing overlaps the 結束派對 toolbar or the › button, and nothing leaves the stage.

---

### Task 1: Join page — the 找回自己 pointer and the hint under a disabled 加入

**Files:**
- Create: `src/screens/player/joinHint.ts`, `src/screens/player/joinHint.test.ts`
- Modify: `src/screens/player/JoinPage.tsx`, `src/screens/player/ClaimList.tsx`, `src/screens/player/player.module.css`
- Test: `e2e/polish.spec.ts` (new)

**Interfaces:**
- Produces: `joinHint(avatarChosen: boolean, nicknameEmpty: boolean): string | null`.
- Produces: `ClaimList` takes an optional `sectionRef` (or forwards a ref) so JoinPage can scroll to it and focus it.

- [ ] **Step 1: Write the failing tests.**
  - Unit `joinHint`:
    - (false, true) → 「先選頭像，再取暱稱」
    - (true, true) → 「再取個暱稱就能加入」
    - (false, false) → 「再選一個頭像就能加入」
    - (true, false) → null
  - e2e `'the join page points a returning player to the claim list'`:
    - Phone A joins and closes, so it is offline.
    - Phone B (375×667) opens the room and sees the button 「之前加入過？點這裡找回自己」.
    - The last claim button is not fully in view. After clicking the pointer, it is (`toBeInViewport({ ratio: 1 })`), and the claim title has focus.
    - A phone opened while nobody is offline has no pointer.
  - e2e `'a disabled 加入 says what is missing'`:
    - A fresh phone shows 「先選頭像，再取暱稱」.
    - After picking an avatar: 「再取個暱稱就能加入」.
    - After typing a name: no hint, and 加入 is enabled.
    - A second fresh phone types a name first: 「再選一個頭像就能加入」.
    - The 加入 button's `aria-describedby` names the hint.
- [ ] **Step 2: Run them.** Expected: the unit test fails (no module), and the e2e tests fail because the text is not found.
- [ ] **Step 3: Implement.**
  - `avatarChosen` = an avatar is picked and is not taken by another player.
  - The hint shows only when `status.kind === 'idle'`, there is no error bubble, and `joinHint` returns text.
  - Show it under 加入 as muted 15/800 text, centred.
  - The pointer shows only while the form is shown (`joinOpen`) and at least one player is offline. It sits above the form, styled as `btnSmall`, full width.
  - On click, scroll the claim section into view (smooth unless reduced motion) and focus its title (`tabIndex={-1}`).
- [ ] **Step 4: Run them.** Expected: PASS on chrome and webkit.
- [ ] **Step 5: Commit** `feat: the join page points returning players to their name and says why 加入 is off`.

### Task 2: Phone — what 不是我／離開房間 does

**Files:** Modify `src/screens/player/ResumeBanner.tsx` and `player.module.css`. Test: `e2e/polish.spec.ts`.

- [ ] **Step 1: Write the failing e2e test** `'the welcome-back banner says what 不是我 does'`.
  - A phone joins, then opens the home page and is brought back.
  - The banner reads 「不是 {nickname} 的話，按這裡回到加入頁。{nickname} 會留在房間裡，之後可以再找回來。」
- [ ] **Step 2: Run it.** Expected: FAIL, text not found.
- [ ] **Step 3: Implement.** Add a full-width note line (`flex-basis: 100%`, 15/700, muted) under the greeting and the button.
- [ ] **Step 4: Run it.** Expected: PASS.
- [ ] **Step 5: Commit** `feat: the welcome-back banner says what 不是我 does`.

### Task 3: Host — 改在這裡控制 note, copy success, 「N 人離線」, the QR card gap, 17–20 players

**Files:**
- Modify: `src/screens/host/HostElsewhere.tsx`, `SettingsModal.tsx`, `HostLobby.tsx`, `HostLobby.module.css`
- Test: `e2e/polish.spec.ts`

- [ ] **Step 1: Write the failing e2e tests.**
  - `'改在這裡控制 says what happens to the other window'`:
    - After a takeover, the old window reads 「按下後由這個視窗控制，另一個視窗會停止控制。」
  - `'a successful copy says so'`:
    - Grant clipboard permissions on chrome. Webkit may refuse the clipboard; if it does, assert the fallback instead.
    - After 複製: a `role="status"` line 「已複製。在另一台電腦的瀏覽器貼上，就能在那裡接手主畫面。」
  - `'the lobby counts offline players'`:
    - With nobody offline, there is no 「人離線」 text.
    - After one of two phones closes: 「1 人離線」.
  - `'20 players fit the lobby'`:
    - 20 phones join, two go offline, and one name has 10 characters. Then:
      - every card is inside the stage and no two cards overlap;
      - the header row ends left of the 結束派對 toolbar;
      - the grid ends above the › button;
      - 「2 人離線」 shows.
    - The room card's code-and-QR block is vertically centred between the card top and the settings row (the gaps differ by ≤ 2px), and there is no dashed divider.
- [ ] **Step 2: Run them.** Expected: FAIL: note, status line and count not found; the gaps differ.
- [ ] **Step 3: Implement.**
  - HostElsewhere: put the note as `HostNotice` `.text` above the button.
  - SettingsModal:
    - Add a `copied` state, set on success and cleared on failure.
    - Show the success line under the URL row (`role="status"`, a ✓ mark in a `--color-success`-style circle if the token exists, otherwise `--color-accent`).
    - A failed copy hides it.
  - HostLobby:
    - Add `<p className={styles.offlineCount}>{n} 人離線</p>` after 「最多 20 人」, only when n > 0, as a grey pill like `.offlineTag`, with `data-light-ui`.
    - Wrap the room code, QR code and hint in a div with `margin-block: auto`.
    - Drop the settings row's dashed top border. It comes back in Phase 2 with the settings summary.
- [ ] **Step 4: Run them.** Expected: PASS on chrome and webkit.
- [ ] **Step 5: Commit** `feat: lobby counts offline players; copy and takeover say what happened`.

### Task 4: Spec and full suite

- [ ] Add the eight items to the spec, under §11's list of additions after Phase 1, and in the sections they touch (§6 lobby, §7, §9).
- [ ] Run the whole suite: `npm run test:unit && npm run build && npm run test:emu && npm run test:e2e`. Expected: all pass.
- [ ] Commit `docs: the lobby and join polish in the spec`.
