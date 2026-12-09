(function () {
  'use strict';
  var A = window.MouseAnalyze;
  var $ = function (id) { return document.getElementById(id); };
  function nf(x, d) { return Number(x).toLocaleString('ja-JP', { minimumFractionDigits: d, maximumFractionDigits: d }); }

  /* ---------- タブ ---------- */
  var tabs = [['tabPoll', 'panelPoll'], ['tabClick', 'panelClick'], ['tabDpi', 'panelDpi']];
  tabs.forEach(function (p) {
    $(p[0]).onclick = function () {
      tabs.forEach(function (q) { $(q[0]).setAttribute('aria-selected', q[0] === p[0]); $(q[1]).hidden = q[1] !== p[1]; });
    };
  });

  /* ---------- ポーリングレート ---------- */
  var tsBuf = [], lastRender = 0, pollPad = $('pollPad');
  var evName = ('onpointerrawupdate' in window) ? 'pointerrawupdate' : 'pointermove';
  function pushTs(e) {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    var list = (evName === 'pointermove' && e.getCoalescedEvents) ? e.getCoalescedEvents() : null;
    if (list && list.length) list.forEach(function (c) { tsBuf.push(c.timeStamp); }); else tsBuf.push(e.timeStamp);
    if (tsBuf.length > 1500) tsBuf.splice(0, tsBuf.length - 1500);
    var now = performance.now();
    if (now - lastRender > 150) { lastRender = now; renderPoll(); }
  }
  pollPad.addEventListener(evName, pushTs);
  pollPad.addEventListener('pointerenter', function () { pollPad.classList.add('active'); });
  pollPad.addEventListener('pointerleave', function () { pollPad.classList.remove('active'); });
  function renderPoll() {
    var s = A.pollingStats(tsBuf.slice(-1000));
    if (!s) return;
    $('pollHint').textContent = '測定中… 動かし続けてください';
    $('pHz').textContent = nf(s.hzMedian, 0);
    $('pMean').textContent = nf(s.hzMean, 0) + ' Hz';
    $('pPeak').textContent = nf(s.hzPeak, 0) + ' Hz';
    $('pJit').textContent = s.jitter < 0.15 ? '安定' : s.jitter < 0.4 ? 'ややばらつく' : '不安定';
    $('pN').textContent = nf(s.n, 0);
    $('pVerdict').textContent = s.standard ? ('およそ ' + nf(s.standard, 0) + ' Hz のマウスと思われます') : '規格値とは一致しません(ブラウザの影響の可能性)';
  }
  $('pReset').onclick = function () {
    tsBuf = []; ['pHz', 'pMean', 'pPeak', 'pJit', 'pN'].forEach(function (id) { $(id).textContent = '-'; });
    $('pVerdict').textContent = '測定待ち'; $('pollHint').innerHTML = 'この枠の中でマウスを<br>円を描くように動かし続けてください';
  };

  /* ---------- クリック診断 ---------- */
  var downs = [], clickPad = $('clickPad');
  function stopDefault(e) { e.preventDefault(); }
  ['contextmenu', 'auxclick', 'mouseup', 'dblclick'].forEach(function (n) { clickPad.addEventListener(n, stopDefault); });
  clickPad.addEventListener('mousedown', stopDefault);
  clickPad.addEventListener('pointerdown', function (e) {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    downs.push({ b: e.button, t: e.timeStamp });
    var el = document.querySelector('#btnRow [data-b="' + e.button + '"]'); if (el) el.classList.add('on');
    renderClick();
  });
  clickPad.addEventListener('pointerup', function (e) {
    var el = document.querySelector('#btnRow [data-b="' + e.button + '"]'); if (el) el.classList.remove('on');
  });
  function renderClick() {
    var s = A.chatterStats(downs), p = s.perButton;
    $('c0').textContent = p[0] || 0; $('c2').textContent = p[2] || 0; $('c1').textContent = p[1] || 0; $('c34').textContent = (p[3] || 0) + ' / ' + (p[4] || 0);
    var v = $('cVerdict'), note = $('cNote');
    if (s.bad > 0) {
      v.textContent = 'チャタリングの疑い: 30ms未満の連続クリックが ' + s.bad + ' 回'; v.className = 'verdict bad';
    } else if (s.warn > 0) {
      v.textContent = '要注意: 60ms未満の連続クリックが ' + s.warn + ' 回'; v.className = 'verdict';
    } else { v.textContent = '異常なし(' + s.total + ' クリック)'; v.className = 'verdict'; }
    if (s.pairs.length) {
      var names = { 0: '左', 1: '中', 2: '右', 3: '戻る', 4: '進む' };
      note.hidden = false;
      note.textContent = '直近の短い間隔: ' + s.pairs.slice(-5).map(function (x) { return names[x.b] + ' ' + nf(x.dt, 0) + 'ms'; }).join(' / ');
    } else note.hidden = true;
  }
  $('cReset').onclick = function () { downs = []; renderClick(); $('cVerdict').textContent = 'クリック待ち'; };

  /* CPS */
  var cps = { running: false, n: 0, t0: 0, timer: null }, cpsPad = $('cpsPad');
  ['contextmenu'].forEach(function (n) { cpsPad.addEventListener(n, stopDefault); });
  cpsPad.addEventListener('pointerdown', function (e) {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    if (e.button !== 0) return;
    var sec = +$('cpsSec').value;
    if (!cps.running) {
      cps.running = true; cps.n = 0; cps.t0 = performance.now();
      $('cpsSub').textContent = ''; cpsPad.classList.add('active');
      cps.timer = setInterval(function () {
        var left = sec - (performance.now() - cps.t0) / 1000;
        if (left <= 0) {
          clearInterval(cps.timer); cps.running = false; cpsPad.classList.remove('active');
          var r = A.cps(cps.n, sec);
          $('cpsVal').textContent = nf(r, 1); $('cpsText').textContent = 'もう一度クリックで再開';
          $('cpsSub').textContent = sec + '秒で ' + cps.n + ' クリック';
        } else $('cpsText').textContent = '残り ' + nf(left, 1) + ' 秒 / ' + cps.n + ' クリック';
      }, 50);
    }
    cps.n++;
  });

  /* ---------- DPI実測 ---------- */
  var dpiPad = $('dpiPad'), dpi = { on: false, counts: 0, lockedRaw: false, locked: false };
  function startDpi() {
    dpi.on = true; dpi.counts = 0; dpi.locked = false; dpi.lockedRaw = false;
    $('dpiText').textContent = '計測中… まっすぐ横に動かし、もう一度クリックで終了';
    dpiPad.classList.add('active');
    try {
      var p = dpiPad.requestPointerLock({ unadjustedMovement: true });
      if (p && p.then) p.then(function () { dpi.locked = true; dpi.lockedRaw = true; }, function () {
        try { var q = dpiPad.requestPointerLock(); if (q && q.then) q.then(function () { dpi.locked = true; }, function () {}); } catch (e) {}
      });
      else dpi.locked = true;
    } catch (e) { /* ロック不可: ロックなしで計測 */ }
  }
  function stopDpi() {
    if (!dpi.on) return;
    dpi.on = false; dpiPad.classList.remove('active');
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) {}
    $('dpiText').textContent = 'クリックして計測開始';
    var cm = parseFloat($('dpiCm').value), val = A.dpiFromCounts(dpi.counts, cm);
    if (!(val > 0) || !isFinite(val)) { $('dpiSub').textContent = '動きを検出できませんでした。距離を確認してもう一度。'; return; }
    $('dpiVal').textContent = nf(val, 0);
    $('dCounts').textContent = nf(Math.abs(dpi.counts), 0);
    var near = A.nearestDpi(val); $('dNear').textContent = near ? nf(near, 0) : '規格外';
    $('dMode').textContent = dpi.lockedRaw ? '加速なし(正確)' : (dpi.locked ? '通常(加速の影響あり)' : 'ロックなし(加速の影響あり)');
    $('dpiSub').textContent = cm + ' cm で ' + nf(Math.abs(dpi.counts), 0) + ' カウント';
    var link = $('toCalc'); link.hidden = false; link.href = '../aim-turn/?m=sens&dpi=' + Math.round(near || val);
  }
  dpiPad.addEventListener('mousedown', function (e) { e.preventDefault(); if (e.button !== 0) return; if (dpi.on) stopDpi(); else startDpi(); });
  document.addEventListener('mousemove', function (e) { if (dpi.on) dpi.counts += (e.movementX || 0); });
  document.addEventListener('pointerlockchange', function () { if (dpi.on && !document.pointerLockElement && dpi.locked) stopDpi(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') stopDpi(); });
})();
