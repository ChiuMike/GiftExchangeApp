# Button Press Feedback Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every button sinks when pressed and lifts on hover; the host's ‹ › also play the press when the arrow keys or a presenter remote are used.

**Architecture:** Opt-in by attribute. A button gets `data-press="sink"` (it has a solid shadow) or `data-press="shrink"` (it has none). Its CSS module sets `--sink` to its shadow length, and one global stylesheet maps `:active` / `[data-pressed]` and `:hover` to transforms. A small document-level pointer listener sets `data-pressed` and holds it for at least 100 ms, so a quick tap still shows. HostControls sets the same attribute for keyboard presses.

**Tech Stack:** React 19, CSS Modules, a global CSS file, Vitest (node environment), Playwright (chrome + webkit) against the Firebase emulators.

**Spec:** `docs/superpowers/specs/2026-12-19-gift-auction-design.md` §7 (keyboard press). The values come from `docs/design/style-guide.md` §3 「按下和滑過」.

## Global Constraints

- Press: move down by the shadow length (`--shadow-sm` 3px, `--shadow-md` 5px, `--shadow-lg` 8px), and the shadow becomes 0. Release springs back.
- No solid shadow (avatar pick, lobby ✕ kick): press scales to 94%. No hover effect. An existing `box-shadow` (the chosen avatar's ring) stays.
- Transition: `transform` and `box-shadow`, 0.08 s.
- The pressed look stays at least 0.1 s after pointerdown.
- `-webkit-tap-highlight-color: transparent` on buttons.
- Hover only under `@media (hover: hover)`: up 2px, shadow +2px.
- Disabled buttons: no press, no hover.
- Keyboard / presenter remote (← → PageUp PageDown): the matching ‹ › shows pressed for about 0.15 s, released before the step happens.
- No vibration. `prefers-reduced-motion` keeps press and hover.
- Old iPhones: CSS must work in Safari 14 (`:is()` and `:not()` with one argument each are fine).
- Stage explicit files. Commit trailer per the session attribution.

## Review Focus

- A fast tap on a phone (iPhone Safari, LINE) still shows the press. Expected: held ≥ 100 ms.
- Press, drag off the button, release. Expected: no click, and the button returns to rest.
- Disabled buttons (› 開始遊戲 with fewer than 3 players, 加入 while invalid). Expected: they never move.
- The chosen avatar while pressed. Expected: the pink ring stays.
- Arrow keys while a modal is open or a field has focus. Expected: no flash and no step (as today). A second key within the 0.15 s hold. Expected: ignored, so one press makes one step.

---

### Task 1: Press and hover feedback for every button

**Files:**
- Create: `src/components/pressFeedback.ts`, `src/components/pressFeedback.test.ts`, `e2e/feedback.spec.ts`
- Modify: `src/styles/global.css`, `src/main.tsx`, `e2e/helpers.ts`
- Modify, to add `data-press` on every `<button>`:
  - `src/components/HostControls.tsx`, `Modal.tsx`;
  - `src/screens/home/HomePage.tsx`;
  - `src/screens/host/HostLobby.tsx`, `SettingsModal.tsx`, `HostElsewhere.tsx`, `MissingRoom.tsx`, `NoHostKey.tsx` (if it has a button);
  - `src/screens/player/JoinPage.tsx`, `ClaimList.tsx`, `KickedPage.tsx`, `ResumeBanner.tsx`.
- Modify, to set `--sink` beside each button shadow:
  - `src/components/HostControls.module.css`, `Modal.module.css`;
  - `src/screens/home/HomePage.module.css`;
  - `src/screens/host/HostLobby.module.css`, `HostNotice.module.css`;
  - `src/screens/player/player.module.css`.
- Modify: `docs/design/style-guide.md` §3. Add one line: no-shadow buttons have no hover. Add one line for builders: every new button gets `data-press`.

**Interfaces:**
- Produces:
  - `PRESS_MIN_MS = 100`.
  - `releaseDelay(pressedAt: number, now: number, min?: number): number`, which returns `max(0, min − (now − pressedAt))`.
  - `installPressFeedback(doc: Document): () => void`.
  - `setPressed(el: Element, on: boolean): void`.
- Produces, in `e2e/helpers.ts`: `recordPresses(page: Page): Promise<void>`, which logs `{ name, on, off? }` per element into `window.__presses` from a MutationObserver on `data-pressed`. `name` is the element's text when it was pressed.

**Sink depths:**

| Shadow | `--sink` | Classes |
|---|---|---|
| sm | 3px | `Modal .close`, `HostLobby .btnSettings`, `player .claimBtn`, `.btnSmall` |
| md | 5px | `HostControls .btn`, `HostLobby .btnDialog`, `player .btnPrimary`, `.btnCancel`, `HomePage .joinBtn`, `.create` (phone) |
| lg | 8px | `HomePage .create` (host), `HostNotice .btnMain` |

The shrink buttons are `player .pick` and `HostLobby .kick`.

- [ ] **Step 1: Write the failing unit test** `src/components/pressFeedback.test.ts`:
  - `releaseDelay(1000, 1030)` is `70`.
  - `releaseDelay(1000, 1100)` is `0`.
  - `releaseDelay(1000, 1400)` is `0`.
  - `releaseDelay(1000, 1050, 150)` is `100`.
- [ ] **Step 2: Run it.** Run `npx vitest run src/components/pressFeedback.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement `pressFeedback.ts`.**
  - `pointerdown` (capture) on `doc`: find `closest('[data-press]')`, skip it if it `:disabled`, and `setPressed(el, true)`. Remember the press time and the element per `pointerId`, and clear any pending release timer for that element.
  - `pointerup` / `pointercancel` on `doc`: release that pointer's element after `releaseDelay`.
  - `setPressed` toggles the empty `data-pressed` attribute.
  - Call `installPressFeedback(document)` once in `src/main.tsx`.
- [ ] **Step 4: Run it.** Same command. Expected: PASS.
- [ ] **Step 5: Write the failing e2e** `e2e/feedback.spec.ts`. Read the computed `transform` y with `new DOMMatrixReadOnly(t === 'none' ? undefined : t).m42`, the scale with `.m11`, and the box-shadow y from the first `Npx Npx` pair.
  - `host home: hover lifts, press sinks by the shadow, drag-off release does not click` (desktop page):
    - `建立房間` at rest: y 0, shadow 8.
    - On hover: y −2, shadow 10.
    - After `mouse.down()`: y 8, shadow 0.
    - Move the mouse to (5, 5), then `mouse.up()`: y 0, shadow 8, and the URL search is still `''`.
  - `host lobby: a disabled › does not move`:
    - Create a room. › 開始遊戲 is disabled.
    - With the mouse moved over its centre, y is 0.
    - After `mouse.down()`, y is still 0.
  - `phone: a quick tap shows the press for at least 100 ms`:
    - `newPhone` → `goto('')` → `recordPresses` → tap `加入`.
    - Poll until the `加入` record has `off`, then check `off − on ≥ 95`.
    - `matchMedia('(hover: hover)').matches` is `false`.
  - `phone join: a pressed avatar shrinks and keeps its ring`:
    - Using the room from the lobby test's flow (create one in this test), open `?room=CODE` on a phone and click `頭像 a01`.
    - Dispatch a `pointerdown` (`pointerId: 1`, bubbles) on it: the scale is 0.94, and the box-shadow still contains `3px`.
    - Dispatch a `pointerup`: after it, the scale is 1.

  Use `expect.poll` for every style read; the transition is 80 ms.
- [ ] **Step 6: Run it.** Run `npm run test:e2e` (add `-- --grep feedback` only if the script passes arguments; otherwise run the whole suite). Expected: the feedback tests FAIL (no movement).
- [ ] **Step 7: Implement the CSS and the attributes.**
  - Put these rules in `global.css`:

    ```css
    button { -webkit-tap-highlight-color: transparent; }
    [data-press] { transition: transform 80ms ease-out, box-shadow 80ms ease-out; }
    [data-press="sink"]:not(:disabled):is(:active, [data-pressed]) { transform: translateY(var(--sink)); box-shadow: 0 0 0 var(--color-outline); }
    [data-press="shrink"]:not(:disabled):is(:active, [data-pressed]) { transform: scale(0.94); }
    @media (hover: hover) {
      [data-press="sink"]:not(:disabled):not(:active):not([data-pressed]):hover { transform: translateY(-2px); box-shadow: 0 calc(var(--sink) + 2px) 0 var(--color-outline); }
    }
    ```
  - Set `--sink` in each class from the table, next to its `box-shadow`. Also set it in the phone media block for `.create`.
  - Add `data-press` to each button.
- [ ] **Step 8: Run all four suites.** Run unit, build, `test:emu` and `test:e2e`. Expected:
  - unit: 104 + 4 pass;
  - build: exit 0;
  - emu: 22 pass;
  - e2e: role-play + feedback pass in chrome and webkit.
- [ ] **Step 9: Commit** with `feat: buttons sink when pressed and lift on hover`. Stage the files listed above explicitly.

### Task 2: ‹ › play the press for the arrow keys and presenter remotes

**Files:**
- Modify: `src/components/HostControls.tsx`, `e2e/phase1.roleplay.spec.ts` (step 6).

**Interfaces:**
- Consumes: `setPressed` from Task 1, and `recordPresses` from `e2e/helpers.ts`.
- Produces: `KEY_PRESS_MS = 150`, exported from `HostControls.tsx` (or `pressFeedback.ts`).

- [ ] **Step 1: Write the failing assertion** in role-play step 6. Call `recordPresses(host)` before `ArrowRight`. After ArrowRight, poll until a record named `開始遊戲` has `off − on ≥ 140`. After ArrowLeft, poll until a record whose name contains `上一步` has `off − on ≥ 140`.
- [ ] **Step 2: Run it.** Run `npm run test:e2e`. Expected: FAIL (no record).
- [ ] **Step 3: Implement.**
  - Give ‹ and › refs.
  - On a navigating key: `setPressed(button, true)`, and after `KEY_PRESS_MS`, `setPressed(button, false)`, then run the step if it is still allowed. Re-check `labels` at that moment via `useEffectEvent`.
  - While a key press is pending, ignore further nav keys.
  - Keep every existing guard: repeat, modifiers, typing, an open modal, blocked ›.
- [ ] **Step 4: Run all four suites.** Expected: all pass in both browsers.
- [ ] **Step 5: Commit** with `feat: ‹ › show the press for arrow keys and presenter remotes`.
