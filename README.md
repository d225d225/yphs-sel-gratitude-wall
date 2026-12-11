# YPHS 練出我的心韌性｜SEL 感恩微行動挑戰

永平高中進修部感恩月使用的「21 天微行動挑戰」網站，**不需要後端、不需要登入**：

1. 學生用手機點老師給的連結，選一個任務格子
2. 選班級和名字，寫三句話、拍一張照
3. 網站把這些做成一張**感恩卡片圖**，按「分享到 LINE 群組」傳到班級群組

## 介面設計

依「高齡友善／數位初學者」原則：

- 內文 18–20px，標題 28–36px
- 按鈕、選單高度至少 48px
- 25 格任務排成 5×5，手機上改成每列 3 格

## 學生名單的保護

GitHub 是公開的，所以名單**加密**後才放進 `docs/roster.enc.js`，網路上只看得到亂碼。

- 解鎖碼放在發給學生的連結 `#k=…` 那一段。
- 這一段不會傳到任何伺服器，學生點開時才在手機上解開。
- 學生點一次連結以後，手機會記住解鎖碼，下次直接打開網址也能選名字。
- 沒有解鎖碼的人（例如直接打開網址），只能自己輸入座號和姓名。

## 發給學生的連結

在電腦執行下面的指令，最後會印出完整連結（含解鎖碼）：

```bash
node tools/make_roster.js
```

把這個連結貼到班級 LINE 群組或做成 QR Code。

## 修改名單

1. 編輯 `private/名單.local.json`。這個檔案只在老師電腦上，不會上傳。
2. 執行 `node tools/make_roster.js`。
3. 把新的 `docs/roster.enc.js` push 上 GitHub。

想換解鎖碼的話，改 `private/通關碼.local.txt` 再重跑上面的步驟。**舊的連結就會失效**，要重新發新連結給學生。

## 本機預覽

```bash
python3 -m http.server 3280 --directory docs
```

接著開 `http://localhost:3280/#k=<解鎖碼>`。

## 檔案

| 檔案 | 用途 |
|---|---|
| `docs/index.html`、`app.css`、`app.js` | 網頁（GitHub Pages：main 分支 /docs） |
| `docs/tasks.js` | 25 個任務、圖示、對應的 SEL 能力 |
| `docs/roster.enc.js` | 加密過的名單 |
| `tools/make_roster.js` | 加密名單、印出學生連結 |
| `private/` | 名單原檔與解鎖碼（**不上傳**） |

## 舊版

舊版（含分享牆、老師回饋、Google Apps Script 後端）保留在 git tag `backend-version`。
