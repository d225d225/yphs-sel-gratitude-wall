# YPHS 練出我的心韌性｜SEL 感恩微行動挑戰牆

這是永平高中進修部感恩月使用的「21 天微行動挑戰」網站，功能有：

- 25 格任務拼圖
- 免密碼，選自己的名字就能發表
- 手機拍照上傳
- 全班分享牆
- 老師的暖心回饋

介面依「高齡友善／數位初學者」原則設計：

- 內文 18–20px、標題 28–36px
- 按鈕與選單高度至少 48px
- 手機上可以直接操作

## 架構

| 部分 | 放在哪裡 | 費用 |
|---|---|---|
| 網頁（學生打開的連結） | GitHub Pages：`docs/` 資料夾 | 免費 |
| 後端 | Google Apps Script：`apps_script/Code.gs` | 免費 |
| 貼文、名單 | 老師自己的 Google 試算表 | 免費 |
| 照片 | 老師自己的 Google 雲端硬碟資料夾 | 免費 |

**名字一律遮罩**：王小明 → 王＊明、歐陽小芬 → 歐＊＊芬、林方 → 林＊。老師在網頁或試算表輸入全名，後端也會自動遮罩。

這個 GitHub repo 是公開的，所以學生名單和教師密碼**不會**上傳。它們只放在老師電腦的 `apps_script/本機設定.local.gs`（已用 `.gitignore` 排除）。

---

## 一、設定 Google 後端（只要做一次）

> 建議用**個人 Gmail**。有些學校帳號會禁止「所有人」存取網頁應用程式，學生在家就會打不開。

1. 到 <https://script.google.com>，按「新專案」，把專案名稱改成「SEL 感恩微行動挑戰牆」。
2. 把 `apps_script/Code.gs` 的內容全部貼進預設的 `程式碼.gs`。
3. 新增名單與密碼檔：
   - 按左側「檔案」旁的 ＋，選「指令碼」，命名為「本機設定」。
   - 貼上 `apps_script/本機設定.local.gs` 的全部內容。
   - 想改教師密碼的話，改這個檔案裡的 `teacherPassword`。
4. 第一次執行 setup：
   - 回到 `程式碼.gs`，上方函式選單選 **setup**，按「執行」。
   - 依畫面「審查權限」→ 選你的帳號 →「進階」→「前往（不安全）」→「允許」。
   - 執行完成後，執行紀錄會出現試算表網址，雲端硬碟也會多一個照片資料夾。
5. 部署成網頁應用程式：
   - 右上角「部署」→「新增部署作業」→ 齒輪選「網頁應用程式」。
   - **執行身分：我**
   - **誰可以存取：所有人**
   - 按「部署」，複製「網頁應用程式網址」（`…/exec` 結尾）。
6. 把網址貼進 `docs/config.js` 的引號裡，例如 `window.SEL_API_URL = 'https://script.google.com/macros/s/xxxx/exec';`，然後 push 到 GitHub。

**之後如果修改了 Code.gs**：貼上新版以後，要到「部署 → 管理部署作業 → 編輯（鉛筆）→ 版本：新版本 → 部署」。這樣網址不會變。

## 二、GitHub Pages（網頁）

repo 的 Settings → Pages 設定如下：

- Source：Deploy from a branch
- Branch：`main`
- 資料夾：`/docs`

學生用的連結是 `https://<帳號>.github.io/<repo 名稱>/`。可以轉成 QR Code 貼在教室，或傳到班級 LINE 群組。

## 三、老師日常管理

- **教師模式**：網頁右上角的「教師管理登入」。登入後可以：
  - 寫回饋
  - 刪除貼文
  - 依班級匯出 CSV
  - 微調名單
- **直接看資料**：打開 setup 建立的 Google 試算表。
  - 「貼文」分頁是所有分享。
  - 「名單」分頁可以直接改，座號打 `1` 或 `01` 都可以。
- **改密碼**：Apps Script →「專案設定」→「指令碼屬性」→ 修改 `TEACHER_PASSWORD`。

## 本機預覽與測試（開發用）

本機預覽會用模擬的 Google 服務，直接執行 Code.gs。資料存在 `data/`。

```bash
node server.js              # 打開 http://localhost:3280
node tests/test_backend.js  # 後端自動測試
```

## 檔案說明

| 檔案 | 用途 |
|---|---|
| `docs/index.html`、`app.css`、`app.js` | 網頁畫面（GitHub Pages） |
| `docs/config.js` | 後端網址 |
| `docs/tasks.js` | 25 個任務、圖示、對應的 SEL 能力；要改任務改這裡 |
| `apps_script/Code.gs` | Google 後端 |
| `apps_script/本機設定.local.gs` | 名單＋教師密碼（**不上傳**） |
| `server.js`、`tests/` | 本機預覽與測試 |
