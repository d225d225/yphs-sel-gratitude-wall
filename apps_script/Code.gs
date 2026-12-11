/**
 * YPHS 練出我的心韌性｜SEL 感恩微行動挑戰牆 — Google Apps Script 後端
 *
 * 資料：Google 試算表（「貼文」「名單」兩個分頁）；照片：Google 雲端硬碟資料夾。
 * 學生名單與教師密碼不放在這個檔案（這個檔案會公開在 GitHub），
 * 由另一個只存在老師電腦上的「本機設定.local.gs」在第一次執行 setup() 時寫入。
 *
 * 部署步驟見 README.md。改完這個檔案後要「部署 → 管理部署作業 → 編輯 → 版本：新版本」。
 */

var POST_HEADERS = ['id', 'classId', 'seat', 'name', 'taskId', 'taskName', 'feel', 'thanks', 'resilience',
  'imageId', 'createdAt', 'feedback', 'feedbackAt'];
var ROSTER_HEADERS = ['classId', 'label', 'seat', 'name'];
var CLASS_LABELS = { '101': '高一（101）', '201': '高二（201）', '301': '高三（301）' };
var TASK_NAMES = ['', '五指呼吸法', '遠眺綠樹20秒', '伸展動一動', '睡前30分關機', '對鏡子微笑',
  '讚美自己一句', '專心聽一首歌', '替情緒取名字', '清空桌面2分鐘', '曬陽光3分鐘',
  '走樓梯代電梯', '寫下1件小確幸', '提早15分就寢', '真誠讚美一人', '問候久未聯絡友',
  '自備環保杯袋', '專心聽不打斷', '感謝日常服務者', '走沒走過的小路', '寫信給下月自己',
  '買點心獎勵自己', '專心吃一頓飯', '分享一件開心事', '觀察被忽略善意', '找人一起做好事'];

// ==================== 第一次設定（在編輯器選 setup 按「執行」） ====================
function setup() {
  var props = PropertiesService.getScriptProperties();
  var local = (typeof LOCAL_SETUP !== 'undefined') ? LOCAL_SETUP : null;
  if (!local) throw new Error('找不到 LOCAL_SETUP：請先把「本機設定.local.gs」也貼進這個專案');

  var ssId = props.getProperty('SHEET_ID');
  var ss = ssId ? SpreadsheetApp.openById(ssId) : SpreadsheetApp.create('YPHS SEL 感恩微行動挑戰牆｜資料');
  props.setProperty('SHEET_ID', ss.getId());
  var posts = ss.getSheetByName('貼文') || ss.insertSheet('貼文');
  if (posts.getLastRow() === 0) posts.appendRow(POST_HEADERS);
  var roster = ss.getSheetByName('名單') || ss.insertSheet('名單');
  if (roster.getLastRow() <= 1) {
    var rows = [ROSTER_HEADERS];
    Object.keys(local.roster).forEach(function (cid) {
      local.roster[cid].students.forEach(function (s) { rows.push(txt([cid, local.roster[cid].label, s.seat, maskName_(s.name)])); });
    });
    roster.getRange(1, 1, rows.length, 4).setValues(rows);
  }
  var extra = ss.getSheetByName('工作表1') || ss.getSheetByName('Sheet1');
  if (extra && ss.getSheets().length > 2) ss.deleteSheet(extra);

  if (!props.getProperty('FOLDER_ID')) {
    props.setProperty('FOLDER_ID', DriveApp.createFolder('YPHS SEL 感恩微行動挑戰牆｜照片').getId());
  }
  props.setProperty('TEACHER_PASSWORD', String(local.teacherPassword));
  Logger.log('✅ 設定完成！試算表：' + ss.getUrl());
  return ss.getUrl();
}

