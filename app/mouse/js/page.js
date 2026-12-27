/*
 * マウス診断の画面側。計算は core.js。
 * 結果はこのブラウザの localStorage(uaim.mouse.v1)にだけ残す。サーバーには送らない。
 */
(function () {
  'use strict';
  var C = window.MouseCore, J = C.judge, $ = function (id) { return document.getElementById(id); };
  var BN = { 0: '左', 1: '中', 2: '右', 3: '戻る', 4: '進む' }, BO = [0, 2, 1, 3, 4];
  var ORDER = ['btn', 'hold', 'wheel', 'poll', 'sens', 'dpi'];
  var NAME = { btn: 'ボタン・二重クリック', hold: '長押し(ドラッグ切れ)', wheel: 'ホイール', poll: 'ポーリングレート', sens: 'ふらつき・飛び', dpi: 'DPI実測', cps: '連打(CPS)' };
  var ST = { ok: '良好', warn: '要確認', bad: '異常の疑い' };
  var chromium = 'onpointerrawupdate' in window && !!(navigator.userAgentData || window.chrome), coarse = matchMedia('(hover: none) and (pointer: coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function nf(x, d) { return Number(x).toLocaleString('ja-JP', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function hf(x) { return String(Math.round(x)); }   // Hz と DPI は、設定画面と同じく桁区切りなし
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function each(q, f, r) { Array.prototype.forEach.call((r || document).querySelectorAll(q), f); }
  function say(el, s, k) { el.textContent = s; el.className = 'vd' + (k ? ' ' + k : ''); }
  function num(s) { s = String(s).replace(/[０-９．]/g, function (c) { return c === '．' ? '.' : String.fromCharCode(c.charCodeAt(0) - 65248); }).replace(/,/g, ''); var v = parseFloat(s); return v > 0 && isFinite(v) ? v : 0; }
  function day(t) { var d = new Date(t); return d.getFullYear() + '/' + (d.getMonth() + 1) + '/' + d.getDate(); }

  /* ---------- 保存 ---------- */
  var db = (function () {
    try { var o = JSON.parse(localStorage.getItem(C.KEY)); if (o && o.v === 1 && Array.isArray(o.mice) && o.mice.length) { o.mice = o.mice.filter(function (m) { return m && typeof m === 'object'; }).map(function (m) { return { name: String(m.name || '').slice(0, 40), r: m.r && typeof m.r === 'object' ? m.r : {} }; }); if (o.mice.length) { o.cur = Math.min(o.mice.length - 1, Math.max(0, o.cur | 0)); o.opt = Object.assign({}, o.opt); return o; } } } catch (e) {}
    return { v: 1, cur: 0, mice: [{ name: '', r: {} }], opt: {} };
  })();
  var O = db.opt = Object.assign({ set: 0, dpi: 0, cm: 21, hold: 0, cps: 5 }, db.opt);
  if (!O.dpi) try { var td = +new URLSearchParams(localStorage.getItem('uaim.turn.v1') || '').get('dpi'); if (td > 0) O.dpi = td; } catch (e) {}   // 振り向き計算に入れた DPI があれば使う
  var saved = true;
  function save() { try { localStorage.setItem(C.KEY, JSON.stringify(db)); saved = true; } catch (e) { saved = false; } }
  function me() { return db.mice[db.cur]; }
  /* 途中の結果で、終わった検査の結果を消さない */
  function put(k, s, h, d) { var o = me().r[k]; if (s === 'part' && o && o.s !== 'part') return; me().r[k] = { s: s, h: h, d: d || {}, t: Date.now() }; save(); marks(); card(); }

  /* ---------- 検査の切り替え ---------- */
  var cur = '', HAND = { btn: 1, hold: 1, wheel: 1, cps: 1 };
  function go(k, focus) {
    if (!NAME[k]) k = 'btn';
    if (run) stop(true);
    cur = k;
    each('[role=tab]', function (b) { var on = b.dataset.k === k; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; if (on && focus === 1) b.focus({ preventScroll: true }); if (on && b.parentNode.scrollWidth > b.parentNode.clientWidth) b.parentNode.scrollLeft = b.offsetLeft - b.parentNode.offsetLeft - 20; });
    each('[role=tabpanel]', function (p) { p.hidden = p.id !== 'p-' + k; });
    lock.classList.toggle('low', k === 'dpi'); $('mmHand').hidden = !HAND[k]; $('mmMove').hidden = !!HAND[k];
    if (HAND[k]) { reset(k); scope.wake(); } else ready(k);
    if (focus !== 0 && history.replaceState) history.replaceState(null, '', '#' + k);
  }
  function next(k) { var i = ORDER.indexOf(k), n, j; for (j = 1; j <= 6; j++) { n = ORDER[(i + j) % 6]; if (n !== k && (!me().r[n] || me().r[n].s === 'part')) return n; } return ''; }
  function nextBtn(b, k) { var n = next(k); b.hidden = false; b.textContent = n ? '次へ: ' + NAME[n] + ' →' : '診断書を見る →'; b.onclick = function () { if (n) { go(n); $('bench').scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); } else { $('card').scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); } }; }
  each('[role=tab]', function (b) { b.onclick = function () { go(b.dataset.k); }; });
  document.querySelector('.mm-tabs').addEventListener('keydown', function (e) {
    var d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault();
    var L = ORDER.concat('cps'); go(L[(L.indexOf(cur) + d + 7) % 7], 1);
  });
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-go]'); if (b && $('bench').classList.contains('fold') && b.closest('.mm-sym')) { var fx = $('fix-' + FIX[b.dataset.go]); fx.open = true; fx.scrollIntoView({ block: 'start' }); return; } if (b) { if ($('bench').classList.contains('fold')) unfold(); go(b.dataset.go); if (!b.closest('.mm-sym')) $('bench').scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); } });
  function marks() {
    var n = 0;
    each('[role=tab]', function (b) { var r = me().r[b.dataset.k], e = b.querySelector('em'); if (b.dataset.k === 'cps') { e.className = ''; e.textContent = r ? nf(r.d.v, 1) : ''; return; } if (r && r.s !== 'part') n++; e.className = r && r.s !== 'part' ? r.s : ''; e.textContent = r ? (r.s === 'part' ? '途中' : ST[r.s]) : ''; });
    $('mmDone').textContent = n;
  }

  /* ---------- マウスの絵 ---------- */
  (function () { var s = ''; for (var i = 0; i < 6; i++) s += '<line x1="124" x2="136" y1="0" y2="0"/>'; $('mmGr').innerHTML = s; var a = ''; [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(function (d) { var x = 130 + d[0] * 124, y = 262 + d[1] * 0; if (d[1]) { x = 130; y = d[1] < 0 ? 246 : 384; } a += '<path d="' + (d[0] ? 'M' + (x - d[0] * 8) + ' ' + (y - 14) + 'l' + d[0] * 14 + ' 14l' + -d[0] * 14 + ' 14' : 'M' + (x - 14) + ' ' + (y - d[1] * 6) + 'l14 ' + d[1] * 14 + 'l14 ' + -d[1] * 14) + '"/>'; }); $('mmArr').innerHTML = a; })();
  var roll = 0, arrT = 0, arrs = $('mmArr').children;
  function wheelArt() { each('line', function (l, i) { var y = 106 + ((i * 9 + roll * 4.5) % 54 + 54) % 54; l.setAttribute('y1', y); l.setAttribute('y2', y); l.style.opacity = Math.max(0, 1 - Math.abs(y - 133) / 28); }, $('mmGr')); }
  wheelArt();
  function part(b, on) { var el = $('mB' + b); if (el) el.classList.toggle('on', on); }
  function pulse() { var c = $('mmCable'); if (calm) return; c.classList.remove('go'); void c.getBoundingClientRect(); c.classList.add('go'); }
  var flT; function flash(s) { var f = $('mmFlash'); f.textContent = s; f.classList.add('on'); clearTimeout(flT); flT = setTimeout(function () { f.classList.remove('on'); }, 900); }

  /* ---------- 信号の図(下の帯) ---------- */
  var scope = (function () {
    var cv = $('mmScope'), x = cv.getContext('2d'), log = [], raf = 0, last = 0, frozen = null, SPAN = 4000;
    function add(o) { log.push(o); if (log.length > 400) log.splice(0, 100); frozen = null; last = performance.now(); wake(); }
    function wake() { if (!raf) raf = requestAnimationFrame(draw); }
    function lanes() { return cur === 'wheel' ? ['手前へ', '奥へ'] : cur === 'btn' ? ['左', '右', '中', '戻る', '進む'] : cur === 'hold' ? [O.hold ? '右' : '左'] : ['左']; }
    function laneOf(b) { return cur === 'btn' ? BO.indexOf(b) : cur === 'hold' ? (b === O.hold ? 0 : -1) : b === 0 ? 0 : -1; }
    function draw() {
      raf = 0; var w = cv.clientWidth, h = cv.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!w) return;
      if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
      x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h);
      var now = performance.now(), idle = now - last > 1500, end = last ? (idle ? last + 300 : now) : now, L = lanes(), top = 10, lh = (h - top - 24) / L.length, x0 = 64, x1 = w - 16, X = function (t) { return x1 - (end - t) / SPAN * (x1 - x0); }, i;
      x.font = '700 11px "Hiragino Sans","Yu Gothic UI",Meiryo,"Noto Sans CJK JP",sans-serif'; x.textBaseline = 'middle';
      x.fillStyle = 'rgba(255,255,255,.62)'; x.strokeStyle = 'rgba(255,255,255,.1)'; x.lineWidth = 1;
      L.forEach(function (n, k) { var y = top + lh * (k + .5); x.textAlign = 'left'; x.fillText(n, 16, y); x.beginPath(); x.moveTo(x0, Math.round(y) + .5); x.lineTo(x1, Math.round(y) + .5); x.stroke(); });
      x.textAlign = 'center'; for (i = 0; i <= 4; i++) { var gx = x1 - i / 4 * (x1 - x0); x.fillText(i ? '−' + i + ' 秒' : 'いま', i ? gx : gx - 8, h - 10); }
      var bar = Math.min(16, lh * .74), open = {}, up = {};
      log.forEach(function (e) {
        if (e.w != null) { if (cur !== 'wheel' || e.t < end - SPAN) return; var yy = top + lh * ((e.w > 0 ? 0 : 1) + .5), px = X(e.t); x.fillStyle = e.bad ? '#FF5A1F' : '#fff'; x.fillRect(px - 1.5, yy - bar / 2, e.bad ? 5 : 3, bar); return; }
        if (e.d) { open[e.b] = e.t; if (up[e.b] != null && e.t - up[e.b] < C.TH.near) seg(e.b, up[e.b], e.t, 1); } else { if (open[e.b] != null) seg(e.b, open[e.b], e.t); open[e.b] = null; up[e.b] = e.t; }
      });
      Object.keys(open).forEach(function (b) { if (open[b] != null) seg(+b, open[b], end); });
      function seg(b, a, z, gap) {
        var k = laneOf(b); if (k < 0 || z < end - SPAN) return; var y = top + lh * (k + .5), p = Math.max(x0, X(a)), q = Math.max(p + 2, X(z));
        if (gap) { x.fillStyle = '#FF5A1F'; x.fillRect(p - 2, y - bar / 2 - 2, Math.max(4, q - p + 4), bar + 4); x.textAlign = 'left'; x.font = '800 12px Archivo,sans-serif'; x.fillText(nf(z - a, z - a < 10 ? 1 : 0) + ' ms', q + 8, y); x.font = '700 11px "Hiragino Sans","Yu Gothic UI",Meiryo,"Noto Sans CJK JP",sans-serif'; return; }
        x.fillStyle = 'rgba(255,255,255,.86)'; x.fillRect(p, y - bar / 2, q - p, bar);
      }
      if (last && !idle && !document.hidden) wake();
    }
    addEventListener('resize', wake); document.addEventListener('visibilitychange', wake);
    return { add: add, wake: wake, clear: function () { log = []; last = 0; wake(); } };
  })();

  /* ---------- 1〜3 と連打 ---------- */
  var zone = $('mmZone'), log = [], H = null, W = null, S = null;
  function reset(k) {
    $('mmNx').hidden = true; scope.clear(); each('.b', function (b) { b.classList.remove('done', 'on'); }, zone); BO.forEach(function (b) { $('mN' + b).textContent = ''; });
    if (k === 'btn') { log = []; bars(C.clicks(log)); say($('bV'), '最初のクリックを待っています'); $('bN').textContent = ''; }
    if (k === 'hold') { H = { sec: 0, best: 0, drops: 0, gaps: [], on: false, t0: 0, up: 0, tm: 0, end: false }; each('#hB button', function (b) { b.setAttribute('aria-pressed', +b.dataset.v === O.hold); }); holdUI(); say($('hV'), '押したまま動かすと、測りはじめます'); $('hN').textContent = ''; }
    if (k === 'wheel') { W = { st: 0, dir: 0, a: [], b: [], last: 0, frac: 0, tilt: [0, 0], fine: false }; wheelUI(); say($('wV'), '手前へ回してください'); $('wN').textContent = ''; }
    if (k === 'cps') { clearTimeout(S && S.tm); S = { t: [], on: false, lock: 0 }; each('#sB button', function (b) { b.setAttribute('aria-pressed', +b.dataset.v === O.cps); }); $('sV').textContent = '0.0'; $('sP').style.width = 0; say($('sT'), '最初のクリックで始まります'); cpsBest(); }
  }
  $('mmRe').onclick = function () { reset(cur); };
  ['contextmenu', 'auxclick', 'dblclick', 'dragstart', 'selectstart'].forEach(function (n) { zone.addEventListener(n, function (e) { e.preventDefault(); }); });
  /* pointerdown は、ほかのボタンを押している間は届かない。mousedown なら 1 つずつ届く */
  zone.addEventListener('mousedown', function (e) {
    e.preventDefault(); if (e.sourceCapabilities && e.sourceCapabilities.firesTouchEvents) return;
    held[e.button] = 1; part(e.button, true); pulse(); scope.add({ b: e.button, d: 1, t: e.timeStamp });
    if (cur === 'btn') { log.push({ b: e.button, d: 1, t: e.timeStamp }); btnUI(e.button); }
    if (cur === 'hold' && e.button === O.hold) holdDown(e.timeStamp);
    if (cur === 'wheel') $('wN').textContent = 'いまはホイールの検査です。押すほうは「1 ボタン」で調べられます。';
    if (cur === 'cps' && e.button === 0) cpsHit(e.timeStamp);
  });
  var held = {};
  /* 離すのは、枠の外でも受け取る */
  addEventListener('mouseup', function (e) {
    if (!held[e.button]) return; held[e.button] = 0; e.preventDefault(); part(e.button, false); if (!HAND[cur]) return;
    scope.add({ b: e.button, d: 0, t: e.timeStamp });
    if (cur === 'btn') { log.push({ b: e.button, d: 0, t: e.timeStamp }); btnSave(); }
    if (cur === 'hold' && e.button === O.hold) holdUp(e.timeStamp);
  });
  /* 右ボタンを押したまま枠の外へ出て離したときも、メニューを出さない */
  var rT = 0; addEventListener('mouseup', function (e) { if (e.button === 2 && zoneR) { rT = performance.now(); zoneR = false; } }, true); var zoneR = false; zone.addEventListener('mousedown', function (e) { if (e.button === 2) zoneR = true; });
  addEventListener('contextmenu', function (e) { if (zoneR || performance.now() - rT < 300) e.preventDefault(); });
  addEventListener('blur', function () { Object.keys(held).forEach(function (b) { if (held[b]) { held[b] = 0; part(+b, false); } }); if (H && H.on) { H.on = false; clearInterval(H.tm); H.sec = 0; holdUI(); say($('hV'), 'ウィンドウが切り替わったため、止めました。もう一度押してください'); } });
  var px = null, arT;
  zone.addEventListener('mousemove', function (e) {
    var dx = e.movementX, dy = e.movementY; if (Math.abs(dx) + Math.abs(dy) < 3) return; var i = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
    for (var k = 0; k < 4; k++) arrs[k].classList.toggle('on', k === i); clearTimeout(arT); arT = setTimeout(function () { for (var k = 0; k < 4; k++) arrs[k].classList.remove('on'); }, 90);
  });

  function bars(s) {
    $('bX').innerHTML = [1, 3, 4].map(function (b) { var p = s.per[b]; return '<li class="' + (p ? p.dup ? 'bad' : 'ok' : '') + '">' + BN[b] + '<b>' + (p ? p.dup ? '二重 ' + p.dup : '反応あり' : '—') + '</b></li>'; }).join('');
    $('bB').innerHTML = [0, 2].map(function (b) { var p = s.per[b] || { n: 0, dup: 0 }, need = 20; return '<li><span>' + BN[b] + '</span><div class="mm-pg' + (p.dup ? ' bad' : p.n >= need ? ' ok' : '') + '"><i style="width:' + Math.min(100, p.n / need * 100) + '%"></i></div>' + (p.dup ? '<small class="bad">二重 <b>' + p.dup + '</b>/ ' + p.n + '</small>' : '<small><b>' + p.n + '</b>/ 20 回</small>') + '</li>'; }).join('');
  }
  function btnUI(b) {
    var s = C.clicks(log), v = J.btn(s), h = s.hits[s.hits.length - 1], L = (s.per[0] || {}).n || 0, R = (s.per[2] || {}).n || 0; bars(s);
    BO.forEach(function (k) { var p = s.per[k]; $('mN' + k).textContent = p ? p.n : ''; $('mB' + k).classList.toggle('done', !!p && !p.dup && p.n >= (k === 0 || k === 2 ? 20 : 1)); });
    if (h && h.t === log[log.length - 1].t) flash(BN[b] + ': ' + nf(h.g, h.g < 10 ? 1 : 0) + ' ms で二重'); 
    if (v === 'bad') say($('bV'), '二重クリックの疑い: ' + s.dup + ' 回', 'bad');
    else if (v === 'warn') say($('bV'), s.near ? '短い間隔が ' + s.near + ' 回。わざと速く押しましたか?' : 'ごく短い押しが ' + s.tiny + ' 回ありました', 'warn');
    else if (v === 'ok') say($('bV'), '二重クリックなし。良好です', 'ok');
    else say($('bV'), L < 20 ? '左ボタン、あと ' + (20 - L) + ' 回' : '右ボタン、あと ' + (20 - R) + ' 回');
    var n = $('bN');
    if (v === 'bad') { var w = s.hits.filter(function (q) { return q.k === 'dup'; }); n.innerHTML = '離してから ' + w.slice(-4).map(function (q) { return nf(q.g, q.g < 10 ? 1 : 0) + ' ms'; }).join('・') + ' で、また押された信号が届きました。指では出せない短さです。<a href="#fix-click">直しかた</a>'; }
    else if (v === 'warn') n.textContent = 'ゆっくり押しても出るなら、二重クリックの始まりかもしれません。「やり直す」で、間をあけて押し直してください。';
    else if (v === 'ok') n.textContent = L >= 100 ? '左 ' + L + ' 回で一度もなし。50 回に 1 回の症状でも、' + nf(C.catchP(.02, L) * 100) + '% は見つかる回数です。' : 'たまにしか起きない症状なら、このまま左を 100 回ほど続けてください。50 回に 1 回の症状は、いまの回数では ' + nf(C.catchP(.02, L) * 100) + '% しか見つかりません。';
    else n.textContent = s.n ? '下の帯に、押していた時間が 1 回ずつ出ます。' : '';
    if (v !== 'part') nextBtn($('mmNx'), 'btn');
  }
  var bT; function btnSave() { clearTimeout(bT); var k = db.cur; bT = setTimeout(function () { if (k !== db.cur || !log.length) return; var s = C.clicks(log), v = J.btn(s), n = function (b) { return (s.per[b] || {}).n || 0; }, ex = [1, 3, 4].filter(n).map(function (b) { return BN[b]; });
    put('btn', v, (v === 'bad' ? '二重クリック ' + s.dup + ' 回' : v === 'warn' ? (s.near ? '短い間隔 ' + s.near + ' 回' : '短すぎる押し ' + s.tiny + ' 回') : v === 'ok' ? '二重クリックなし' : '途中まで') + '(左 ' + n(0) + ' 回・右 ' + n(2) + ' 回)', { dup: s.dup, L: n(0), R: n(2), g: s.hits.slice(-5).map(function (q) { return [q.b, Math.round(q.g * 10) / 10]; }), ex: ex }); }, 250); }

  /* 長押し */
  each('#hB button', function (b) { b.onclick = function () { O.hold = +b.dataset.v; save(); reset('hold'); }; });
  function holdUI() { $('hS').textContent = nf(Math.min(10, H.sec), 1); $('hP').style.width = Math.min(100, H.sec * 10) + '%'; $('hP').parentNode.className = 'mm-pg' + (H.drops ? ' bad' : H.sec >= 10 ? ' ok' : ''); }
  function holdDown(t) {
    if (H.end) reset('hold');
    if (H.up && t - H.up < C.TH.drop) { H.drops++; H.gaps.push(t - H.up); flash(nf(t - H.up, t - H.up < 10 ? 1 : 0) + ' ms 離れました'); }   // すぐ押し直された = 途切れ
    else { H.t0 = t; H.drops = 0; H.gaps = []; }
    clearTimeout(H.wait); H.on = true; clearInterval(H.tm); H.off = performance.now() - t;
    H.tm = setInterval(function () { H.sec = (performance.now() - H.t0) / 1000; holdUI(); if (H.sec >= 10) holdEnd(); }, 50);
    say($('hV'), H.drops ? '途切れました: ' + H.drops + ' 回' : 'そのまま押し続けて、動かしてください', H.drops ? 'bad' : '');
  }
  function holdUp(t) {
    if (!H.on) return; H.on = false; H.up = t; clearInterval(H.tm);
    H.wait = setTimeout(function () { if (H.end) return; if (H.drops) return holdEnd(); H.sec = 0; H.up = 0; holdUI(); say($('hV'), '10 秒になる前に離れました。もう一度、押したまま動かしてください', 'warn'); $('hN').textContent = '自分では離していないのに出たなら、症状が出ています。もう一度試して、続くか見てください。'; H.early = (H.early || 0) + 1; }, C.TH.drop + 20);
  }
  function holdEnd() {
    clearInterval(H.tm); H.on = false; H.end = true; holdUI(); var v = J.hold(H), b = BN[O.hold], o = me().r.hold;
    if (v === 'bad') { say($('hV'), '押している間に ' + H.drops + ' 回離れました', 'bad'); $('hN').innerHTML = '離れていた時間は ' + H.gaps.slice(0, 4).map(function (g) { return nf(g, g < 10 ? 1 : 0) + ' ms'; }).join('・') + '。ドラッグや撃ちっぱなしが切れる原因です。<a href="#fix-click">直しかた</a>'; }
    else { say($('hV'), '10 秒間、一度も離れませんでした。良好です', 'ok'); $('hN').textContent = O.hold ? '左ボタンもまだなら、上で切り替えて調べられます。' : '右ボタンも、上で切り替えて調べられます。'; }
    var d = Object.assign({}, o && o.d && o.d.by ? o.d.by : {}); d[O.hold] = v === 'bad' ? H.drops : 0;
    var bad = Object.keys(d).some(function (k) { return d[k]; });
    put('hold', bad ? 'bad' : 'ok', Object.keys(d).map(function (k) { return BN[k] + ' ' + (d[k] ? d[k] + ' 回切れた' : '10 秒切れなし'); }).join('・'), { by: d }); nextBtn($('mmNx'), 'hold');
  }

  /* ホイール */
  zone.addEventListener('wheel', function (e) {
    if (cur !== 'wheel') { if (cur === 'btn') { roll += e.deltaY > 0 ? 1 : -1; wheelArt(); } return; }
    if (e.ctrlKey) return; if (W.st > 3 && e.timeStamp - W.last > 1200) return;   // 終わって少したったら、ふつうのスクロールに戻す
    e.preventDefault(); if (W.st > 3) { W.last = e.timeStamp; return; }
    if (e.deltaX && !e.deltaY && !e.shiftKey) { W.tilt[e.deltaX > 0 ? 1 : 0]++; flash('横スクロール: ' + (e.deltaX > 0 ? '右' : '左')); $('wN').textContent = '横に倒す(または横スクロールの)信号も届いています。'; return; }
    /* 目盛りの数: wheelDeltaY は 1 目盛り = 120。ない場合は行・px から見積もる */
    var v = e.wheelDeltaY ? -e.wheelDeltaY / 120 : e.deltaMode === 1 ? e.deltaY / 3 : e.deltaMode === 2 ? e.deltaY : e.deltaY / 100; if (!v) return;
    if (Math.abs(v) < .9) { W.fine = true; } if (e.wheelDeltaY && Math.abs(Math.abs(v) - Math.round(Math.abs(v))) < .26 && Math.abs(v) > .7) v = Math.sign(v) * Math.round(Math.abs(v));
    tick(v, e.timeStamp);
  }, { passive: false });
  function tick(v, t) {
    var s = Math.sign(v), bad = false; roll += v; wheelArt(); pulse(); $('mB1').classList.add('on'); clearTimeout(W.of); W.of = setTimeout(function () { $('mB1').classList.remove('on'); }, 70);
    if (W.st === 0) { W.a.push({ v: v, t: t }); if (W.a.length >= 3 || Math.abs(v) >= 3) { var m = W.a.reduce(function (q, k) { return q + k.v; }, 0); W.dir = Math.sign(m) || 1; W.st = 1; } }
    else if (W.st === 1) { W.a.push({ v: v, t: t }); bad = s !== W.dir; if (!bad && C.wheel(W.a, W.dir).good >= 20) W.st = 2; }
    else if (W.st === 2) { if (t - W.last > 450 && s !== W.dir) { W.st = 3; W.b.push({ v: v, t: t }); } else { W.a.push({ v: v, t: t }); bad = s !== W.dir; } }
    else { W.b.push({ v: v, t: t }); bad = s === W.dir; if (C.wheel(W.b, -W.dir).good >= 20) W.st = 4; }
    W.last = t; scope.add({ w: W.dir ? s * W.dir : s, t: t, bad: bad }); if (bad) flash('逆向きの信号'); wheelUI();
    var a = C.wheel(W.a, W.dir || 1), b = C.wheel(W.b, -(W.dir || 1)), n = a.times + b.times;
    if (W.st < 4) say($('wV'), n ? '逆向きの信号: ' + n + ' 回' : W.st < 2 ? 'そのまま手前へ' : W.st === 2 ? '一度止めて、次は奥へ回してください' : 'そのまま奥へ', n ? 'warn' : '');
    if (W.st === 4) {
      var r = J.wheel(a, b); clearTimeout(W.sv);
      if (r === 'ok') { say($('wV'), '逆向きの信号なし。良好です', 'ok'); $('wN').textContent = W.fine ? '1 目盛りより細かい信号が届いています。高精度スクロールか、タッチパッドです。' : '往復 40 目盛りで、向きの乱れはありませんでした。'; }
      else { say($('wV'), '逆向きの信号が ' + n + ' 回混ざりました', r); $('wN').innerHTML = (n === 1 ? '指が戻って 1 目盛り動くこともあります。もう一度回して、また出るか見てください。' : '回した向きと反対の信号です。画面が逆に飛ぶ、武器が戻る原因になります。') + '<a href="#fix-wheel">直しかた</a>'; }
      put('wheel', r, r === 'ok' ? '逆向きの信号なし(往復 40 目盛り)' : '逆向きの信号 ' + n + ' 回(往復 40 目盛り)', { n: n, tilt: W.tilt }); nextBtn($('mmNx'), 'wheel'); W.st = 5;
    }
  }
  function wheelUI() { var a = W.dir ? C.wheel(W.a, W.dir) : { good: W.a.length, times: 0 }, b = C.wheel(W.b, -(W.dir || 1)), L = $('wB').children; $('wA').textContent = Math.min(20, Math.floor(a.good)); $('wC').textContent = Math.min(20, Math.floor(b.good)); $('wPA').style.width = Math.min(100, a.good * 5) + '%'; $('wPC').style.width = Math.min(100, b.good * 5) + '%'; $('wPA').parentNode.className = 'mm-pg' + (a.times ? ' bad' : a.good >= 20 ? ' ok' : ''); $('wPC').parentNode.className = 'mm-pg' + (b.times ? ' bad' : b.good >= 20 ? ' ok' : ''); L[0].className = W.st < 2 || W.st > 3 ? 'on' : ''; L[1].className = W.st >= 2 ? 'on' : ''; }

  /* 連打 */
  each('#sB button', function (b) { b.onclick = function () { O.cps = +b.dataset.v; save(); reset('cps'); }; });
  function cpsBest() { var r = me().r.cps, b = r && r.d.best && r.d.best[O.cps]; $('sN').textContent = b ? O.cps + ' 秒の自己ベスト: ' + nf(b, 1) + ' 回/秒' : ''; }
  function cpsHit(t) {
    if (t < S.lock) return;
    if (!S.on) { S.t = []; S.on = true; $('mmNx').hidden = true; var t0 = t; (function f() { if (!S.on) return; var p = (performance.now() - t0) / 1000 / O.cps; $('sP').style.width = Math.min(100, p * 100) + '%'; if (p >= 1) return cpsEnd(); S.tm = setTimeout(f, 40); })(); }
    S.t.push(t); var el = Math.max(.3, (t - S.t[0]) / 1000); $('sV').textContent = nf(S.t.length > 2 ? (S.t.length - 1) / el : 0, 1); say($('sT'), S.t.length + ' 回');
  }
  function cpsEnd() {
    S.on = false; S.lock = performance.now() + 900; var v = C.cps(S.t, O.cps), n = Math.round(v * O.cps), r = me().r.cps, best = Object.assign({}, r && r.d.best), old = best[O.cps] || 0; best[O.cps] = Math.max(old, v); $('sV').textContent = nf(v, 1);
    say($('sT'), O.cps + ' 秒で ' + n + ' 回' + (old && v > old ? '。自己ベスト更新' : ''), 'ok'); put('cps', 'ok', nf(v, 1) + ' 回/秒(' + O.cps + ' 秒)', { v: v, best: best }); cpsBest();
    var s = C.clicks(S.t.map(function (t) { return { b: 0, d: 1, t: t }; })); if (S.t.some(function (t, i) { return i && t - S.t[i - 1] < 40; })) $('sN').textContent = '40 ms 未満の間隔が混ざっています。二重クリックで回数が増えているかもしれません。「1 ボタン」で確かめてください。';
  }

  /* ---------- 4〜6: 動かして測る ---------- */
  var lock = $('mmLock'), cv = $('mmCv'), g = cv.getContext('2d'), run = null, ov = { k: $('ovK'), v: $('ovV'), h: $('ovH'), go: $('ovGo') }, dpiRuns = [], sess = {};
  function over(k, v, h, b) { ov.k.innerHTML = k || ''; ov.v.innerHTML = v || ''; ov.h.innerHTML = h || ''; ov.go.hidden = !b; if (b) ov.go.textContent = b; }
  function ready(k) {
    $('mmOut').hidden = true; $('mmAct2').hidden = true; lock.hidden = false; paint(null);
    each('.dpiIn', function (i) { i.value = O.dpi || ''; }); $('pSet').value = String(O.set); need(); cmUI();
    if (k === 'dpi') { over('', '', '長さの端にマウスを合わせてから押してください', '測る'); if (dpiRuns.length) dpiOut(); }
    else over('', '', k === 'poll' ? 'カーソルを消して、マウスの報告を 1 件ずつ数えます' : '「測る」を押したら、すぐに手を離してください', '測る');
  }
  function need() { var h = O.set || 1000, d = O.dpi || 800, v = C.needSpeed(h, d); $('pNeed').innerHTML = (O.set ? '' : '1000 Hz なら、') + hf(d) + ' DPI で<b>秒速 ' + nf(Math.max(1, Math.ceil(v))) + ' cm 以上</b>の動きが必要です' + (v > 40 ? '。速すぎるので、測るときだけ DPI を上げるのがおすすめです' : ''); }
  $('pSet').onchange = function () { O.set = +this.value; save(); need(); };
  each('.dpiIn', function (i) { i.oninput = function () { O.dpi = num(i.value); save(); need(); if (cur === 'dpi' && dpiRuns.length) dpiOut(); }; });
  function cmUI() { var hit = false; each('#dC button', function (b) { var on = +b.dataset.v === O.cm; hit = hit || on; b.setAttribute('aria-pressed', on); }); $('dCm').value = hit ? '' : O.cm; }
  each('#dC button', function (b) { b.onclick = function () { O.cm = +b.dataset.v; save(); cmUI(); if (dpiRuns.length) { dpiRuns = []; ready('dpi'); } }; });
  $('dCm').oninput = function () { var v = num(this.value); if (v) { O.cm = v; save(); each('#dC button', function (b) { b.setAttribute('aria-pressed', false); }); if (dpiRuns.length) { dpiRuns = []; $('mmOut').hidden = true; } } };

  /* カーソルを消す(ポインターロック)。加速なし → 加速あり → 消さない、の順に試す */
  function grab() { return grab1().then(function (m) { if (m !== 'free' || !lock.requestPointerLock || !run) return m;   // Esc で抜けた直後は、Chrome が 1 秒あまり断る。少し待って、もう一度だけ頼む
    return new Promise(function (k) { setTimeout(function () { run ? grab1().then(k) : k('free'); }, 1500); }); }); }
  function grab1() {
    function plain() { try { var q = lock.requestPointerLock(); return q && q.then ? q.then(function () { return 'os'; }, function () { return 'free'; }) : Promise.resolve(lock.requestPointerLock ? 'os' : 'free'); } catch (e) { return Promise.resolve('free'); } }
    if (!lock.requestPointerLock) return Promise.resolve('free'); var p;
    try { p = lock.requestPointerLock({ unadjustedMovement: true }); } catch (e) { return plain(); }
    return p && p.then ? p.then(function () { return 'raw'; }, function (e) { return e && e.name === 'NotSupportedError' ? plain() : 'free'; }) : Promise.resolve('os');   // 約束を返さない古いブラウザは、加速を外せたか分からない
  }
  ov.go.onclick = function (e) { e.preventDefault(); start(); };
  $('mmRe2').onclick = function () { start(); };
  function start() {
    if (run) return; var k = cur; run = { k: k, ev: [], mode: '', st: 'wait' }; $('mmOut').hidden = true; $('mmAct2').hidden = true; lock.hidden = false; lock.classList.add('run'); over('準備しています', '', ''); lock.focus({ preventScroll: true });
    var r = lock.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight) lock.scrollIntoView({ block: 'center' });
    grab().then(function (m) {
      if (!run) { try { document.exitPointerLock(); } catch (e) {} return; } run.mode = m; run.ev = []; run.t0 = performance.now();
      if (k === 'poll') { run.st = 'go'; over('', '', '<b>大きな円を、速めに描き続けてください</b>'); }
      if (k === 'sens') { run.st = 'count'; run.till = run.t0 + 2500; over('マウスから手を離してください', '3', ''); }
      if (k === 'dpi') { run.st = 'go'; run.x = run.y = 0; over(O.cm + ' cm 動かして、スペースキーで止める', '0<small>カウント</small>', ''); }
      loop();
    });
  }
  /* 報告の受け取り。pointermove は 1 コマに 1 回だが、その間の報告は getCoalescedEvents に 1 件ずつ、届いた時刻つきで残っている。
   * pointerrawupdate は使わない: カーソルを消している間の Chrome では、届き先が pointermove と違う道を通るため */
  function take(e) {
    if (!run || (e.pointerType && e.pointerType !== 'mouse')) return; if (run.k === 'dpi') return;
    var L = e.getCoalescedEvents ? e.getCoalescedEvents() : []; if (!L.length) L = [e];
    for (var i = 0; i < L.length; i++) { var q = L[i], dx = q.movementX, dy = q.movementY; if (!dx && !dy) continue; run.ev.push({ t: q.timeStamp, dx: dx, dy: dy, m: Math.sqrt(dx * dx + dy * dy) }); }
  }
  document.addEventListener('pointermove', take);
  /* DPI は、合計だけが要る。まとめて届いても合計は変わらない mousemove を使う */
  document.addEventListener('mousemove', function (e) { if (run && run.k === 'dpi' && run.st === 'go') { var z = run.mode === 'raw' ? 1 : devicePixelRatio || 1; run.x += e.movementX * z; run.y += e.movementY * z; } });
  document.addEventListener('mousedown', function (e) { if (!run || run.st === 'wait') return; if (run.k === 'dpi') { e.preventDefault(); if (performance.now() - run.t0 > 350) stop(); } }, true);
  document.addEventListener('keydown', function (e) { if (!run) return; if (e.key === 'Escape') { stop(true); return; } if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (run.k === 'dpi' && performance.now() - (run.t0 || 1e9) > 350) stop(); } }, true);
  document.addEventListener('pointerlockchange', function () { if (run && run.mode && run.mode !== 'free' && !document.pointerLockElement) stop(true); });
  document.addEventListener('visibilitychange', function () { if (document.hidden && run) stop(true); });
  function loop() {
    if (!run) return; var now = performance.now(), E = run.ev;
    if (run.k === 'poll') {
      var c = E.slice(-2500), n = 0, t = now - 250; for (var i = E.length - 1; i >= 0 && E[i].t > t; i--) n++;
      ov.v.innerHTML = hf(n * 4) + '<small>Hz</small>'; paint(c, now);
      var mv = moving(E), left = Math.max(0, 5 - mv / 1000); ov.k.textContent = '残り ' + nf(left, 1) + ' 秒';
      if (left <= 0 || now - run.t0 > 16000) return stop();
      if (now - run.t0 > 2500 && !E.length) ov.h.innerHTML = '<b>まだ動きが届いていません。</b>マウスを動かしてください';
    } else if (run.k === 'sens') {
      if (run.st === 'count') { ov.v.textContent = Math.max(1, Math.ceil((run.till - now) / 850)); if (now >= run.till) { run.st = 'still'; run.ev = []; run.s0 = now; over('そのまま、触らないで', '10', ''); } }
      else if (run.st === 'still') { ov.v.textContent = Math.max(0, Math.ceil(10 - (now - run.s0) / 1000)); ov.h.textContent = E.length ? '動きが届いています: ' + E.length + ' 件' : ''; if (E.length > 60) ov.h.textContent = '動きが続いています。触っていませんか?'; if (now - run.s0 >= 10000) { run.still = C.still(E); run.ev = []; run.st = 'draw'; run.s1 = now; over('静止は終わりです', '', '<b>次は、大きな円を速めに描いてください</b>'); } }
      else { paint(E, now, true); var m2 = moving(E); ov.k.textContent = '残り ' + nf(Math.max(0, 5 - m2 / 1000), 1) + ' 秒'; if (m2 >= 5000 || now - run.s1 > 15000) return stop(); }
    } else { var d = Math.sqrt(run.x * run.x + run.y * run.y); ov.v.innerHTML = nf(d) + '<small>カウント</small>'; ruler(d); }
    run.raf = requestAnimationFrame(loop);
  }
  function moving(E) { var s = run && run.mvI ? run.mv : 0, i = run && run.mvI || 1; for (; i < E.length; i++) { var d = E[i].t - E[i - 1].t; if (d < 60) s += d; } if (run) { run.mv = s; run.mvI = Math.max(1, E.length); } return s; }
  function stop(cancel) {
    if (!run) return; var r = run; run = null; cancelAnimationFrame(r.raf); lock.classList.remove('run'); try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) {}
    if (cancel) { over('', '', '途中でやめました', 'もう一度測る'); paint(null); return; }
    ({ poll: pollEnd, sens: sensEnd, dpi: dpiEnd })[r.k](r);
  }

  /* 動きの軌跡。1 つの点 = 1 件の報告 */
  function fit() { var w = cv.clientWidth, h = cv.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); } g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); return { w: w, h: h }; }
  var view = { s: .5 };
  function paint(E, now) {
    var z = fit(), w = z.w, h = z.h; if (!w) return;
    g.strokeStyle = 'rgba(255,255,255,.055)'; g.lineWidth = 1; g.beginPath(); for (var a = (w / 2) % 44; a < w; a += 44) { g.moveTo(Math.round(a) + .5, 0); g.lineTo(Math.round(a) + .5, h); } for (a = (h / 2) % 44; a < h; a += 44) { g.moveTo(0, Math.round(a) + .5); g.lineTo(w, Math.round(a) + .5); } g.stroke();
    if (!E) { demo(w, h); return; } if (E.length < 2) return;
    var i0 = E.length - 1; while (i0 > 0 && E[i0].t > now - 900) i0--; var P = [], x = 0, y = 0, mnx = 0, mxx = 0, mny = 0, mxy = 0; for (var i = i0; i < E.length; i++) { x += E[i].dx; y += E[i].dy; P.push([x, y, E[i].t]); mnx = Math.min(mnx, x); mxx = Math.max(mxx, x); mny = Math.min(mny, y); mxy = Math.max(mxy, y); }
    var wide = w > 620, top = wide ? 20 : 128, x00 = wide ? w * .42 : 20, s = Math.min((w - x00 - 40) / Math.max(60, mxx - mnx), (h - top - 24) / Math.max(60, mxy - mny), 1.6); view.s += (s - view.s) * .16; s = Math.min(view.s, s * 1.15); var ox = (x00 + w - 20) / 2 - (mnx + mxx) / 2 * s, oy = top + (h - top - 20) / 2 - (mny + mxy) / 2 * s;
    var step = Math.max(1, Math.floor(P.length / 900)); g.lineWidth = 1.4; g.strokeStyle = 'rgba(255,90,31,.35)'; g.beginPath(); P.forEach(function (p, k) { if (k % step) return; g[k ? 'lineTo' : 'moveTo'](ox + p[0] * s, oy + p[1] * s); }); g.stroke();
    for (i = 0; i < P.length; i += step) { var f = 1 - (now - P[i][2]) / 900; g.fillStyle = 'rgba(255,255,255,' + Math.max(.08, f).toFixed(2) + ')'; g.fillRect(ox + P[i][0] * s - 1.2, oy + P[i][1] * s - 1.2, 2.4, 2.4); }
    var q = P[P.length - 1]; g.fillStyle = '#FF5A1F'; g.beginPath(); g.arc(ox + q[0] * s, oy + q[1] * s, 5, 0, 7); g.fill();
  }
  function demo(w, h) { /* はじめる前の絵 */
    if (cur === 'dpi') { ruler(-1); return; }
    var n = 150, cx = w / 2, cy = h / 2, R = Math.min(h * .43, 168), k; for (k = 0; k < n; k++) { var a = k / n * Math.PI * 2 - 1.2, r = R * (1 + .05 * Math.sin(a * 2)); g.fillStyle = k > n - 8 ? '#FF5A1F' : 'rgba(255,255,255,' + (.06 + .34 * k / n).toFixed(2) + ')'; g.beginPath(); g.arc(cx + Math.cos(a) * r * 1.75, cy + Math.sin(a) * r, k === n - 1 ? 5 : 1.7, 0, 7); g.fill(); }
  }
  function ruler(cnt) { /* 定規: 入れた DPI のとおりなら、いまどこか */
    var z = fit(), w = z.w, h = z.h, x0 = 40, x1 = w - 40, y = h - 74, i, L = O.cm, X = function (c) { return x0 + c / (L * 1.06) * (x1 - x0); };
    g.fillStyle = '#1B1D25'; g.fillRect(x0 - 14, y, x1 - x0 + 28, 48); g.fillStyle = 'rgba(255,255,255,.7)'; g.font = '700 11px Archivo,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    for (i = 0; i <= L * 10 + .001; i++) { var big = i % 10 === 0, mid = i % 5 === 0; if (!mid && (x1 - x0) / (L * 10) < 3.4) continue; g.fillRect(Math.round(X(i / 10)), y, 1, big ? 16 : mid ? 11 : 7); if (big && (L <= 25 || i % 50 === 0)) g.fillText(i / 10, X(i / 10), y + 34); }
    g.fillStyle = '#FF5A1F'; g.fillRect(Math.round(X(L)) - 1, y - 16, 3, 34);
    if (cnt >= 0 && O.dpi) { var c = Math.min(L * 1.05, cnt / O.dpi * 2.54), p = X(c); g.fillStyle = 'rgba(255,90,31,.28)'; g.fillRect(X(0), y - 5, p - X(0), 5); mouse(p, y - 12); g.fillStyle = 'rgba(255,255,255,.72)'; g.font = '700 12px "Hiragino Sans","Yu Gothic UI",Meiryo,"Noto Sans CJK JP",sans-serif'; g.textAlign = p > w * .62 ? 'right' : 'left'; g.fillText('入れた ' + hf(O.dpi) + ' DPI のとおりなら、ここ', p + (p > w * .62 ? -34 : 34), y - 34); }
    else mouse(X(cnt < 0 ? 0 : 0), y - 12);
  }
  function mouse(x, y) { g.fillStyle = '#262932'; g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1.6; g.beginPath(); g.ellipse(x, y - 25, 16, 25, 0, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(x, y - 50); g.lineTo(x, y - 28); g.moveTo(x - 16, y - 27); g.lineTo(x + 16, y - 27); g.stroke(); g.fillStyle = '#FF5A1F'; g.beginPath(); g.arc(x, y - 20, 2.6, 0, 7); g.fill(); }

  function out(h, k) { var o = $('mmOut'); o.innerHTML = h; o.hidden = false; lock.hidden = true; $('mmAct2').hidden = false; nextBtn($('mmNx2'), k); see(o); }
  /* 結果が画面の下に切れていたら、検査台の頭まで送る */
  function see(o) { if (o.getBoundingClientRect().bottom > innerHeight - 10) document.querySelector('.mm-stage').scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); }
  function modeTx(m) { return m === 'raw' ? 'カーソルなし・加速なし' : m === 'os' ? 'カーソルなし・加速あり' : 'カーソルあり'; }
  function tx(x, y, s, a) { return '<text x="' + x + '" y="' + y + '"' + (a ? ' text-anchor="' + a + '"' : '') + '>' + s + '</text>'; }

  function pollEnd(r) {
    var s = C.poll(r.ev);
    if (!s) { over('', '', '動きが足りず、測れませんでした。<b>円を描き続けて</b>ください', 'もう一度測る'); paint(null); return; }
    var v = J.poll(s, O.set), hz = Math.round(s.hz), near = O.set || s.std, msg, why = '';
    var slow = s.slow && !(O.set && s.hz >= O.set * .9);
    if (slow) { v = 'part'; msg = '動きが遅く、報告の回数が足りていません'; why = '1 回の報告で動いた量が、平均 ' + nf(s.m, 1) + ' カウントしかありません。もっと速く動かすか、測るときだけ DPI を上げてください。故障の判定はしていません。'; }
    else if (O.set) { var q = s.hz / O.set;
      if (q >= .9) { msg = '設定の ' + hf(O.set) + ' Hz が出ています'; }
      else if (O.set > 1000) { msg = '設定の ' + nf(q * 100) + '% まで届いています'; why = '2000 Hz 以上は、PC やブラウザが受け取りきれずに低く出ることがあります。1000 Hz に下げて測り、1000 が出ればマウスは正常です。'; }
      else { msg = '設定の ' + nf(q * 100) + '% しか出ていません'; why = (s.std ? '実際には ' + hf(s.std) + ' Hz で動いているようです。専用ソフトの設定が保存されているか、' : '') + 'USB ハブや Bluetooth を通していないかを見てください。<a href="#fix-hz">直しかた</a>'; } }
    else if (s.std) { msg = hf(s.std) + ' Hz で動いています'; if (s.std < 500) why = 'ゲーム用なら、専用ソフトで 1000 Hz にできることが多い値です。<a href="#fix-hz">上げかた</a>'; }
    else if (s.hz < 100) { msg = '画面の書き換えと同じ回数しか届いていません'; why = 'このブラウザは、動きを 1 つにまとめて渡しています。マウスの Hz は分かりません。Chrome か Edge で測ってください。'; }
    else { msg = 'きりのよい値と合いません'; why = 'よくある設定(125・250・500・1000・2000・4000・8000 Hz)のどれとも離れています。ほかのソフトを閉じて、もう一度測ってください。'; }
    if (!slow && s.gaps.length > 2) { v = v === 'bad' ? v : 'warn'; msg += '。ただし、途切れが ' + s.gaps.length + ' 回'; why = '動かしている途中で、最長 ' + nf(Math.max.apply(null, s.gaps.map(function (q) { return q.d; }))) + ' ms 報告が止まりました。ワイヤレスなら受信機を近づけて測り直してください。<a href="#fix-cursor">直しかた</a>'; }
    if (r.mode === 'free') why += (why ? '<br>' : '') + 'カーソルを消せなかったため、低めに出ることがあります。';
    /* 図 1: 0.1 秒ごとの Hz */
    var T0 = s.wins[0].t, T1 = s.wins[s.wins.length - 1].t, mx = Math.max(near || 0, s.hi) * 1.18, X = function (t) { return 44 + (t - T0) / Math.max(1, T1 - T0) * 440; }, Y = function (h) { return 132 - h / mx * 116; }, f = '<line class="g" x1="44" x2="484" y1="132" y2="132"/>' + tx(38, 136, '0', 'end');
    if (near) f += '<line x1="44" x2="484" y1="' + Y(near) + '" y2="' + Y(near) + '" stroke="#fff" stroke-dasharray="3 4" opacity=".6"/>' + tx(38, Y(near) + 4, hf(near), 'end');
    var pth = '', pv = 0; s.wins.forEach(function (w) { pth += (pv && w.t - pv < 120 ? 'L' : 'M') + X(w.t).toFixed(1) + ' ' + Y(w.hz).toFixed(1); pv = w.t; }); f += '<path class="ln" d="' + pth + '"/>' + s.gaps.map(function (q) { return '<circle class="jp" cx="' + X(q.t).toFixed(1) + '" cy="126" r="5"/>'; }).join('') + tx(44, 150, '測りはじめ') + tx(484, 150, nf((T1 - T0) / 1000, 1) + ' 秒', 'end');
    /* 図 2: 間隔の分布 */
    var hs = C.hist(r.ev), m = Math.max.apply(null, hs.c) || 1, lab = ['0.125', '0.25', '0.5', '1', '2', '4', '8', '長い'], bi = C.BINL.indexOf(String(near || s.std)), b = hs.c.map(function (c, i) { var h = c / m * 74, x = 8 + i * 60; return '<rect class="br' + (i === bi ? ' on' : '') + '" x="' + x + '" y="' + (90 - h).toFixed(1) + '" width="50" height="' + Math.max(c ? 1.5 : 0, h).toFixed(1) + '"/>' + (c / hs.n >= .005 ? tx(x + 25, 84 - h, nf(c / hs.n * 100) + '%', 'middle') : '') + tx(x + 25, 106, lab[i], 'middle'); }).join('') + '<line class="g" x1="0" x2="484" y1="90.5" y2="90.5"/>';
    out('<div><p class="big">' + hf(hz) + '<small>Hz</small></p><p class="vd ' + (v === 'part' ? 'warn' : v) + '">' + msg + '</p>' + (why ? '<p class="nt">' + why + '</p>' : '') + '<dl><div><dt>ゆれの幅</dt><dd>' + (s.hi - s.lo < s.hz * .005 ? 'ほぼなし' : hf(s.lo) + '〜' + hf(s.hi)) + '</dd></div><div><dt>安定度</dt><dd>' + (s.cv < .05 ? '安定' : s.cv < .15 ? 'ややゆれる' : 'ゆれが大きい') + '</dd></div><div><dt>途切れ</dt><dd>' + s.gaps.length + ' 回</dd></div><div><dt>報告の数</dt><dd>' + nf(s.n) + ' 件</dd></div><div><dt>1 回の動き</dt><dd>' + nf(s.m, 1) + ' カウント</dd></div><div><dt>測りかた</dt><dd>' + (r.mode === 'raw' ? '1 件ずつ' : r.mode === 'os' ? '加速あり' : 'カーソルあり') + '</dd></div></dl></div>' +
      '<div><figure><svg viewBox="0 0 492 156" role="img" aria-label="0.1秒ごとのHz">' + f + '</svg><figcaption>0.1 秒ごとの Hz。平らなほど安定しています' + (s.gaps.length ? '。丸は途切れたところ' : '') + '</figcaption></figure><figure><svg viewBox="0 0 492 110" role="img" aria-label="報告の間隔の分布">' + b + '</svg><figcaption>報告と報告の間隔(ms)。短い側に散らばるのは、PC がまとめて受け取ったときで、故障ではありません' + (near >= 4000 ? '。時計が 0.1 ms きざみのため、となりの棒にも分かれます' : '') + '</figcaption></figure></div>', 'poll');
    put('poll', v, hf(hz) + ' Hz' + (O.set ? '(設定 ' + hf(O.set) + ' Hz)' : '') + (s.gaps.length > 2 ? '・途切れ ' + s.gaps.length + ' 回' : '') + (slow ? '・動きが足りない' : ''), { hz: hz, set: O.set, gaps: s.gaps.length, mode: r.mode, slow: slow });
  }

  function sensEnd(r) {
    var st = r.still, E = r.ev, j = E.length > 60 ? C.jumps(E) : null, p = C.poll(E), gp = p ? p.gaps : [], v = J.sens(st, j), msg, why = '';
    if (st.path > 4) { var far = Math.sqrt(st.x * st.x + st.y * st.y); msg = '触っていない 10 秒で、' + nf(st.path) + ' カウント動きました'; why = far > st.path * .5 ? '同じ向きへ流れています。裏のセンサーの穴のほこりか、敷いている物との相性が疑わしい動きです。<a href="#fix-cursor">直しかた</a>' : 'その場で細かく震えています。机の振動や、敷いている物の柄で起きることがあります。<a href="#fix-cursor">直しかた</a>'; }
    if (j && j.length) { msg = (msg ? msg + '。' : '') + 'カーソルの飛びが ' + j.length + ' 回'; why = why || '前後と比べて、1 回だけ極端に大きく動いた報告です。センサーの穴と、敷いている物を見てください。<a href="#fix-cursor">直しかた</a>'; }
    if (gp.length > 2) { if (v === 'ok') v = 'warn'; msg = (msg ? msg + '。' : '') + '途切れが ' + gp.length + ' 回'; why = why || '動かしている途中で報告が止まりました。ワイヤレスなら、充電と受信機の位置を見てください。<a href="#fix-cursor">直しかた</a>'; }
    if (!j) { msg = msg || '静止は良好。円が描かれず、飛びは調べられませんでした'; why = why || 'もう一度測り、合図のあとに円を描いてください。'; }
    msg = msg || 'ふらつきも飛びもありません。良好です'; if (!why) why = '右の線がなめらかなら問題ありません。円が角ばって見えるときは、専用ソフトの「直線補正(アングルスナップ)」が入っているかもしれません。';
    /* 軌跡: 後ろの 2.5 秒分 */
    var e1 = E.length ? E[E.length - 1].t : 0, P = [], x = 0, y = 0, b = [0, 0, 0, 0], js = {}; (j || []).forEach(function (i) { js[i] = 1; }); E.forEach(function (q, i) { x += q.dx; y += q.dy; if (q.t > e1 - 2500 || js[i]) { P.push([x, y, js[i]]); } });
    var f = ''; if (P.length > 10) { b = [1e9, -1e9, 1e9, -1e9]; P.forEach(function (q) { b[0] = Math.min(b[0], q[0]); b[1] = Math.max(b[1], q[0]); b[2] = Math.min(b[2], q[1]); b[3] = Math.max(b[3], q[1]); }); var s = Math.min(460 / Math.max(1, b[1] - b[0]), 250 / Math.max(1, b[3] - b[2])), ox = 246 - (b[0] + b[1]) / 2 * s, oy = 140 - (b[2] + b[3]) / 2 * s, k = Math.max(1, Math.floor(P.length / 1500)); f = '<path class="tr" d="' + P.filter(function (q, i) { return i % k === 0 || q[2]; }).map(function (q, i) { return (i ? 'L' : 'M') + (ox + q[0] * s).toFixed(1) + ' ' + (oy + q[1] * s).toFixed(1); }).join('') + '"/>' + P.filter(function (q) { return q[2]; }).map(function (q) { return '<circle class="jp" cx="' + (ox + q[0] * s).toFixed(1) + '" cy="' + (oy + q[1] * s).toFixed(1) + '" r="9"/>'; }).join(''); }
    var jb = st.path <= 4 && j && j.length; out('<div><p class="big">' + (jb ? j.length + '<small>回の飛び</small>' : nf(st.path) + '<small>カウント</small>') + '</p><p class="nt" style="margin:0 0 10px">' + (jb ? '円を描いている間に見つかった、カーソルの飛び' : '触っていない 10 秒の動き。0 が理想です') + '</p><p class="vd ' + (v === 'part' ? 'warn' : v) + '">' + msg + '</p><p class="nt">' + why + '</p><dl><div><dt>静止中の動き</dt><dd>' + nf(st.path) + '</dd></div><div><dt>飛び</dt><dd>' + (j ? j.length + ' 回' : '—') + '</dd></div><div><dt>途切れ</dt><dd>' + (p ? gp.length + ' 回' : '—') + '</dd></div></dl></div><div><figure>' + (f ? '<svg viewBox="0 0 492 280" role="img" aria-label="描いた円の軌跡">' + f + '</svg><figcaption>センサーが読み取った動き(最後の 2.5 秒)' + (j && j.length ? '。丸は飛んだところ' : '') + '</figcaption>' : '') + '</figure></div>', 'sens');
    put('sens', v, '静止中の動き ' + nf(st.path) + ' カウント・' + (j ? '飛び ' + j.length + ' 回' : '飛びは未確認') + (gp.length > 2 ? '・途切れ ' + gp.length + ' 回' : ''), { p: st.path, j: j ? j.length : null, g: gp.length, mode: r.mode });
  }

  function dpiEnd(r) {
    var v = C.dpi(r.x, r.y, O.cm), T = (performance.now() - r.t0) / 1000;
    if (!(v > 20)) { over('', '', '動きが届きませんでした。長さを確かめて、もう一度', '測る'); ruler(-1); return; }
    dpiRuns.push({ v: v, a: C.tilt(r.x, r.y), n: Math.sqrt(r.x * r.x + r.y * r.y), s: T, m: r.mode, cm: O.cm }); if (dpiRuns.length > 8) dpiRuns.shift(); lock.hidden = false; dpiOut(true);
  }
  function dpiOut(fresh) {
    var a = dpiRuns.map(function (q) { return q.v; }), raw = dpiRuns.every(function (q) { return q.m === 'raw'; }), m = C.mean(a), sp = C.spread(a), v = J.dpi(a, O.dpi, raw), base = O.dpi || m, n = a.length, near = C.nearDpi(m), e = O.dpi ? m / O.dpi - 1 : 0, msg, why = '';
    over('', '', n < 3 ? (n + ' 回目を記録しました。あと ' + (3 - n) + ' 回。元の端に戻してから押してください') : '続けて測ると、平均がさらに確かになります', n < 3 ? n + 1 + ' 回目を測る' : 'もう 1 回測る'); ruler(-1);
    if (n < 3) msg = 'あと ' + (3 - n) + ' 回で結果が出ます';
    else if (!raw) { msg = 'マウス加速の影響を外せないため、目安です'; why = 'Chrome・Edge・Firefox の新しい版なら、加速を外して測れます。'; }
    else if (sp > .03) { msg = '測るたびに ±' + nf(sp * 100, 1) + '% ずれています'; why = '端の合わせかたのばらつきが大きいようです。ゆっくり、物に沿わせて測り直してください。外れた回は消せます。'; }
    else if (!O.dpi) { msg = near ? 'およそ ' + hf(near) + ' DPI の設定です' : 'きりのよい設定値とは離れています'; }
    else if (Math.abs(e) <= .05) { msg = Math.abs(e) < .01 ? '設定とぴったり合っています' : '設定より ' + nf(Math.abs(e) * 100, 1) + '% ' + (e > 0 ? '高め' : '低め') + '。よくある差です'; }
    else { msg = '設定より ' + nf(Math.abs(e) * 100) + '% ' + (e > 0 ? '高い' : '低い') + '値です'; why = (near && Math.abs(near / O.dpi - 1) > .05 ? 'いまは ' + hf(near) + ' DPI の段階になっていないか見てください。' : '動かした長さが合っているか確かめてください。') + '<a href="#fix-dpi">直しかた</a>'; }
    var ti = C.mean(dpiRuns.map(function (q) { return q.a; })), W2 = .1; if (n >= 3 && Math.abs(ti) >= 4) why += (why ? '<br>' : '') + '動きが平均 ' + nf(Math.abs(ti)) + '° ' + (ti > 0 ? '右下がり' : '右上がり') + 'です。まっすぐ動かしたつもりなら、マウスを少し斜めに持っています。DPI の計算には影響しません。';
    var o = $('mmOut'); o.innerHTML = '<div><p class="big">' + hf(m) + '<small>DPI</small></p><p class="vd ' + (n < 3 ? '' : v) + '">' + msg + '</p>' + (why ? '<p class="nt">' + why + '</p>' : '') + (n >= 3 ? '<a class="lk" href="/app/aim-turn/?m=sens&dpi=' + Math.round(m) + '">実測の ' + hf(m) + ' DPI で振り向きを計算 →</a>' : '') + '</div><div><ol class="mm-runs">' + dpiRuns.map(function (q, i) { return '<li><small>' + (i + 1) + ' 回目</small><b>' + hf(q.v) + '</b><span class="q" aria-hidden="true"><i style="left:' + Math.max(2, Math.min(98, 50 + (q.v / base - 1) / W2 * 50)) + '%"></i></span><button type="button" data-rm="' + i + '" aria-label="' + (i + 1) + ' 回目を消す">消す</button></li>'; }).join('') + '</ol><p class="nt">まんなかの線が' + (O.dpi ? '設定の ' + hf(O.dpi) + ' DPI' : '平均') + '、端が ±10% です。</p></div>';
    o.hidden = false; if (fresh) see(o); $('mmAct2').hidden = n < 3; if (n >= 3) { nextBtn($('mmNx2'), 'dpi'); $('mmRe2').hidden = true; }
    if (fresh || n >= 3) put('dpi', v, hf(m) + ' DPI' + (O.dpi ? '(設定 ' + hf(O.dpi) + ')' : '') + (n > 1 ? '・±' + nf(sp * 100, 1) + '%' : '') + '・' + n + ' 回の平均', { v: m, set: O.dpi, n: n });
  }
  $('mmOut').addEventListener('click', function (e) { var b = e.target.closest('[data-rm]'); if (!b) return; dpiRuns.splice(+b.dataset.rm, 1); if (dpiRuns.length) dpiOut(); else { $('mmOut').hidden = true; $('mmAct2').hidden = true; } });

  /* ---------- 診断書 ---------- */
  var NEXT = {
    btn: { bad: '左右を入れ替えても同じボタンに残れば、本体の故障です。<a href="#fix-click">直しかた</a>と<a href="#warranty">保証の期間</a>を先に確かめてください。', warn: '間をあけて押し直し、また出るか見てください。' },
    hold: { bad: '二重クリックと同じ、スイッチの接点の傷みが疑わしい状態です。<a href="#fix-click">直しかた</a>' },
    wheel: { bad: 'まずホイールのすき間にエアーを吹いて、測り直してください。<a href="#fix-wheel">直しかた</a>', warn: 'もう一度回して、また出るか見てください。' },
    poll: { bad: '専用ソフトの設定と、USB ハブや Bluetooth を通していないかを見てください。<a href="#fix-hz">直しかた</a>', warn: '1000 Hz に下げて測り、1000 が出ればマウスは正常です。<a href="#fix-hz">直しかた</a>' },
    sens: { bad: '裏のセンサーの穴のほこりと、敷いている物を確かめてください。<a href="#fix-cursor">直しかた</a>', warn: '無地の布パッドの上で測り直してください。<a href="#fix-cursor">直しかた</a>' },
    dpi: { warn: '測りかたのばらつきか、DPI の段階の切り替わりを確かめてください。<a href="#fix-dpi">直しかた</a>' }
  };
  function sum() { var R = me().r, o = { ok: 0, warn: 0, bad: 0, n: 0, t: 0 }; ORDER.forEach(function (k) { var r = R[k]; if (r) o.t = Math.max(o.t, r.t || 0); if (r && r.s !== 'part') { o[r.s]++; o.n++; } }); return o; }
  function head(s) { return s.bad ? '異常の疑いが ' + s.bad + ' 項目あります' : s.warn ? '要確認が ' + s.warn + ' 項目あります' : s.n === 6 ? '6 項目すべて良好です' : s.n ? 'ここまで良好です' : 'まだ検査していません'; }
  function card() {
    var R = me().r, s = sum(), k0 = s.bad ? 'bad' : s.warn ? 'warn' : s.n ? 'ok' : '';
    $('cPaper').innerHTML = '<div class="mm-pt"><div><p class="a">' + head(s) + '</p><p class="c">' + (me().name ? esc(me().name) + '・' : '') + (s.t ? day(s.t) + ' に検査・' : '') + '6 項目中 ' + s.n + ' 項目を終えました' + (s.n && s.n < 6 ? '。全部で 3 分ほどです' : '') + '</p></div><span class="mm-stamp ' + k0 + '" aria-hidden="true">' + (k0 ? { ok: s.n === 6 ? '良好' : '検査中', warn: '要確認', bad: '異常の<br>疑い' }[k0] : '未検査') + '</span></div><ol class="mm-rows">' +
      ORDER.map(function (k, i) { var r = R[k], x = r && (k === 'poll' && r.d && r.d.gaps > 2 && r.s === 'warn' ? 'ワイヤレスなら、充電して受信機を近づけ、測り直してください。<a href="#fix-cursor">直しかた</a>' : k === 'poll' && r.s === 'warn' && !(r.d && r.d.set > 1000) ? '専用ソフトの設定と、つなぎ方を見て、測り直してください。<a href="#fix-hz">直しかた</a>' : NEXT[k] && NEXT[k][r.s]), d = r && r.d, sub = ''; if (k === 'btn' && d && d.g && d.g.length) sub = '離してから次まで: ' + d.g.map(function (q) { return BN[q[0]] + ' ' + q[1] + ' ms'; }).join('・'); else if (k === 'btn' && d && d.ex && d.ex.length) sub = '反応を確認: ' + d.ex.map(esc).join('・');
        return '<li><span class="i">' + (i + 1) + '</span><span class="t">' + NAME[k] + '</span><span class="r">' + (r ? esc(r.h) + (sub ? '<small>' + sub + '</small>' : '') : '<span class="no">未検査</span>') + '</span>' + (r && r.s !== 'part' ? '<span class="s ' + r.s + '">' + ST[r.s] + '</span>' : '<span class="s"><button type="button" data-go="' + k + '">' + (r ? '続ける' : '調べる') + '</button></span>') + (x ? '<p class="nx">' + x + '</p>' : '') + '</li>'; }).join('') + '</ol>';
    var L = db.mice.filter(function (m) { return Object.keys(m.r).length || m.name; }); $('cCmp').hidden = L.length < 2;
    if (L.length > 1) $('cTb').innerHTML = '<thead><tr><th>マウス</th>' + ORDER.map(function (k) { return '<th>' + NAME[k] + '</th>'; }).join('') + '</tr></thead><tbody>' + db.mice.map(function (m, i) { return '<tr><th>' + (i === db.cur ? '<span class="on">' + (esc(m.name) || 'マウス ' + (i + 1)) + '</span>' : '<button type="button" data-m="' + i + '">' + (esc(m.name) || 'マウス ' + (i + 1)) + '</button>') + '</th>' + ORDER.map(function (k) { var r = m.r[k]; return r ? '<td class="' + (r.s === 'part' ? 'no' : r.s) + '">' + esc(r.h) + '</td>' : '<td class="no">未検査</td>'; }).join('') + '</tr>'; }).join('') + '</tbody>';
    $('cDel').textContent = db.mice.length > 1 ? 'このマウスの診断書を消す' : '診断書を消す'; if (!saved) $('cMsg').textContent = 'このブラウザでは保存できません(シークレットウィンドウなど)。閉じる前にコピーか画像で残してください。';
  }
  $('cName').value = me().name; $('cName').oninput = function () { me().name = this.value.slice(0, 40); save(); card(); };
  function swap(i) { db.cur = i; save(); $('cName').value = me().name; dpiRuns = []; marks(); card(); go(cur || 'btn'); }
  $('cNew').onclick = function () { if (!Object.keys(me().r).length) { $('cMsg').textContent = 'いまの診断書はまだ空です。名前を入れて、そのまま調べられます。'; $('cName').focus(); return; } if (!me().name) me().name = 'マウス ' + (db.cur + 1); if (db.mice.length > 11) { $('cMsg').textContent = '残せるのは 12 台までです。使わないものを消してください。'; return; } db.mice.push({ name: '', r: {} }); swap(db.mice.length - 1); $('cName').focus(); $('cMsg').textContent = '新しい診断書にしました。名前を入れて、上の検査を始めてください。前の結果は下に残っています。'; };
  $('cTb').addEventListener('click', function (e) { var b = e.target.closest('[data-m]'); if (b) swap(+b.dataset.m); });
  var delT = 0; $('cDel').onclick = function () { if (Date.now() - delT > 4000) { delT = Date.now(); $('cMsg').textContent = '元に戻せません。消すなら、もう一度押してください。'; return; } delT = 0; if (db.mice.length > 1) { db.mice.splice(db.cur, 1); swap(Math.min(db.cur, db.mice.length - 1)); } else { me().r = {}; me().name = ''; swap(0); } $('cMsg').textContent = '消しました。'; };
  function text() { var R = me().r, s = sum(); return ['マウス診断書' + (me().name ? ': ' + me().name : ''), (s.t ? day(s.t) : '') + ' ' + head(s)].concat(ORDER.map(function (k, i) { var r = R[k], g = k === 'btn' && r && r.d && r.d.g && r.d.g.length ? ' [離してから次に押すまで ' + r.d.g.map(function (q) { return BN[q[0]] + ' ' + q[1] + ' ms'; }).join(', ') + ']' : ''; return (i + 1) + '. ' + NAME[k] + ': ' + (r ? (r.s === 'part' ? '途中' : ST[r.s]) + ' / ' + r.h + g : '未検査'); }), ['環境: ' + envTx().join(' / '), 'https://aim.u-aim.com/app/mouse/']).join('\n'); }
  $('cCopy').onclick = function () { copy(text(), $('cMsg'), 'コピーしました。メールや問い合わせの欄に、そのまま貼れます。'); };
  function copy(t, m, ok) { function old() { var a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); var r = false; try { r = document.execCommand('copy'); } catch (e) {} a.remove(); m.textContent = r ? ok : 'コピーできませんでした。'; } if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { m.textContent = ok; }, old); else old(); }
  $('cImg').onclick = function () {
    var s = sum(), R = me().r, w = 1200, h = 860, c = document.createElement('canvas'), x = c.getContext('2d'), F = '"Hiragino Sans","Yu Gothic UI",Meiryo,"Noto Sans CJK JP",sans-serif', k0 = s.bad ? 'bad' : s.warn ? 'warn' : s.n ? 'ok' : '', K = { ok: '#1F7A4D', warn: '#8A5A00', bad: '#C93A08', '': '#A9A69D' }; c.width = w; c.height = h;
    function t(v, a, b, f, col, al, mxw) { x.font = f + ' ' + F; x.fillStyle = col; x.textAlign = al || 'left'; if (mxw) while (x.measureText(v).width > mxw && v.length > 2) v = v.slice(0, -2) + '…'; x.fillText(v, a, b); }
    x.fillStyle = '#F3F1EC'; x.fillRect(0, 0, w, h); x.fillStyle = '#0E0F12'; x.fillRect(0, 0, w, 12); t('マウス診断書', 64, 92, '900 46px', '#0E0F12'); t((me().name ? me().name + '・' : '') + (s.t ? day(s.t) : ''), 64, 138, '400 22px', '#696B74', 'left', 800); t(head(s), 64, 204, '900 34px', '#0E0F12');
    x.save(); x.translate(1040, 130); x.rotate(-.15); x.strokeStyle = K[k0]; x.lineWidth = 4; x.beginPath(); x.arc(0, 0, 82, 0, 7); x.stroke(); x.lineWidth = 2; x.beginPath(); x.arc(0, 0, 73, 0, 7); x.stroke(); t(k0 ? { ok: s.n === 6 ? '良好' : '検査中', warn: '要確認', bad: '異常の疑い' }[k0] : '未検査', 0, 10, '900 ' + (k0 === 'bad' ? 25 : 32) + 'px', K[k0], 'center'); x.restore();
    ORDER.forEach(function (k, i) { var y = 252 + i * 84, r = R[k]; x.fillStyle = '#D8D4CA'; x.fillRect(64, y, w - 128, 2); t(String(i + 1), 64, y + 52, '700 20px', '#C5430F'); t(NAME[k], 100, y + 52, '900 24px', '#0E0F12'); t(r ? r.h : '未検査', 420, y + 52, '400 22px', r ? '#25262C' : '#8C8A84', 'left', 560); if (r && r.s !== 'part') t(ST[r.s], w - 64, y + 52, '900 22px', K[r.s], 'right'); });
    x.fillStyle = '#0E0F12'; x.fillRect(64, 764, w - 128, 2); t('aim.u-aim.com/app/mouse/', 64, 812, '700 22px', '#0E0F12'); t('AIM UNIVERSITY', w - 64, 812, '900 22px', '#0E0F12', 'right');
    c.toBlob(function (b) { var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'mouse-check.png'; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); $('cMsg').textContent = '画像を保存しました(mouse-check.png)。'; });
  };

  /* ---------- この環境 ---------- */
  function envTx() { var u = navigator.userAgent, b = /Edg\//.test(u) ? 'Edge' : /Firefox\//.test(u) ? 'Firefox' : /OPR\//.test(u) ? 'Opera' : /Chrome\//.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : 'ブラウザ', v = (u.match(/(?:Edg|Firefox|OPR|Chrome|Version)\/(\d+)/) || [])[1], o = /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'macOS' : /Android/.test(u) ? 'Android' : /CrOS/.test(u) ? 'ChromeOS' : /Linux/.test(u) ? 'Linux' : ''; if (/Edg\//.test(u)) v = (u.match(/Edg\/(\d+)/) || [])[1]; return [b + (v ? ' ' + v : ''), o].filter(Boolean); }
  (function () {
    var t = envTx(), n; if (chromium) n = '8000 Hz まで 1 件ずつ数えられます(PC の速さによる)'; else if (/Firefox/.test(navigator.userAgent)) n = '時計が 1 ms きざみですが、件数で数えるため Hz は出ます'; else n = 'このブラウザでは Hz が低めに出ることがあります。Chrome か Edge がおすすめです';
    $('mmEnv').innerHTML = '<span><b>' + esc(t.join('・')) + '</b></span><span>' + n + '</span><span>結果はこのブラウザの中にだけ残ります</span>';
  })();
  /* スマホでは検査台をたたみ、直しかたへ案内する。マウスが動いたら開く */
  var FIX = { btn: 'click', hold: 'click', wheel: 'wheel', sens: 'cursor', poll: 'hz', dpi: 'dpi' };
  function unfold() { if (!bench.classList.contains('fold')) return; bench.classList.remove('fold'); $('card').hidden = false; $('mmSymL').textContent = '症状から選ぶ'; removeEventListener('pointermove', byMouse); go(cur, 0); }
  var mm = 0; function byMouse(e) { if (e.pointerType === 'mouse' && ++mm > 4) unfold(); }
  var bench = $('bench');
  if (coarse) { bench.classList.add('fold'); $('card').hidden = !sum().n; $('mmSymL').textContent = '症状から直しかたを見る'; addEventListener('pointermove', byMouse); $('mmOpen').onclick = function () { unfold(); document.querySelector('.mm-grid').scrollIntoView({ block: 'start' }); };
    $('mmTouch').hidden = false; $('mmSend').onclick = function () { var u = 'https://aim.u-aim.com/app/mouse/', b = this; if (navigator.share) navigator.share({ title: 'マウス診断', url: u }).catch(function () {}); else copy(u, b, 'リンクをコピーしました'); }; }

  /* 直しかたへのリンクは、たたんであっても開いて見せる */
  function openFix() { var d = location.hash.length > 1 && $(location.hash.slice(1)); if (d && d.tagName === 'DETAILS') { d.open = true; d.scrollIntoView({ block: 'start' }); } }
  document.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href^="#fix-"]'); if (a) { var d = $(a.getAttribute('href').slice(1)); if (d) d.open = true; } });
  addEventListener('hashchange', function () { var k = location.hash.slice(1); if (NAME[k]) go(k); else openFix(); });
  addEventListener('resize', function () { if (!run && !HAND[cur] && !lock.hidden) paint(null); });
  window.MouseApp = { db: db, take: take, feed: function (x, y) { if (run) { run.x += x; run.y += y; } }, run: function () { return run; } };
  marks(); card(); var h0 = location.hash.slice(1); if (NAME[h0]) go(h0); else { go('btn', 0); openFix(); }
})();
