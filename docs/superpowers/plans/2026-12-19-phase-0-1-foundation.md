# 交換禮物拍賣會：第 0–1 階段實作計畫（視覺風格＋地基）

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 定下整個網站的視覺風格，並做出第 1 階段的地基：大家掃 QR code 進房間，主持人可以前進和退回。

**Architecture:** 主畫面當裁判。手機把動作（intent）寫進 Firebase Realtime Database；主畫面用純函式 `reduce(state, event)` 算出新狀態，再寫回完整狀態、公開狀態和每位玩家的私人狀態。遊戲規則放 `src/game/`，Firebase 存取放 `src/net/`，本機紀錄放 `src/session/`，畫面放 `src/screens/` 和 `src/components/`。

**Tech Stack:** Vite、React、TypeScript、Firebase JS SDK（Realtime Database、匿名登入）、`qrcode`、Vitest、Playwright（用本機的 Chrome）、firebase-tools（裝成 devDependency，提供 Emulator）、GitHub Actions 部署到 GitHub Pages。

**Spec:** `docs/superpowers/specs/2026-12-19-gift-auction-design.md`

**範圍：**
- 只做第 0 階段（視覺風格）和第 1 階段（地基）。
- 第 2–6 階段各寫一份計畫，等前一階段完成、該階段的設計稿通過後再寫。
- 實作在新分支 `feat/phase-0-1` 上進行，從 `docs/design-spec` 開出；這個分支上已有 spec 和本計畫。

## Global Constraints

標〔計畫決定〕的是 spec 留給實作者、由本計畫決定的；其餘來自 spec 或技術限制。

- 介面文字一律用繁體中文；spec 裡用「」寫出的文案照抄，不改字。
- 要支援 iPhone Safari、Android Chrome，以及從 LINE 掃碼開啟的 LINE 內建瀏覽器。
- 主畫面以 1280×720 為基準等比縮放；手機以 390 寬為基準。
- 風格：明亮粉彩、粗描邊、卡片陰影、聖誕主題。頭像、插圖、角色全部自己設計，不用參考網站的任何圖。
- 房間代碼 4 碼，排除 0/O、1/I 這類容易混淆的字；字元表是 `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`。〔字元表：計畫決定〕
- 至少 3 人才能開始，上限 20 人。暱稱必填。
- 暱稱最多 10 個字，以字素計，一個 emoji 算 1 字。頭像 24 個，同一房間不能重複。〔計畫決定〕
- `src/game/` 不得 import `firebase` 或 `react`。
- 資料庫規則只要求 `auth != null`。
- 網址只用 query string〔計畫決定〕：
  - `?room=K7PQ`：玩家。
  - `?room=K7PQ&role=host`：主畫面。
  - `?room=K7PQ&hostKey=<key>`：接手主畫面。
- 開發和所有自動測試只連 Emulator，專案 ID 是 `demo-gift-auction`，不連正式專案。
- 用區域網路的 `http://<IP>` 開網頁時不是 secure context，不能用 `crypto.randomUUID()` 和 `navigator.clipboard`。ID 一律用 `newId()`（Task 6）產生。
- Realtime Database 不收 `undefined`，空物件讀回來會不見：寫入前一律經過 `stripUndefined`，讀回後一律經過 `hydrateState`。
- 測試檔明確寫出 `import { describe, it, expect } from 'vitest'`，不開 globals。
- commit 時只 `git add` 該步驟列出的檔案，不得用 `git add -A` 或 `git add .`。`Task/Task.md` 的修改和 `Task/img/` 裡未追蹤的圖片是使用者的檔案，不要 commit。
- 每個 commit 訊息的最後一行是 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`，用第二個 `-m` 加上。
- 標 **〔使用者確認〕** 的步驟由主控者自己處理：拿給使用者看、等他回覆，不交給子代理。

## Review Focus

1. 手機透過區域網路連開發版時，QR code 和 Emulator 位址要用主畫面網址的主機名稱，不能是 `localhost`；產生 ID 也不能依賴 secure context。
   → Task 6 `urls.test.ts`、`newId.test.ts`。
2. 兩人同時選了同一個頭像：依送達順序處理，後到的人看到錯誤訊息，填好的內容還在，改了可以再送。同一個錯誤連續發生兩次，也要再顯示一次。
   → Task 4 `reducer.test.ts`、Task 7 `referee.emu.test.ts`、Task 11 `joinStatus.test.ts`、Task 12 第 2 幕。
3. 主畫面重新整理，或在另一個視窗、另一台電腦打開：狀態從 Firebase 接回，而且同時只有一個視窗在處理動作。
   → Task 6 `room.emu.test.ts`、Task 7 `hostLease.emu.test.ts`、Task 12 第 7–8 幕。
4. 手機關掉瀏覽器再打開（localStorage 還在）：回到同一位玩家，主畫面上的離線標示消失。同一人開了兩個分頁、關掉其中一個時，不能被標成離線。
   → Task 8 `presence.emu.test.ts`、Task 12 第 4 幕。
5. 暱稱的邊界輸入：前後空白、只有空白、emoji 和組合 emoji、超過 10 字、只差大小寫的重複暱稱。
   → Task 4 `nickname.test.ts`、`reducer.test.ts`。

---

### Task 1: 第 0 階段：視覺風格設計稿

**Files:**
- Modify: `.gitignore`（加一行 `test-results/`）
- Create: `docs/design/tokens.css`：CSS 變數，包含：
  - 色票：底色、卡片、主色、強調色、A 隊藍、B 隊紅、成功、警告、文字深淺。
  - 描邊寬度、圓角、陰影、字體堆疊、間距。
- Create: `docs/design/assets/avatars/a01.svg`–`a08.svg`：8 個頭像，先定下風格，第 1 階段再補到 24 個
- Create: `docs/design/assets/gift-box.svg`（禮物盒，號碼用文字疊在上面）、`docs/design/assets/qr-sample.svg`
- Create: `docs/design/phase-0/lobby-host.html`、`bidding-host.html`、`bidding-phone.html`、`index.html`
- Create（使用者確認後）：`docs/design/style-guide.md`

**Interfaces:**
- Produces:
  - `docs/design/tokens.css` 的變數名稱。Task 3 會把整個檔案複製到 `src/styles/tokens.css`。
  - 頭像 SVG 規格：`viewBox="0 0 120 120"`、圓形構圖、圖上沒有文字。

- [ ] **Step 1: 產生範例 QR code**

Run: `npx -y qrcode -t svg -o docs/design/assets/qr-sample.svg "https://chiumike.github.io/GiftExchangeApp/?room=K7PQ"`
Expected: 產生 `qr-sample.svg`，用手機掃得出這個網址。

- [ ] **Step 2: 寫 `tokens.css`、8 個頭像和禮物盒 SVG**

中文字體用系統字體，或 Google Fonts 上的字體。不要自帶完整的中文字型檔：動輒好幾 MB，手機會載很久。

- [ ] **Step 3: 寫三個畫面和預覽頁**

三個畫面都引用 `../tokens.css`。人數用 spec 的設計基準 16 人。

- `lobby-host.html`（1280×720）：
  - 左側：房間代碼 `K7PQ`、QR code、設定摘要「每人 1,000 元」、設定按鈕。
  - 右側：「已加入 16 / 20 人」，以及 16 張玩家卡片（頭像、暱稱、✕），其中一張有離線標示。
  - 「🏦 銀行」大按鈕。
  - 右下角 ‹ ›：› 寫「開始遊戲」並呈現停用狀態，旁邊提示「先按銀行發錢」。
- `bidding-host.html`（1280×720）：
  - 左側：16 人的玩家名單。其中兩人分別標「3 號禮物」「11 號禮物」，一人離線。
  - 上方：「第 3 件／共 16 件」。
  - 中間：禮物盒和「7 號禮物」，加上一句 24 字以內的匿名爆料。
  - 大字「1,300 元」、「6 次出價」、15 秒倒數圈停在 12，狀態文字「還可以加價！」。
  - 「提早成交（目前最高價）」按鈕。
  - 右下角 ‹ ›。
- `bidding-phone.html`（390×844）：
  - 上方：「交換禮物拍賣會」和錢包「💰 1,600」。
  - 「7 號禮物」和那句爆料；目前價格「1,300 元」和倒數 12。
  - 「你被超過了！」。
  - +50、+100、+500 排成同一排三欄，其中 +500 因為錢不夠而變灰；全押另外佔一整行。
  - 「你還有 1,600 元」。
  - 底部是彈幕輸入列。
- `index.html`：
  - 用 iframe 並排預覽。兩個主畫面以 1280×720 縮成 50%，手機以 390×844 原尺寸顯示。
  - 頁面上註明：「頭像先畫 8 個定風格，名單裡會重複出現；第 1 階段補到 24 個，同一房間不會重複」。

- [ ] **Step 4: 截圖檢查版面**

先建立 `test-results/design/phase-0/`。每個畫面各截一次圖，手機改用 `--window-size=390,844`。

Run:
`"/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --hide-scrollbars --window-size=1280,720 --screenshot="C:/Work/GiftExchangeApp/test-results/design/phase-0/lobby-host.png" "file:///C:/Work/GiftExchangeApp/docs/design/phase-0/lobby-host.html"`

