/*
 * エイムテスト: 反応速度 / トラッキング / フリック / クリック精度
 * 記録はこのブラウザの localStorage にだけ保存する(サーバーには送らない)。
 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var cv = $('atStage'), ctx = cv.getContext('2d');
  var INK = '#17181C', AC = '#FF5A1F', PAPER = '#F4F2EE', MUTE = '#6F717A';
  /* 計測の画面は暗い計器の色にする(共有画像は白のまま) */
  var BG = '#0E0F12', FG = '#F4F2EE', DIM = '#8B8E98', WAIT = '#16181D';
  var W = 0, H = 0, S = 1;                     // CSS ピクセルでの大きさと、900px 幅を 1 とした倍率
  var mouse = { x: -1, y: -1, in: false };
  var cur = null, raf = 0, mode = 'reaction';
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function nf(x, d) { return Number(x).toLocaleString('ja-JP', { maximumFractionDigits: d || 0 }); }

  /* ---------- 記録 ---------- */
  var KEY = 'aim-u-aim-test-v1';
  function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save(db) { try { localStorage.setItem(KEY, JSON.stringify(db)); return true; } catch (e) { return false; } }
  var mem = load();
  function record(key, score, detail) {
    (mem[key] = mem[key] || []).push({ t: Date.now(), s: score, d: detail });
    if (mem[key].length > 50) mem[key] = mem[key].slice(-50);
    var ok = save(mem); renderRecords(); renderShare(); return ok;
  }
  function best(key) {
    var a = mem[key] || []; if (!a.length) return null;
    return a.reduce(function (b, r) { return TESTS[key].lower ? (r.s < b.s ? r : b) : (r.s > b.s ? r : b); });
  }

  /* ---------- 画面 ---------- */
  function resize() {
    var r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    W = r.width; H = r.height; S = W / 900;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!cur) idle();
  }
  function clear(bg) {
    ctx.fillStyle = bg || BG; ctx.fillRect(0, 0, W, H);
    if (bg && bg !== BG && bg !== WAIT) return;
    var g = Math.max(24, 48 * S); ctx.strokeStyle = 'rgba(255,255,255,.045)'; ctx.lineWidth = 1; ctx.beginPath();
    for (var x = (W / 2) % g; x < W; x += g) { ctx.moveTo(Math.round(x) + .5, 0); ctx.lineTo(Math.round(x) + .5, H); }
    for (var y = (H / 2) % g; y < H; y += g) { ctx.moveTo(0, Math.round(y) + .5); ctx.lineTo(W, Math.round(y) + .5); }
    ctx.stroke();
  }
  function text(t, x, y, size, color, weight) {
    ctx.fillStyle = color || FG; ctx.font = (weight || 800) + ' ' + Math.round(size * Math.max(.7, S)) + 'px "Archivo","Noto Sans JP",system-ui,sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, x, y);
  }
  function target(x, y, r, hot) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = hot ? AC : FG; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r * .55, 0, Math.PI * 2); ctx.fillStyle = BG; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r * .22, 0, Math.PI * 2); ctx.fillStyle = AC; ctx.fill();
  }
  function hud(left, right) {
    ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.fillRect(0, 0, W, 34);
    ctx.font = '500 12px "JetBrains Mono",ui-monospace,Menlo,monospace'; ctx.fillStyle = DIM; ctx.textBaseline = 'middle';
    ctx.textAlign = 'left'; ctx.fillText(left, 40, 17); ctx.textAlign = 'right'; ctx.fillText(right, W - 16, 17);
  }
  function idle() {
    clear();
    var t = TESTS[mode];
    var F = Math.max(.7, S);
    text(t.name, W / 2, H / 2 - 40 * F, 34, FG, 900);
    text(t.how, W / 2, H / 2 + 6 * F, 15, DIM, 500);
    text('クリックでスタート', W / 2, H / 2 + 50 * F, 18, AC, 900);
  }
  function stop() { cancelAnimationFrame(raf); cur = null; }
  function loop(fn) { var last = performance.now(); function f(now) { var dt = Math.min(.05, (now - last) / 1000); last = now; if (fn(dt, now) !== false) raf = requestAnimationFrame(f); } raf = requestAnimationFrame(f); }

  function finish(key, score, detail, lines) {
    stop();
    var b0 = best(key), ok = record(key, score, detail), b1 = best(key), isBest = b1 && b1.s === score && (!b0 || b0.s !== score);
    clear();
    text(TESTS[key].name + ' の結果', W / 2, H / 2 - 92 * S, 16, DIM, 700);
    text(TESTS[key].fmt(score), W / 2, H / 2 - 40 * S, 58, FG, 900);
    lines.forEach(function (l, i) { text(l, W / 2, H / 2 + (14 + i * 26) * S, 15, DIM, 600); });
    text(isBest ? '自己ベスト更新!' : (b1 ? '自己ベスト ' + TESTS[key].fmt(b1.s) : ''), W / 2, H / 2 + (24 + lines.length * 26) * S, 16, AC, 900);
    text('クリックでもう一度', W / 2, H - 30 * S, 14, DIM, 700);
    $('atLast').innerHTML = '<span class="lbl">' + TESTS[key].name + '</span><span class="big">' + TESTS[key].fmt(score) + '</span><span class="sub">' + lines.join(' ・ ') + (ok ? '' : '<br>この画面では記録を保存できませんでした') + '</span>';
    done = true;
  }
  var done = false;

  /* ---------- 1. 反応速度 ---------- */
  var reaction = {
    start: function () {
      var st = { round: 0, times: [], phase: 'wait', goAt: 0, early: 0 };
      cur = st; next();
      function next() {
        st.phase = 'wait'; st.goAt = performance.now() + rnd(1200, 3600);
        loop(function (dt, now) {
          if (cur !== st) return false;
          if (st.phase === 'wait' && now >= st.goAt) { st.phase = 'go'; st.shown = now; }
          if (st.phase === 'wait') { clear(WAIT); text('オレンジになったらクリック', W / 2, H / 2, 24, FG, 900); hud('反応速度  ' + (st.round + 1) + ' / 5', st.early ? 'フライング ' + st.early : ''); }
          else if (st.phase === 'go') { clear(AC); text('クリック!', W / 2, H / 2, 44, '#fff', 900); }
          return st.phase !== 'shown';
        });
      }
      st.click = function (now) {
        if (st.phase === 'wait') { st.early++; stop(); cur = st; clear(); text('早すぎ! もう一度', W / 2, H / 2, 26, AC, 900); setTimeout(function () { if (cur === st) next(); }, 900); return; }
        if (st.phase === 'go') {
          var ms = now - st.shown; st.times.push(ms); st.round++; st.phase = 'shown'; stop(); cur = st;
          clear(); text(nf(ms) + ' ms', W / 2, H / 2, 48, FG, 900);
          if (st.round >= 5) {
            var avg = st.times.reduce(function (a, b) { return a + b; }, 0) / st.times.length;
            setTimeout(function () { finish('reaction', Math.round(avg), { times: st.times.map(Math.round), early: st.early },
              ['最速 ' + nf(Math.min.apply(null, st.times)) + ' ms', 'フライング ' + st.early + ' 回', reactionLabel(avg)]); }, 600);
          } else setTimeout(function () { if (cur === st) next(); }, 800);
        }
      };
    }
  };
  function reactionLabel(ms) { return ms < 200 ? 'かなり速い' : ms < 250 ? '速い' : ms < 300 ? 'ふつう' : 'ゆっくりめ'; }

  /* ---------- 2. トラッキング ---------- */
  var tracking = {
    start: function () {
      var dur = 20, st = { t: 0, on: 0, x: W / 2, y: H / 2, vx: 260, vy: 0, ax: 0, ay: 0, next: 0 };
      cur = st;
      loop(function (dt) {
        if (cur !== st) return false;
        st.t += dt; st.next -= dt;
        if (st.next <= 0) { var a = rnd(0, Math.PI * 2), m = rnd(500, 1300) * S; st.ax = Math.cos(a) * m; st.ay = Math.sin(a) * m; st.next = rnd(.25, .8); }
        st.vx += st.ax * dt; st.vy += st.ay * dt;
        var sp = Math.hypot(st.vx, st.vy), mx = 430 * S, mn = 180 * S;
        if (sp > mx) { st.vx *= mx / sp; st.vy *= mx / sp; } else if (sp < mn && sp > 0) { st.vx *= mn / sp; st.vy *= mn / sp; }
        var r = 26 * S, top = 34 + r;
        st.x += st.vx * dt; st.y += st.vy * dt;
        if (st.x < r) { st.x = r; st.vx = Math.abs(st.vx); } if (st.x > W - r) { st.x = W - r; st.vx = -Math.abs(st.vx); }
        if (st.y < top) { st.y = top; st.vy = Math.abs(st.vy); } if (st.y > H - r) { st.y = H - r; st.vy = -Math.abs(st.vy); }
        var hot = mouse.in && Math.hypot(mouse.x - st.x, mouse.y - st.y) <= r;
        if (hot) st.on += dt;
        clear(); target(st.x, st.y, r, hot);
        hud('トラッキング  残り ' + Math.max(0, dur - st.t).toFixed(1) + ' 秒', '的の上 ' + nf(st.on / Math.max(.001, st.t) * 100) + '%');
        ctx.fillStyle = AC; ctx.fillRect(0, 34, W * Math.min(1, st.t / dur), 3);
        if (st.t >= dur) {
          var pct = st.on / st.t * 100;
          finish('tracking', Math.round(pct * 10) / 10, { sec: dur }, ['20 秒のうち ' + nf(st.on, 1) + ' 秒、的の上にいました', trackLabel(pct)]);
          return false;
        }
      });
      st.click = function () {};
    }
  };
  function trackLabel(p) { return p >= 70 ? 'かなり正確' : p >= 55 ? '正確' : p >= 40 ? 'ふつう' : '伸びしろあり'; }

  /* ---------- 3. フリック ---------- */
  var flick = {
    start: function () {
      var N = 20, st = { n: 0, hits: 0, miss: 0, times: [], spawn: 0, x: 0, y: 0, start: performance.now() };
      cur = st; spawn();
      function spawn() {
        var r = 24 * S, px = st.x || W / 2, py = st.y || H / 2, x, y, k = 0;
        do { x = rnd(r + 10, W - r - 10); y = rnd(34 + r + 10, H - r - 10); k++; } while (Math.hypot(x - px, y - py) < Math.min(W, H) * .35 && k < 50);
        st.x = x; st.y = y; st.r = r; st.spawn = performance.now();
      }
      loop(function () {
        if (cur !== st) return false;
        clear(); target(st.x, st.y, st.r, false);
        hud('フリック  ' + (st.n + 1) + ' / ' + N, '命中 ' + st.hits + ' ・ ミス ' + st.miss);
      });
      st.click = function (now) {
        if (Math.hypot(mouse.x - st.x, mouse.y - st.y) <= st.r) {
          st.times.push(now - st.spawn); st.hits++; st.n++;
          if (st.n >= N) {
            var avg = st.times.reduce(function (a, b) { return a + b; }, 0) / st.times.length, acc = st.hits / (st.hits + st.miss);
            var score = Math.round(acc * 60000 / avg);
            finish('flick', score, { avg: Math.round(avg), acc: Math.round(acc * 1000) / 10 }, ['1 発あたり平均 ' + nf(avg) + ' ms', '命中率 ' + nf(acc * 100, 1) + '%(ミス ' + st.miss + ' 回)']);
          } else spawn();
        } else st.miss++;
      };
    }
  };

  /* ---------- 4. クリック精度 ---------- */
  var precision = {
    start: function () {
      var N = 30, st = { n: 0, hits: 0, offs: [], list: [] };
      cur = st;
      function add() {
        var r = rnd(9, 16) * S, x, y, k = 0;
        do { x = rnd(r + 10, W - r - 10); y = rnd(34 + r + 10, H - r - 10); k++; }
        while (st.list.some(function (t) { return Math.hypot(t.x - x, t.y - y) < t.r + r + 30; }) && k < 60);
        st.list.push({ x: x, y: y, r: r });
      }
      add(); add(); add();
      loop(function () {
        if (cur !== st) return false;
        clear(); st.list.forEach(function (t) { target(t.x, t.y, t.r, false); });
        hud('クリック精度  ' + Math.min(N, st.n + 1) + ' / ' + N, '命中 ' + st.hits);
      });
      st.click = function () {
        // いちばん近い的を狙ったクリックとして判定する
        var bi = -1, bd = 1e9;
        st.list.forEach(function (t, i) { var d = Math.hypot(mouse.x - t.x, mouse.y - t.y) / t.r; if (d < bd) { bd = d; bi = i; } });
        st.n++;
        if (bd <= 1) { st.hits++; st.offs.push(bd); st.list.splice(bi, 1); add(); }
        if (st.n >= N) {
          var rate = st.hits / N, off = st.offs.length ? st.offs.reduce(function (a, b) { return a + b; }, 0) / st.offs.length : 1;
          var score = Math.round(rate * (1 - off / 2) * 1000) / 10;
          finish('precision', score, { rate: Math.round(rate * 1000) / 10, off: Math.round(off * 100) },
            ['命中率 ' + nf(rate * 100, 1) + '%', '当たったときの中心からのずれ 平均 ' + nf(off * 100) + '%(的の半径に対して)']);
        }
      };
    }
  };

  var TESTS = {
    reaction: { name: '反応速度', how: '画面がオレンジになったら、すぐにクリック(5 回)', run: reaction, lower: true, fmt: function (s) { return nf(s) + ' ms'; } },
    tracking: { name: 'トラッキング', how: '動き回る的に、20 秒間カーソルを重ね続ける', run: tracking, fmt: function (s) { return nf(s, 1) + ' %'; } },
    flick: { name: 'フリック', how: '出てくる的を、できるだけ速く正確にクリック(20 個)', run: flick, fmt: function (s) { return nf(s) + ' 点'; } },
    precision: { name: 'クリック精度', how: '小さな的の中心を狙ってクリック(30 回)', run: precision, fmt: function (s) { return nf(s, 1) + ' 点'; } }
  };

  /* ---------- 記録の表示 ---------- */
  function spark(arr, lower) {
    if (arr.length < 2) return '';
    var v = arr.map(function (r) { return r.s; }), mn = Math.min.apply(null, v), mx = Math.max.apply(null, v), w = 160, h = 36;
    var pts = v.map(function (s, i) { var y = mx === mn ? h / 2 : (lower ? (s - mn) / (mx - mn) : (mx - s) / (mx - mn)) * (h - 6) + 3; return (i / (v.length - 1) * w).toFixed(1) + ',' + y.toFixed(1); });
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" class="at-spark"><polyline points="' + pts.join(' ') + '" fill="none" stroke="#FF5A1F" stroke-width="2"/></svg>';
  }
  function renderRecords() {
    $('atRecords').innerHTML = Object.keys(TESTS).map(function (k) {
      var a = mem[k] || [], b = best(k), t = TESTS[k];
      var last = a.slice(-5).reverse().map(function (r) { var d = new Date(r.t); return '<li><span>' + (d.getMonth() + 1) + '/' + d.getDate() + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2) + '</span><b>' + t.fmt(r.s) + '</b></li>'; }).join('');
      return '<div class="at-rec"><h3>' + t.name + '</h3><p class="at-best"><small>自己ベスト</small>' + (b ? t.fmt(b.s) : '—') + '</p>' +
        '<p class="at-cnt">' + a.length + ' 回' + (t.lower ? '(小さいほど良い)' : '') + '</p>' + spark(a.slice(-20), t.lower) + (last ? '<ol>' + last + '</ol>' : '') + '</div>';
    }).join('');
  }


  /* ---------- 共有 ---------- */
  var SK = { reaction: 'r', tracking: 't', flick: 'f', precision: 'p' };
  function bestAll() { var o = {}; Object.keys(TESTS).forEach(function (k) { var b = best(k); if (b) o[k] = b.s; }); return o; }
  function shareUrl(o) {
    var q = Object.keys(o).map(function (k) { return SK[k] + o[k]; }).join('_');
    return location.origin + location.pathname + '?s=' + q;
  }
  function parseShare() {
    var q = new URLSearchParams(location.search).get('s'); if (!q) return null;
    var o = {};
    q.split('_').forEach(function (part) {
      var k = Object.keys(SK).filter(function (x) { return SK[x] === part[0]; })[0], v = parseFloat(part.slice(1));
      if (k && isFinite(v) && v >= 0 && v < 100000) o[k] = v;
    });
    return Object.keys(o).length ? o : null;
  }
  function shareText(o) {
    return 'エイムテストの自己ベスト\n' + Object.keys(TESTS).filter(function (k) { return o[k] != null; }).map(function (k) { return TESTS[k].name + ' ' + TESTS[k].fmt(o[k]); }).join(' / ') + '\n#AIMUNIVERSITY';
  }
  function card(o) {
    var c = document.createElement('canvas'), w = 1200, h = 630; c.width = w; c.height = h;
    var x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    x.fillStyle = INK; x.fillRect(0, 0, w, 14); x.fillStyle = AC; x.fillRect(0, 14, 260, 6);
    x.font = '700 22px ui-monospace,Menlo,monospace'; x.fillStyle = MUTE; x.fillText('AIM UNIVERSITY ・ AIM TEST', 60, 80);
    x.font = '900 64px "Archivo","Noto Sans JP",system-ui,sans-serif'; x.fillStyle = INK; x.fillText('エイムテスト 自己ベスト', 60, 160);
    Object.keys(TESTS).forEach(function (k, i) {
      var cx = 60 + (i % 2) * 560, cy = 230 + Math.floor(i / 2) * 170;
      x.strokeStyle = '#E3E0DA'; x.lineWidth = 2; x.strokeRect(cx, cy, 520, 140);
      x.font = '800 26px "Noto Sans JP",system-ui,sans-serif'; x.fillStyle = MUTE; x.fillText(TESTS[k].name, cx + 28, cy + 46);
      x.font = '900 64px "Archivo","Noto Sans JP",system-ui,sans-serif'; x.fillStyle = o[k] != null ? AC : '#CFCBC2';
      x.fillText(o[k] != null ? TESTS[k].fmt(o[k]) : '—', cx + 28, cy + 114);
    });
    x.font = '700 22px ui-monospace,Menlo,monospace'; x.fillStyle = MUTE; x.fillText('aim.u-aim.com/app/aim-test/', 60, h - 30);
    return c;
  }
  function renderShare() {
    var o = bestAll(), has = Object.keys(o).length;
    $('atShare').hidden = !has;
    if (!has) return;
    var url = shareUrl(o);
    $('atShareUrl').value = url;
    $('atShareX').href = 'https://x.com/intent/post?text=' + encodeURIComponent(shareText(o)) + '&url=' + encodeURIComponent(url);
    $('atShareNative').hidden = !navigator.share;
  }
  function showShared() {
    var o = parseShare(); if (!o) return;
    var mine = bestAll();
    $('atShared').hidden = false;
    $('atSharedBody').innerHTML = Object.keys(TESTS).filter(function (k) { return o[k] != null; }).map(function (k) {
      var t = TESTS[k], m = mine[k], cmp = '';
      if (m != null) { var win = t.lower ? m < o[k] : m > o[k]; cmp = '<small>あなた ' + t.fmt(m) + (m === o[k] ? '(同じ)' : win ? '(勝ち)' : '(負け)') + '</small>'; }
      return '<div><span>' + t.name + '</span><b>' + t.fmt(o[k]) + '</b>' + cmp + '</div>';
    }).join('');
  }
  $('atShareCopy').addEventListener('click', function () {
    var b = this, v = $('atShareUrl').value;
    (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(function () { b.textContent = 'コピーしました'; }, function () { $('atShareUrl').select(); b.textContent = '選択しました'; });
    setTimeout(function () { b.textContent = 'リンクをコピー'; }, 2000);
  });
  $('atShareImg').addEventListener('click', function () {
    var a = document.createElement('a'); a.download = 'aim-test.png'; a.href = card(bestAll()).toDataURL('image/png'); a.click();
  });
  $('atShareNative').addEventListener('click', function () {
    var o = bestAll(), url = shareUrl(o);
    card(o).toBlob(function (blob) {
      var data = { title: 'エイムテスト', text: shareText(o), url: url };
      try { var f = new File([blob], 'aim-test.png', { type: 'image/png' }); if (navigator.canShare && navigator.canShare({ files: [f] })) data.files = [f]; } catch (e) {}
      navigator.share(data).catch(function () {});
    });
  });

  /* ---------- 操作 ---------- */
  function pos(e) { var r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; mouse.in = mouse.x >= 0 && mouse.y >= 0 && mouse.x <= W && mouse.y <= H; }
  cv.addEventListener('pointermove', pos);
  cv.addEventListener('pointerleave', function () { mouse.in = false; });
  cv.addEventListener('pointerdown', function (e) {
    e.preventDefault(); pos(e);
    if (cur && cur.click) { cur.click(performance.now()); return; }
    if (!cur) { done = false; TESTS[mode].run.start(); }
  });
  cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  document.querySelectorAll('#atTabs button').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('#atTabs button').forEach(function (x) { x.setAttribute('aria-selected', x === b); });
      stop(); mode = b.dataset.t; idle();
    });
  });
  var armed = false;
  $('atReset').addEventListener('click', function () {
    if (!armed) { armed = true; this.textContent = 'もう一度押すと全部消えます'; var me = this; setTimeout(function () { armed = false; me.textContent = '記録をすべて消す'; }, 3000); return; }
    mem = {}; save(mem); renderRecords(); renderShare(); armed = false; this.textContent = '記録をすべて消す';
  });
  $('atFull').addEventListener('click', function () { var el = $('atWrap'); (el.requestFullscreen || el.webkitRequestFullscreen || function () {}).call(el); });
  addEventListener('resize', function () { var c = cur; resize(); if (c && !done) { /* 途中で大きさが変わったらやり直し */ stop(); idle(); } });
  document.addEventListener('fullscreenchange', function () { setTimeout(resize, 50); });
  resize(); renderRecords(); renderShare(); showShared();
})();
