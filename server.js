// 本機預覽伺服器：直接執行 apps_script/Code.gs（用 tests/gas_mock.js 模擬 Google 試算表與雲端硬碟）
// 讓你在上線前先在自己電腦測試。啟動：node server.js → http://localhost:3280
// 正式給學生用的是 GitHub Pages ＋ Google Apps Script，不需要開這個伺服器。
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { createGas } = require('./tests/gas_mock');

const ROOT = __dirname;
const DOCS = path.join(ROOT, 'docs');
const DATA = path.join(ROOT, 'data');
const UPLOADS = path.join(DATA, 'uploads');
const LOCAL_SETUP = path.join(ROOT, 'apps_script', '本機設定.local.gs');
const PORT = Number(process.env.PORT || 3280);

fs.mkdirSync(UPLOADS, { recursive: true });
if (!fs.existsSync(LOCAL_SETUP)) {
  console.error('找不到 apps_script/本機設定.local.gs（名單與教師密碼），請參考 README。');
  process.exit(1);
}
const gas = createGas({ stateFile: path.join(DATA, 'local_state.json'), uploadDir: UPLOADS });
gas.load(path.join(ROOT, 'apps_script', 'Code.gs'));
gas.load(LOCAL_SETUP);
if (!gas.state.props.SHEET_ID) { gas.ctx.setup(); gas.save(); }

// 本機沒有 Google 雲端硬碟，把照片網址換成本機路徑
const localize = s => s.replace(/https:\/\/drive\.google\.com\/thumbnail\?id=([\w-]+)&sz=w1280/g, '/uploads/$1');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const reply = (status, body, type) => { res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(body); };

  if (url.pathname === '/api') {
    if (req.method === 'GET') {
      const out = gas.ctx.doGet({ parameter: Object.fromEntries(url.searchParams) }).getContent();
      gas.save(); return reply(200, localize(out), 'application/json; charset=utf-8');
    }
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => {
      const out = gas.ctx.doPost({ postData: { contents: Buffer.concat(chunks).toString('utf8') } }).getContent();
      gas.save(); reply(200, localize(out), 'application/json; charset=utf-8');
    });
    return;
  }
  if (url.pathname.startsWith('/uploads/')) {
    const id = path.basename(url.pathname);
    const meta = gas.state.files[id];
    if (!meta || meta.trashed) return reply(404, 'not found', 'text/plain');
    return reply(200, fs.readFileSync(path.join(UPLOADS, id)), meta.type);
  }
  const rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
  const file = path.normalize(path.join(DOCS, rel));
  if (!file.startsWith(DOCS + path.sep) || !fs.existsSync(file)) return reply(404, 'not found', 'text/plain');
  reply(200, fs.readFileSync(file), MIME[path.extname(file)] || 'application/octet-stream');
}).listen(PORT, () => {
  console.log(`\n🌱 本機預覽：http://localhost:${PORT}（資料存在 data/，Ctrl + C 停止）\n`);
});