Expected: 三張截圖都沒有文字被切掉、沒有元素超出畫面，按鈕完整可見。有問題就修到沒問題為止。

- [ ] **Step 5: 〔使用者確認〕給使用者看**

Run（PowerShell）: `Start-Process docs/design/phase-0/index.html`

請使用者對配色、字體、按鈕、卡片、頭像、插圖給意見。依意見回到 Step 2–4 修改，直到使用者同意。

- [ ] **Step 6: 寫 `docs/design/style-guide.md`**

記錄通過的決定：
- 色票（hex）。
- 字體堆疊。
- 描邊、圓角、陰影的數值。
- 按鈕和卡片規格。
- 頭像和插圖的規則。

- [ ] **Step 7: Commit**

```bash
git add .gitignore docs/design/tokens.css docs/design/assets docs/design/phase-0 docs/design/style-guide.md
git commit -m "design: phase 0 visual style mockups" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 2: 第 1 階段設計稿

**Files:**
- Create: `docs/design/assets/avatars/a09.svg`–`a24.svg`（照 `style-guide.md` 的頭像規則）
- Create: `docs/design/phase-1/index.html`、`home.html`、`lobby-host.html`、`join-phone.html`、`waiting-phone.html`、`kicked-phone.html`、`host-elsewhere.html`、`no-host-key.html`

**Interfaces:**
- Consumes: `docs/design/tokens.css`、`docs/design/style-guide.md`（Task 1）
- Produces: 第 1 階段每個畫面通過的版面和文案。Task 9–11 照它實作。
  - 使用者在這裡改了文案時，以設計稿為準，同步修改 Task 9–11 用到的字串。
  - 改到的文案如果是 spec 裡引用的，也要更新 spec。

- [ ] **Step 1: 補齊 24 個頭像**

- [ ] **Step 2: 寫各畫面**

- `home.html`：
  - 主畫面（1280×720）和手機（390）兩種寬度。
  - 內容是「建立房間」按鈕，以及房間代碼輸入框（4 碼）和「加入」。
- `lobby-host.html`：延續 Task 1 的大廳（16 人），但第 1 階段**沒有**「🏦 銀行」，銀行在第 2 階段才做。
  - › 寫「開始遊戲」；不到 3 人時停用，並顯示「至少 3 人才能開始」。
  - 另做一張設定彈窗打開的版本：裡面只有「主持人網址」和「複製」。遊戲設定從第 2 階段起才加。
  - 另做一張按 ✕ 的確認視窗：「確定要把 阿明 移出房間嗎？他可以重新掃碼加入。」。
- `join-phone.html`：
  - 24 格頭像，已被選走的變灰。
  - 暱稱輸入框和字數「3 / 10」，「加入」按鈕。
  - 一則錯誤訊息的樣式，文案用 Task 11 的對照表。
  - 下方「已經加入過？點你的名字回到房間」，以及離線玩家清單。
  - 另做一張遊戲已開始的版本：沒有表單，只有「遊戲已經開始了，等下一場吧」和離線玩家清單。
- `waiting-phone.html`：
  - 錢包「💰 0」、「等主持人開始」、「已加入 12 人」。
  - 另做一張有「歡迎回來，阿明」和「不是我／離開房間」的版本。
- `kicked-phone.html`：
  - 「你已被主持人移出房間」和「回首頁」。
  - 另做一張「找不到這個房間」的版本，同樣有「回首頁」。
- `host-elsewhere.html`：「主畫面已經在其他視窗開啟」和「改在這裡控制」。
- `no-host-key.html`：「這台電腦沒有主持人權限」，以及說明「請用設定裡的主持人網址開啟」。

- [ ] **Step 3: 截圖檢查**

方法同 Task 1 Step 4，截圖存到 `test-results/design/phase-1/`。

- [ ] **Step 4: 〔使用者確認〕給使用者看**

Run（PowerShell）: `Start-Process docs/design/phase-1/index.html`

依意見修改，直到使用者同意。

- [ ] **Step 5: Commit**

```bash
git add docs/design/assets/avatars docs/design/phase-1
git commit -m "design: phase 1 screen mockups" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

如果 Step 4 改到了 spec，`git add` 也要加上 `docs/superpowers/specs/2026-12-19-gift-auction-design.md`。

### Task 3: 專案骨架、Emulator 和測試工具

**Files:**
- Create: `package.json`、`vite.config.ts`、`tsconfig.json`、`tsconfig.app.json`、`tsconfig.node.json`、`index.html`、`src/main.tsx`、`src/App.tsx`、`src/vite-env.d.ts`、`src/styles/tokens.css`、`src/styles/global.css`、`.env.development`、`firebase.json`、`.firebaserc`、`database.rules.json`、`playwright.config.ts`
- Modify: `.gitignore`

**Interfaces:**
- Produces:
  - npm scripts：`dev`、`build`、`emulators`、`test:unit`、`test:emu`、`test:e2e`、`test`。
  - 測試檔名：單元測試是 `*.test.ts`；需要 Emulator 的測試是 `*.emu.test.ts`。

- [ ] **Step 1: 〔使用者確認〕確認 Java**

Run: `java -version`

找不到 Java 時：
1. 請使用者同意安裝 JDK 21，再執行：
   `winget install --id EclipseAdoptium.Temurin.21.JDK -e --accept-package-agreements --accept-source-agreements`
   安裝程式可能跳出系統管理員權限視窗，需要使用者按「是」。
2. Claude Code 的終端機要重開才讀得到新的 PATH：請使用者重開 Claude Code，再回到這個對話繼續。
3. Run: `java -version`。Expected: 顯示 21 版。

- [ ] **Step 2: 手寫設定檔並安裝套件**

不要在 repo 根目錄執行 `npm create vite`，它會要求刪除既有檔案。照官方 react-ts 範本的結構手寫，並套用以下數值。

- `package.json`：`"name": "gift-exchange-auction"`、`"private": true`、`"type": "module"`。
- 安裝：
  - `npm install react react-dom firebase qrcode`
  - `npm install -D vite @vitejs/plugin-react typescript @types/react @types/react-dom @types/qrcode @types/node vitest @playwright/test firebase-tools`
- scripts：
  - `"dev": "vite --host"`
  - `"build": "tsc -b && vite build"`
  - `"emulators": "firebase emulators:start --only auth,database --project demo-gift-auction"`
  - `"test:unit": "vitest run --exclude \"**/*.emu.test.ts\""`
  - `"test:emu": "firebase emulators:exec --only auth,database --project demo-gift-auction \"vitest run emu.test\""`
  - `"test:e2e": "firebase emulators:exec --only auth,database --project demo-gift-auction \"playwright test\""`
  - `"test": "npm run test:unit && npm run test:emu"`
- `vite.config.ts`：
  - 用 `vitest/config` 的 `defineConfig`。
  - `base: '/GiftExchangeApp/'`，加上 react plugin。
  - `test: { environment: 'node', exclude: [...configDefaults.exclude, 'e2e/**'] }`，不讓 Vitest 跑到 Playwright 的檔案。
- `.env.development`：`VITE_USE_EMULATOR=true`。
- `firebase.json`：
  - `"database": { "rules": "database.rules.json" }`。
  - Emulator 設定 auth 9099、database 9000、ui 4000，三者都是 `"host": "0.0.0.0"`，並設 `"singleProjectMode": true`。
- `.firebaserc`：`{ "projects": { "default": "demo-gift-auction" } }`。
- `database.rules.json`：`rooms/$code` 的 `.read` 和 `.write` 都是 `"auth != null"`。
- `playwright.config.ts`：
  - `testDir: 'e2e'`、`workers: 1`、`timeout: 120_000`。
  - `use: { channel: 'chrome', baseURL: 'http://127.0.0.1:5173/GiftExchangeApp/' }`。
  - `webServer: { command: 'npm run dev -- --port 5173 --strictPort', url: 'http://127.0.0.1:5173/GiftExchangeApp/', reuseExistingServer: true }`。
