// 測試 apps_script/Code.gs：node tests/test_backend.js
'use strict';
const path = require('path');
const assert = require('assert');
const { createGas } = require('./gas_mock');

const gas = createGas();
gas.load(path.join(__dirname, '..', 'apps_script', 'Code.gs'));
let passed = 0;
const ok = (name, fn) => { fn(); passed++; console.log('✔ ' + name); };

ok('setup 前呼叫會提示老師先設定', () => {
  assert.match(gas.get({ action: 'state' }).error, /setup/);
});
ok('沒有本機設定時 setup 會報錯', () => {
  assert.throws(() => gas.ctx.setup(), /LOCAL_SETUP/);
});

gas.ctx.LOCAL_SETUP = {
  teacherPassword: 'pw123',
  roster: {
    '101': { label: '高一（101）', students: [{ seat: '01', name: '王小明' }, { seat: '10', name: '李大華' }, { seat: '12', name: '張美玲' }] },
    '201': { label: '高二（201）', students: [{ seat: '11', name: '林阿嬌' }] },
    '301': { label: '高三（301）', students: [{ seat: '23', name: '陳黃秀英' }] },
  },
};
gas.ctx.setup();
gas.ctx.setup(); // 重複執行不會重複寫入名單

ok('名字遮罩：3 字、4 字、2 字、已遮罩不變', () => {
  assert.strictEqual(gas.ctx.maskName_('王小明'), '王＊明');
  assert.strictEqual(gas.ctx.maskName_('歐陽小芬'), '歐＊＊芬');
  assert.strictEqual(gas.ctx.maskName_('林方'), '林＊');
  assert.strictEqual(gas.ctx.maskName_('王＊明'), '王＊明');
});
ok('setup 建立名單，座號保留前導 0', () => {
  const s = gas.get({ action: 'state' });
  assert.deepStrictEqual(s.roster['101'].students.map(x => x.seat), ['01', '10', '12']);
  assert.strictEqual(s.roster['301'].students[0].name, '陳＊＊英');
  assert.deepStrictEqual(s.posts, []);
});

