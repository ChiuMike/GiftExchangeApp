# 設定與部署指南

這份指南是給你（專案主人）看的，照著步驟做就可以。

## A. 用手機在區域網路試玩（開發版）

1. 先確認電腦已安裝 Java 21（Firebase 模擬器需要）。
2. 開兩個終端機，分別執行：
   - 終端機 1：`npm run emulators`
   - 終端機 2：`npm run dev`
3. 主畫面請用 Vite 顯示的 Network 網址開，例如 `http://192.168.1.23:5173/GiftExchangeApp/`，不要用 localhost（手機連不到 localhost）。
4. Windows 防火牆跳出視窗時（Node.js 和 Java 各會跳一次），選允許「私人網路」。
5. 手機和電腦要連同一個 Wi-Fi。

開發版會自動連到本機模擬器（`.env.development` 內設定 `VITE_USE_EMULATOR=true`），不會動到正式資料。

### 跑瀏覽器自動測試

`npm run test:e2e` 會同時用 Chrome 和 WebKit（Safari 的核心）跑全部的瀏覽器測試。測試會自己啟動和關閉需要的模擬器和開發伺服器，不用先開任何東西。

- 只跑一種瀏覽器：`npm run test:e2e -- --browser=chrome`（或 `--browser=webkit`）
- 只跑一個檔案：`npm run test:e2e -- e2e/sold.spec.ts`
- 只跑名稱符合的測試：`npm run test:e2e -- -g "流標"`

每一行輸出的開頭標明是哪一種瀏覽器（`[chrome]` 或 `[webkit]`），最後列出兩邊各自通過或失敗、花了多久。任何一邊失敗，整個指令就算失敗。

兩種瀏覽器各用一組連接埠，互不干擾：

| | 網頁 | 資料庫模擬器 | 登入模擬器 |
|---|---|---|---|
| Chrome | 5173 | 9000 | 9099 |
| WebKit | 5174 | 9001 | 9098 |

上面的區域網路試玩用的是 Chrome 那一組（5173、9000、9099），所以試玩和測試仍然不能同時進行。

## B. 建立 Firebase 專案

1. 在 GitHub 把 repo 改成公開：Settings → General → Danger Zone → Change visibility。**已完成（2026-12-20）。** 注意：公開後，所有 commit 的作者名稱和 email 都看得到。
2. 在 Firebase console 建立專案，不用開 Google Analytics。
3. Build → Realtime Database → 建立資料庫。
   - 選位置：建立後不能改；離台灣最近的是新加坡 `asia-southeast1`。
   - 選「鎖定模式」。
4. Build → Authentication → 開始使用 → 登入方式 → 啟用「匿名」。
5. Authentication → 設定 → 已授權網域 → 新增網域 `chiumike.github.io`。（雖然多半用不到，但先加可以避免正式網站發生網域未授權的錯誤。）
6. 專案設定 → 一般 → 新增網頁應用程式（不用勾 Hosting）。把 `apiKey`、`authDomain`、`databaseURL`、`projectId`、`appId` 給 Claude。
7. 在專案資料夾的 Claude Code 輸入 `! npx firebase login`，讓 Claude 之後可以部署資料庫規則。

## C. 開啟 GitHub Pages

- repo Settings → Pages → Build and deployment → Source 選「GitHub Actions」。

完成後，每次 push 到 `Master` 都會自動部署，正式網址是 `https://chiumike.github.io/GiftExchangeApp/`。

## D. 實機測試清單

部署完成後，請用真的裝置逐項測試，並把發現的問題記下來。

- [ ] iPhone Safari：開正式網址，加入房間
- [ ] Android Chrome：開正式網址，加入房間
- [ ] 用 LINE 掃 QR code 開啟（LINE 內建瀏覽器）可以正常加入
- [ ] MacBook Safari 當主持人，接投影機並全螢幕，畫面顯示正常
- [ ] 從投影出來的 QR code 用手機掃描加入
- [ ] 手機重新整理頁面後，可以重新連線並回到原本的身分
- [ ] 從另一個瀏覽器認領（claim）身分
- [ ] 主持人從另一台電腦，透過設定網址接手主持