- `index.html`：
  - `<html lang="zh-Hant-TW">`、`<title>交換禮物拍賣會</title>`。
  - viewport：`width=device-width, initial-scale=1, viewport-fit=cover`。
- `src/styles/tokens.css`：原樣複製 `docs/design/tokens.css`。
- `src/App.tsx`：暫時只顯示標題「交換禮物拍賣會」，套用 tokens 的字體和底色。
- `.gitignore` 加上：`node_modules/`、`dist/`、`playwright-report/`、`*-debug.log`、`.firebase/`。

- [ ] **Step 3: 確認可以 build**

Run: `npm run build`
Expected: exit 0，並產生 `dist/index.html`。

- [ ] **Step 4: 確認 Emulator 能啟動**

Run: `npx firebase emulators:exec --only auth,database --project demo-gift-auction "echo emulators-ok"`
Expected: 輸出裡有 `emulators-ok`，exit 0。

- [ ] **Step 5: 確認開發伺服器**

1. 在背景執行 `npm run dev`。
2. 用 Task 1 Step 4 的 Chrome 指令截圖 `http://localhost:5173/GiftExchangeApp/`，存到 `test-results/scaffold.png`。
3. Expected: 截圖上有「交換禮物拍賣會」，字體和底色符合 tokens。
4. 確認後停止這個開發伺服器。

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json vite.config.ts tsconfig.json tsconfig.app.json tsconfig.node.json index.html src/main.tsx src/App.tsx src/vite-env.d.ts src/styles .env.development firebase.json .firebaserc database.rules.json playwright.config.ts .gitignore
git commit -m "chore: scaffold Vite React app with Firebase emulators" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 4: 遊戲規則核心（reducer）

**Files:**
- Create: `src/game/types.ts`、`src/game/constants.ts`、`src/game/roomCode.ts`、`src/game/nickname.ts`、`src/game/join.ts`、`src/game/reducer.ts`
- Test: `src/game/roomCode.test.ts`、`src/game/nickname.test.ts`、`src/game/reducer.test.ts`

**Interfaces:**
- Produces:

```ts
// constants.ts
export const MIN_PLAYERS = 3;
export const MAX_PLAYERS = 20;
export const NICKNAME_MAX = 10;
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const AVATAR_IDS: readonly AvatarId[]; // 'a01' … 'a24'

// types.ts
export type PlayerId = string;
export type AvatarId = string;
export type Phase = 'lobby' | 'started';            // 第 2 階段起擴充
export interface Player { id: PlayerId; nickname: string; avatar: AvatarId; order: number }
export interface Progress { phase: Phase }          // 可撤銷的遊戲進度
export type JoinError = 'room-full' | 'game-started' | 'nickname-empty'
  | 'nickname-too-long' | 'nickname-taken' | 'avatar-taken' | 'avatar-invalid';
export interface JoinFailure { error: JoinError; attempt: string }
export interface GameState {
  code: string;
  players: Record<PlayerId, Player>;      // 玩家內容：不會被撤銷
  kicked: Record<PlayerId, true>;
  joinErrors: Record<PlayerId, JoinFailure>;
  nextOrder: number;
  progress: Progress;
  history: Progress[];                    // 每按一次 › 推入一份
}
export type HostEvent = { type: 'next' } | { type: 'back' } | { type: 'kick'; playerId: PlayerId };
export interface JoinRequest { playerId: PlayerId; nickname: string; avatar: AvatarId }
export type Intent = { type: 'join'; attempt: string } & JoinRequest; // attempt：每按一次「加入」就產生新的 ID
export type GameEvent = { from: 'host'; event: HostEvent } | { from: 'player'; intent: Intent };

// roomCode.ts
export function generateRoomCode(random?: () => number): string;
export function isRoomCode(s: string): boolean;

// nickname.ts
export function normalizeNickname(s: string): string;  // 去掉前後空白
export function nicknameLength(s: string): number;     // Intl.Segmenter 算字素；沒有 Intl.Segmenter 時用 Array.from(s).length

// join.ts（reducer 和手機加入頁共用）
export function joinProblem(players: Record<PlayerId, Player>, joinOpen: boolean,
  req: Pick<JoinRequest, 'nickname' | 'avatar'>): JoinError | null;

// reducer.ts
export function createInitialState(code: string): GameState;
export function reduce(state: GameState, event: GameEvent): GameState;
```

- [ ] **Step 1: 寫失敗的測試**

```ts
// roomCode.test.ts
it('uses only the allowed alphabet', () => {
  for (let i = 0; i < 200; i++) expect(generateRoomCode()).toMatch(/^[A-HJ-NP-Z2-9]{4}$/);
});
it('maps random() to both ends of the alphabet', () => {
  expect(generateRoomCode(() => 0)).toBe('AAAA');
  expect(generateRoomCode(() => 0.999999)).toBe('9999');
});
it('isRoomCode accepts K7PQ only', () => {
  expect(isRoomCode('K7PQ')).toBe(true);
  for (const bad of ['K7P', 'K0PQ', 'KIPQ', 'k7pq', 'K7PQ1']) expect(isRoomCode(bad)).toBe(false);
});

// nickname.test.ts
expect(normalizeNickname('  阿明 ')).toBe('阿明');
expect(nicknameLength('👨‍👩‍👧阿明')).toBe(3);
expect(nicknameLength('🎅🎄🎁🦌🔔🍪🧦🎀🌟🍰')).toBe(10);
```

`reducer.test.ts` 使用兩個 helper：
- `join(s, id, nickname, avatar, attempt = 't1')`
- `host(s, event)`

測試如下：
- `adds players with trimmed nicknames in join order`：
  - p1 用 `'  阿明 '` 和 a01 加入，p2 用 `'小美'` 和 a02 加入。
  - `players.p1` 等於 `{ id: 'p1', nickname: '阿明', avatar: 'a01', order: 0 }`，`players.p2.order === 1`。
- `rejects the second of two joins with the same avatar`：p1 a01、p2 a01 → `players.p2` 不存在，`joinErrors.p2` 等於 `{ error: 'avatar-taken', attempt: 't1' }`。
- `rejects a duplicate nickname ignoring case and surrounding spaces`：p1 `'Amy'`、p2 `' amy '` → `joinErrors.p2.error === 'nickname-taken'`。
- `rejects a whitespace-only nickname`：`'   '` → `'nickname-empty'`。
- `accepts 10 emoji and rejects 11`：上面那 10 個 emoji 可以加入；再多一個 `'🎄'` → `'nickname-too-long'`。
- `rejects an avatar outside the list`：`'a99'` → `'avatar-invalid'`。
- `rejects the 21st player`：p1–p20 用 a01–a20、`玩家1`–`玩家20` 都加入；p21 用 a21 → `'room-full'`。
- `a successful retry clears the join error`：p2 先收到 avatar-taken，再用 a03 加入 → 成功加入，`joinErrors.p2` 不存在。
- `joining again with the same id changes nothing`：p1 加入後，下面兩種情況的結果都和第一次加入後的 state 相同（`toEqual`）：
  - 同一筆 join 再送一次。
  - p1 換成 `'新名字'` 和 a05 再送。
- `next needs 3 players`：
  - 2 人時 next → phase 仍是 `'lobby'`，history 是 `[]`。
  - 3 人時 next → phase 是 `'started'`，history 是 `[{ phase: 'lobby' }]`。
- `rejects joining after start`：開始後 p4 join → `'game-started'`。這是第 1 階段的暫時規則，第 5 階段改成遲到機制。
- `back returns to the lobby and keeps players`：
  - next 再 back → phase 是 `'lobby'`，history 是 `[]`，3 位玩家都在。
  - 這時 p4 可以加入。
- `back with empty history changes nothing`：`reduce(s, back)` 等於 `s`。
- `kick removes the player and marks them kicked`：kick p2 → `players.p2` 不存在，`kicked.p2 === true`。
- `kick is ignored after start`。
- `a kicked player who joins again is no longer kicked`：kick p2 後，p2 用 a02 加入 → 成功，`kicked.p2` 不存在。

- [ ] **Step 2: 確認測試失敗**

Run: `npx vitest run src/game`
Expected: FAIL，找不到模組。

- [ ] **Step 3: 實作**

