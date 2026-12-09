/*
 * Hz(リフレッシュレート)の違いを見せるツール
 * - あなたのモニターの Hz を requestAnimationFrame の間隔から推定する
 * - 各 Hz のレーンでは、そのHzのタイミングでしか位置を更新しない(サンプル&ホールド)ので、
 *   低い Hz ほど「カクカク」と大きく飛んで見える。ただしモニターの Hz を超える表示はできない。
 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var STD = [60, 75, 100, 120, 144, 165, 170, 180, 200, 240, 280, 300, 360, 480, 500, 540, 600];
  var LANES = [30, 60, 144, 240, 360, 540];
  var AC = '#FF5A1F', INK = '#17181C', MUTE = '#9A9CA3', LINE = '#E3E0DA', PAPER = '#F4F2EE';
  function nf(x, d) { return Number(x).toLocaleString('ja-JP', { minimumFractionDigits: d, maximumFractionDigits: d }); }

  /* ---------- モニターの Hz を測る ---------- */
  var deltas = [], prev = 0, monitorHz = 0;
  function nearestStd(hz) {
    var best = hz, err = Infinity;
    STD.forEach(function (s) { var e = Math.abs(s - hz) / s; if (e < err) { err = e; best = s; } });
    return err < 0.06 ? best : Math.round(hz);
  }
  function measure(t) {
    if (prev) { var d = t - prev; if (d > 0.5 && d < 60) deltas.push(d); if (deltas.length > 240) deltas.shift(); }
    prev = t;
    if (deltas.length >= 60) {
      var s = deltas.slice().sort(function (a, b) { return a - b; });
      var med = s[Math.floor(s.length / 2)];
      monitorHz = nearestStd(1000 / med);
      $('myHz').textContent = nf(monitorHz, 0);
      $('myHzSub').textContent = '1コマ ' + nf(1000 / monitorHz, 2) + ' ms ごとに画面が切り替わっています';
    }
  }

  /* ---------- レーンの描画 ---------- */
  var cv = $('lanes'), ctx = cv.getContext('2d');
  var speed = +$('speed').value, trail = $('trail').checked, running = true, t0 = performance.now(), paused = 0;
  var W = 0, H = 0, LH = 0, dpr = 1;
  function resize() {
    dpr = window.devicePixelRatio || 1;
    var r = cv.getBoundingClientRect();
    W = r.width; LH = W < 560 ? 64 : 76; H = LH * LANES.length;
    cv.style.height = H + 'px';
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function target(x, y, r, alpha) {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - r - 6, y); ctx.lineTo(x - r + 5, y); ctx.moveTo(x + r - 5, y); ctx.lineTo(x + r + 6, y);
    ctx.moveTo(x, y - r - 6); ctx.lineTo(x, y - r + 5); ctx.moveTo(x, y + r - 5); ctx.lineTo(x, y + r + 6); ctx.stroke();
    ctx.fillStyle = AC; ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  function draw(now) {
    measure(now);
    var t = (running ? now - t0 : paused) / 1000;
    ctx.clearRect(0, 0, W, H);
    var labelW = W < 560 ? 76 : 120, track = W - labelW - 40, r = W < 560 ? 9 : 12;
    LANES.forEach(function (hz, i) {
      var y = i * LH, cy = y + LH / 2;
      ctx.fillStyle = i % 2 ? '#fff' : PAPER; ctx.fillRect(0, y, W, LH);
      ctx.strokeStyle = LINE; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, y + LH - .5); ctx.lineTo(W, y + LH - .5); ctx.stroke();
      // ラベル
      var over = monitorHz && hz > monitorHz;
      ctx.fillStyle = over ? MUTE : INK;
      ctx.font = '900 ' + (W < 560 ? 17 : 22) + 'px Archivo, "Hiragino Sans", sans-serif';
      ctx.textBaseline = 'middle'; ctx.fillText(hz + 'Hz', 14, cy - 8);
      ctx.font = (W < 560 ? 10 : 11) + 'px ui-monospace, Menlo, monospace'; ctx.fillStyle = MUTE;
      ctx.fillText(nf(1000 / hz, 1) + 'ms/コマ', 14, cy + 13);
      // このレーンで「表示される」コマ: hz と モニターの Hz の小さい方
      var eff = monitorHz ? Math.min(hz, monitorHz) : hz;
      var dist = track - 2 * r, period = (dist * 2) / speed;      // 往復
      function posAt(tt) {
        var ph = (tt % period) / period, d = ph < .5 ? ph * 2 : 2 - ph * 2;
        return labelW + 20 + r + d * dist;
      }
      var tq = Math.floor(t * eff) / eff;                          // サンプル&ホールド
      if (trail) for (var k = 4; k >= 1; k--) target(posAt(tq - k / eff), cy, r, .1 + (4 - k) * .05);
      target(posAt(tq), cy, r, 1);
      if (over) {
        ctx.font = '700 11px "Hiragino Sans", sans-serif'; ctx.fillStyle = AC; ctx.textAlign = 'right';
        ctx.fillText('このモニターでは ' + monitorHz + 'Hz 相当で表示', W - 12, y + 14); ctx.textAlign = 'left';
      }
    });
    requestAnimationFrame(draw);
  }

  /* ---------- 2つの Hz を比べる ---------- */
  function compare() {
    var a = +$('hzA').value, b = +$('hzB').value;
    if (!(a > 0) || !(b > 0)) return;
    var fa = 1000 / a, fb = 1000 / b, lo = Math.min(a, b), hi = Math.max(a, b);
    $('cmpA').textContent = nf(fa, 2) + ' ms'; $('cmpB').textContent = nf(fb, 2) + ' ms';
    $('cmpDiff').textContent = nf(Math.abs(fa - fb), 2) + ' ms';
    $('cmpRatio').textContent = nf(hi / lo, 2) + ' 倍';
    var px = 1920 / 1; // 1秒で画面(1920px)を横切る敵
    $('cmpText').textContent = '1秒で画面を横切る敵は、' + lo + 'Hz では1コマごとに約 ' + nf(px / lo, 0) + 'px、' + hi + 'Hz では約 ' + nf(px / hi, 0) +
      'px ずつ動いて見えます。次の画面が出るまでの待ち時間は、1コマあたり最大 ' + nf(Math.abs(fa - fb), 2) + 'ms 縮まります。';
  }

  /* ---------- 表 ---------- */
  $('hzTbl').querySelector('tbody').innerHTML = [60, 120, 144, 165, 240, 280, 360, 480, 540].map(function (hz) {
    return '<tr><td><b>' + hz + 'Hz</b></td><td class="num">' + nf(1000 / hz, 2) + ' ms</td><td class="num">' + hz + ' 枚</td><td class="num">' + nf(1920 / hz, 1) + ' px</td></tr>';
  }).join('');

  /* ---------- イベント ---------- */
  $('speed').addEventListener('input', function () { speed = +this.value; $('speedVal').textContent = speed + ' px/秒'; });
  $('trail').addEventListener('change', function () { trail = this.checked; });
  $('btnPause').onclick = function () {
    if (running) { paused = performance.now() - t0; running = false; this.textContent = '再生'; }
    else { t0 = performance.now() - paused; running = true; this.textContent = '一時停止'; }
  };
  ['hzA', 'hzB'].forEach(function (id) { $(id).addEventListener('input', compare); });
  addEventListener('resize', resize);
  $('speedVal').textContent = speed + ' px/秒';
  resize(); compare(); requestAnimationFrame(draw);
})();
