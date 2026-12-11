/* SEL 感恩微行動挑戰牆 — 前端程式 */
(function () {
  'use strict';
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var selByKey = {}; SEL.forEach(function (s) { selByKey[s.key] = s; });
  var taskById = {}; TASKS.forEach(function (t) { taskById[t.id] = t; });

  var state = { roster: {}, posts: [], filter: 'all', hlSel: null, token: sessionStorage.getItem('teacherToken') || '' };
  var current = { task: null, image: '' };
  var me = JSON.parse(localStorage.getItem('selMe') || 'null'); // 記住這台裝置上次選的同學

  // ---------- API（Google Apps Script 或本機預覽伺服器） ----------
  var isLocal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var API_URL = (window.SEL_API_URL || '').trim() || (isLocal ? '/api' : '');
  function api(action, data) {
    if (!API_URL) return Promise.reject(new Error('網站還沒連接後端，請通知老師'));
    var req;
    if (action === 'state') {
      req = fetch(API_URL + '?action=state&t=' + Date.now());
    } else {
      var body = Object.assign({ action: action, token: state.token }, data || {});
      // 用 text/plain 送出，避免瀏覽器對 Apps Script 發出跨網域預檢請求
      req = fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
    }
    return req.then(function (r) {
      if (!r.ok) throw new Error('連線失敗，請再試一次');
      return r.json();
    }, function () { throw new Error('網路連線不穩，請再試一次'); }).then(function (d) {
      if (d && d.error) {
        if (/請先登入/.test(d.error) && state.token) setTeacher('');
        throw new Error(d.error);
      }
      return d;
    });
  }
  function load() {
    return api('state').then(function (d) {
      state.roster = d.roster; state.posts = d.posts; state.loaded = true;
      renderGrid(); renderWall();
    }).catch(function (err) {
      state.loaded = true; renderWall();
      toast('⚠️ 讀取資料失敗：' + err.message);
    });
  }
  // 照片若無法直接顯示（學校帳號不允許公開連結），改向後端要圖片內容
  var imgCache = {};
  function fixImage(img) {
    var id = img.getAttribute('data-imgid');
    if (!id || img.getAttribute('data-retried')) return;
    img.setAttribute('data-retried', '1');
    (imgCache[id] = imgCache[id] || api('image', { id: id })).then(function (d) { img.src = d.dataUrl; })
      .catch(function () { img.alt = '（照片暫時無法顯示）'; });
  }
  document.addEventListener('error', function (e) {
    if (e.target && e.target.tagName === 'IMG' && e.target.hasAttribute('data-imgid')) fixImage(e.target);
  }, true);

  // ---------- SEL 徽章 ----------
  function renderBadges() {
    $('#selBadges').innerHTML = SEL.map(function (s) {
      return '<button type="button" class="sel-badge" data-sel="' + s.key + '">' + s.icon + ' ' + esc(s.name) + '</button>';
    }).join('');
    $('#selBadges').addEventListener('click', function (e) {
      var b = e.target.closest('[data-sel]'); if (!b) return;
      state.hlSel = state.hlSel === b.dataset.sel ? null : b.dataset.sel;
      $$('.sel-badge').forEach(function (x) { x.classList.toggle('on', x.dataset.sel === state.hlSel); });
      var box = $('#selExplain');
      if (state.hlSel) {
        var s = selByKey[state.hlSel];
        var list = TASKS.filter(function (t) { return t.sel === s.key; }).map(function (t) { return t.id + '.' + t.name; }).join('、');
        box.innerHTML = '<strong>' + s.icon + ' ' + esc(s.name) + '：</strong>' + esc(s.desc) +
          '<br>📌 對應任務（已用橘色框標出）：' + esc(list);
        box.hidden = false;
      } else { box.hidden = true; }
      renderGrid();
    });
  }

  // ---------- 5×5 任務矩陣 ----------
  function doneCount(taskId) {
    var seen = {};
    state.posts.forEach(function (p) { if (p.taskId === taskId) seen[p.classId + '-' + p.seat] = 1; });
    return Object.keys(seen).length;
  }
  function iDid(taskId) {
    return !!me && state.posts.some(function (p) { return p.taskId === taskId && p.classId === me.classId && p.seat === me.seat; });
  }
  function renderGrid() {
    $('#taskGrid').innerHTML = TASKS.map(function (t) {
      var n = doneCount(t.id);
      var cls = 'cell' + (state.hlSel === t.sel ? ' hl' : '') + (iDid(t.id) ? ' mine' : '');
      return '<button type="button" class="' + cls + '" data-task="' + t.id + '" aria-label="任務 ' + t.id + '：' + esc(t.name) +
        (n ? '，已有 ' + n + ' 人完成' : '') + '">' +
        '<span class="no">' + t.id + '</span>' +
        (n ? '<span class="done">已有 ' + n + ' 人完成</span>' : '') +
        '<span class="ico" aria-hidden="true">' + t.icon + '</span>' +
        '<span class="name">' + esc(t.name) + '</span></button>';
    }).join('');
  }
  $('#taskGrid').addEventListener('click', function (e) {
    var c = e.target.closest('[data-task]'); if (c) openPost(Number(c.dataset.task));
  });

  // ---------- 分享牆 ----------
  function fmtTime(iso) {
    var d = new Date(iso);
    return d.toLocaleString('zh-TW', { month: 'numeric', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
  }
  function renderWall() {
    var list = state.posts.filter(function (p) { return state.filter === 'all' || p.classId === state.filter; });
    if (!state.loaded) {
      $('#wall').innerHTML = '<div class="empty">⏳ 分享牆載入中，請稍等幾秒…</div>';
      return;
    }
    if (!list.length) {
      $('#wall').innerHTML = '<div class="empty">🌱 這裡還沒有分享，點上面的任務格子，當第一個完成的人吧！</div>';
      return;
    }
    var teacher = !!state.token;
    $('#wall').innerHTML = list.map(function (p) {
      var t = taskById[p.taskId] || { icon: '🌱' };
      var h = '<article class="card" data-id="' + esc(p.id) + '">' +
        '<div class="card-head"><div class="card-task">' + t.icon + ' 任務 ' + p.taskId + '｜' + esc(p.taskName) + '</div>' +
        '<div class="card-who">👤 ' + esc(p.classId + ' ' + p.seat + ' ' + p.name) + '</div></div>' +
        '<div class="card-body">' +
        '<div class="q"><b>😌 我的心情</b>' + esc(p.feel) + '</div>' +
        '<div class="q"><b>🙏 我發現／我想感謝</b>' + esc(p.thanks) + '</div>' +
        '<div class="q"><b>💪 心韌性自我鼓勵</b>' + esc(p.resilience) + '</div></div>' +
        (p.image ? '<img src="' + esc(p.image) + '" alt="' + esc(p.name) + ' 的微行動照片" loading="lazy" referrerpolicy="no-referrer" data-zoom' +
          (p.imageId ? ' data-imgid="' + esc(p.imageId) + '"' : '') + '>' : '') +
        '<div class="card-time">🕒 ' + fmtTime(p.createdAt) + '</div>';
      if (p.feedback) {
        h += '<div class="feedback"><b>💌 老師的暖心回饋</b>' + esc(p.feedback.text) + '</div>';
      }
      if (teacher) {
        h += '<div class="teacher-box"><label class="label" for="fb-' + esc(p.id) + '" style="margin-top:0">✏️ 老師回饋' + (p.feedback ? '（修改）' : '') + '</label>' +
          '<textarea id="fb-' + esc(p.id) + '" maxlength="500" placeholder="寫一句鼓勵的話…">' + esc(p.feedback ? p.feedback.text : '') + '</textarea>' +
          '<div class="row"><button type="button" class="btn" data-act="feedback">送出回饋</button>' +
          '<button type="button" class="btn-danger" data-act="delete">刪除貼文</button></div></div>';
      }
      return h + '</article>';
    }).join('');
  }
  $('#filters').addEventListener('click', function (e) {
    var b = e.target.closest('[data-filter]'); if (!b) return;
    state.filter = b.dataset.filter;
    $$('.filter').forEach(function (x) { x.classList.toggle('on', x === b); });
    renderWall();
  });
  $('#wall').addEventListener('click', function (e) {
    var img = e.target.closest('[data-zoom]');
    if (img) { $('#lightboxImg').src = img.src; $('#lightbox').hidden = false; return; }
    var b = e.target.closest('[data-act]'); if (!b) return;
    var card = b.closest('.card'), id = card.dataset.id;
    if (b.dataset.act === 'feedback') {
      var text = $('textarea', card).value.trim();
      b.disabled = true;
      api('feedback', { id: id, text: text })
        .then(function () { toast(text ? '💌 回饋已送出，全班都看得到' : '已清除回饋'); return load(); })
        .catch(function (err) { toast('⚠️ ' + err.message); })
        .then(function () { b.disabled = false; });
    } else if (b.dataset.act === 'delete') {
      if (!confirm('確定要刪除這則貼文嗎？刪除後無法復原。')) return;
      api('delete', { id: id })
        .then(function () { toast('已刪除貼文'); return load(); })
        .catch(function (err) { toast('⚠️ ' + err.message); });
    }
  });

  // ---------- 學生發表視窗 ----------
  function fillClassOptions(sel, withPlaceholder) {
    sel.innerHTML = (withPlaceholder ? '<option value="">— 請選擇班級 —</option>' : '') +
      Object.keys(state.roster).map(function (k) { return '<option value="' + k + '">' + esc(state.roster[k].label) + '</option>'; }).join('');
  }
  function fillStudents(classId, seat) {
    var s = $('#stuSel'), cls = state.roster[classId];
    if (!cls) { s.innerHTML = '<option value="">— 請先選班級 —</option>'; s.disabled = true; return; }
    s.innerHTML = '<option value="">— 請選擇座號姓名 —</option>' + cls.students.map(function (x) {
      return '<option value="' + esc(x.seat) + '"' + (x.seat === seat ? ' selected' : '') + '>' + esc(x.seat + ' ' + x.name) + '</option>';
    }).join('');
    s.disabled = false;
  }
  function openPost(taskId) {
    var t = taskById[taskId]; current.task = t; current.image = '';
    $('#postTitle').textContent = t.icon + ' 任務 ' + t.id + '：' + t.name;
    var s = selByKey[t.sel];
    $('#postSel').textContent = '這個行動練習的是：' + s.icon + ' ' + s.name + '（' + s.desc + '）';
    $('#postForm').reset();
    fillClassOptions($('#classSel'), true);
    if (me && state.roster[me.classId]) { $('#classSel').value = me.classId; fillStudents(me.classId, me.seat); }
    else fillStudents('');
    $('#f3').value = '當我遇到困難時，我可以運用【' + t.name + '】來調適自己！';
    $('#preview').hidden = true; $('#postMsg').textContent = '';
    openModal('#postModal');
  }
  $('#classSel').addEventListener('change', function () { fillStudents(this.value); });

  // 照片：讀檔 → 等比縮到最長邊 1280px → 轉 JPEG 壓縮
  function compress(file) {
    return new Promise(function (resolve, reject) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var max = 1280, w = img.naturalWidth, h = img.naturalHeight, r = Math.min(1, max / Math.max(w, h));
        var c = document.createElement('canvas'); c.width = Math.round(w * r); c.height = Math.round(h * r);
        var ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('這張照片無法讀取，請換一張')); };
      img.src = url;
    });
  }
  function onPhoto(e) {
    var f = e.target.files && e.target.files[0]; e.target.value = '';
    if (!f) return;
    $('#postMsg').textContent = '照片處理中…';
    compress(f).then(function (data) {
      current.image = data; $('#previewImg').src = data; $('#preview').hidden = false; $('#postMsg').textContent = '';
    }).catch(function (err) { $('#postMsg').textContent = '⚠️ ' + err.message; });
  }
  $('#camInput').addEventListener('change', onPhoto);
  $('#fileInput').addEventListener('change', onPhoto);
  $('#removePhoto').addEventListener('click', function () { current.image = ''; $('#preview').hidden = true; });

  $('#postForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var classId = $('#classSel').value, seat = $('#stuSel').value;
    var msg = $('#postMsg');
    if (!classId) { msg.textContent = '⚠️ 請先選擇你的班級'; $('#classSel').focus(); return; }
    if (!seat) { msg.textContent = '⚠️ 請選擇你的座號和名字'; $('#stuSel').focus(); return; }
    var body = { classId: classId, seat: seat, taskId: current.task.id,
      feel: $('#f1').value, thanks: $('#f2').value, resilience: $('#f3').value, image: current.image };
    var btn = $('#submitBtn'); btn.disabled = true; btn.textContent = '送出中，請稍等…';
    api('post', body).then(function (post) {
      me = { classId: classId, seat: seat }; localStorage.setItem('selMe', JSON.stringify(me));
      state.posts.unshift(post);
      closeModal('#postModal');
      renderGrid(); renderWall();
      toast('🎉 分享成功！謝謝你，' + post.name + '！');
      document.getElementById('wallTitle').scrollIntoView({ behavior: 'smooth' });
    }).catch(function (err) { msg.textContent = '⚠️ ' + err.message; })
      .then(function () { btn.disabled = false; btn.textContent = '🌱 送出我的微行動分享'; });
  });

  // ---------- 教師模式 ----------
  function setTeacher(token) {
    state.token = token;
    if (token) sessionStorage.setItem('teacherToken', token); else sessionStorage.removeItem('teacherToken');
    $('#teacherPanel').hidden = !token; $('#teacherTag').hidden = !token; $('#teacherBtn').hidden = !!token;
    renderWall();
  }
  $('#teacherBtn').addEventListener('click', function () {
    $('#loginForm').reset(); $('#loginMsg').textContent = ''; openModal('#loginModal'); $('#pwd').focus();
  });
  $('#loginForm').addEventListener('submit', function (e) {
    e.preventDefault();
    api('login', { password: $('#pwd').value }).then(function (d) {
      setTeacher(d.token); closeModal('#loginModal'); toast('👩‍🏫 已進入教師模式');
      $('#teacherPanel').scrollIntoView({ behavior: 'smooth' });
    }).catch(function (err) { $('#loginMsg').textContent = '⚠️ ' + err.message; });
  });
  $('#logoutBtn').addEventListener('click', function () {
    api('logout').catch(function () {}); setTeacher(''); toast('已登出教師模式');
  });
  $$('[data-export]').forEach(function (b) {
    b.addEventListener('click', function () {
      var id = b.dataset.export;
      toast('匯出中，請稍等…');
      api('export', { classId: id })
        .then(function (d) {
          var blob = new Blob(['\uFEFF' + d.csv], { type: 'text/csv;charset=utf-8' }); // BOM 讓 Excel 正確顯示中文
          var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
          a.download = 'SEL感恩微行動_' + (id === 'all' ? '全部班級' : id) + '.csv';
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
        }).catch(function (err) { toast('⚠️ ' + err.message); });
    });
  });
  function rosterToText(classId) {
    return (state.roster[classId] ? state.roster[classId].students : []).map(function (s) { return s.seat + ' ' + s.name; }).join('\n');
  }
  $('#rosterBtn').addEventListener('click', function () {
    fillClassOptions($('#rosterClass'), false);
    $('#rosterText').value = rosterToText($('#rosterClass').value);
    $('#rosterMsg').textContent = ''; openModal('#rosterModal');
  });
  $('#rosterClass').addEventListener('change', function () { $('#rosterText').value = rosterToText(this.value); $('#rosterMsg').textContent = ''; });
  $('#rosterForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var bad = [], students = [];
    $('#rosterText').value.split(/\r?\n/).forEach(function (line) {
      line = line.trim(); if (!line) return;
      var m = /^(\d{1,3})[\s.、,，]+(.+)$/.exec(line);
      if (!m) { bad.push(line); return; }
      students.push({ seat: m[1].padStart(2, '0'), name: m[2].trim() });
    });
    if (bad.length) { $('#rosterMsg').textContent = '⚠️ 這幾行格式不對：' + bad.join('、'); return; }
    var classId = $('#rosterClass').value;
    api('roster', { classId: classId, students: students }).then(function (d) {
      state.roster = d.roster; $('#rosterText').value = rosterToText(classId);
      $('#rosterMsg').textContent = '✅ 已儲存，' + state.roster[classId].label + '共 ' + state.roster[classId].students.length + ' 人';
    }).catch(function (err) { $('#rosterMsg').textContent = '⚠️ ' + err.message; });
  });

  // ---------- 視窗與提示 ----------
  var lastFocus = null;
  function openModal(sel) { lastFocus = document.activeElement; $(sel).hidden = false; document.body.style.overflow = 'hidden'; $(sel).scrollTop = 0; }
  function closeModal(sel) {
    $(sel).hidden = true;
    if (!$$('.modal').some(function (m) { return !m.hidden; })) document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  $$('.modal').forEach(function (m) {
    m.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) closeModal('#' + m.id);
    });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') $$('.modal').forEach(function (m) { if (!m.hidden) closeModal('#' + m.id); });
  });
  var toastTimer;
  function toast(text) {
    var t = $('#toast'); t.textContent = text; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, 3200);
  }

  $('#lightbox').addEventListener('click', function () { this.hidden = true; $('#lightboxImg').src = ''; });

  // ---------- 啟動 ----------
  renderBadges();
  renderGrid();
  setTeacher(state.token);
  load();
  // 每 60 秒自動更新，看到其他同學的新分享（正在打字時不打斷）
  setInterval(function () {
    var typing = document.activeElement && /TEXTAREA|INPUT|SELECT/.test(document.activeElement.tagName);
    if (!typing && $$('.modal').every(function (m) { return m.hidden; })) load();
  }, 60000);
})();