`reduce` 處理 join：
- 已經在名單裡的 playerId → 不做任何改變。
- 否則呼叫 `joinProblem(players, phase === 'lobby', intent)`：
  - 有問題：記成 `joinErrors[playerId] = { error, attempt }`。
  - 沒問題：加入名單（order 用 `nextOrder`，`nextOrder` 加 1），並清掉該玩家的 `joinErrors` 和 `kicked`。

`joinProblem`：
- 檢查順序：game-started → room-full → nickname-empty → nickname-too-long → avatar-invalid → nickname-taken → avatar-taken。
- 暱稱比對用「去掉前後空白後轉小寫」。

`next` 把目前的 `progress` 推進 `history`；`back` 從 `history` 取回，玩家內容不變。

- [ ] **Step 4: 確認測試通過**

Run: `npx vitest run src/game`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/game
git commit -m "feat: lobby rules reducer with undo history" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 5: 公開狀態、私人狀態和 ‹ › 標籤

**Files:**
- Create: `src/game/projections.ts`、`src/game/nav.ts`
- Test: `src/game/projections.test.ts`、`src/game/nav.test.ts`

**Interfaces:**
- Consumes: `GameState`、`Player`、`Phase`、`JoinFailure`（Task 4）
- Produces:

```ts
export interface PublicState { code: string; phase: Phase; players: Record<PlayerId, Player>; joinOpen: boolean }
export type PlayerStatus = 'none' | 'joined' | 'kicked';
export interface PrivateState { status: PlayerStatus; joinError: JoinFailure | null }
export function toPublic(s: GameState): PublicState;
export function toPrivate(s: GameState, id: PlayerId): PrivateState;
export function privateIds(s: GameState): PlayerId[];   // players、kicked、joinErrors 三者 key 的聯集
export interface NavLabels { back: string | null; next: string | null; nextBlockedReason: string | null }
export function navLabels(s: GameState): NavLabels;
```

- [ ] **Step 1: 寫失敗的測試**

- `toPublic`：
  - 大廳時 `joinOpen === true`，開始後是 `false`。
  - `players` 和 state 相同。
- `toPrivate`：
  - 已加入 → `{ status: 'joined', joinError: null }`。
  - 被移出 → `{ status: 'kicked', joinError: null }`。
  - 被拒絕 → `{ status: 'none', joinError: { error: 'avatar-taken', attempt: 't1' } }`。
  - 不認識的 id → `{ status: 'none', joinError: null }`。
- `privateIds` 包含被拒絕和被移出的 id。
- `projections contain no undefined`：用遞迴 helper `hasUndefined(value)` 檢查 `toPublic` 和每個 `toPrivate` 的結果，都回傳 `false`。
- `navLabels`：
  - 大廳 2 人 → `{ back: null, next: '開始遊戲', nextBlockedReason: '至少 3 人才能開始' }`
  - 大廳 3 人 → `{ back: null, next: '開始遊戲', nextBlockedReason: null }`
  - 已開始 → `{ back: '回到大廳', next: null, nextBlockedReason: null }`

- [ ] **Step 2: 確認測試失敗**

Run: `npx vitest run src/game`
Expected: FAIL

- [ ] **Step 3: 實作兩個檔案**

- [ ] **Step 4: 確認測試通過**

Run: `npx vitest run src/game`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/game/projections.ts src/game/nav.ts src/game/projections.test.ts src/game/nav.test.ts
git commit -m "feat: public/private projections and nav labels" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 6: Firebase 連線、建房、存取狀態

**Files:**
- Create: `src/net/firebase.ts`、`src/net/urls.ts`、`src/net/paths.ts`、`src/net/rtdb.ts`、`src/net/room.ts`、`src/net/testing.ts`（只給測試用）、`src/session/newId.ts`
- Test: `src/net/urls.test.ts`、`src/net/rtdb.test.ts`、`src/net/room.emu.test.ts`、`src/session/newId.test.ts`

**Interfaces:**
- Consumes: `GameState`、`createInitialState`、`generateRoomCode`（Task 4）；`toPublic`、`toPrivate`、`privateIds`（Task 5）
- Produces:

```ts
// session/newId.ts
export function newId(getRandomValues?: (a: Uint8Array) => Uint8Array): string; // UUID v4，用 crypto.getRandomValues

// firebase.ts
export const DEMO_PROJECT_ID = 'demo-gift-auction';
export interface FirebaseHandles { app: FirebaseApp; db: Database; auth: Auth }
export function initFirebase(opts: { name?: string; emulatorHost: string | null }): FirebaseHandles;
export function getFirebase(): FirebaseHandles;               // 瀏覽器用的單例
export function ensureSignedIn(auth: Auth): Promise<string>;  // 匿名登入，回傳 uid

// urls.ts
export function emulatorHost(loc: { hostname: string }): string;
export function joinUrl(code: string, loc: { origin: string }, base: string): string;
export function hostUrl(code: string, loc: { origin: string }, base: string): string;
export function takeoverUrl(code: string, hostKey: string, loc: { origin: string }, base: string): string;

// paths.ts
export const P: {
  meta(code: string): string; full(code: string): string; history(code: string): string;
  pub(code: string): string; priv(code: string, id: PlayerId): string;
  intents(code: string): string; presence(code: string): string;
}; // 全部在 `rooms/${code}/` 底下：meta、full、history、public、private/{id}、intents、presence

// rtdb.ts
export function stripUndefined<T>(v: T): T;
export function hydrateState(full: unknown, history: unknown): GameState;

// room.ts
export interface RoomMeta { createdAt: number; hostKey: string; hostSession: string | null } // 讀回時缺少的 hostSession 視為 null
export function createRoom(db: Database, gen?: () => string): Promise<{ code: string; hostKey: string }>;
export function loadRoom(db: Database, code: string): Promise<{ state: GameState; meta: RoomMeta } | null>;
export function persistDiff(db: Database, prev: GameState | null, next: GameState, deletePaths?: string[]): Promise<void>;

// testing.ts（只給 *.emu.test.ts 使用）
export function testFirebase(): Promise<FirebaseHandles>;   // 每次用新的 app 名稱，emulatorHost 是 '127.0.0.1'，並完成匿名登入
export function waitFor(check: () => boolean | Promise<boolean>, timeoutMs?: number): Promise<void>;
```

`initFirebase`：
- `emulatorHost` 不是 null 時：
  - 使用 demo 設定：`projectId: DEMO_PROJECT_ID`、`databaseURL: 'https://demo-gift-auction-default-rtdb.firebaseio.com'`、`apiKey: 'demo-api-key'`。
  - 呼叫 `connectDatabaseEmulator(db, host, 9000)`。
  - 呼叫 `connectAuthEmulator(auth, 'http://' + host + ':9099', { disableWarnings: true })`。
- `emulatorHost` 是 null 時：設定讀 `import.meta.env` 的 `VITE_FIREBASE_API_KEY`、`VITE_FIREBASE_AUTH_DOMAIN`、`VITE_FIREBASE_DATABASE_URL`、`VITE_FIREBASE_PROJECT_ID`、`VITE_FIREBASE_APP_ID`。
- `getFirebase()`：`VITE_USE_EMULATOR === 'true'` 時傳 `emulatorHost(window.location)`，否則傳 null。

`persistDiff` 用一次 multi-path `update()` 寫入以下內容：
- `full`：state 去掉 history。
- `public`。
- `private/{id}`：只寫投影結果和 `prev` 不同的。
- `history`：逐一比對 index，內容不同就寫入 `history/{i}`；比 next 長出來的 index 設成 null。
- `deletePaths` 裡的每個路徑都設成 null。

`createRoom`：
1. 用 transaction 在 `meta` 還不存在時寫入 `{ createdAt, hostKey: newId(), hostSession: null }`。
2. 代碼已被使用就換下一個，最多試 10 次。
3. 成功後用 `persistDiff(db, null, createInitialState(code))` 寫入初始狀態。

- [ ] **Step 1: 寫失敗的測試**

```ts
// newId.test.ts
expect(newId((a) => a.fill(0))).toBe('00000000-0000-4000-8000-000000000000');
expect(newId()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);

// urls.test.ts
expect(emulatorHost({ hostname: '192.168.1.23' })).toBe('192.168.1.23');
expect(joinUrl('K7PQ', { origin: 'http://192.168.1.23:5173' }, '/GiftExchangeApp/'))
  .toBe('http://192.168.1.23:5173/GiftExchangeApp/?room=K7PQ');
expect(hostUrl('K7PQ', { origin: 'http://192.168.1.23:5173' }, '/GiftExchangeApp/'))
  .toBe('http://192.168.1.23:5173/GiftExchangeApp/?room=K7PQ&role=host');
expect(takeoverUrl('K7PQ', 'abc', { origin: 'https://chiumike.github.io' }, '/GiftExchangeApp/'))
  .toBe('https://chiumike.github.io/GiftExchangeApp/?room=K7PQ&hostKey=abc');
```