const IMG = 'data:image/jpeg;base64,' + Buffer.from('fake-jpeg').toString('base64');
let p1;
ok('學生發表（含照片）', () => {
  p1 = gas.post({ action: 'post', classId: '101', seat: '01', taskId: 1, feel: ' 放鬆 ', thanks: '感謝自己', resilience: '=1+1', image: IMG });
  assert.ifError(p1.error);
  assert.strictEqual(p1.name, '王＊明');
  assert.strictEqual(p1.taskName, '五指呼吸法');
  assert.strictEqual(p1.feel, '放鬆');
  assert.match(p1.image, /^https:\/\/drive\.google\.com\/thumbnail\?id=/);
  assert.strictEqual(gas.state.files[p1.imageId].shared, true);
});
ok('= 開頭的文字不會被當成公式，讀回來一樣', () => {
  const s = gas.get({ action: 'state' });
  assert.strictEqual(s.posts[0].resilience, '=1+1');
  assert.strictEqual(s.posts[0].seat, '01');
  assert.strictEqual(s.posts[0].taskId, 1);
});
ok('不在名單上的座號、缺反思、壞照片都會被擋', () => {
  assert.match(gas.post({ action: 'post', classId: '101', seat: '11', taskId: 1, feel: 'a', thanks: 'b', resilience: 'c' }).error, /座號/);
  assert.match(gas.post({ action: 'post', classId: '101', seat: '01', taskId: 26, feel: 'a', thanks: 'b', resilience: 'c' }).error, /任務/);
  assert.match(gas.post({ action: 'post', classId: '101', seat: '01', taskId: 2, feel: ' ', thanks: 'b', resilience: 'c' }).error, /三句/);
  assert.match(gas.post({ action: 'post', classId: '101', seat: '01', taskId: 2, feel: 'a', thanks: 'b', resilience: 'c', image: 'data:text/html;base64,AA' }).error, /照片/);
});
let p2;
ok('新貼文排在最前面', () => {
  p2 = gas.post({ action: 'post', classId: '201', seat: '11', taskId: 5, feel: 'a', thanks: 'b', resilience: 'c' });
  const s = gas.get({ action: 'state' });
  assert.deepStrictEqual(s.posts.map(p => p.id), [p2.id, p1.id]);
  assert.strictEqual(s.posts[0].image, '');
});
ok('照片備援動作回傳圖片內容，未知 id 被擋', () => {
  assert.strictEqual(gas.post({ action: 'image', id: p1.imageId }).dataUrl, IMG);
  assert.match(gas.post({ action: 'image', id: 'nope' }).error, /找不到/);
});
ok('未登入不能回饋、刪除、匯出、改名單', () => {
  for (const a of ['feedback', 'delete', 'export', 'roster']) {
    assert.match(gas.post({ action: a, id: p1.id, token: 'bad' }).error, /登入/, a);
  }
});
ok('密碼錯誤登入失敗', () => { assert.match(gas.post({ action: 'login', password: 'x' }).error, /密碼/); });
const token = gas.post({ action: 'login', password: 'pw123' }).token;
ok('老師回饋公開顯示，可清除', () => {
  const r = gas.post({ action: 'feedback', token, id: p1.id, text: '好棒！' });
  assert.strictEqual(r.feedback.text, '好棒！');
  assert.strictEqual(gas.get({ action: 'state' }).posts.find(p => p.id === p1.id).feedback.text, '好棒！');
  gas.post({ action: 'feedback', token, id: p2.id, text: '加油' });
  gas.post({ action: 'feedback', token, id: p2.id, text: '' });
  assert.strictEqual(gas.get({ action: 'state' }).posts.find(p => p.id === p2.id).feedback, null);
});
ok('匯出 CSV：每位學生一列以上，未完成顯示 0', () => {
  const csv = gas.post({ action: 'export', token, classId: '101' }).csv;
  const lines = csv.split('\r\n');
  assert.strictEqual(lines.length, 4);
  assert.match(lines[1], /^"101","01","王＊明","1","1\.五指呼吸法"/);
  assert.match(lines[1], /"好棒！"$/);
  assert.match(lines[2], /^"101","10","李＊華","0"/);
  assert.strictEqual(gas.post({ action: 'export', token, classId: 'all' }).csv.split('\r\n').length, 6);
});
ok('微調名單：補 0、排序、去重，其他班不受影響', () => {
  const r = gas.post({ action: 'roster', token, classId: '201', students: [{ seat: '5', name: '新同學' }, { seat: '11', name: '林＊嬌' }, { seat: '05', name: '重＊' }, { seat: 'x', name: '壞' }] });
  assert.deepStrictEqual(r.roster['201'].students, [{ seat: '05', name: '新＊學' }, { seat: '11', name: '林＊嬌' }]);
  assert.strictEqual(r.roster['101'].students.length, 3);
});
ok('刪除貼文會一併丟掉照片', () => {
  assert.ok(gas.post({ action: 'delete', token, id: p1.id }).ok);
  assert.strictEqual(gas.state.files[p1.imageId].trashed, true);
  assert.deepStrictEqual(gas.get({ action: 'state' }).posts.map(p => p.id), [p2.id]);
});
ok('登出後 token 失效', () => {
  gas.post({ action: 'logout', token });
  assert.match(gas.post({ action: 'export', token, classId: 'all' }).error, /登入/);
});
ok('未知動作與壞 JSON', () => {
  assert.match(gas.get({ action: 'hack' }).error, /未知/);
  assert.match(JSON.parse(gas.ctx.doPost({ postData: { contents: '{bad' } }).getContent()).error, /格式/);
});
console.log(`\n全部通過：${passed} 項`);
