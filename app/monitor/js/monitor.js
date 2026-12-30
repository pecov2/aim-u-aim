/*
 * モニター診断
 * 数値で測れるもの: 描画の間隔(=リフレッシュレートの目安)、フレーム落ち、間隔のばらつき。
 * 目で確かめるもの: 残像・応答速度(動く物体)、フレームスキップ(写真で確認)、ドット抜け(単色表示)。
 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var INK = '#17181C', AC = '#FF5A1F', MUTE = '#6F717A';
  var view = 'hz', raf = 0, hz = 60;
  function nf(x, d) { return Number(x).toLocaleString('ja-JP', { maximumFractionDigits: d || 0 }); }
  function fit(cv, h) {
    var r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(r.width * dpr); cv.height = Math.round((h || r.height) * dpr);
    var c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); return { c: c, w: r.width, h: h || r.height };
  }
  var NICE = [30, 50, 60, 75, 90, 100, 120, 144, 165, 170, 180, 200, 240, 280, 300, 360, 390, 480, 500, 540, 600];
  function nice(x) { var b = NICE[0]; NICE.forEach(function (n) { if (Math.abs(n - x) < Math.abs(b - x)) b = n; }); return Math.abs(b - x) / x < 0.04 ? b : Math.round(x); }

  /* ---------- 1. Hz・フレーム ---------- */
  var ft = [], last = 0;
  function hzLoop(now) {
    if (last) ft.push(now - last); last = now;
    if (ft.length > 600) ft.shift();
    if (ft.length > 30 && ft.length % 10 === 0) hzDraw();
    raf = requestAnimationFrame(hzLoop);
  }
  function median(a) { var s = a.slice().sort(function (x, y) { return x - y; }); return s[s.length >> 1]; }
  function hzDraw() {
    var recent = ft.slice(-300), med = median(recent), f = 1000 / med;
    hz = nice(f);
    var drops = recent.filter(function (d) { return d > med * 1.5; }).length;
    var mean = recent.reduce(function (a, b) { return a + b; }, 0) / recent.length;
    var sd = Math.sqrt(recent.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0) / recent.length);
    $('hzVal').textContent = hz;
    $('hzSub').textContent = '1 フレーム 約 ' + nf(med, 2) + ' ms ・ 直近 ' + recent.length + ' フレーム中、落ち ' + drops + ' 回 ・ ばらつき ±' + nf(sd, 2) + ' ms';
    $('hzVerdict').innerHTML = verdict(hz, drops, recent.length, sd, med);
    var g = fit($('hzGraph'), 160), c = g.c, w = g.w, h = g.h, top = Math.max(med * 3, 20);
    c.clearRect(0, 0, w, h);
    c.strokeStyle = '#ECE8DF'; c.lineWidth = 1;
    [med, med * 2].forEach(function (v) { var y = h - v / top * h; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); });
    c.fillStyle = MUTE; c.font = '11px ui-monospace,Menlo,monospace'; c.fillText(nf(med, 1) + 'ms', 4, h - med / top * h - 4); c.fillText(nf(med * 2, 1) + 'ms', 4, h - med * 2 / top * h - 4);
    var bw = w / 300;
    recent.forEach(function (d, i) { var bh = Math.min(h, d / top * h); c.fillStyle = d > med * 1.5 ? AC : INK; c.fillRect(i * bw, h - bh, Math.max(1, bw - .5), bh); });
  }
  function verdict(hz, drops, n, sd, med) {
    var out = [];
    if (hz <= 61) out.push('<b>60Hz で動いています。</b>ゲーミングモニターを使っているなら、Windows の「ディスプレイの詳細設定」でリフレッシュレートが最大になっているか、ケーブル(DisplayPort / HDMI 2.1)が合っているかを確かめてください。');
    else out.push('<b>' + hz + 'Hz で表示できています。</b>');
    var rate = drops / n;
    if (rate > 0.02) out.push('フレーム落ちが多めです(' + nf(rate * 100, 1) + '%)。ほかのタブや録画ソフトを閉じる、ブラウザのハードウェアアクセラレーションを有効にする、で減ることがあります。');
    else out.push('フレーム落ちはほとんどありません。');
    if (sd > med * 0.25) out.push('描画の間隔が不安定です。省電力設定や、G-SYNC / FreeSync とブラウザの組み合わせで起きることがあります。');
    var phone = !matchMedia('(any-pointer:fine)').matches, go = [];
    if (phone) return '<b>いま測っているのは、このスマホやタブレットの画面です。</b>PC のモニターを調べるときは、PC でこのページを開いてください。';
    if (hz <= 61) go.push(['/archives/153/', 'リフレッシュレートを上げる手順']);
    if (rate > 0.02 || sd > med * 0.25) go.push(['/archives/1940/', 'fps とフレームの乱れを直す手順']);
    if (hz > 61 && !go.length) go.push(['/app/hz/', hz + 'Hz の見え方を比べる']);
    return out.join(' ') + '<span class="go-n">' + go.filter(function (x) { return x[1]; }).map(function (x) { return '<a href="' + x[0] + '">' + x[1] + ' →</a>'; }).join('') + '</span>';
  }

  /* ---------- 2. 残像・応答速度 ---------- */
  var mvX = 0;
  var LANES = [
    { bg: '#000000', fg: '#FFFFFF', name: '黒地に白' },
    { bg: '#7F7F7F', fg: '#3F3F3F', name: 'グレー地に暗いグレー' },
    { bg: '#3F3F3F', fg: '#BFBFBF', name: '暗いグレー地に明るいグレー' },
    { bg: '#FFFFFF', fg: '#000000', name: '白地に黒' }
  ];
  function ufo(c, x, y, s, col) {
    c.fillStyle = col;
    c.beginPath(); c.ellipse(x, y, s * 1.1, s * .32, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(x, y - s * .25, s * .5, s * .4, 0, Math.PI, 0); c.fill();
    c.fillRect(x - s * .06, y - s * 1.2, s * .12, s * .5);
  }
  function blurLoop() {
    var cv = $('blurCv'), g = cv._g, c = g.c, w = g.w, lh = g.h / LANES.length;
    var speed = +$('blurSpeed').value, step = speed / hz;     // 1 フレームあたりの移動量を一定にする(=見え方が安定する)
    mvX = (mvX + step) % (w + 120);
    LANES.forEach(function (L, i) {
      c.fillStyle = L.bg; c.fillRect(0, i * lh, w, lh);
      ufo(c, mvX - 60, i * lh + lh * .6, Math.min(36, lh * .36), L.fg);
      c.fillStyle = L.bg === '#FFFFFF' || L.bg === '#7F7F7F' ? 'rgba(0,0,0,.55)' : 'rgba(255,255,255,.6)';
      c.font = '11px ui-monospace,Menlo,monospace'; c.fillText(L.name, 8, i * lh + 14);
    });
    // 目で追うための目印(上)
    c.fillStyle = AC; c.fillRect(mvX - 62, 0, 4, 6);
    $('blurInfo').textContent = speed + ' px/秒 ・ 1 フレームで ' + nf(step, 1) + ' px 移動(' + hz + 'Hz として)';
    raf = requestAnimationFrame(blurLoop);
  }

  /* ---------- 3. フレームスキップ ---------- */
  var fsN = 0;
  function skipLoop() {
    var cv = $('skipCv'), g = cv._g, c = g.c, w = g.w, h = g.h, n = 10, bw = (w - 20) / n;
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    for (var i = 0; i < n; i++) {
      c.fillStyle = i === fsN % n ? '#FFFFFF' : '#1d1d1d';
      c.fillRect(10 + i * bw + 3, 12, bw - 6, h - 40);
    }
    c.fillStyle = '#888'; c.font = '12px ui-monospace,Menlo,monospace'; c.textAlign = 'center';
    c.fillText('フレーム ' + fsN + '   (' + hz + 'Hz)', w / 2, h - 12); c.textAlign = 'left';
    fsN++;
    raf = requestAnimationFrame(skipLoop);
  }

  /* ---------- 4. ドット抜け ---------- */
  var COLORS = ['#000000', '#FFFFFF', '#FF0000', '#00FF00', '#0000FF'], ci = 0;
  function dotShow(i) {
    ci = i; var el = $('dotFull'); el.style.background = COLORS[ci]; el.hidden = false;
    (el.requestFullscreen || el.webkitRequestFullscreen || function () {}).call(el);
  }
  function dotHide() { $('dotFull').hidden = true; if (document.fullscreenElement) document.exitFullscreen(); }
  $('dotFull').addEventListener('click', function () { ci++; if (ci >= COLORS.length) dotHide(); else this.style.background = COLORS[ci]; });
  document.addEventListener('keydown', function (e) { if (!$('dotFull').hidden && e.key === 'Escape') dotHide(); });
  document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement) $('dotFull').hidden = true; });
  document.querySelectorAll('#dotBtns button').forEach(function (b, i) { b.addEventListener('click', function () { dotShow(i); }); });

  /* ---------- 切り替え ---------- */
  function show(v) {
    cancelAnimationFrame(raf); view = v; last = 0;
    ['hz', 'blur', 'skip', 'dot'].forEach(function (k) { $('mv-' + k).hidden = k !== v; });
    if (v === 'hz') { ft = []; raf = requestAnimationFrame(hzLoop); }
    if (v === 'blur') { $('blurCv')._g = fit($('blurCv')); raf = requestAnimationFrame(blurLoop); }
    if (v === 'skip') { $('skipCv')._g = fit($('skipCv')); raf = requestAnimationFrame(skipLoop); }
  }
  document.querySelectorAll('#monTabs button').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('#monTabs button').forEach(function (x) { x.setAttribute('aria-selected', x === b); });
      show(b.dataset.v);
    });
  });
  // Hz は最初に裏で測っておく(残像・スキップの 1 フレームの移動量に使う)
  (function pre() { var t = [], l = 0; function f(n) { if (l) t.push(n - l); l = n; if (t.length < 60) requestAnimationFrame(f); else hz = nice(1000 / median(t)); } requestAnimationFrame(f); })();
  $('blurSpeed').addEventListener('input', function () { $('blurSpeedV').textContent = this.value; });
  $('blurFull').addEventListener('click', function () { var el = $('blurWrap'); (el.requestFullscreen || el.webkitRequestFullscreen || function () {}).call(el); });
  document.addEventListener('fullscreenchange', function () { if (view === 'blur') setTimeout(function () { $('blurCv')._g = fit($('blurCv')); }, 60); });
  addEventListener('resize', function () { if (view === 'blur') $('blurCv')._g = fit($('blurCv')); if (view === 'skip') $('skipCv')._g = fit($('skipCv')); });
  show('hz');
})();