`rtdb.test.ts`：
- `stripUndefined({ a: 1, b: undefined, c: { d: undefined, e: null } })` 等於 `{ a: 1, c: { e: null } }`。
- `hydrateState` 遇到缺少的 `players`、`kicked`、`joinErrors` 會補成 `{}`。
- `hydrateState` 會把 history `{ "1": b, "0": a }` 轉成 `[a, b]`；history 已經是陣列 `[a, b]` 時也接受。

`room.emu.test.ts`：每個測試用 `generateRoomCode()` 產生新代碼，不清空資料庫，所以測試檔可以平行跑。
- `createRoom skips a code that already exists`：
  - 產生代碼 X、Y。先用 `() => X` 建一間，再用依序回傳 X、Y 的 gen 建 → 得到 Y。
  - `meta.hostKey` 不是空字串，`loadRoom` 讀回的 `progress.phase === 'lobby'`。
- `persistDiff then loadRoom returns the same state`：3 位玩家、history 有 1 筆 → 讀回的 state 和寫入的深度相等。
- `back removes the history entry`：寫入 next 後的狀態，再寫入 back 後的狀態 → `history` 底下沒有任何子節點。
- `unchanged private records are not rewritten`：
  - 寫入 s1（p1 已加入）後，手動設定 `private/p1/marker = true`。
  - 再寫入 s2（只多了 p2）→ `private/p1/marker` 仍然是 `true`。

- [ ] **Step 2: 確認測試失敗**

Run: `npm run test:unit`，再 Run: `npm run test:emu`
Expected: 兩個都 FAIL

- [ ] **Step 3: 實作**

- [ ] **Step 4: 確認測試通過**

Run: `npm run test:unit`，再 Run: `npm run test:emu`
Expected: 兩個都 PASS

- [ ] **Step 5: Commit**

```bash
git add src/net src/session/newId.ts src/session/newId.test.ts
git commit -m "feat: firebase wiring, room creation and state persistence" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 7: 裁判迴圈、送出動作、主畫面租約

**Files:**
- Create: `src/game/parseIntent.ts`、`src/net/intents.ts`、`src/net/referee.ts`、`src/net/hostLease.ts`
- Test: `src/game/parseIntent.test.ts`、`src/net/referee.emu.test.ts`、`src/net/hostLease.emu.test.ts`

**Interfaces:**
- Consumes: `reduce`、`Intent`、`HostEvent`（Task 4）；`P`、`persistDiff`、`testFirebase`、`waitFor`（Task 6）
- Produces:

```ts
export function parseIntent(raw: unknown): Intent | null;   // 只留下認得的欄位
export function sendIntent(db: Database, code: string, intent: Intent): Promise<void>; // push，附 at: serverTimestamp()
export interface Referee { dispatchHost(e: HostEvent): Promise<void>; stop(): void }
export function startReferee(db: Database, code: string, initial: GameState, onState: (s: GameState) => void): Referee;
export function claimHostLease(db: Database, code: string, sessionId: string): Promise<void>; // 設定 meta/hostSession
export function watchHostLease(db: Database, code: string, sessionId: string, onActive: (active: boolean) => void): () => void;
```

裁判用一條 promise 佇列，一次只處理一件事；玩家動作和主持人操作排進同一條佇列。玩家動作來自 `onChildAdded(query(ref(db, P.intents(code)), orderByKey()))`，每筆的處理流程：
1. 呼叫 `parseIntent`。結果是 null 就直接刪除這筆動作。
2. 否則 `next = reduce(cur, { from: 'player', intent })`。
3. 呼叫 `persistDiff(db, cur, next, [P.intents(code) + '/' + key])`，讓狀態和「刪除這筆動作」一起寫入。
4. 呼叫 `onState(next)`。

- [ ] **Step 1: 寫失敗的測試**

`parseIntent`：
- 正確的 join（含 `attempt`）→ 回傳 Intent，多出來的 `at` 欄位會被拿掉。
- 以下輸入都回傳 `null`：
  - 缺少 `nickname` 或 `attempt`。
  - `type` 不認得。
  - 輸入不是物件。

`referee.emu.test.ts`：
- `same avatar from two phones: first wins, second gets avatar-taken`：
  1. 在啟動裁判**之前**，先 push p1 a01（attempt `'p1-try'`）和 p2 a01（attempt `'p2-try'`）。
  2. 啟動裁判，等 `intents` 變空。
  3. `public/players` 只有 p1，`private/p2` 等於 `{ status: 'none', joinError: { error: 'avatar-taken', attempt: 'p2-try' } }`。
- `processed intents are deleted`。
- `a malformed intent is deleted and changes nothing`：push `{ type: 'bogus' }` → 這筆被刪掉，`full` 沒有變。
- `host next and back are persisted`：
  - 3 人加入後 `dispatchHost({ type: 'next' })` → `public/phase === 'started'`，`history` 有 1 個子節點。
  - 再 back → `public/phase === 'lobby'`，`history` 沒有子節點。

`hostLease.emu.test.ts`：
- claim s1 → `watchHostLease(…s1…)` 回報 `true`。
- 再 claim s2 → s1 的 watcher 回報 `false`，s2 的回報 `true`。

- [ ] **Step 2: 確認測試失敗**

Run: `npm run test:unit`，再 Run: `npm run test:emu`
Expected: 兩個都 FAIL

- [ ] **Step 3: 實作**

- [ ] **Step 4: 確認測試通過**

Run: `npm run test:unit`，再 Run: `npm run test:emu`
Expected: 兩個都 PASS

- [ ] **Step 5: Commit**

```bash
git add src/game/parseIntent.ts src/game/parseIntent.test.ts src/net/intents.ts src/net/referee.ts src/net/hostLease.ts src/net/referee.emu.test.ts src/net/hostLease.emu.test.ts
git commit -m "feat: host referee loop, intents and host lease" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 8: 在線狀態和訂閱 hooks

**Files:**
- Create: `src/net/presence.ts`、`src/net/hooks.ts`
- Test: `src/net/presence.emu.test.ts`

**Interfaces:**
- Consumes: `P`、`RoomMeta`、`getFirebase`、`newId`（Task 6）；`PublicState`、`PrivateState`（Task 5）
- Produces:

```ts
export function trackPresence(db: Database, code: string, playerId: PlayerId): () => void;
export function watchPresence(db: Database, code: string, cb: (online: Record<PlayerId, true>) => void): () => void;
export type Loadable<T> = { status: 'loading' } | { status: 'missing' } | { status: 'ready'; data: T };
export function usePublic(code: string): Loadable<PublicState>;
export function usePrivate(code: string, playerId: PlayerId | null): Loadable<PrivateState>; // playerId 是 null 時回傳 missing
export function usePresence(code: string): Record<PlayerId, true>;
export function useMeta(code: string): Loadable<RoomMeta>;
```

`trackPresence`：
- 每次呼叫產生一個連線 ID（`newId()`），在線記號寫在 `presence/{playerId}/{connId}`，所以同一人開兩個分頁互不影響。
- 監聽 `.info/connected`。每次變成 `true` 時，先設定 `onDisconnect(該路徑).remove()`，再寫入 `true`。

`watchPresence` 把底下至少有一個連線的玩家視為在線。

- [ ] **Step 1: 寫失敗的測試**

- `online mark appears and disappears with the connection`：
  - A app 對 p1 呼叫 `trackPresence`，B app 用 `watchPresence` 觀察 → 收到 `{ p1: true }`。
  - A 呼叫 `goOffline(A.db)` → B 收到 `{}`。
- `reconnecting marks online again`：A 呼叫 `goOnline(A.db)` → B 收到 `{ p1: true }`。
- `two tabs: closing one keeps the player online`：
  - A、C 兩個 app 都對 p1 呼叫 `trackPresence`。
  - `goOffline(A.db)` → B 收到的仍是 `{ p1: true }`。
  - 再 `goOffline(C.db)` → B 收到 `{}`。

- [ ] **Step 2: 確認測試失敗**

Run: `npm run test:emu`
Expected: FAIL

- [ ] **Step 3: 實作 presence 和 hooks**

