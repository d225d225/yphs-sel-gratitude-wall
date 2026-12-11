// 記憶體／本機檔案版的 Google Apps Script 服務，讓 apps_script/Code.gs 能直接在 Node 執行。
// 給本機預覽（server.js）與自動測試（tests/test_backend.js）共用。
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

function createGas({ stateFile = null, uploadDir = null } = {}) {
  let st = { props: {}, sheets: {}, files: {}, folders: {} };
  if (stateFile && fs.existsSync(stateFile)) st = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  const mem = {}; // 沒有 uploadDir 時，檔案內容存在記憶體
  const cache = {};
  const save = () => { if (stateFile) fs.writeFileSync(stateFile, JSON.stringify(st)); };

  // 模擬 Sheets：前導 ' 代表純文字，不做轉換
  const store = v => (typeof v === 'string' && v.startsWith("'")) ? v.slice(1) : v;

  function sheetObj(ssId, name) {
    const rows = () => st.sheets[ssId].tabs[name];
    const width = () => rows().reduce((m, r) => Math.max(m, r.length), 0);
    const self = {
      getName: () => name,
      getLastRow: () => rows().length,
      appendRow: vals => { rows().push(vals.map(store)); return self; },
      getDataRange: () => self.getRange(1, 1, Math.max(rows().length, 1), Math.max(width(), 1)),
      getRange: (r, c, nr = 1, nc = 1) => ({
        getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => {
          const row = rows()[r - 1 + i] || []; const v = row[c - 1 + j]; return v == null ? '' : v;
        })),
        setValues: vals => {
          if (vals.length !== nr || vals.some(x => x.length !== nc)) throw new Error('setValues 範圍大小不符');
          vals.forEach((row, i) => {
            const R = r - 1 + i; while (rows().length <= R) rows().push([]);
            row.forEach((v, j) => { rows()[R][c - 1 + j] = store(v); });
          });
        },
      }),
      deleteRow: r => { rows().splice(r - 1, 1); },
      clearContents: () => { st.sheets[ssId].tabs[name] = []; },
    };
    return self;
  }
  function ssObj(id) {
    const s = st.sheets[id]; if (!s) throw new Error('找不到試算表 ' + id);
    return {
      getId: () => id, getUrl: () => 'https://docs.google.com/spreadsheets/d/' + id,
      getSheetByName: n => (n in s.tabs ? sheetObj(id, n) : null),
      insertSheet: n => { s.tabs[n] = []; return sheetObj(id, n); },
      getSheets: () => Object.keys(s.tabs).map(n => sheetObj(id, n)),
      deleteSheet: sh => { delete s.tabs[sh.getName()]; },
    };
  }
  const newId = () => crypto.randomBytes(12).toString('hex');
  const fileBytes = id => uploadDir ? fs.readFileSync(path.join(uploadDir, id)) : mem[id];
  const blob = (bytes, type, name) => ({ getBytes: () => bytes, getContentType: () => type, getName: () => name });

  const ctx = {
    console,
    Logger: { log: () => {} },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: k => (k in st.props ? st.props[k] : null),
      setProperty: (k, v) => { st.props[k] = String(v); },
    }) },
    SpreadsheetApp: {
      create: name => { const id = newId(); st.sheets[id] = { name, tabs: { '工作表1': [] } }; return ssObj(id); },
      openById: id => ssObj(id),
    },
    DriveApp: {
      Access: { ANYONE_WITH_LINK: 'ANYONE_WITH_LINK' }, Permission: { VIEW: 'VIEW' },
      createFolder: name => { const id = newId(); st.folders[id] = name; return { getId: () => id }; },
      getFolderById: fid => {
        if (!st.folders[fid]) throw new Error('找不到資料夾');
        return { createFile: b => {
          const id = newId();
          if (uploadDir) fs.writeFileSync(path.join(uploadDir, id), Buffer.from(b.getBytes())); else mem[id] = Buffer.from(b.getBytes());
          st.files[id] = { name: b.getName(), type: b.getContentType(), folder: fid, trashed: false, shared: false };
          return { getId: () => id, setSharing: () => { st.files[id].shared = true; } };
        } };
      },
      getFileById: id => {
        const f = st.files[id]; if (!f) throw new Error('找不到檔案');
        return { getBlob: () => blob(fileBytes(id), f.type, f.name), setTrashed: t => { f.trashed = !!t; } };
      },
    },
    Utilities: {
      newBlob: blob,
      base64Decode: s => Buffer.from(s, 'base64'),
      base64Encode: b => Buffer.from(b).toString('base64'),
      getUuid: () => crypto.randomUUID(),
      formatDate: (d, tz) => {
        const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
          hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d).map(x => [x.type, x.value]));
        return `${p.year}/${p.month}/${p.day} ${p.hour === '24' ? '00' : p.hour}:${p.minute}`;
      },
    },
    CacheService: { getScriptCache: () => ({
      get: k => (k in cache ? cache[k] : null), put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; },
    }) },
    LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
    ContentService: {
      MimeType: { JSON: 'JSON' },
      createTextOutput: s => { const o = { getContent: () => s, setMimeType: () => o }; return o; },
    },
  };
  vm.createContext(ctx);
  return {
    ctx, state: st, save,
    load: file => vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file }),
    get: params => { const out = JSON.parse(ctx.doGet({ parameter: params }).getContent()); save(); return out; },
    post: body => { const out = JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } }).getContent()); save(); return out; },
    fileBytes,
  };
}
module.exports = { createGas };
