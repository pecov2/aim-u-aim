/*
 * エイムテストの計算だけを集めたファイル(画面には触らない。Node でも動く)
 *
 * 座標の単位は「目盛り(u)」。カーソルで狙うときは、画面の大きさに関係なく横 1600 × 縦 900 u の枠を使う。
 * ゲームの感度で狙うときは 1 u = 2/45 度(450 u = 20 度)。だから、どちらでも「距離と的の大きさの比」は同じになる。
 */
(function (root) {
  'use strict';
  var DEG = 2 / 45;

  /* ---------- 種目 ---------- */
  /* zero / mid / top = ものさしの 0点・50点・100点。根拠はページの「ものさし」に書いてある */
  var TESTS = {
    reaction:  { k: 'r', name: '反応速度',     unit: 'ms',    dec: 0, lower: true, zero: 390, mid: 270, top: 150 },
    flick:     { k: 'f', name: 'フリック',     unit: '点',    dec: 0, zero: 30, mid: 85, top: 140 },
    precision: { k: 'p', name: 'クリック精度', unit: '点',    dec: 1, zero: 20, mid: 55, top: 90 },
    tracking:  { k: 't', name: 'トラッキング', unit: '%',     dec: 1, zero: 15, mid: 55, top: 95 },
    strafe:    { k: 's', name: '切り返し',     unit: '%',     dec: 1, zero: 15, mid: 50, top: 85 },
    swap:      { k: 'w', name: '切り替え',     unit: '体/分', dec: 1, zero: 25, mid: 65, top: 105 }
  };
  var ORDER = ['reaction', 'flick', 'precision', 'tracking', 'strafe', 'swap'];
  var WAYS = { c: 'カーソル', v: 'ゲームの感度', t: '指' };

  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function mean(a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : NaN; }
  function median(a) {
    if (!a.length) return NaN;
    var b = a.slice().sort(function (x, y) { return x - y; }), m = b.length >> 1;
    return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2;
  }
  function sd(a) { if (a.length < 2) return NaN; var m = mean(a); return Math.sqrt(a.reduce(function (s, x) { return s + (x - m) * (x - m); }, 0) / (a.length - 1)); }
  function round(x, d) { var k = Math.pow(10, d || 0); return Math.round(x * k) / k; }

  /* 成績を 0〜100 のものさしに直す(2 本の直線)。100 は超えない */
  function points(key, s) {
    var T = TESTS[key], v = T.lower ? -s : s, z = T.lower ? -T.zero : T.zero, m = T.lower ? -T.mid : T.mid, t = T.lower ? -T.top : T.top;
    return Math.round(clamp(v < m ? (v - z) / (m - z) * 50 : 50 + (v - m) / (t - m) * 50, 0, 100));
  }
  function better(key, a, b) { return TESTS[key].lower ? a < b : a > b; }

  /* ---------- 的の並べかた ---------- */
  function rng(seed) { var s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function shuffle(a, R) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(R() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* 距離 × 方向 の組を 1 回ずつ使い切る並び。毎回、順番は違うのに「合計の難しさ」は同じになる */
  function sequence(dists, dirs, box, start, R) {
    var all = [];
    dists.forEach(function (d) { dirs.forEach(function (a) { var g = typeof a === 'number' ? { a: a, m: 1 } : a; all.push({ d: d * g.m, a: g.a }); }); });
    for (var tryN = 0; tryN < 600; tryN++) {
      var rest = shuffle(all.slice(), R), x = start.x, y = start.y, out = [];
      while (rest.length) {
        var pick = -1, nx = 0, ny = 0;
        for (var i = 0; i < rest.length; i++) {
          var r = rest[i].a * Math.PI / 180; nx = x + Math.cos(r) * rest[i].d; ny = y + Math.sin(r) * rest[i].d;
          if (nx >= box.x0 && nx <= box.x1 && ny >= box.y0 && ny <= box.y1) { pick = i; break; }
        }
        if (pick < 0) break;
        out.push({ x: nx, y: ny, d: rest[pick].d, a: rest[pick].a }); x = nx; y = ny; rest.splice(pick, 1);
      }
      if (!rest.length) return out;
    }
    return null;
  }

  /* なめらかに動く的: 正弦波の重ね合わせ。平均の速さが毎回 speed(u/秒)になるように時間を伸び縮みさせる */
  function smoothPath(speed, ampX, ampY, R) {
    var ax = [.56, .31, .13].map(function (k) { return k * ampX; }), ay = [.53, .30, .17].map(function (k) { return k * ampY; });
    var wx = [.9, 1.7, 3.1], wy = [1.1, 2.1, 3.7], j = function (w) { return w * (.92 + R() * .16); };
    wx = wx.map(j); wy = wy.map(j);
    var px = wx.map(function () { return R() * 6.283; }), py = wy.map(function () { return R() * 6.283; }), k = 1;
    function at(t) { var q = t * k, x = 0, y = 0; for (var i = 0; i < 3; i++) { x += ax[i] * Math.sin(wx[i] * q + px[i]); y += ay[i] * Math.sin(wy[i] * q + py[i]); } return { x: x, y: y }; }
    for (var it = 0; it < 4; it++) {
      var L = 0, a = at(0); for (var t = .01; t <= 20.0001; t += .01) { var b = at(t); L += Math.hypot(b.x - a.x, b.y - a.y); a = b; }
      k *= speed * 20 / L;
    }
    return at;
  }

  /* 左右に切り返す的: 同じ長さの組を毎回並べ替える。lim = 中心から離れてよい距離 */
  function strafePath(speed, lim, R) {
    var base = [.28, .34, .4, .46, .52, .6, .7, .82, .96, .3, .38, .44, .5, .56, .64, .74, .88, .32, .42, .48, .54, .66, .78, .36, .58, .9, .5, .4, .62, .46, .72, .84, .35, .55, .68, .3];
    for (var n = 0; n < 400; n++) {
      var rest = shuffle(base.slice(), R), dir = R() < .5 ? -1 : 1, x = 0, t = 0, seg = [{ t: 0, x: 0, dir: dir }], ok = true;
      while (rest.length) {
        var p = -1; for (var i = 0; i < rest.length; i++) if (Math.abs(x + dir * rest[i] * speed) <= lim) { p = i; break; }
        if (p < 0) { ok = false; break; }
        x += dir * rest[p] * speed; t += rest[p]; rest.splice(p, 1); dir = -dir; seg.push({ t: t, x: x, dir: dir });
      }
      if (ok) break;
    }
    var R0 = .05; /* 向きが変わるときの丸まり(前後 50 ms) */
    function raw(t) { var i = 0; while (i < seg.length - 1 && seg[i + 1].t <= t) i++; return seg[i].x + seg[i].dir * speed * (t - seg[i].t); }
    function at(t) { if (t < R0) return raw(t); var s = 0; for (var k = -2; k <= 2; k++) s += raw(t + k * R0 / 2); return s / 5; }
    return { at: at, turns: seg.slice(1).map(function (s) { return { t: s.t, dir: s.dir }; }) };
  }

  /* ---------- 1 発のフリックを分ける ---------- */
  /*
   * 分けかたは Warburton ら(PNAS Nexus, 2023)の考えかたにならう。
   *   react: 的が出てから動き出すまで / main: 最初の大きな動き / fix: 行き直し / dwell: 的に入ってから押すまで
   * path = [{t,x,y}](t は ms)。ext = 大きな動きが終わった場所(0 = 出発点、1 = 的の中心)
   */
  function splitFlick(path, t0, sx, sy, tg, tClick) {
    var D = Math.hypot(tg.x - sx, tg.y - sy), ux = (tg.x - sx) / D, uy = (tg.y - sy) / D, dt = 4, P = [], i = 0, t, last = { t: t0 - 1, x: sx, y: sy };
    var pts = path.filter(function (p) { return p.t <= tClick + .5; });
    if (pts.length < 6 || D < 1) return null;
    for (t = t0; t <= tClick; t += dt) {
      while (i < pts.length && pts[i].t <= t) { last = pts[i]; i++; }
      var nx = pts[i], x = last.x, y = last.y;
      if (nx && nx.t > last.t && nx.t - last.t < 40) { var f = clamp((t - last.t) / (nx.t - last.t), 0, 1); x += (nx.x - last.x) * f; y += (nx.y - last.y) * f; }
      P.push({ x: x, y: y });
    }
    if (P.length < 12) return null;
    var V = [], w = 3, n = P.length, j;
    for (j = 0; j < n; j++) { var a = Math.max(0, j - w), b = Math.min(n - 1, j + w); V.push(Math.hypot(P[b].x - P[a].x, P[b].y - P[a].y) / ((b - a) * dt / 1000)); }
    var on = -1; for (j = 0; j < n; j++) if (V[j] > .5 * D) { on = j; break; }
    if (on < 0) return null;
    /* 最初の大きな山を探し、そのあと十分に遅くなったところを「大きな動きの終わり」とする */
    var pk = on; for (j = on; j < n; j++) { if (V[j] > V[pk]) pk = j; else if (V[j] < V[pk] * .35 && V[pk] > 1.2 * D) break; }
    var end = n - 1; for (j = pk; j < n; j++) { if (V[j] < V[pk] * .1) { end = j; break; } if (V[j] < V[pk] * .35 && j > pk + 1 && j < n - 2 && V[j] <= V[j - 1] && V[j] < V[j + 1]) { end = j; break; } }
    var enter = n - 1; for (j = n - 1; j >= 0; j--) { if (Math.hypot(P[j].x - tg.x, P[j].y - tg.y) <= tg.r) enter = j; else break; }
    var p = Math.max(on, Math.min(end, enter)), en = Math.max(enter, p), ext = ((P[end].x - sx) * ux + (P[end].y - sy) * uy) / D, tot = tClick - t0;
    return { react: on * dt, main: (p - on) * dt, fix: (en - p) * dt, dwell: Math.max(0, tot - en * dt), ext: ext, over: (ext - 1) * D > tg.r, under: (1 - ext) * D > tg.r, side: (P[end].x - sx) * -uy + (P[end].y - sy) * ux };
  }

  /* ---------- 追いかけの遅れ ---------- */
  /* S = [{t(ms), tx, ty, ax, ay}]。的の「少し前の位置」と照準がいちばん重なる時間差を探す。マイナスは先回り */
  function lag(S, onlyX) {
    if (S.length < 30) return null;
    var best = null, l, i, k;
    for (l = -120; l <= 420; l += 10) {
      var e = 0, n = 0; k = 0;
      for (i = 0; i < S.length; i += 2) {
        var q = S[i].t - l; if (q < S[0].t || q > S[S.length - 1].t) continue;
        while (k < S.length - 2 && S[k + 1].t <= q) k++; while (k > 0 && S[k].t > q) k--;
        var f = (q - S[k].t) / (S[k + 1].t - S[k].t || 1), dx = S[i].ax - (S[k].tx + (S[k + 1].tx - S[k].tx) * f), dy = onlyX ? 0 : S[i].ay - (S[k].ty + (S[k + 1].ty - S[k].ty) * f);
        e += dx * dx + dy * dy; n++;
      }
      if (n > 20 && (!best || e / n < best.e)) best = { e: e / n, l: l };
    }
    return best ? { ms: best.l, rms: Math.sqrt(best.e) } : null;
  }
  /* 切り返しのたびに、照準が新しい向きへ動き出すまでの時間(ms) */
  function turnDelays(S, turns, t0, speed) {
    var out = [];
    turns.forEach(function (u) {
      var a = t0 + u.t * 1000, i = 0; while (i < S.length && S[i].t < a) i++;
      for (; i < S.length && S[i].t < a + 600; i++) {
        var j = i; while (j < S.length - 1 && S[j].t < S[i].t + 40) j++;
        if (j === i) break;
        var v = (S[j].ax - S[i].ax) / (S[j].t - S[i].t) * 1000 * u.dir;
        if (v > speed * .25) { var d = S[i].t - a; if (d > 60) out.push(d); break; }
      }
    });
    return out;
  }

  /* ISO 9241-9 の考えかたの速さ(ビット/秒)。hits = [{D, dx(進む方向のずれ), mt(ms)}] */
  function throughput(hits) {
    var by = {}; hits.forEach(function (h) { var k = Math.round(h.D); (by[k] = by[k] || []).push(h); });
    var tp = Object.keys(by).filter(function (k) { return by[k].length >= 5; }).map(function (k) {
      var g = by[k], we = 4.133 * sd(g.map(function (h) { return h.dx; })), de = mean(g.map(function (h) { return h.D + h.dx; })), mt = mean(g.map(function (h) { return h.mt; })) / 1000;
      return Math.log2(de / Math.max(we, 1) + 1) / mt;
    });
    return tp.length ? mean(tp) : null;
  }

  /* ---------- 2 つの条件をくらべる ---------- */
  /* マン・ホイットニーの U 検定(正規近似・同順位の補正つき)。返り値は「偶然でもこのくらい差が出る割合」 */
  function mannWhitney(a, b) {
    var n1 = a.length, n2 = b.length; if (n1 < 5 || n2 < 5) return null;
    var all = a.map(function (v) { return { v: v, g: 0 }; }).concat(b.map(function (v) { return { v: v, g: 1 }; })).sort(function (x, y) { return x.v - y.v; });
    var N = all.length, r1 = 0, tie = 0, i = 0;
    while (i < N) { var j = i; while (j < N - 1 && all[j + 1].v === all[i].v) j++; var rk = (i + j) / 2 + 1, c = j - i + 1; tie += c * c * c - c; for (var k = i; k <= j; k++) if (all[k].g === 0) r1 += rk; i = j + 1; }
    var U = r1 - n1 * (n1 + 1) / 2, mu = n1 * n2 / 2, s = Math.sqrt(n1 * n2 / 12 * ((N + 1) - tie / (N * (N - 1)))); if (!s) return 1;
    var z = Math.max(0, Math.abs(U - mu) - .5) / s, t = 1 / (1 + .2316419 * z), d = .3989423 * Math.exp(-z * z / 2);
    return Math.min(1, 2 * d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))));
  }

  /* ---------- 記録 ---------- */
  var KEY1 = 'aim-u-aim-test-v1', KEY2 = 'aim-u-aim-test-v2', CAP = 300;
  function blank() { return { v: 2, runs: {}, best: {}, old: {}, sets: [], opt: {} }; }
  function okRuns(a) { return Array.isArray(a) ? a.filter(function (r) { return r && isFinite(r.s) && isFinite(r.t); }) : []; }
  /* 前の版の記録を引き継ぐ。反応速度は測りかたが同じなので続きにする。ほかの 3 種目はルールが変わったので「前の版」として残す */
  function migrate(v1) {
    var db = blank(); if (!v1 || typeof v1 !== 'object') return db;
    okRuns(v1.reaction).forEach(function (r) { add(db, 'reaction', 'c', { t: r.t, s: r.s, d: r.d || null, o: 1 }); });
    ['tracking', 'flick', 'precision'].forEach(function (k) { var a = okRuns(v1[k]); if (a.length) db.old[k] = { n: a.length, best: Math.max.apply(null, a.map(function (r) { return r.s; })), last: a[a.length - 1].t }; });
    return db;
  }
  function add(db, key, way, rec) {
    var id = key + '|' + way, a = db.runs[id] = db.runs[id] || [], b = db.best[id];
    a.push(rec); if (a.length > CAP) a.splice(0, a.length - CAP);
    var up = !b || better(key, rec.s, b.s); if (up) db.best[id] = { s: rec.s, t: rec.t };
    return up;
  }
  function clean(db) {
    var o = blank(); if (!db || db.v !== 2) return o;
    Object.keys(db.runs || {}).forEach(function (id) {
      var p = id.split('|'); if (!TESTS[p[0]] || !WAYS[p[1]]) return;
      var a = okRuns(db.runs[id]); if (!a.length) return; o.runs[id] = a.slice(-CAP);
      var m = a.reduce(function (x, r) { return better(p[0], r.s, x.s) ? r : x; }), b = (db.best || {})[id];
      o.best[id] = b && isFinite(b.s) && !better(p[0], m.s, b.s) ? { s: b.s, t: b.t } : { s: m.s, t: m.t };
    });
    if (db.old && typeof db.old === 'object') ['tracking', 'flick', 'precision'].forEach(function (k) { var x = db.old[k]; if (x && isFinite(x.best)) o.old[k] = { n: x.n | 0, best: +x.best, last: +x.last || 0 }; });
    if (Array.isArray(db.sets)) o.sets = db.sets.filter(function (s) { return s && isFinite(s.t) && s.p && typeof s.p === 'object'; }).slice(-60);
    if (db.opt && typeof db.opt === 'object') o.opt = db.opt;
    return o;
  }
  function usual(a) { return a && a.length ? median(a.slice(-5).map(function (r) { return r.s; })) : null; }

  /* 共有リンク: ?b=c.r231.f92.p81.5 …(方法.種目と数字)。小数点は「_」にする */
  function encode(way, o) { return way + ORDER.filter(function (k) { return o[k] != null; }).map(function (k) { return '.' + TESTS[k].k + String(round(o[k], TESTS[k].dec)).replace('.', '_'); }).join(''); }
  function decode(q) {
    var p = String(q || '').split('.'), way = p.shift(), o = {}; if (!WAYS[way]) return null;
    p.forEach(function (s) { var k = ORDER.filter(function (x) { return TESTS[x].k === s[0]; })[0], v = parseFloat(s.slice(1).replace('_', '.')); if (k && isFinite(v) && v >= 0 && v < 10000) o[k] = v; });
    return Object.keys(o).length ? { way: way, o: o } : null;
  }

  var api = { DEG: DEG, TESTS: TESTS, ORDER: ORDER, WAYS: WAYS, KEY1: KEY1, KEY2: KEY2, clamp: clamp, mean: mean, median: median, sd: sd, round: round, points: points, better: better, rng: rng, shuffle: shuffle, sequence: sequence, smoothPath: smoothPath, strafePath: strafePath, splitFlick: splitFlick, lag: lag, turnDelays: turnDelays, throughput: throughput, mannWhitney: mannWhitney, blank: blank, migrate: migrate, add: add, clean: clean, usual: usual, encode: encode, decode: decode };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AimCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