// ==================== 網址進入點 ====================
function doGet(e) { return route_((e && e.parameter) || {}); }
function doPost(e) {
  var b = {};
  try { b = JSON.parse(e.postData.contents); } catch (err) { return json_({ error: '資料格式錯誤' }); }
  return route_(b);
}
function route_(b) {
  var fn = ACTIONS[b.action];
  if (!fn) return json_({ error: '未知的動作' });
  try { return json_(fn(b)); }
  catch (err) { return json_({ error: String((err && err.message) || err) }); }
}
function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// ==================== 小工具 ====================
function props_() { return PropertiesService.getScriptProperties(); }
function sheet_(name) {
  var id = props_().getProperty('SHEET_ID');
  if (!id) throw new Error('後端尚未設定，請老師先執行 setup()');
  return SpreadsheetApp.openById(id).getSheetByName(name);
}
// 寫進試算表的字串前面加 ' ，避免 01 變成 1、日期被自動轉換、= 開頭被當公式
function txt(arr) { return arr.map(function (v) { return (v === '' || v == null) ? '' : "'" + String(v); }); }
// 名字遮罩：王小明 → 王＊明、歐陽小芬 → 歐＊＊芬、林方 → 林＊（已遮罩的不會再變）
function maskName_(n) {
  var c = Array.from(String(n || '').trim());
  if (c.length <= 1) return c.join('');
  if (c.length === 2) return c[0] + '＊';
  return c[0] + new Array(c.length - 1).join('＊') + c[c.length - 1];
}
function clean_(s, max) { return String(s == null ? '' : s).trim().slice(0, max); }
function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}
function imageUrl_(id) { return id ? 'https://drive.google.com/thumbnail?id=' + id + '&sz=w1280' : ''; }
function rowToPost_(r) {
  var o = {};
  POST_HEADERS.forEach(function (h, i) { o[h] = String(r[i] == null ? '' : r[i]); });
  return {
    id: o.id, classId: o.classId, seat: o.seat, name: o.name, taskId: Number(o.taskId), taskName: o.taskName,
    feel: o.feel, thanks: o.thanks, resilience: o.resilience, imageId: o.imageId, image: imageUrl_(o.imageId),
    createdAt: o.createdAt, feedback: o.feedback ? { text: o.feedback, at: o.feedbackAt } : null
  };
}
function readPosts_() {
  var v = sheet_('貼文').getDataRange().getValues();
  var out = [];
  for (var i = 1; i < v.length; i++) if (v[i][0]) out.push(rowToPost_(v[i]));
  out.sort(function (a, b) { return a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0; });
  return out;
}
function readRoster_() {
  var v = sheet_('名單').getDataRange().getValues();
  var roster = {};
  Object.keys(CLASS_LABELS).forEach(function (k) { roster[k] = { label: CLASS_LABELS[k], students: [] }; });
  for (var i = 1; i < v.length; i++) {
    var cid = String(v[i][0]), seat = String(v[i][2]), name = maskName_(v[i][3]);
    if (!cid || !name) continue;
    if (/^\d$/.test(seat)) seat = '0' + seat; // 老師直接在試算表打 1 也能用
    if (!roster[cid]) roster[cid] = { label: String(v[i][1] || cid), students: [] };
    roster[cid].students.push({ seat: seat, name: name });
  }
  Object.keys(roster).forEach(function (k) {
    roster[k].students.sort(function (a, b) { return Number(a.seat) - Number(b.seat); });
  });
  return roster;
}
function findPostRow_(sh, id) {
  var ids = sh.getDataRange().getValues();
  for (var i = 1; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return { row: i + 1, values: ids[i] };
  return null;
}
function requireTeacher_(b) {
  if (!b.token || !CacheService.getScriptCache().get('t_' + b.token)) throw new Error('請先登入教師管理');
}

// ==================== 動作 ====================
var ACTIONS = {
  state: function () { return { roster: readRoster_(), posts: readPosts_() }; },

  post: function (b) {
    var roster = readRoster_();
    var cls = roster[b.classId];
    var taskId = Number(b.taskId);
    if (!cls || !TASK_NAMES[taskId]) throw new Error('請選擇班級與任務');
    var stu = null;
    cls.students.forEach(function (s) { if (s.seat === b.seat) stu = s; });
    if (!stu) throw new Error('請選擇座號姓名');
    var feel = clean_(b.feel, 300), thanks = clean_(b.thanks, 300), resilience = clean_(b.resilience, 300);
    if (!feel || !thanks || !resilience) throw new Error('三句反思都要寫一點喔');

    var imageId = '';
    if (b.image) {
      var m = /^data:image\/(jpeg|png|webp);base64,(.+)$/.exec(b.image);
      if (!m) throw new Error('照片格式不支援');
      if (m[2].length > 8 * 1024 * 1024) throw new Error('照片太大，請換一張');
      var ext = m[1] === 'jpeg' ? 'jpg' : m[1];
      var blob = Utilities.newBlob(Utilities.base64Decode(m[2]), 'image/' + m[1],
        b.classId + '_' + stu.seat + stu.name + '_任務' + taskId + '_' + Date.now() + '.' + ext);
      var file = DriveApp.getFolderById(props_().getProperty('FOLDER_ID')).createFile(blob);
      try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (err) { /* 學校帳號可能禁止公開分享，前端會改走 image 動作 */ }
      imageId = file.getId();
    }
    var id = Utilities.getUuid();
    var createdAt = new Date().toISOString();
    withLock_(function () {
      sheet_('貼文').appendRow(txt([id, b.classId, stu.seat, stu.name, taskId, TASK_NAMES[taskId],
        feel, thanks, resilience, imageId, createdAt, '', '']));
    });
    return {
      id: id, classId: b.classId, seat: stu.seat, name: stu.name, taskId: taskId, taskName: TASK_NAMES[taskId],
      feel: feel, thanks: thanks, resilience: resilience, imageId: imageId, image: imageUrl_(imageId),
      createdAt: createdAt, feedback: null
    };
  },

  // 照片備援：若雲端硬碟不允許公開連結，前端改用這個動作拿圖片內容
  image: function (b) {
    var id = String(b.id || '');
    var found = false;
    readPosts_().forEach(function (p) { if (p.imageId === id) found = true; });
    if (!id || !found) throw new Error('找不到照片');
    var blob = DriveApp.getFileById(id).getBlob();
    return { dataUrl: 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes()) };
  },

  login: function (b) {
    var pwd = props_().getProperty('TEACHER_PASSWORD');
    if (!pwd || String(b.password || '') !== pwd) throw new Error('密碼不正確');
    var token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
    CacheService.getScriptCache().put('t_' + token, '1', 21600); // 6 小時有效
    return { token: token };
  },

  logout: function (b) {
    if (b.token) CacheService.getScriptCache().remove('t_' + b.token);
    return { ok: true };
  },

  feedback: function (b) {
    requireTeacher_(b);
    var text = clean_(b.text, 500);
    return withLock_(function () {
      var sh = sheet_('貼文');
      var f = findPostRow_(sh, b.id);
      if (!f) throw new Error('找不到這則分享');
      var at = text ? new Date().toISOString() : '';
      sh.getRange(f.row, 12, 1, 2).setValues([txt([text, at])]);
      f.values[11] = text; f.values[12] = at;
      return rowToPost_(f.values);
    });
  },

  'delete': function (b) {
    requireTeacher_(b);
    return withLock_(function () {
      var sh = sheet_('貼文');
      var f = findPostRow_(sh, b.id);
      if (!f) throw new Error('找不到這則分享');
      var imageId = String(f.values[9] || '');
      sh.deleteRow(f.row);
      if (imageId) { try { DriveApp.getFileById(imageId).setTrashed(true); } catch (err) { /* 照片已不存在 */ } }
      return { ok: true };
    });
  },

  roster: function (b) {
    requireTeacher_(b);
    if (!CLASS_LABELS[b.classId] || !(b.students instanceof Array)) throw new Error('名單格式錯誤');
    var seen = {}, students = [];
    b.students.forEach(function (s) {
      var seat = String(s.seat || '').trim();
      if (/^\d$/.test(seat)) seat = '0' + seat;
      var name = maskName_(clean_(s.name, 20));
      if (!/^\d{2,3}$/.test(seat) || !name || seen[seat]) return;
      seen[seat] = 1; students.push({ seat: seat, name: name });
    });
    students.sort(function (x, y) { return Number(x.seat) - Number(y.seat); });
    return withLock_(function () {
      var current = readRoster_();
      current[b.classId].students = students;
      var rows = [ROSTER_HEADERS];
      Object.keys(current).forEach(function (cid) {
        current[cid].students.forEach(function (s) { rows.push(txt([cid, current[cid].label, s.seat, s.name])); });
      });
      var sh = sheet_('名單');
      sh.clearContents();
      sh.getRange(1, 1, rows.length, 4).setValues(rows);
      return { roster: readRoster_() };
    });
  },

  'export': function (b) {
    requireTeacher_(b);
    var roster = readRoster_(), posts = readPosts_();
    var classes = b.classId === 'all' ? Object.keys(roster) : [b.classId];
    var rows = [['班級', '座號', '姓名', '完成任務數', '完成任務清單', '任務編號', '任務名稱', '心情覺察', '感恩與發現',
      '心韌性自我鼓勵', '照片', '發表時間', '老師回饋']];
    var fmt = function (iso) { return iso ? Utilities.formatDate(new Date(iso), 'Asia/Taipei', 'yyyy/MM/dd HH:mm') : ''; };
    classes.forEach(function (cid) {
      if (!roster[cid]) return;
      roster[cid].students.forEach(function (s) {
        var mine = posts.filter(function (p) { return p.classId === cid && p.seat === s.seat; })
          .sort(function (x, y) { return x.taskId - y.taskId || (x.createdAt < y.createdAt ? -1 : 1); });
        var ids = [];
        mine.forEach(function (p) { if (ids.indexOf(p.taskId) < 0) ids.push(p.taskId); });
        var summary = ids.map(function (id) { return id + '.' + TASK_NAMES[id]; }).join('、');
        if (!mine.length) { rows.push([cid, s.seat, s.name, 0, '', '', '', '', '', '', '', '', '']); return; }
        mine.forEach(function (p) {
          rows.push([cid, s.seat, s.name, ids.length, summary, p.taskId, p.taskName, p.feel, p.thanks, p.resilience,
            p.imageId ? '有' : '', fmt(p.createdAt), p.feedback ? p.feedback.text : '']);
        });
      });
    });
    var csv = rows.map(function (r) {
      return r.map(function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }).join(',');
    }).join('\r\n');
    return { csv: csv };
  }
};