hooks 沒有單元測試，由 Task 12 驗證。

- [ ] **Step 4: 確認測試通過**

Run: `npm run test:emu`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/net/presence.ts src/net/hooks.ts src/net/presence.emu.test.ts
git commit -m "feat: presence tracking and subscription hooks" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 9: 本機紀錄、路由、登入、首頁

**Files:**
- Create: `src/session/storage.ts`、`src/app/route.ts`、`src/screens/home/HomePage.tsx`、`src/screens/home/HomePage.module.css`
- Modify: `src/App.tsx`
- Test: `src/session/storage.test.ts`、`src/app/route.test.ts`

**Interfaces:**
- Consumes: `isRoomCode`（Task 4）；`getFirebase`、`ensureSignedIn`、`createRoom`、`P`（Task 6）
- Produces:

```ts
// session/storage.ts，key 是 'gift-auction:player'（JSON）和 `gift-auction:host:${code}`
export interface PlayerSession { room: string; playerId: PlayerId }
export function loadPlayerSession(st?: Storage): PlayerSession | null;
export function savePlayerSession(s: PlayerSession, st?: Storage): void;
export function clearPlayerSession(st?: Storage): void;
export function loadHostKey(code: string, st?: Storage): string | null;
export function saveHostKey(code: string, key: string, st?: Storage): void;

// app/route.ts
export type Route =
  | { kind: 'home' }
  | { kind: 'player'; code: string; resumed: boolean }
  | { kind: 'host'; code: string }
  | { kind: 'hostTakeover'; code: string; hostKey: string };
export function parseRoute(search: string): Route;
export function navigate(search: string, replace?: boolean): void; // 只改 query string，pathname 不變；改完觸發 popstate
export function useRoute(): Route;
```

- [ ] **Step 1: 寫失敗的測試**

```ts
// route.test.ts
expect(parseRoute('')).toEqual({ kind: 'home' });
expect(parseRoute('?room=k7pq')).toEqual({ kind: 'player', code: 'K7PQ', resumed: false });
expect(parseRoute('?room=K7PQ&resumed=1')).toEqual({ kind: 'player', code: 'K7PQ', resumed: true });
expect(parseRoute('?room=K7PQ&role=host')).toEqual({ kind: 'host', code: 'K7PQ' });
expect(parseRoute('?room=K7PQ&hostKey=abc')).toEqual({ kind: 'hostTakeover', code: 'K7PQ', hostKey: 'abc' });
expect(parseRoute('?room=K0PQ')).toEqual({ kind: 'home' });
expect(parseRoute('?room=K7P')).toEqual({ kind: 'home' });
```

`storage.test.ts`，用記憶體版的 Storage：
- 玩家紀錄存了讀得回來，清掉就讀不到。
- key 裡是壞掉的 JSON 時回傳 `null`。
- 主持人金鑰依房間代碼分開存。

- [ ] **Step 2: 確認測試失敗**

Run: `npm run test:unit`
Expected: FAIL

- [ ] **Step 3: 實作 storage、route、App 和 HomePage**

App：
- 啟動時先呼叫 `ensureSignedIn(getFirebase().auth)`。
- 等待時顯示「連線中…」；失敗時顯示「連不上伺服器，請檢查網路後重新整理」。
- 登入成功才依 route 顯示畫面。這個任務只接上 `home`。

HomePage（版面照 `docs/design/phase-1/home.html`）：
- 一打開時，如果有玩家紀錄，先讀 `P.pub(紀錄的房間)`：
  - 存在：`navigate('?room=' + code + '&resumed=1', true)`。
  - 不存在：`clearPlayerSession()`，留在首頁。
- 「建立房間」：`createRoom` → `saveHostKey` → `navigate('?room=' + code + '&role=host')`。
- 「加入房間」：
  - 房間代碼輸入框，最多 4 字，自動轉成大寫。
  - 通過 `isRoomCode` 就 `navigate('?room=' + code)`；不通過就顯示「請輸入大螢幕上的 4 碼房間代碼」。

- [ ] **Step 4: 確認測試通過**

Run: `npm run test:unit`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/session/storage.ts src/session/storage.test.ts src/app src/screens/home src/App.tsx
git commit -m "feat: local session storage, routing, sign-in and home page" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 10: 主畫面：大廳、控場、設定、接手

**Files:**
- Create: `src/components/stageScale.ts`、`src/components/HostStage.tsx`、`src/components/hostKeys.ts`、`src/components/HostControls.tsx`、`src/components/avatarUrl.ts`、`src/components/Avatar.tsx`、`src/components/QrCode.tsx`、`src/components/Modal.tsx`
- Create: `src/assets/avatars/a01.svg`–`a24.svg`（從 `docs/design/assets/avatars/` 複製）
- Create: `src/screens/host/HostApp.tsx`、`HostLobby.tsx`、`HostLobby.module.css`、`HostStarted.tsx`、`SettingsModal.tsx`、`HostElsewhere.tsx`、`NoHostKey.tsx`、`HostTakeover.tsx`
- Modify: `src/App.tsx`（接上 `host`、`hostTakeover`）
- Test: `src/components/stageScale.test.ts`、`src/components/hostKeys.test.ts`

**Interfaces:**
- Consumes:
  - `MAX_PLAYERS`（Task 4）
  - `navLabels`（Task 5）
  - `loadRoom`、`joinUrl`、`takeoverUrl`、`getFirebase`、`newId`（Task 6）
  - `startReferee`、`claimHostLease`、`watchHostLease`（Task 7）
  - `usePresence`、`useMeta`（Task 8）
  - `loadHostKey`、`saveHostKey`、`navigate`（Task 9）
- Produces:

```ts
export function stageScale(viewW: number, viewH: number): number;        // Math.min(viewW / 1280, viewH / 720)
export function keyToNav(key: string): 'back' | 'next' | null;
export function avatarUrl(id: AvatarId): string;                          // 用 import.meta.glob 取得 SVG 網址
// <HostStage>：把子元素畫在 1280×720 的舞台上，再依視窗等比縮放、置中
// <HostControls labels={NavLabels} onBack={() => void} onNext={() => void} />
// <Avatar id={AvatarId} size={number} offline={boolean} />
// <QrCode text={string} size={number} />
// <Modal title={string} onClose={() => void}>…</Modal>
```

給 E2E 用的標記：
- `data-testid="room-code"`、`data-testid="joined-count"`。
- 玩家卡片 `data-testid="player-{playerId}"`，並帶 `data-offline="true|false"`。
- ✕ 按鈕 `aria-label="移出 {暱稱}"`；確認按鈕的文字是「確定」。
- 設定按鈕 `aria-label="設定"`；主持人網址 `data-testid="takeover-url"`。

行為（版面照 `docs/design/phase-1/`）：
- `HostTakeover`：讀 meta。hostKey 相符就 `saveHostKey`，再 `navigate('?room=' + code + '&role=host', true)`；不相符就顯示 `NoHostKey`。
- `HostApp`：
  - meta 不存在 → 「找不到這個房間」和「回首頁」。
  - `loadHostKey(code)` 和 meta.hostKey 不同 → `NoHostKey`。
  - 相符時依序：
    1. 產生 `sessionId = newId()`，呼叫 `claimHostLease`。
    2. 等 `watchHostLease` 回報 active 後，再等 1 秒，讓被搶走租約的舊視窗先停下。
    3. `loadRoom`，再 `startReferee`。
    4. 這段期間顯示「連線中…」。
  - 失去租約時：呼叫 `referee.stop()`，顯示 `HostElsewhere`。按「改在這裡控制」就從第 1 步重來。
- `HostLobby`：
  - 房間代碼，以及 `QrCode(joinUrl(code, location, import.meta.env.BASE_URL))`。
  - 「已加入 N / 20 人」。
  - 依 `order` 排列玩家卡片；離線狀態來自 `usePresence`。
  - 按 ✕ 跳確認「確定要把 {暱稱} 移出房間嗎？他可以重新掃碼加入。」，確定後 `dispatchHost({ type: 'kick', playerId })`。
  - 設定按鈕打開 `SettingsModal`：顯示 `takeoverUrl` 和「複製」。`navigator.clipboard` 失敗時，改成選取網址文字並顯示「請手動複製」。
- `HostStarted`（只在第 1 階段使用）：「遊戲開始了！」和人數。
- `HostControls`：
  - ‹ 顯示兩行：上一行「上一步」，下一行是 `navLabels.back`。
  - › 顯示 `navLabels.next`。label 是 null 的按鈕就隱藏。
  - next 被擋住時停用，並顯示 `nextBlockedReason`。
  - 監聽 window 的 keydown，經過 `keyToNav` 判斷。
