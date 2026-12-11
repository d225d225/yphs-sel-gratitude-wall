/* SEL 感恩微行動挑戰 — 免後端版：做成感恩卡片圖，分享到班級 LINE 群組 */
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var selByKey = {}; SEL.forEach(function (s) { selByKey[s.key] = s; });
  var taskById = {}; TASKS.forEach(function (t) { taskById[t.id] = t; });
  var store = {
    get: function (k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 無痕模式 */ } }
  };

  var roster = null;                 // 解鎖後的名單；沒有解鎖碼時為 null，改用手動輸入
  var me = store.get('selMe', null); // 這支手機上次選的同學 {classId, seat, name}
  var done = store.get('selDone', {}); // {"101-09": [12, 5]} 這支手機做過的任務
  var hlSel = null;
  var cur = { task: null, photo: null, cardBlob: null, cardName: '', text: '' };

  // ---------- 解鎖名單（解鎖碼在老師給的連結 #k=… 裡，不會傳到任何伺服器） ----------
  function b64(s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }
  function unlockRoster() {
    var m = /[#&]k=([\w-]+)/.exec(location.hash);
    if (m) {
      store.set('selKey', m[1]);
      history.replaceState(null, '', location.pathname + location.search); // 網址列不顯示解鎖碼
    }
    var pass = (m && m[1]) || store.get('selKey', '');
    var enc = window.SEL_ROSTER_ENC;
    if (!pass || !enc || !window.crypto || !crypto.subtle) return Promise.resolve(null);
    var te = new TextEncoder();
    return crypto.subtle.importKey('raw', te.encode(pass), 'PBKDF2', false, ['deriveKey'])
      .then(function (base) {
        return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(enc.salt), iterations: 150000, hash: 'SHA-256' },
          base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      })
      .then(function (key) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(enc.iv) }, key, b64(enc.data)); })
      .then(function (buf) { return JSON.parse(new TextDecoder().decode(buf)); })
      .catch(function () { return null; });
  }

  // ---------- SEL 徽章 ----------
  $('#selBadges').innerHTML = SEL.map(function (s) {
    return '<button type="button" class="sel-badge" data-sel="' + s.key + '">' + s.icon + ' ' + s.name + '</button>';
  }).join('');
  $('#selBadges').addEventListener('click', function (e) {
    var b = e.target.closest('[data-sel]'); if (!b) return;
    hlSel = hlSel === b.dataset.sel ? null : b.dataset.sel;
    $$('.sel-badge').forEach(function (x) { x.classList.toggle('on', x.dataset.sel === hlSel); });
    var box = $('#selExplain');
    if (hlSel) {
      var s = selByKey[hlSel];
      var list = TASKS.filter(function (t) { return t.sel === s.key; }).map(function (t) { return t.id + '.' + t.name; }).join('、');
      box.innerHTML = '<strong>' + s.icon + ' ' + s.name + '：</strong>' + s.desc + '<br>📌 對應任務（已用橘色框標出）：' + list;
      box.hidden = false;
    } else box.hidden = true;
    renderGrid();
  });

  // ---------- 5×5 任務矩陣 ----------
  function myKey() { return me ? me.classId + '-' + me.seat : ''; }
  function myDone() { return (me && done[myKey()]) || []; }
  function renderGrid() {
    var mine = myDone();
    $('#taskGrid').innerHTML = TASKS.map(function (t) {
      var did = mine.indexOf(t.id) >= 0;
      return '<button type="button" class="cell' + (hlSel === t.sel ? ' hl' : '') + (did ? ' mine' : '') +
        '" data-task="' + t.id + '" aria-label="任務 ' + t.id + '：' + t.name + (did ? '（我做過）' : '') + '">' +
        '<span class="no">' + t.id + '</span><span class="ico" aria-hidden="true">' + t.icon + '</span>' +
        '<span class="name">' + t.name + '</span></button>';
    }).join('');
    var p = $('#progress');
    if (me && mine.length) {
      p.innerHTML = '🌟 <strong>' + me.name + '</strong>，你已經完成 <strong>' + mine.length + ' / 25</strong> 個微行動，繼續加油！';
      p.hidden = false;
    } else p.hidden = true;
  }
  $('#taskGrid').addEventListener('click', function (e) {
    var c = e.target.closest('[data-task]'); if (c) openTask(Number(c.dataset.task));
  });

  // ---------- 填寫視窗 ----------
  function fillStudents(classId, seat) {
    var s = $('#stuSel');
    var list = roster && roster[classId] ? roster[classId].students : null;
    if (!list) { s.innerHTML = '<option value="">— 請先選班級 —</option>'; s.disabled = true; return; }
    s.innerHTML = '<option value="">— 請選擇座號姓名 —</option>' + list.map(function (x) {
      return '<option value="' + x.seat + '"' + (x.seat === seat ? ' selected' : '') + '>' + x.seat + ' ' + x.name + '</option>';
    }).join('');
    s.disabled = false;
  }
  function openTask(id) {
    var t = taskById[id]; cur.task = t;
    $('#postTitle').textContent = t.icon + ' 任務 ' + t.id + '：' + t.name;
    var s = selByKey[t.sel];
    $('#postSel').textContent = '這個行動練習的是：' + s.icon + ' ' + s.name + '（' + s.desc + '）';
    $('#postForm').reset();
    $('#pickBox').hidden = !roster; $('#typeBox').hidden = !!roster;
    if (me) {
      $('#classSel').value = me.classId;
      if (roster) fillStudents(me.classId, me.seat);
      else { $('#seatIn').value = me.seat; $('#nameIn').value = me.name; }
    } else fillStudents('');
    $('#f3').value = '當我遇到困難時，我可以運用【' + t.name + '】來調適自己！';
    cur.photo = null; $('#preview').hidden = true; $('#postMsg').textContent = '';
    showForm();
    $('#postModal').hidden = false; document.body.style.overflow = 'hidden'; $('#postModal').scrollTop = 0;
  }
  function showForm() { $('#postForm').hidden = false; $('#resultView').hidden = true; $('#postModal').scrollTop = 0; }
  function closeModal() { $('#postModal').hidden = true; document.body.style.overflow = ''; }
  $('#classSel').addEventListener('change', function () { fillStudents(this.value); });
  $$('[data-close]').forEach(function (b) { b.addEventListener('click', closeModal); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('#postModal').hidden) closeModal(); });
  $('#editBtn').addEventListener('click', showForm);

  // 照片：讀進來後縮到最長邊 1600px，給卡片用
  function loadPhoto(file) {
    return new Promise(function (resolve, reject) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var r = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
        var c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * r); c.height = Math.round(img.naturalHeight * r);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); resolve(c);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('這張照片無法讀取，請換一張')); };
      img.src = url;
    });
  }
  function onPhoto(e) {
    var f = e.target.files && e.target.files[0]; e.target.value = '';
    if (!f) return;
    $('#postMsg').textContent = '照片處理中…';
    loadPhoto(f).then(function (c) {
      cur.photo = c; $('#previewImg').src = c.toDataURL('image/jpeg', 0.8);
      $('#preview').hidden = false; $('#postMsg').textContent = '';
    }).catch(function (err) { $('#postMsg').textContent = '⚠️ ' + err.message; });
  }
  $('#camInput').addEventListener('change', onPhoto);
  $('#fileInput').addEventListener('change', onPhoto);
  $('#removePhoto').addEventListener('click', function () { cur.photo = null; $('#preview').hidden = true; });

  // ---------- 畫感恩卡片 ----------
  var FONT = '"PingFang TC","Noto Sans TC","Microsoft JhengHei","Heiti TC",sans-serif';
  var INK = '#2C221E', ORANGE = '#E67E22', PAPER = '#FDF8F0', LINE = '#E2CFB2';
  function wrap(ctx, text, maxW) {
    var lines = [], line = '';
    Array.from(String(text)).forEach(function (ch) {
      if (ch === '\n') { lines.push(line); line = ''; return; }
      if (ctx.measureText(line + ch).width > maxW && line) { lines.push(line); line = ch; } else line += ch;
    });
    if (line) lines.push(line);
    return lines;
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function drawCard(d) {
    var W = 1080, P = 60, IW = W - P * 2;
    var c = document.createElement('canvas'), ctx = c.getContext('2d');
    // 先算高度，再畫
    function layout(draw) {
      var y = 0;
      if (draw) { ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, c.height); ctx.fillStyle = ORANGE; ctx.fillRect(0, 0, W, 130); }
      ctx.fillStyle = INK; ctx.textBaseline = 'middle';
      ctx.font = 'bold 40px ' + FONT;
      if (draw) ctx.fillText('🌱 YPHS 練出我的心韌性｜21天微行動挑戰', P, 66);
      y = 190;
      ctx.font = 'bold 58px ' + FONT;
      wrap(ctx, d.task.icon + ' 任務 ' + d.task.id + '｜' + d.task.name, IW).forEach(function (l) { if (draw) ctx.fillText(l, P, y); y += 74; });
      ctx.font = 'bold 36px ' + FONT;
      if (draw) ctx.fillText('練習能力：' + d.sel.icon + ' ' + d.sel.name, P, y);
      y += 64;
      ctx.font = 'bold 44px ' + FONT;
      if (draw) ctx.fillText('👤 ' + d.who, P, y);
      y += 60;
      [['😌 我的心情', d.feel], ['🙏 我發現／我想感謝', d.thanks], ['💪 心韌性自我鼓勵', d.res]].forEach(function (q) {
        ctx.font = '40px ' + FONT;
        var lines = wrap(ctx, q[1], IW - 60);
        var h = 40 + 50 + lines.length * 56 + 20;
        if (draw) {
          ctx.fillStyle = '#FFFFFF'; roundRect(ctx, P, y, IW, h, 24); ctx.fill();
          ctx.strokeStyle = LINE; ctx.lineWidth = 4; ctx.stroke();
          ctx.fillStyle = INK; ctx.font = 'bold 36px ' + FONT; ctx.fillText(q[0], P + 30, y + 46);
          ctx.font = '40px ' + FONT;
          lines.forEach(function (l, i) { ctx.fillText(l, P + 30, y + 112 + i * 56); });
        }
        y += h + 24;
      });
      if (d.photo) {
        var pw = IW, ph = Math.round(d.photo.height * pw / d.photo.width), sy = 0, sh = d.photo.height;
        if (ph > 1000) { sh = Math.round(d.photo.width * 1000 / pw); sy = Math.round((d.photo.height - sh) / 2); ph = 1000; }
        if (draw) {
          ctx.save(); roundRect(ctx, P, y, pw, ph, 24); ctx.clip();
          ctx.drawImage(d.photo, 0, sy, d.photo.width, sh, P, y, pw, ph); ctx.restore();
        }
        y += ph + 30;
      }
      ctx.font = 'bold 32px ' + FONT;
      if (draw) {
        ctx.fillStyle = LINE; ctx.fillRect(P, y, IW, 4); ctx.fillStyle = INK;
        ctx.fillText('🗓️ ' + d.date, P, y + 50);
        ctx.textAlign = 'right'; ctx.fillText('#感恩微行動 #心韌性', W - P, y + 50); ctx.textAlign = 'left';
      }
      return y + 100;
    }
    c.width = W; c.height = 10;
    c.height = layout(false);
    layout(true);
    return c;
  }
  function today() {
    var d = new Date(), w = '日一二三四五六'.charAt(d.getDay());
    return d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate() + '（' + w + '）';
  }

  $('#postForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var msg = $('#postMsg'), classId = $('#classSel').value, seat, name;
    if (!classId) { msg.textContent = '⚠️ 請先選擇你的班級'; $('#classSel').focus(); return; }
    if (roster) {
      seat = $('#stuSel').value;
      if (!seat) { msg.textContent = '⚠️ 請選擇你的座號和名字'; $('#stuSel').focus(); return; }
      roster[classId].students.forEach(function (s) { if (s.seat === seat) name = s.name; });
    } else {
      seat = $('#seatIn').value.trim().replace(/\D/g, ''); name = $('#nameIn').value.trim();
      if (!seat) { msg.textContent = '⚠️ 請填你的座號'; $('#seatIn').focus(); return; }
      if (!name) { msg.textContent = '⚠️ 請填你的名字'; $('#nameIn').focus(); return; }
      if (seat.length === 1) seat = '0' + seat;
    }
    var feel = $('#f1').value.trim(), thanks = $('#f2').value.trim(), res = $('#f3').value.trim();
    if (!feel || !thanks || !res) { msg.textContent = '⚠️ 三句話都要寫一點喔'; return; }
    msg.textContent = '';

    me = { classId: classId, seat: seat, name: name }; store.set('selMe', me);
    var t = cur.task, who = classId + ' ' + seat + ' ' + name;
    var canvas = drawCard({ task: t, sel: selByKey[t.sel], who: who, feel: feel, thanks: thanks, res: res, photo: cur.photo, date: today() });
    cur.cardName = 'SEL感恩卡_任務' + t.id + '_' + classId + seat + name + '.jpg';
    cur.text = '【SEL 感恩微行動】任務 ' + t.id + '｜' + t.name + '\n👤 ' + who +
      '\n😌 我的心情：' + feel + '\n🙏 我發現／我想感謝：' + thanks + '\n💪 ' + res + '\n#感恩微行動 #心韌性';
    canvas.toBlob(function (blob) {
      cur.cardBlob = blob;
      var img = $('#cardImg'); if (img.src) URL.revokeObjectURL(img.src);
      img.src = URL.createObjectURL(blob);
      var list = done[myKey()] || [];
      if (list.indexOf(t.id) < 0) list.push(t.id);
      done[myKey()] = list; store.set('selDone', done); renderGrid();
      $('#postForm').hidden = true; $('#resultView').hidden = false; $('#postModal').scrollTop = 0;
      var canShareFile = navigator.canShare && navigator.canShare({ files: [new File([blob], cur.cardName, { type: 'image/jpeg' })] });
      $('#shareBtn').hidden = !canShareFile;
      $('#doneMsg').innerHTML = canShareFile
        ? '🎉 卡片做好了！按「<strong>分享到 LINE 群組</strong>」→ 選 <strong>LINE</strong> → 選<strong>班級群組</strong>就完成了。'
        : '🎉 卡片做好了！按「<strong>存到手機相簿／下載圖片</strong>」，再到班級 LINE 群組傳送這張圖片。';
      $('#shareTip').textContent = canShareFile ? '' :
        '💡 這台裝置不支援直接分享圖片：請按「存到手機相簿／下載圖片」，再到 LINE 群組按「＋」傳送這張圖片。';
    }, 'image/jpeg', 0.9);
  });

  // ---------- 分享／下載／複製 ----------
  $('#shareBtn').addEventListener('click', function () {
    var file = new File([cur.cardBlob], cur.cardName, { type: 'image/jpeg' });
    navigator.share({ files: [file] }).then(function () { toast('🎉 分享成功，謝謝你！'); })
      .catch(function (err) { if (err && err.name !== 'AbortError') toast('⚠️ 分享沒有成功，請改用「存到手機相簿」'); });
  });
  $('#downloadBtn').addEventListener('click', function () {
    var a = document.createElement('a'); a.href = URL.createObjectURL(cur.cardBlob); a.download = cur.cardName;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
    toast('💾 已下載卡片，可以到 LINE 群組傳送這張圖片');
  });
  $('#copyBtn').addEventListener('click', function () {
    var ok = function () { toast('📋 已複製！到 LINE 群組長按輸入框「貼上」'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(cur.text).then(ok, fallbackCopy);
    } else fallbackCopy();
    function fallbackCopy() {
      var ta = document.createElement('textarea'); ta.value = cur.text; document.body.appendChild(ta);
      ta.select(); try { document.execCommand('copy'); ok(); } catch (e) { toast('⚠️ 複製失敗'); } ta.remove();
    }
  });

  var toastTimer;
  function toast(text) {
    var t = $('#toast'); t.textContent = text; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, 3500);
  }

  // ---------- 啟動 ----------
  renderGrid();
  function tryUnlock() { unlockRoster().then(function (r) { if (r) roster = r; }); }
  tryUnlock();
  window.addEventListener('hashchange', tryUnlock);
})();
