# Parallel Browsers (e2e) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `npm run test:e2e` runs the chrome and the webkit tests at the same time, each against its own emulators and its own dev server, with results as trustworthy as today.

**Architecture:** Two "sets". A set is one dev server, one database emulator and one auth emulator. Chrome always uses set 1 (today's ports), webkit always uses set 2. A small Node script starts one `firebase emulators:exec … playwright test --project=<browser>` per browser and waits for both. Inside a browser the tests still run one at a time. The app learns its emulator ports from two dev-time environment variables that default to today's ports.

**Tech Stack:** Vite 8, Playwright 1.66 (chrome channel + webkit), firebase-tools 15 emulators, Node (plain `.mjs`, no new dependency), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-26-parallel-browsers-design.md`

## Global Constraints

- Set 1 (chrome): web 5173, database 9000, auth 9099. Set 2 (webkit): web 5174, database 9001, auth 9098.
- Environment variables: `VITE_EMULATOR_DB_PORT`, `VITE_EMULATOR_AUTH_PORT`. Unset means 9000 / 9099.
- No test-only switch in production code: the two variables are read only on the emulator path (`VITE_USE_EMULATOR === 'true'`). `.env.production` and `.env.development` do not change.
- Inside one browser the tests stay serial (`workers: 1`).
- Playwright project names stay `chrome` and `webkit` (screenshot paths and tests use them).
- Local trial is unchanged: `npm run dev` + `npm run emulators` use set 1.
- `npm run test:unit` and `npm run test:emu` keep passing; `test:emu` keeps using set 1.
- No new npm dependency. Must work on Windows (Git Bash and PowerShell).
- Stage explicit files. Commit trailer per the session attribution.

## Review Focus

- A dev server already listening on 5174 that was started without the port variables: webkit would silently talk to chrome's emulators. Expected: the 5174 server is never reused (Task 3, `reuseExistingServer: false`), so the run fails loudly on the taken port instead.
- One browser fails, the other passes. Expected: both outputs are complete and labelled, and the command exits non-zero (Task 3, step 5).
- Ctrl+C in the middle of a run. Expected: no emulator or dev server is left holding a port; the next run starts (Task 3, step 6).
- A filter passed through (`npm run test:e2e -- e2e/sold.spec.ts`, `-g "…"`, `--browser=chrome`). Expected: both browsers get the filter; `--browser` runs only that one (Task 3, step 5).
- A port variable that is not a whole number (`abc`, empty, `9001.5`). Expected: the default port, not `NaN` in a URL (Task 1 test).
- Two Vite servers starting together and both pre-bundling dependencies into `node_modules/.vite`. Expected: no corrupted cache; set 2 has its own cache folder (Task 3).

---

### Task 1: The app reads its emulator ports from the environment

**Files:**
- Modify: `src/net/urls.ts`, `src/net/urls.test.ts`, `src/net/firebase.ts`

**Interfaces:**
- Produces: `emulatorPorts(env: { VITE_EMULATOR_DB_PORT?: string; VITE_EMULATOR_AUTH_PORT?: string }): { database: number; auth: number }` in `src/net/urls.ts`.
- Produces: `initFirebase(opts: { name?: string; emulatorHost: string | null; ports?: { database: number; auth: number } })`. `ports` omitted means 9000 / 9099, so `src/net/testing.ts` needs no change.

- [ ] **Step 1: Write the failing tests** in `src/net/urls.test.ts`

```ts
describe('emulatorPorts', () => {
  it('defaults to 9000 and 9099', () => {
    expect(emulatorPorts({})).toEqual({ database: 9000, auth: 9099 });
  });
  it('reads both ports', () => {
    expect(emulatorPorts({ VITE_EMULATOR_DB_PORT: '9001', VITE_EMULATOR_AUTH_PORT: '9098' }))
      .toEqual({ database: 9001, auth: 9098 });
  });
  it.each(['', 'abc', '9001.5', '0', '-1', '70000'])('falls back to the default for %j', (bad) => {
    expect(emulatorPorts({ VITE_EMULATOR_DB_PORT: bad, VITE_EMULATOR_AUTH_PORT: bad }))
      .toEqual({ database: 9000, auth: 9099 });
  });
});
```

- [ ] **Step 2: Run** `npx vitest run src/net/urls.test.ts`. Expected: FAIL, `emulatorPorts` is not exported.
- [ ] **Step 3: Implement `emulatorPorts`** in `src/net/urls.ts`. A value counts only if it is a whole number from 1 to 65535.
- [ ] **Step 4: Use it in `src/net/firebase.ts`.** `initFirebase` takes the optional `ports` and passes them to `connectDatabaseEmulator` / `connectAuthEmulator` in place of the literals. `getFirebase` passes `emulatorPorts(import.meta.env)` only when `VITE_USE_EMULATOR === 'true'`.
- [ ] **Step 5: Run** `npm run test:unit` and `npm run test:emu`. Expected: both PASS.
- [ ] **Step 6: Check the production build.** Run `npm run build`, then `grep -rlE "VITE_EMULATOR|9001|9098" dist`. Expected: no file listed.
- [ ] **Step 7: Commit** `feat: the emulator ports come from the dev environment`.

### Task 2: Every e2e test uses its own browser's set

**Files:**
- Create: `e2e/sets.ts`
- Modify: `e2e/helpers.ts`, `e2e/signin.spec.ts`, `e2e/connection.spec.ts`, `e2e/phase1.roleplay.spec.ts`

**Interfaces:**
- Produces, in `e2e/sets.ts` (no Playwright import, so `playwright.config.ts` and the runner's config can use it):
  - `type BrowserName = 'chrome' | 'webkit'`
  - `interface EmulatorSet { web: number; database: number; auth: number }`
  - `const SETS: Record<BrowserName, EmulatorSet>` with the values from Global Constraints
  - `baseUrlOf(set: EmulatorSet): string` giving `http://127.0.0.1:<web>/GiftExchangeApp/`
- Produces, in `e2e/helpers.ts`:
  - `currentSet(): EmulatorSet`, from `test.info().project.name`; throws on an unknown project name
  - `baseUrl(): string` (replaces the `BASE_URL` constant)
  - `dbSocket(): RegExp`, matching `:<database port>/.ws` for the current set
  - `authEmulatorUrl(path: string): string`, giving `http://127.0.0.1:<auth>/<path>`

- [ ] **Step 1: Create `e2e/sets.ts`** as above.
- [ ] **Step 2: Change `e2e/helpers.ts`.** Remove `BASE_URL`; `newPhone` uses `baseUrl()`; `connectionSwitch` routes `dbSocket()`; `adminDb` uses the current set's database port.
- [ ] **Step 3: Change the specs.** `phase1.roleplay.spec.ts` (two `newContext({ baseURL: BASE_URL })`) uses `baseUrl()`. `connection.spec.ts` routes `dbSocket()`. `signin.spec.ts` deletes the accounts through `authEmulatorUrl('emulator/v1/projects/demo-gift-auction/accounts')`; its comment says the clearing is safe because each browser has its own emulators and runs one test at a time.
- [ ] **Step 4: Check nothing is left fixed.** Run `grep -rnE "5173|9000|9099|BASE_URL" e2e`. Expected: matches only in `e2e/sets.ts`.
- [ ] **Step 5: Run the old command** `npm run test:e2e -- --project=chrome e2e/signin.spec.ts e2e/connection.spec.ts e2e/cleanup.spec.ts` (still the one-emulator script at this point). Expected: PASS.
- [ ] **Step 6: Commit** `test: e2e helpers take ports from the browser's own set`.

### Task 3: Second set, and a runner that starts both browsers

**Files:**
- Create: `firebase.webkit.json`, `scripts/e2e.mjs`
- Modify: `playwright.config.ts`, `vite.config.ts`, `package.json`, `docs/setup/README.md`

**Interfaces:**
- Consumes: `SETS`, `baseUrlOf` from `e2e/sets.ts`.
- Produces: `npm run test:e2e [-- <playwright args>] [--browser=chrome|webkit]`.
- Environment the runner gives each child: `E2E_BROWSER=<chrome|webkit>`.

- [ ] **Step 1: `firebase.webkit.json`.** Same `database.rules` as `firebase.json`; `emulators.auth` port 9098, `emulators.database` port 9001, `emulators.hub` port 4401, `emulators.logging` port 4501, `emulators.ui.enabled` false, `singleProjectMode` true.
- [ ] **Step 2: `vite.config.ts`.** Add `cacheDir: process.env.GIFT_VITE_CACHE` (unset keeps Vite's default folder).
- [ ] **Step 3: `playwright.config.ts`.**
  - `workers: 1` and `timeout` stay.
  - Each project sets its own `use.baseURL` from `baseUrlOf(SETS[name])`.
  - `E2E_BROWSER` set: only that project, only that set's web server, and `outputDir: test-results/pw-<browser>` (the two runs must not clean each other's folder). Unset: both projects and both servers.
  - Web server for set 1: today's command, `reuseExistingServer: true`.
  - Web server for set 2: `npm run dev -- --port 5174 --strictPort`, `reuseExistingServer: false`, `env` with `VITE_EMULATOR_DB_PORT=9001`, `VITE_EMULATOR_AUTH_PORT=9098`, `GIFT_VITE_CACHE=node_modules/.vite-webkit`.
- [ ] **Step 4: `scripts/e2e.mjs`** and `package.json` (`"test:e2e": "node scripts/e2e.mjs"`).
  - Parse `--browser=<name>` out of the arguments; every other argument goes to Playwright unchanged, for both browsers.
  - Before starting, delete `test-results/` once (role-play screenshots live in `test-results/roleplay/…`, which no Playwright run cleans any more).
  - Per browser, spawn `firebase emulators:exec --only auth,database --project demo-gift-auction [--config firebase.webkit.json] "playwright test --project=<name> <args>"` with `E2E_BROWSER` set. Chrome uses the default `firebase.json`.
  - Prefix every output line with `[chrome]` or `[webkit]`.
  - Wait for both even when one fails. At the end print one line per browser (passed or failed, and its elapsed time) and the total time; exit 1 if either failed.
  - On SIGINT / SIGTERM stop both children and everything they started (on Windows: `taskkill /pid <pid> /T /F`).
- [ ] **Step 5: Try the runner's paths.**
  - `npm run test:e2e -- e2e/signin.spec.ts e2e/cleanup.spec.ts`. Expected: both browsers PASS at the same time, lines labelled, exit 0. This also proves the account clearing and the room sweep do not cross sets.
  - `npm run test:e2e -- --browser=webkit e2e/sold.spec.ts`. Expected: only `[webkit]` lines, PASS.
  - Temporarily add `expect(test.info().project.name).toBe('chrome')` to one test in `e2e/sold.spec.ts`, run `npm run test:e2e -- e2e/sold.spec.ts`. Expected: chrome's output complete and passed, webkit failed, exit 1. Remove the line.
  - `npm run test:e2e -- e2e/connection.spec.ts`. Expected: PASS in both (the socket route follows the set's port).
- [ ] **Step 6: Interrupt.** Start a full run, press Ctrl+C after about 30 seconds, then check that nothing listens on 5174, 9000, 9001, 9098, 9099 (`netstat -ano | grep -E ":(5174|9000|9001|9098|9099) "`), and start `npm run test:e2e -- e2e/sold.spec.ts`. Expected: no listeners left; the run starts and passes. A dev server on 5173 may stay only if it was already running before the run.
- [ ] **Step 7: `docs/setup/README.md`.** In 繁體中文, next to the existing emulator instructions: what `npm run test:e2e` does now, how to run one browser or one file, the two sets' ports, and that local trial still uses 5173 / 9000 / 9099.
- [ ] **Step 8: Run** `npm run test:unit`, `npm run test:emu`, `npm run build`. Expected: PASS.
- [ ] **Step 9: Commit** `test: chrome and webkit e2e run at the same time, each on its own emulators`.

### Task 4: Measure, and keep it only if it is stable

**Files:**
- Modify (only if the fallback is needed): `scripts/e2e.mjs`, `package.json`, `docs/setup/README.md`

- [ ] **Step 1: Run the full suite three times**, `npm run test:e2e`, nothing else heavy running on the machine. Record for each run: total time, each browser's time, and the name and browser of every failed or retried test. Baseline: about 27 minutes for 178 tests.
- [ ] **Step 2: Decide.**
  - Three clean runs: keep as is.
  - Any failure: first reproduce it alone (`--browser=<name> <file>`). If it passes alone, it is load: go to step 3. If it fails alone, it is a real break from Tasks 1 to 3: fix it there and start step 1 again.
- [ ] **Step 3 (only if load makes tests fail): take the role-plays out of the parallel part.** The runner first runs both browsers at once without `e2e/*.roleplay.spec.ts`, then runs the role-play specs one browser after the other. Repeat step 1. If it is still unstable, revert `package.json` to the one-emulator command, leave Tasks 1 and 2 in place (they are harmless), and report the numbers.
- [ ] **Step 4: Commit** any change from step 3 as `test: role-plays run on their own after the parallel part`.
- [ ] **Step 5: Report to the user** in 繁體中文: the three times against 27 minutes, what was kept, and any test that needed attention.
