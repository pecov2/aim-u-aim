/*
 * エイムテストの「撃つ画面」。入力を読み、的を動かし、成績を出す。記録と見せかたは page.js が受け持つ。
 *
 * 時間の測りかた
 *   ・始まり: 的を描いたコマの時刻(requestAnimationFrame に渡される時刻)。画面に出るのは、早くてもその 1 コマあと
 *   ・終わり: クリックのイベントが持っている時刻(event.timeStamp)。処理が混んでいても、押した瞬間の時刻がずれない
 *   ・当たり判定は毎フレームではなく、押した瞬間のカーソルの位置で行う。追う種目は「最後に描いた位置」と比べる
 */
(function () {
  'use strict';
  var C = window.AimCore, $ = function (id) { return document.getElementById(id); };
  var host = $('axHost'), range = $('axRange'), cv = $('axCv'), ctx = cv.getContext('2d', { alpha: false });
  var AC = '#FF5A1F', BG = '#0B0C0F', FIELD = '#101116', FG = '#F4F2EE', DIM = '#9497A1', LINE = 'rgba(255,255,255,.06)';
  var MONO = '"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace', HEAD = '"Archivo","Noto Sans JP",system-ui,sans-serif';
  var chromium = !!navigator.userAgentData || /Chrome\//.test(navigator.userAgent);
  var W = 0, H = 0, G = null, raf = 0, TOP = 52;
  var opt = { way: 'c', deg: 0.0154, snd: false, full: false, cross: 'cross', color: '#3DF58B' };
  var FIELDS = { c: { w: 1600, h: 900 }, t: { w: 900, h: 1200 }, v: { w: 1600, h: 900 } };
  var cb = {};

  function ts(e) { var n = performance.now(), t = e.timeStamp; return t > 0 && Math.abs(n - t) < 1000 ? t : n; }

  /* ---------- 音(既定は切) ---------- */
  var ac = null;
  function beep(f, len, type, vol) {
    if (!opt.snd) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
      var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = type || 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .7, t + len);
      g.gain.setValueAtTime(vol || .12, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len);
    } catch (e) {}
  }

  /* ---------- 画面 ---------- */
  function size() {
    var r = range.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
    if (!r.width) return; W = r.width; H = r.height; cv.width = Math.round(W * d); cv.height = Math.round(H * d); ctx.setTransform(d, 0, 0, d, 0, 0);
    if (!G) return;
    var f = FIELDS[G.way], pad = W < 700 ? 8 : 20, aw = W - pad * 2, ah = H - TOP - pad;
    G.sc = Math.min(aw / f.w, ah / f.h); G.ox = (W - f.w * G.sc) / 2; G.oy = TOP + (ah - f.h * G.sc) / 2;
    G.cy = TOP + (H - TOP) / 2; G.fl = Math.min((H - TOP) * 16 / 9, W) / 2 / Math.tan(51.5 * Math.PI / 180);
  }
  var RAD = Math.PI / 180;
  function project(x, y) {   /* 目盛りの位置 → 画面。奥行き z も返す(0 以下は後ろ) */
    if (G.way !== 'v') return { x: G.ox + x * G.sc, y: G.oy + y * G.sc, z: 1 };
    var yw = (x - G.aim.x) * C.DEG * RAD, p = y * C.DEG * RAD, q = G.aim.y * C.DEG * RAD, cp = Math.cos(p), X = cp * Math.sin(yw), z0 = cp * Math.cos(yw), Y = Math.sin(p);
    var y2 = Y * Math.cos(q) - z0 * Math.sin(q), z2 = Y * Math.sin(q) + z0 * Math.cos(q);
    return { x: W / 2 + G.fl * X / Math.max(z2, .01), y: G.cy + G.fl * y2 / Math.max(z2, .01), z: z2 };
  }
  function off(t) { /* 照準から見た的の中心(目盛り) */
    var dx = t.x - G.aim.x, dy = t.y - G.aim.y; if (G.way === 'v') dx *= Math.cos((t.y + G.aim.y) / 2 * C.DEG * RAD);
    return { x: dx, y: dy, d: Math.hypot(dx, dy) };
  }
  var ROOM = (function () { /* 3D の部屋の線(m)。床・天井・前後左右の壁 */
    var L = [], X = 14, F = 1.7, T = -4.3, Z0 = -14, Z1 = 14, i;
    for (i = -X; i <= X; i += 2) { L.push([i, F, Z0, i, F, Z1, 1], [i, F, Z1, i, T, Z1, 0], [i, F, Z0, i, T, Z0, 0], [i, T, Z0, i, T, Z1, 2]); }
    for (i = Z0; i <= Z1; i += 2) { L.push([-X, F, i, X, F, i, 1], [-X, F, i, -X, T, i, 0], [X, F, i, X, T, i, 0]); }
    for (i = T; i <= F; i += 2) L.push([-X, i, Z1, X, i, Z1, 0], [-X, i, Z0, X, i, Z0, 0], [-X, i, Z0, -X, i, Z1, 0], [X, i, Z0, X, i, Z1, 0]);
    return L;
  })();
  function room() {
    var a = G.aim.x * C.DEG * RAD, q = G.aim.y * C.DEG * RAD, ca = Math.cos(a), sa = Math.sin(a), cq = Math.cos(q), sq = Math.sin(q), N = .15, f = G.fl;
    ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    var hy = G.cy - f * Math.tan(q), g = ctx.createLinearGradient(0, hy, 0, hy + H * .7); g.addColorStop(0, '#0D0E12'); g.addColorStop(1, '#1A1410'); ctx.fillStyle = g; ctx.fillRect(0, Math.max(0, hy), W, H);
    [0, 1, 2].forEach(function (kind) {
      ctx.strokeStyle = kind === 1 ? 'rgba(255,120,70,.17)' : kind === 2 ? 'rgba(255,255,255,.03)' : 'rgba(255,255,255,.085)'; ctx.lineWidth = 1; ctx.beginPath();
      for (var i = 0; i < ROOM.length; i++) {
        var s = ROOM[i]; if (s[6] !== kind) continue;
        var x1 = s[0] * ca - s[2] * sa, z1 = s[0] * sa + s[2] * ca, x2 = s[3] * ca - s[5] * sa, z2 = s[3] * sa + s[5] * ca, y1 = s[1] * cq - z1 * sq, w1 = s[1] * sq + z1 * cq, y2 = s[4] * cq - z2 * sq, w2 = s[4] * sq + z2 * cq;
        if (w1 < N && w2 < N) continue;
        if (w1 < N) { var k = (N - w1) / (w2 - w1); x1 += (x2 - x1) * k; y1 += (y2 - y1) * k; w1 = N; } else if (w2 < N) { var m = (N - w2) / (w1 - w2); x2 += (x1 - x2) * m; y2 += (y1 - y2) * m; w2 = N; }
        ctx.moveTo(W / 2 + f * x1 / w1, G.cy + f * y1 / w1); ctx.lineTo(W / 2 + f * x2 / w2, G.cy + f * y2 / w2);
      }
      ctx.stroke();
    });
  }
  function back() {
    G.vis = [];
    if (G.way === 'v') { room(); return; }
    ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    var f = FIELDS[G.way], w = f.w * G.sc, h = f.h * G.sc, g = 100 * G.sc, x, y;
    ctx.fillStyle = FIELD; ctx.fillRect(G.ox, G.oy, w, h); ctx.strokeStyle = LINE; ctx.lineWidth = 1; ctx.beginPath();
    for (x = g; x < w - 1; x += g) { ctx.moveTo(Math.round(G.ox + x) + .5, G.oy); ctx.lineTo(Math.round(G.ox + x) + .5, G.oy + h); }
    for (y = g; y < h - 1; y += g) { ctx.moveTo(G.ox, Math.round(G.oy + y) + .5); ctx.lineTo(G.ox + w, Math.round(G.oy + y) + .5); }
    ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.strokeRect(G.ox + .5, G.oy + .5, w - 1, h - 1);
    ctx.strokeStyle = AC; ctx.lineWidth = 2; ctx.beginPath(); var c = 16;
    [[G.ox, G.oy, 1, 1], [G.ox + w, G.oy, -1, 1], [G.ox, G.oy + h, 1, -1], [G.ox + w, G.oy + h, -1, -1]].forEach(function (q) { ctx.moveTo(q[0] + q[2] * c, q[1]); ctx.lineTo(q[0], q[1]); ctx.lineTo(q[0], q[1] + q[3] * c); }); ctx.stroke();
  }
  function rad(p, r) { return G.way === 'v' ? G.fl * Math.tan(r * C.DEG * RAD) / p.z : r * G.sc; }
  function disc(t, look) {
    G.vis.push(t);
    var p = project(t.x, t.y); if (p.z <= .05) return; var r = rad(p, t.r), st = 1, an = 0;
    if (G.way === 'v') { st = 1 / p.z; an = Math.atan2(p.y - G.cy, p.x - W / 2); }
    function ring(k, col) { ctx.beginPath(); ctx.ellipse(p.x, p.y, r * k * st, r * k, an, 0, 6.2832); ctx.fillStyle = col; ctx.fill(); }
    ring(1, look === 'hot' ? AC : look === 'dim' ? '#5B5E68' : FG); ring(.6, look === 'hot' ? '#FFF' : BG); ring(.24, AC);
    return { x: p.x, y: p.y, r: r };
  }
  function arc(p, k, col, w) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r + (w || 3) + 3, -1.5708, -1.5708 + 6.2832 * C.clamp(k, 0, 1)); ctx.strokeStyle = col; ctx.lineWidth = w || 3; ctx.stroke(); }
  function body(t, hot) { /* 人の形に近い、縦長の的 */
    G.vis.push(t);
    var p = project(t.x, t.y); if (p.z <= .05) return; var w = rad(p, t.hw), h = rad(p, t.hh), hr = w * .62;
    ctx.fillStyle = hot ? AC : FG; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(p.x - w, p.y - h, w * 2, h * 2, w); else ctx.rect(p.x - w, p.y - h, w * 2, h * 2); ctx.fill();
    ctx.fillStyle = hot ? '#fff' : BG; ctx.beginPath(); ctx.arc(p.x, p.y - h + w, hr, 0, 6.2832); ctx.fill();
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(p.x - hr, p.y - h + w * 1.85, hr * 2, h * 2 - w * 2.25, hr); ctx.fill();
    ctx.fillStyle = AC; ctx.beginPath(); ctx.arc(p.x, p.y - h + w, hr * .36, 0, 6.2832); ctx.fill();
    return { x: p.x, y: p.y, r: h };
  }
  function cross() {
    if (G.way !== 'v') return; var x = W / 2, y = G.cy; ctx.strokeStyle = ctx.fillStyle = opt.color;
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = 2;
    if (opt.cross === 'dot') { ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 6.2832); ctx.fill(); }
    else if (opt.cross === 'ring') { ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 9, 0, 6.2832); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, 1.5, 0, 6.2832); ctx.fill(); }
    else { ctx.fillRect(x - 11, y - 1, 7, 2); ctx.fillRect(x + 4, y - 1, 7, 2); ctx.fillRect(x - 1, y - 11, 2, 7); ctx.fillRect(x - 1, y + 4, 2, 7); }
    ctx.restore();
  }
  function txt(s, x, y, px, col, al, font, wt) { ctx.font = (wt || 900) + ' ' + px + 'px ' + (font || HEAD); ctx.fillStyle = col || FG; ctx.textAlign = al || 'center'; ctx.textBaseline = 'middle'; ctx.fillText(s, x, y); }
  function hud(a, b, bar) {
    ctx.fillStyle = 'rgba(11,12,15,.86)'; ctx.fillRect(0, 0, W, TOP - 8);
    var sm = W < 700; txt(G.name, 18, 22, sm ? 14 : 16, FG, 'left'); var nw = ctx.measureText(G.name).width;
    txt(a, 18 + nw + 16, 22.5, sm ? 11 : 13, DIM, 'left', MONO, 500); txt(b, W - (sm ? 88 : 136), 22.5, sm ? 12 : 14, FG, 'right', MONO, 500);
    ctx.fillStyle = 'rgba(255,255,255,.1)'; ctx.fillRect(0, TOP - 9, W, 2); if (bar != null) { ctx.fillStyle = AC; ctx.fillRect(0, TOP - 9, W * C.clamp(bar, 0, 1), 2); }
  }
  function flash(now) { /* 当たり・外れの小さな印 */
    G.fx = G.fx.filter(function (f) { return now - f.t < f.l; });
    G.fx.forEach(function (f) {
      var k = Math.max(0, (now - f.t) / f.l), p = project(f.x, f.y); if (p.z <= .05) return; ctx.globalAlpha = 1 - k;
      if (f.k === 'hit') { ctx.strokeStyle = AC; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, rad(p, f.r) * (1 + k * .7), 0, 6.2832); ctx.stroke(); }
      else { ctx.strokeStyle = '#8FB8FF'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(p.x - 5, p.y - 5); ctx.lineTo(p.x + 5, p.y + 5); ctx.moveTo(p.x + 5, p.y - 5); ctx.lineTo(p.x - 5, p.y + 5); ctx.stroke(); }
      ctx.globalAlpha = 1;
    });
  }

  /* ---------- 種目 ---------- */
  function bounds(m) { var f = FIELDS[G.way]; return G.way === 'v' ? { x0: -1350, x1: 1350, y0: -340, y1: 340 } : { x0: m, x1: f.w - m, y0: m, y1: f.h - m }; }
  function mid() { var f = FIELDS[G.way]; return G.way === 'v' ? { x: 0, y: 0 } : { x: f.w / 2, y: f.h / 2 }; }
  var DIR8 = [0, 45, 90, 135, 180, 225, 270, 315], DIRV = [0, 25, -25, 180, 155, 205, { a: 90, m: .45 }, { a: -90, m: .45 }];
  var big = function (k) { return G.way === 't' ? k : 1; };

  var RUN = {};
  RUN.reaction = function () {
    var N = 5, st = { n: 0, times: [], early: 0, ph: 'wait', at: 0, shown: 0, note: '' };
    function arm(now) { st.ph = 'wait'; st.at = now + 1200 + Math.random() * 2600; }
    arm(performance.now());
    return {
      own: true,
      frame: function (now) {
        if (st.ph === 'wait' && now >= st.at) { st.ph = 'go'; st.shown = now; }
        if ((st.ph === 'early' || st.ph === 'done') && now >= st.at) { if (st.n >= N) return end(); arm(now); }
        var go = st.ph === 'go'; ctx.fillStyle = go ? AC : '#15171C'; ctx.fillRect(0, 0, W, H);
        var y = H / 2, u = Math.min(1.25, Math.max(.7, W / 1100));
        if (go) txt('クリック!', W / 2, y, 72 * u, '#fff');
        else if (st.ph === 'wait') txt('オレンジになったら、すぐ押す', W / 2, y, 30 * u, FG);
        else if (st.ph === 'early') { txt('早すぎます', W / 2, y - 16 * u, 44 * u, AC); txt(st.note, W / 2, y + 36 * u, 16 * u, DIM, 'center', null, 700); }
        else { txt(Math.round(st.times[st.times.length - 1]) + ' ms', W / 2, y, 84 * u, FG); }
        if (!go) hud(Math.min(N, st.n + (st.ph === 'done' ? 0 : 1)) + ' / ' + N, st.early ? 'フライング ' + st.early : '', st.n / N);
      },
      click: function (t) {
        if (st.ph === 'early' || st.ph === 'done') return;
        if (st.ph === 'wait') { st.early++; st.ph = 'early'; st.note = 'この回はやり直しです'; st.at = performance.now() + 1000; beep(160, .12, 'square', .06); return; }
        var ms = t - st.shown;
        if (ms < 100) { st.early++; st.ph = 'early'; st.note = '100 ms より速い反応は、予想で押したものとして数えません'; st.at = performance.now() + 1400; return; }
        st.times.push(ms); st.n++; st.ph = 'done'; st.at = performance.now() + 850; beep(880, .06);
      }
    };
    function end() {
      var a = st.times, avg = C.mean(a);
      finish(Math.round(avg), { times: a.map(Math.round), early: st.early }, { times: a, early: st.early, sd: C.sd(a) }); return false;
    }
  };

  RUN.flick = function () {
    var D = G.way === 't' ? [200, 340, 480] : [260, 450, 640], r = 40 * big(1.5), seq = C.sequence(D, G.way === 'v' ? DIRV : DIR8, bounds(r + 14), mid(), Math.random);
    var st = { i: 0, miss: 0, m1: 0, shots: [], from: { x: G.aim.x, y: G.aim.y }, t0: 0 }, N = seq.length; seq.forEach(function (q) { q.r = r; });
    return {
      frame: function (now) {
        if (!st.t0) { st.t0 = now; G.path = G.path.slice(-3); }
        back(); disc(seq[st.i]); flash(now); cross(); hud((st.i + 1) + ' / ' + N, '命中 ' + st.i + '  ミス ' + st.miss, st.i / N);
      },
      click: function (t) {
        if (!st.t0) return; var q = seq[st.i], o = off(q);
        if (o.d <= q.r) {
          var dx = G.aim.x - st.from.x, dy = G.aim.y - st.from.y, ux = q.x - st.from.x, uy = q.y - st.from.y, L = Math.hypot(ux, uy) || 1;
          st.shots.push({ D: q.d, a: q.a, L: L, mt: t - st.t0, miss: st.m1, dx: (dx * ux + dy * uy) / L - L, sp: G.way === 't' ? null : C.splitFlick(G.path, st.t0, st.from.x, st.from.y, q, t) });
          G.fx.push({ k: 'hit', x: q.x, y: q.y, r: q.r, t: performance.now(), l: 160 }); beep(980, .05);
          st.i++; st.m1 = 0; st.t0 = 0; st.from = { x: G.aim.x, y: G.aim.y };
          if (st.i >= N) { var avg = C.mean(st.shots.map(function (s) { return s.mt; })), acc = N / (N + st.miss); finish(Math.round(acc * 60000 / avg), { avg: Math.round(avg), acc: C.round(acc * 100, 1) }, { shots: st.shots, avg: avg, acc: acc, miss: st.miss, r: r }); }
        } else { st.miss++; st.m1++; G.fx.push({ k: 'miss', x: G.aim.x, y: G.aim.y, t: performance.now(), l: 320 }); beep(170, .09, 'square', .05); }
      }
    };
  };

  RUN.precision = function () {
    var D = [90, 160, 240], r = 16 * big(2.6), LIFE = 2000, seq = C.sequence(G.way === 't' ? [150, 230, 320] : D, G.way === 'v' ? [0, 25, -25, 180, 155, 205, { a: 90, m: .7 }, { a: -90, m: .7 }] : DIR8, bounds(60), mid(), Math.random);
    var st = { i: 0, t0: 0, m1: 0, hit1: 0, late: 0, lost: 0, first: [], mts: [] }, N = seq.length; seq.forEach(function (q) { q.r = r; });
    function next() {
      st.i++; st.t0 = 0; st.m1 = 0;
      if (st.i >= N) {
        var hs = st.first.filter(function (f) { return f.hit; }), o = hs.length ? C.mean(hs.map(function (f) { return Math.hypot(f.x, f.y); })) : 1, rate = st.hit1 / N;
        finish(C.round(rate * (1 - o / 2) * 100, 1), { rate: C.round(rate * 100, 1), off: Math.round(o * 100) }, { first: st.first, off: o, rate: rate, late: st.late, lost: st.lost, avg: st.mts.length ? C.mean(st.mts) : null, n: N });
        return true;
      }
    }
    return {
      frame: function (now) {
        if (!st.t0) st.t0 = now;
        if (now - st.t0 >= LIFE) { if (!st.m1) st.first.push({ hit: false, none: true }); st.lost++; beep(170, .09, 'square', .05); if (next()) return false; st.t0 = now; }
        back(); var p = disc(seq[st.i]); if (p) arc(p, 1 - (now - st.t0) / LIFE, 'rgba(255,255,255,.38)', 2);
        flash(now); cross(); hud((st.i + 1) + ' / ' + N, '一発で ' + st.hit1, st.i / N);
      },
      click: function (t) {
        if (!st.t0) return; var q = seq[st.i], o = off(q), hit = o.d <= q.r;
        if (!st.m1) st.first.push({ hit: hit, x: -o.x / q.r, y: -o.y / q.r });
        if (hit) { if (!st.m1) { st.hit1++; st.mts.push(t - st.t0); } else st.late++; G.fx.push({ k: 'hit', x: q.x, y: q.y, r: q.r, t: performance.now(), l: 160 }); beep(980, .05); next(); }
        else { st.m1++; G.fx.push({ k: 'miss', x: G.aim.x, y: G.aim.y, t: performance.now(), l: 320 }); beep(170, .09, 'square', .05); }
      }
    };
  };

  function chase(kind) {
    var SEC = 20, M = mid(), tch = G.way === 't', at, turns = null, T, SP;
    if (kind === 'tracking') { SP = tch ? 480 : 520; var f = C.smoothPath(SP, tch ? 340 : 680, tch ? 430 : G.way === 'v' ? 300 : 360, Math.random); at = f; T = { r: 46 * big(1.25) }; }
    else { SP = tch ? 540 : 640; var s = C.strafePath(SP, tch ? 340 : 560, Math.random); at = function (t) { return { x: s.at(t), y: 0 }; }; turns = s.turns; T = { hw: 38 * big(1.3), hh: 96 * big(1.3) }; }
    var st = { t0: 0, on: 0, hold: 0, prev: 0, S: [], bins: [], gone: 0, run: 0 };
    function put(t) { var q = at(t); T.x = M.x + q.x; T.y = M.y + q.y; } put(0);
    function onIt() { if (!G.has) return false; var o = off(T); return T.r ? o.d <= T.r : Math.abs(o.x) <= T.hw && Math.abs(o.y) <= T.hh; }
    return {
      frame: function (now) {
        var dt = st.prev ? now - st.prev : 0; st.prev = now;
        var hot = onIt();  /* いま見えている位置(前のコマで描いた位置)と比べる */
        if (!st.t0) {
          st.hold = hot ? st.hold + dt : 0; back(); var p0 = T.r ? disc(T, hot ? 'hot' : '') : body(T, hot); if (p0) arc(p0, st.hold / 500, AC, 4); cross();
          hud('まだ始まっていません', '', 0);
          if (st.hold >= 500) { st.t0 = now; beep(660, .08); if (cb.begin) cb.begin(G.key); } return;
        }
        var t = (now - st.t0) / 1000; if (hot) st.on += dt; var b = Math.min(SEC - 1, Math.floor(t)); st.bins[b] = st.bins[b] || [0, 0]; st.bins[b][0] += hot ? dt : 0; st.bins[b][1] += dt;
        if (t >= SEC) {
          var pct = C.round(st.on / (now - st.t0) * 100, 1), lg = C.lag(st.S, kind === 'strafe'), td = turns ? C.turnDelays(st.S, turns, st.t0, SP) : null;
          finish(pct, { lag: lg ? lg.ms : null, turn: td && td.length > 5 ? Math.round(C.median(td)) : null }, { bins: st.bins.map(function (x) { return x[1] ? x[0] / x[1] : 0; }), lag: lg, turns: td, on: st.on / 1000, S: st.S, r: T.r || T.hw });
          return false;
        }
        put(t); if (G.has) st.S.push({ t: now, tx: T.x, ty: T.y, ax: G.aim.x, ay: G.aim.y });
        back(); if (T.r) disc(T, hot ? 'hot' : ''); else body(T, hot); cross();
        hud('残り ' + Math.max(0, SEC - t).toFixed(1) + ' 秒', '的の上 ' + (t > .2 ? Math.round(st.on / (now - st.t0) * 100) : 0) + '%', t / SEC);
      },
      click: function () {}
    };
  }
  RUN.tracking = function () { return chase('tracking'); };
  RUN.strafe = function () { return chase('strafe'); };

  RUN.swap = function () {
    var N = 24, HP = 300, r = 46 * big(1.5), M = mid(), box = G.way === 'v' ? { x0: -560, x1: 560, y0: -230, y1: 230 } : bounds(r + 20), L = [], st = { n: 0, t0: 0, prev: 0, air: 0, spill: 0, ks: [], last: 0, first: null };
    function add() { var k = 0, q; do { q = { x: box.x0 + Math.random() * (box.x1 - box.x0), y: box.y0 + Math.random() * (box.y1 - box.y0), r: r, hp: HP, in: false }; k++; } while (k < 200 && (L.some(function (t) { return Math.hypot(t.x - q.x, t.y - q.y) < 280; }) || Math.hypot(q.x - G.aim.x, q.y - G.aim.y) < 280)); L.push(q); }
    add(); add(); add();
    return {
      frame: function (now) {
        var dt = st.prev ? now - st.prev : 0; st.prev = now; if (!st.t0) { st.t0 = st.last = now; }
        var hit = null; if (G.has) L.forEach(function (t) { if (off(t).d <= t.r) hit = t; });
        if (hit) { hit.in = true; hit.hp -= dt; } else { if (L.some(function (t) { return t.in; })) st.spill += dt; else st.air += dt; }
        if (hit && hit.hp <= 0) {
          L.splice(L.indexOf(hit), 1); L.forEach(function (t) { t.in = false; }); G.fx.push({ k: 'hit', x: hit.x, y: hit.y, r: r, t: performance.now(), l: 180 }); beep(980, .05); st.n++; st.ks.push(now - st.last); st.last = now;
          if (st.n >= N) { var tot = now - st.t0; finish(C.round(N * 60000 / tot, 1), { move: Math.round(st.air / N), spill: Math.round(st.spill / N) }, { move: st.air / N, spill: st.spill / N, hold: HP, tot: tot, ks: st.ks, n: N }); return false; }
          add();
        }
        back(); L.forEach(function (t) { var p = disc(t, t === hit ? 'hot' : ''); if (p && t.hp < HP) arc(p, t.hp / HP, AC, 4); }); flash(now); cross(); hud(st.n + ' / ' + N, ((now - st.t0) / 1000).toFixed(1) + ' 秒', st.n / N);
      },
      click: function () {}
    };
  };

  /* ---------- 進行 ---------- */
  var HOW = {
    reaction: ['画面がオレンジに変わったら、すぐにクリック。5 回の平均を出します。', '画面がオレンジに変わったら、すぐにタップ。5 回の平均を出します。'],
    flick: ['1 つずつ出る的を、速く正確にクリック。24 個。', '1 つずつ出る的を、速く正確にタップ。24 個。'],
    precision: ['小さな的の真ん中を、一発で。2 秒で消えます。24 個。', '小さな的の真ん中を、一発で。2 秒で消えます。24 個。'],
    tracking: ['なめらかに動く的に、20 秒重ね続けます。クリックは要りません。', 'なめらかに動く的を、20 秒なぞり続けます。'],
    strafe: ['左右に切り返す的に、20 秒重ね続けます。クリックは要りません。', '左右に切り返す的を、20 秒なぞり続けます。'],
    swap: ['3 つの的に順に重ねて消します。1 つ 0.3 秒。クリックは要りません。24 個。', '3 つの的に順に触れて消します。1 つ 0.3 秒。24 個。']
  };
  function setup(key) {
    G = { key: key, name: C.TESTS[key].name, way: opt.way, st: 'ready', aim: { x: 0, y: 0 }, has: opt.way === 'v', path: [], fx: [], iv: [], pf: 0, ev: {}, guard: performance.now() + 350, run: null };
    size(); var m = mid(); G.aim = { x: m.x, y: m.y }; G.has = G.way === 'v';
    if (G.way === 'c' && last.x != null) place(last.x, last.y);
    range.dataset.st = 'ready'; range.dataset.way = G.way; range.dataset.key = key;
    if (key === 'tracking' || key === 'strafe') begin(); else { cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); }
  }
  function begin() { G.st = 'run'; G.path = []; G.run = RUN[G.key](); range.dataset.st = 'run'; cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); if (cb.begin && G.key !== 'tracking' && G.key !== 'strafe') cb.begin(G.key); }
  function tick(now) {
    if (!G || G.st === 'end') return;
    if (G.pf) G.iv.push(now - G.pf); G.pf = now;
    if (G.st === 'ready') {
      if (G.key === 'reaction') { ctx.fillStyle = '#15171C'; ctx.fillRect(0, 0, W, H); }
      else { back(); var m = mid(); G.dot = { x: m.x, y: m.y, r: 46 * big(1.3) }; var p = disc(G.dot, off(G.dot).d <= G.dot.r && G.has ? 'hot' : ''); if (p) arc(p, 1, 'rgba(255,90,31,' + (.35 + .3 * Math.sin(now / 260)) + ')', 2); cross(); }
      hud('まだ始まっていません', '', 0);
    } else if (G.run.frame(now) === false || !G || G.st === 'end') return;
    raf = requestAnimationFrame(tick);
  }
  function press(t) {
    if (!G || performance.now() < G.guard) return;
    if (G.st === 'ready') { if (G.key === 'reaction' || (G.dot && off(G.dot).d <= G.dot.r)) { beep(660, .08); begin(); } return; }
    if (G.st === 'run') G.run.click(t);
  }
  function finish(score, d, more) {
    G.st = 'end'; cancelAnimationFrame(raf); range.dataset.st = 'end'; beep(520, .18);
    var iv = G.iv.slice(3), md = C.median(iv), drop = iv.length ? iv.filter(function (x) { return x > md * 1.6; }).length / iv.length : 0, rate = 0; Object.keys(G.ev).forEach(function (k) { rate = Math.max(rate, G.ev[k]); });
    var info = { hz: md ? Math.round(1000 / md) : null, frame: md, drop: drop, rate: rate * 2, w: Math.round(FIELDS[G.way].w * G.sc), fs: !!document.fullscreenElement };
    cb.done({ key: G.key, way: G.way, s: score, d: d, more: more, info: info });
  }
  function abort(why) { if (!G || G.st === 'end') return; var k = G.key; G.st = 'end'; cancelAnimationFrame(raf); range.dataset.st = 'stop'; cb.abort(k, why); }

  /* ---------- 入力 ---------- */
  var last = { x: null, y: null }, touchAt = -1e9;
  function place(cx, cy) { var r = range.getBoundingClientRect(); G.aim.x = (cx - r.left - G.ox) / G.sc; G.aim.y = (cy - r.top - G.oy) / G.sc; G.has = true; }
  function log(t) { if (G.st === 'run' && (G.key === 'flick')) G.path.push({ t: t, x: G.aim.x, y: G.aim.y }); }
  function move(e) {
    last.x = e.clientX; last.y = e.clientY; if (!G || G.st === 'end') return;
    var list = e.getCoalescedEvents ? e.getCoalescedEvents() : []; if (G.way === 'v') list = list.filter(function (q) { return q.movementX || q.movementY; }); if (!list.length) list = [e];
    var bin = Math.floor(ts(e) / 500); G.ev[bin] = (G.ev[bin] || 0) + list.length;
    if (G.way === 'v') {
      if (document.pointerLockElement !== range || (G.st === 'ready' && performance.now() < G.guard)) return; /* 固定した直後の飛びは捨てる */
      var mul = (chromium ? 1 : window.devicePixelRatio || 1) * opt.deg / C.DEG, sx = 0, sy = 0; list.forEach(function (q) { sx += q.movementX; sy += q.movementY; });
      var fx = sx ? e.movementX / sx : 0, fy = sy ? e.movementY / sy : 0, ax = G.aim.x, ay = G.aim.y, cx = 0, cy = 0;
      if (list.length > 1 && (fx || !e.movementX) && (fy || !e.movementY)) list.forEach(function (q) { cx += q.movementX * fx; cy += q.movementY * fy; G.aim.x = ax + cx * mul; G.aim.y = C.clamp(ay + cy * mul, -1900, 1900); log(ts(q)); });
      G.aim.x = ax + e.movementX * mul; G.aim.y = C.clamp(ay + e.movementY * mul, -1900, 1900); if (list.length < 2 || !((fx || !e.movementX) && (fy || !e.movementY))) log(ts(e));
      return;
    }
    list.forEach(function (q) { place(q.clientX, q.clientY); log(ts(q)); });
  }
  range.addEventListener('pointermove', move);
  range.addEventListener('pointerleave', function () { if (G && G.way === 'c') G.has = false; });
  range.addEventListener('pointerup', function (e) { if (G && G.way === 't' && e.pointerType !== 'mouse') G.has = false; });
  range.addEventListener('pointercancel', function () { if (G && G.way === 't') G.has = false; });
  function ui(e) { return e.target.closest && e.target.closest('button,a,input,select,label,.ax-res'); }
  range.addEventListener('pointerdown', function (e) {
    if (e.pointerType === 'mouse' || ui(e)) return; e.preventDefault(); touchAt = performance.now(); last.x = e.clientX; last.y = e.clientY;
    if (!G || G.st === 'end' || G.way === 'v') return; try { if (range.hasPointerCapture && range.hasPointerCapture(e.pointerId)) range.releasePointerCapture(e.pointerId); } catch (x) {}
    place(e.clientX, e.clientY); press(ts(e));
  });
  /* マウスは mousedown で受ける。右クリック(ADS)を押したままの左クリックは、pointerdown では届かないため */
  range.addEventListener('mousedown', function (e) {
    if (performance.now() - touchAt < 900 || ui(e)) return; e.preventDefault(); if (e.button !== 0 || !G || G.st === 'end') return;
    if (G.way === 'v') { if (document.pointerLockElement !== range) return; } else place(e.clientX, e.clientY);
    press(ts(e));
  });
  range.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  range.addEventListener('dragstart', function (e) { e.preventDefault(); });
  range.addEventListener('touchmove', function (e) { if (!ui(e)) e.preventDefault(); }, { passive: false });
  range.addEventListener('wheel', function (e) { if (!ui(e)) e.preventDefault(); }, { passive: false });
  addEventListener('resize', size); document.addEventListener('fullscreenchange', function () { setTimeout(size, 30); });
  addEventListener('blur', function () { if (G && G.st === 'run') abort('ほかの画面に切り替わったので、止めました。'); });
  document.addEventListener('visibilitychange', function () { if (document.hidden && G && G.st === 'run') abort('ほかの画面に切り替わったので、止めました。'); });

  /* ---------- マウスを画面に固定する(ゲームの感度で狙うとき) ---------- */
  var lockMode = '', wantLock = false;
  function lock() {
    wantLock = true; if (document.pointerLockElement === range) return Promise.resolve(lockMode);
    if (!range.requestPointerLock) return Promise.reject(new Error('none'));
    function plain() { lockMode = 'os'; var p = range.requestPointerLock(); return p && p.then ? p : new Promise(function (ok, ng) { document.addEventListener('pointerlockchange', function f() { document.removeEventListener('pointerlockchange', f); document.pointerLockElement === range ? ok() : ng(new Error('lock')); }); }); }
    var p; try { p = range.requestPointerLock({ unadjustedMovement: true }); } catch (e) { return plain().then(function () { return lockMode; }); }
    if (!p || !p.then) { lockMode = 'os'; return new Promise(function (ok) { setTimeout(function () { ok(lockMode); }, 60); }); }
    lockMode = 'raw'; return p.catch(function (e) { if (e && e.name === 'NotSupportedError') return plain(); throw e; }).then(function () { return lockMode; });
  }
  function unlock() { wantLock = false; if (document.pointerLockElement) document.exitPointerLock(); }
  document.addEventListener('pointerlockchange', function () { if (!document.pointerLockElement && wantLock) { wantLock = false; abort('マウスの固定が外れたので、止めました。'); } });

  function open() { if (host.showPopover) { if (!host.matches(':popover-open')) host.showPopover(); } else host.classList.add('open'); document.documentElement.classList.add('ax-lock'); size(); }
  function close() { unlock(); if (G) { G.st = 'end'; cancelAnimationFrame(raf); G = null; } if (document.fullscreenElement) document.exitFullscreen().catch(function () {}); if (host.hidePopover) { if (host.matches(':popover-open')) host.hidePopover(); } else host.classList.remove('open'); document.documentElement.classList.remove('ax-lock'); }
  function full(on) { if (on && !document.fullscreenElement) { var f = range.requestFullscreen || range.webkitRequestFullscreen; if (f) { var p = f.call(range, { navigationUI: 'hide' }); if (p && p.catch) p.catch(function () {}); } } else if (!on && document.fullscreenElement) document.exitFullscreen(); }

  window.AimRun = { opt: opt, on: function (o) { cb = o; }, setup: setup, open: open, close: close, lock: lock, unlock: unlock, full: full, abort: abort, how: HOW, chromium: chromium, lockMode: function () { return lockMode; }, state: function () { return G && G.st; }, _g: function () { return G; }, _project: project, range: range };
})();
