# GiftExchangeApp

## Claude Code plugin 安裝步驟

本專案使用 `superpowers@claude-plugins-official`，已在 `.claude/settings.json` 中以 `project` scope 啟用。這個設定不會自動下載 plugin，每台電腦在 `git clone` 之後都需要安裝一次。

1. 進入 clone 下來的專案目錄，啟動 Claude Code：

   ```bash
   cd <專案目錄>
   claude
   ```

   第一次開啟時，請選擇信任這個資料夾。

2. 離開 Claude Code（或另開一個終端機），在專案目錄安裝 plugin：

   ```bash
   claude plugin install superpowers@claude-plugins-official --scope project
   ```

3. 重新啟動 Claude Code，或在 Claude Code 中輸入 `/reload-plugins`。

4. 確認安裝結果，清單中的 `superpowers@claude-plugins-official` 應顯示為 enabled：

   ```bash
   claude plugin list
   ```

### 疑難排解

如果安裝時找不到 `claude-plugins-official`，先手動加入官方 marketplace，再重做步驟 2：

```bash
claude plugin marketplace add anthropics/claude-plugins-official
```