- 所有主畫面都包在 `HostStage` 裡。

- [ ] **Step 1: 寫失敗的測試**

```ts
expect(stageScale(1920, 1080)).toBe(1.5);
expect(stageScale(1280, 1024)).toBe(1);
expect(stageScale(1024, 768)).toBe(0.8);
expect(keyToNav('ArrowRight')).toBe('next');
expect(keyToNav('PageDown')).toBe('next');
expect(keyToNav('ArrowLeft')).toBe('back');
expect(keyToNav('PageUp')).toBe('back');
expect(keyToNav('Enter')).toBe(null);
```

- [ ] **Step 2: 確認測試失敗**

Run: `npm run test:unit`
Expected: FAIL

- [ ] **Step 3: 實作元件和畫面**

- [ ] **Step 4: 確認測試通過**

Run: `npm run test:unit`
Expected: PASS

- [ ] **Step 5: 手動確認**

1. 在背景執行 `npm run emulators` 和 `npm run dev`。
2. 從首頁按「建立房間」。
3. Expected:
   - 出現大廳，有房間代碼和 QR code。
   - › 停用，並顯示「至少 3 人才能開始」。
   - 重新整理後回到同一個大廳。
   - 用設定裡的主持人網址在另一個分頁打開 → 原本的分頁顯示「主畫面已經在其他視窗開啟」。
4. 確認後停止這兩個程序。

- [ ] **Step 6: Commit**

```bash
git add src/components src/assets src/screens/host src/App.tsx
git commit -m "feat: host lobby, controls, settings and takeover" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 11: 手機：加入、等待、認領、被移出

**Files:**
- Create: `src/screens/player/playerScreen.ts`、`joinStatus.ts`、`joinErrorMessage.ts`、`PlayerApp.tsx`、`JoinPage.tsx`、`ClaimList.tsx`、`WaitingPage.tsx`、`ResumeBanner.tsx`、`KickedPage.tsx`、`StartedPage.tsx`、`player.module.css`（都在 `src/screens/player/`）
- Create: `src/components/PhoneShell.tsx`、`src/components/PhoneShell.module.css`
- Modify: `src/App.tsx`（接上 `player`）
- Test: `src/screens/player/playerScreen.test.ts`、`src/screens/player/joinStatus.test.ts`、`src/screens/player/joinErrorMessage.test.ts`

**Interfaces:**
- Consumes:
  - `AVATAR_IDS`、`nicknameLength`、`NICKNAME_MAX`、`joinProblem`、`JoinError`（Task 4）
  - `PublicState`、`PrivateState`（Task 5）
  - `getFirebase`、`newId`（Task 6）
  - `sendIntent`（Task 7）
  - `usePublic`、`usePrivate`、`usePresence`、`trackPresence`、`Loadable`（Task 8）
  - `loadPlayerSession`、`savePlayerSession`、`clearPlayerSession`、`navigate`、`Route`（Task 9）
  - `Avatar`、`Modal`（Task 10）
- Produces:

```ts
export type PlayerScreen = 'loading' | 'missing-room' | 'join' | 'waiting' | 'started' | 'kicked';
export function playerScreen(pub: Loadable<PublicState>, priv: Loadable<PrivateState>): PlayerScreen;
export type JoinStatus = { kind: 'idle' } | { kind: 'pending' } | { kind: 'failed'; error: JoinError };
export function joinStatus(pendingAttempt: string | null, priv: Loadable<PrivateState>): JoinStatus;
export function joinErrorMessage(e: JoinError): string;
```

給 E2E 用的標記：
- 頭像按鈕 `aria-label="頭像 {id}"`；暱稱輸入框 `aria-label="暱稱"`；按鈕文字「加入」。
- 認領按鈕 `aria-label="我是 {暱稱}"`；認領確認按鈕「是我」。
- 每個畫面的最外層放 `data-testid="screen-{PlayerScreen}"`。

行為（版面照 `docs/design/phase-1/`）：
- `PlayerApp`：
  - 用 React state 保存 `loadPlayerSession()`；紀錄的房間代碼和網址不同時，視為沒有紀錄。存紀錄時同時更新這個 state。
  - 有紀錄時呼叫 `trackPresence`。用 `usePrivate(code, 紀錄的 playerId ?? null)` 訂閱私人狀態。
- `join`（JoinPage）：
  - 24 格頭像，被別人用掉的變灰。暱稱字數顯示成「{nicknameLength} / 10」。
  - `joinProblem(pub.players, pub.joinOpen, 表單)` 不是 null 時，「加入」停用。問題不是 `nickname-empty` 或 `avatar-invalid` 時，同時顯示 `joinErrorMessage`。
  - 按「加入」：
    1. `playerId = 紀錄的 id ?? newId()`，`attempt = newId()`。
    2. 存紀錄，再 `sendIntent(join)`。
    3. `joinStatus` 是 pending 時，按鈕顯示「加入中…」並停用。
    4. `joinStatus` 是 failed 時，顯示 `joinErrorMessage`。表單內容保留，改了可以再送。
  - `joinOpen` 是 false 時隱藏表單，改顯示「遊戲已經開始了，等下一場吧」。這是第 1 階段的暫時做法，第 5 階段改成遲到機制。
  - 下方是 `ClaimList`：列出不在 `usePresence` 裡的玩家。點名字後確認「你是 {暱稱} 嗎？」，按「是我」就把紀錄存成該玩家的 id。
- `waiting`：「等主持人開始」、「已加入 N 人」。
- `started`（只在第 1 階段使用）：「遊戲開始了！看大螢幕」。
- `ResumeBanner`：
  - `route.resumed` 為 true，且畫面是 `waiting` 或 `started` 時，顯示「歡迎回來，{暱稱}」和「不是我／離開房間」。
  - 按「不是我／離開房間」：清除紀錄，再 `navigate('?room=' + code, true)` 回到加入頁。
  - 不送出任何動作。名單上的他會顯示離線，需要時主持人可以移出。
- `kicked`：「你已被主持人移出房間」；按「回首頁」會清除紀錄。
- `missing-room`：「找不到這個房間」；按「回首頁」會清除紀錄。
- `loading`：「連線中…」。
- 所有手機畫面都包在 `PhoneShell` 裡。上方是「交換禮物拍賣會」和錢包「💰 0」；第 1 階段固定顯示 0，第 2 階段才接上金額。

- [ ] **Step 1: 寫失敗的測試**

`playerScreen`：

| pub | priv | 結果 |
|---|---|---|
| loading | missing | `'loading'` |
| missing | missing | `'missing-room'` |
| ready（lobby） | loading | `'loading'` |
| ready（lobby） | missing | `'join'` |
| ready（started） | missing | `'join'` |
| ready（lobby） | ready，status none | `'join'` |
| ready（lobby） | ready，status joined | `'waiting'` |
| ready（started） | ready，status joined | `'started'` |
| ready（lobby） | ready，status kicked | `'kicked'` |

`joinStatus`：
- `pendingAttempt` 是 null → `{ kind: 'idle' }`。
- `'a1'`，priv 是 missing → `{ kind: 'pending' }`。
- `'a1'`，priv 的 joinError 是 `{ error: 'avatar-taken', attempt: 'a1' }` → `{ kind: 'failed', error: 'avatar-taken' }`。
- `the same error twice`：
  - `'a2'`，priv 的 joinError 是 `{ error: 'avatar-taken', attempt: 'a1' }` → `{ kind: 'pending' }`，舊的錯誤不算。
  - priv 的 joinError 變成 `{ error: 'avatar-taken', attempt: 'a2' }` → `{ kind: 'failed', error: 'avatar-taken' }`。

`joinErrorMessage`：

| JoinError | 文字 |
|---|---|
| `room-full` | 房間已經滿 20 人了 |
| `game-started` | 遊戲已經開始了，等下一場吧 |
| `nickname-empty` | 請輸入暱稱 |
| `nickname-too-long` | 暱稱最多 10 個字 |
| `nickname-taken` | 這個暱稱有人用了，換一個吧 |
| `avatar-taken` | 這個頭像被選走了，換一個吧 |
| `avatar-invalid` | 請選一個頭像 |

- [ ] **Step 2: 確認測試失敗**

Run: `npm run test:unit`
Expected: FAIL

- [ ] **Step 3: 實作**

- [ ] **Step 4: 確認測試通過**

Run: `npm run test:unit`
Expected: PASS

- [ ] **Step 5: 手動確認**

1. 主畫面建房後，用另外三個瀏覽器設定檔加入。Expected: 大廳顯示 3 人，› 可以按。
2. 按 ›。Expected: 手機顯示「遊戲開始了！看大螢幕」。
3. 按 ‹。Expected: 回到大廳。

- [ ] **Step 6: Commit**

```bash
git add src/screens/player src/components/PhoneShell.tsx src/components/PhoneShell.module.css src/App.tsx
git commit -m "feat: player join, waiting, claim and kicked screens" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 12: 角色扮演驗收（1 個主畫面＋12 支手機）

