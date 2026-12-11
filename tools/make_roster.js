// 把學生名單加密成 docs/roster.enc.js（公開的 GitHub 上只有亂碼）
// 名單：private/名單.local.json   通關碼：private/通關碼.local.txt（兩個都不上傳）
// 改完名單後執行：node tools/make_roster.js ，再把 docs/roster.enc.js push 上去
'use strict';
const fs = require('fs');
const path = require('path');
const { webcrypto: crypto } = require('crypto');

const ROOT = path.join(__dirname, '..');
const roster = JSON.parse(fs.readFileSync(path.join(ROOT, 'private', '名單.local.json'), 'utf8'));
const pass = fs.readFileSync(path.join(ROOT, 'private', '通關碼.local.txt'), 'utf8').trim();
const SITE = 'https://d225d225.github.io/yphs-sel-gratitude-wall/';

(async () => {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(roster)));
  const b64 = u => Buffer.from(u).toString('base64');
  const out = '// 加密過的學生名單（由 tools/make_roster.js 產生，請勿手動修改）\n' +
    'window.SEL_ROSTER_ENC = ' + JSON.stringify({ salt: b64(salt), iv: b64(iv), data: b64(new Uint8Array(data)) }) + ';\n';
  fs.writeFileSync(path.join(ROOT, 'docs', 'roster.enc.js'), out);
  for (const [k, c] of Object.entries(roster)) console.log(`${c.label}：${c.students.length} 人`);
  console.log('\n✅ 已產生 docs/roster.enc.js');
  console.log('📎 發給學生的連結（含解鎖碼，請整段複製）：\n' + SITE + '#k=' + pass + '\n');
})();