**Files:**
- Create: `e2e/helpers.ts`、`e2e/phase1.roleplay.spec.ts`

**Interfaces:**
- Consumes: Task 10、11 列出的 `data-testid` 和 `aria-label`
- Produces:

```ts
export function newPhone(browser: Browser, storageState?: string): Promise<{ context: BrowserContext; page: Page }>; // 390×844、isMobile、hasTouch、locale zh-TW
export function shot(page: Page, step: string, who: string): Promise<void>; // 存到 test-results/roleplay/phase-1/{step}__{who}.png
export function fillJoin(page: Page, nickname: string, avatar: AvatarId): Promise<void>; // 選頭像、填暱稱，不按「加入」
export function joinAs(page: Page, code: string, nickname: string, avatar: AvatarId): Promise<void>; // 打開 ?room=code、fillJoin、按「加入」、等到 screen-waiting
```

`who` 是 `host` 或 `p01`–`p12`。暱稱用 `玩家01`–`玩家12`；pNN 預設用頭像 aNN。

- [ ] **Step 1: 寫劇本**

每一幕結束時，主畫面和所有在場的手機都要截圖。

1. 主畫面打開首頁，按「建立房間」→ `room-code` 是 4 碼，QR code 可見。
2. 加入：
   - p01–p10 用 `joinAs` 加入。
   - p11、p12 都 `fillJoin` 選 a11，再用 `Promise.all` 同時按「加入」。
   - Expected: 剛好一人加入；另一人看到「這個頭像被選走了，換一個吧」，暱稱還在輸入框裡。
   - 他改選 a12 再按「加入」→ 加入成功。
   - 主畫面的 `joined-count` 顯示「已加入 12 / 20 人」。
3. 主畫面移出 玩家11 → 玩家11 的手機出現 `screen-kicked`，主畫面顯示 11 人。
4. 重新連線：
   - 存下 p03 的 storageState，再關掉它的 context → 主畫面 `player-{p03 的 id}` 的 `data-offline` 變成 `"true"`。
   - 用存下的 storageState 開新 context，打開首頁 → 自動回到房間，出現 `screen-waiting` 和「歡迎回來，玩家03」。
   - 主畫面上 p03 的離線標示消失。
5. 認領：
   - 關掉 p05 的 context，不存 storageState。
   - 開一個沒有任何紀錄的新 context，打開 `?room={code}` → 認領清單裡有 玩家05。
   - 點「我是 玩家05」，按「是我」→ 出現 `screen-waiting`。
6. 主畫面按 ArrowRight → 所有手機出現 `screen-started`。再按 ArrowLeft → 回到大廳，手機回到 `screen-waiting`。
7. 主畫面重新整理 → 回到同一個大廳，11 位玩家都在。
8. 開一個新的 context（模擬另一台電腦），打開設定裡的主持人網址 → 新的 context 出現大廳，原本的主畫面顯示「主畫面已經在其他視窗開啟」。
9. 再開一個沒有金鑰的 context，打開 `?room={code}&role=host` → 顯示「這台電腦沒有主持人權限」。

- [ ] **Step 2: 執行**

Run: `npm run test:e2e`
Expected: PASS，`test-results/roleplay/phase-1/` 裡有每一幕的截圖。

- [ ] **Step 3: 〔使用者確認〕兩位角色審查**

1. 主控者派出兩個全新的 Agent：一個從「主持人視角」審查，一個從「參賽者視角」審查。
2. 給它們截圖資料夾、`Task/Task.md` 和 spec，請它們只針對第 1 階段的範圍逐條對照、回報問題。
3. 主控者確認問題屬實後修正，重跑 Step 2。
4. 把結果摘要給使用者。

- [ ] **Step 4: Commit**

```bash
git add e2e
git commit -m "test: phase 1 role-play acceptance with 12 phones" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 13: 部署到 GitHub Pages（需要使用者協助）

**Files:**
- Create: `docs/setup/README.md`、`.github/workflows/deploy.yml`、`.env.production`

**Interfaces:**
- Consumes: `initFirebase` 讀取的 `VITE_FIREBASE_*` 變數（Task 6）
- Produces: 正式網址 `https://chiumike.github.io/GiftExchangeApp/`

- [ ] **Step 1: 寫 `docs/setup/README.md`（繁體中文）**

**A. 用手機在區域網路試玩（開發版）**
- 開兩個終端機，分別執行 `npm run emulators` 和 `npm run dev`。
- 主畫面用 Vite 顯示的 Network 網址開，例如 `http://192.168.1.23:5173/GiftExchangeApp/`，不要用 localhost。
- Windows 防火牆跳出來時（Node.js 和 Java 各會跳一次），選允許「私人網路」。
- 手機和電腦要連同一個 Wi-Fi。

**B. 建立 Firebase 專案**
1. 在 GitHub 把 repo 改成公開：Settings → General → Danger Zone → Change visibility。公開後，所有 commit 的作者名稱和 email 都看得到。
2. 在 Firebase console 建立專案，不用開 Google Analytics。
3. Build → Realtime Database → 建立資料庫。
   - 選位置：建立後不能改；離台灣最近的是新加坡 `asia-southeast1`。
   - 選「鎖定模式」。
4. Build → Authentication → 開始使用 → 登入方式 → 啟用「匿名」。
5. 專案設定 → 一般 → 新增網頁應用程式（不用勾 Hosting）。把 `apiKey`、`authDomain`、`databaseURL`、`projectId`、`appId` 給 Claude。
6. 在專案資料夾的 Claude Code 輸入 `! npx firebase login`，讓 Claude 之後可以部署資料庫規則。

**C. 開啟 GitHub Pages**
- repo Settings → Pages → Build and deployment → Source 選「GitHub Actions」。

- [ ] **Step 2: 〔使用者確認〕請使用者照 B、C 做完，並把設定值交給你**

- [ ] **Step 3: 寫 `.env.production`**

內容是 `VITE_FIREBASE_API_KEY`、`VITE_FIREBASE_AUTH_DOMAIN`、`VITE_FIREBASE_DATABASE_URL`、`VITE_FIREBASE_PROJECT_ID`、`VITE_FIREBASE_APP_ID`。Firebase 的網頁設定本來就是公開的，可以 commit。

- [ ] **Step 4: 部署資料庫規則**

Run: `npx firebase deploy --only database --project {projectId}`
Expected: 輸出「Deploy complete!」。

- [ ] **Step 5: 寫 `deploy.yml`**

- 觸發條件：push 到 `Master`，以及 `workflow_dispatch`。
- `permissions`：`contents: read`、`pages: write`、`id-token: write`。
- build job：
  1. `actions/checkout`。
  2. `actions/setup-node`：node-version 26（和本機相同），cache npm。
  3. `npm ci`，再 `npm run build`。
  4. `actions/upload-pages-artifact`，path 是 `dist`。
- deploy job：`actions/deploy-pages`，environment 是 `github-pages`。
- 每個 action 都用 GitHub 上目前最新的主版本。

- [ ] **Step 6: 本機確認正式版可以 build**

Run: `npm run build`
Expected: exit 0

- [ ] **Step 7: Commit**

```bash
git add docs/setup/README.md .github/workflows/deploy.yml .env.production
git commit -m "ci: deploy to GitHub Pages with production Firebase config" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 8: 〔使用者確認〕詢問使用者是否同意把分支合併進 `Master` 並 push**

push 後會觸發部署。

- [ ] **Step 9: 驗證正式網址**

打開 `https://chiumike.github.io/GiftExchangeApp/` → 建立房間 → 用手機掃 QR code 加入。
Expected: 手機出現在大廳。

- [ ] **Step 10: 〔使用者確認〕請使用者用真的手機試玩**

- 試三種開法：iPhone Safari、Android Chrome，以及用 LINE 掃碼開啟。
- 收集意見，帶進第 2 階段的計畫。
