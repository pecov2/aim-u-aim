/*
 * マウス診断の計算。画面に触らない関数だけ(node でもそのまま動く)。
 * しきい値の理由は content/apps/mouse.html の「判定のしかた」に書いてある。変えるときは両方直す。
 */
(function (root) {
  'use strict';
  var TH = {
    dup: 30, near: 60, press: 10,          // クリック: 離してから次に押すまで(ms)。press = 短すぎる押し
    drop: 500,                             // 長押し: 離れてからこの時間内にまた押されたら「切れた」
    win: 100, gapMs: 12, stop: 200,        // ポーリングレート: 数える区切り(ms) / 途切れとみなす最短 / これより長い間は「止めた」
    move: 2                                // 1 回の報告で平均この数だけ動いていれば、動かしかたは足りている
  };
  var HZ = [125, 250, 500, 1000, 2000, 4000, 8000];
  var KEY = 'uaim.mouse.v1';

  function median(a) { if (!a.length) return NaN; var b = a.slice().sort(function (x, y) { return x - y; }), n = b.length; return n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2; }
  function pct(a, p) { if (!a.length) return NaN; var b = a.slice().sort(function (x, y) { return x - y; }); return b[Math.min(b.length - 1, Math.max(0, Math.round(p * (b.length - 1))))]; }
  function mean(a) { return a.length ? a.reduce(function (s, x) { return s + x; }, 0) / a.length : NaN; }

  /* ---------- 1 ボタン ---------- 
   * log: [{b: ボタン番号, d: 1=押した / 0=離した, t: ms}] を古い順に。
   * 見るのは「離してから、次に押すまで」。押してから押すまでで見ると、長めに押したあと、離すときに跳ねた分を見落とす。 */
  function clicks(log) {
    var per = {}, hits = [], up = {}, down = {};
    log.forEach(function (e) {
      var p = per[e.b] || (per[e.b] = { n: 0, dup: 0, near: 0, tiny: 0, min: null, hold: [] });
      if (e.d) {
        p.n++;
        if (up[e.b] != null) {
          var g = e.t - up[e.b];
          if (g >= 0 && (p.min == null || g < p.min)) p.min = g;
          if (g < TH.dup) { p.dup++; hits.push({ b: e.b, g: g, k: 'dup', t: e.t }); }
          else if (g < TH.near) { p.near++; hits.push({ b: e.b, g: g, k: 'near', t: e.t }); }
        }
        down[e.b] = e.t;
      } else {
        if (down[e.b] != null) { var h = e.t - down[e.b]; p.hold.push(h); if (h < TH.press) p.tiny++; }
        up[e.b] = e.t; down[e.b] = null;
      }
    });
    var o = { per: per, hits: hits, n: 0, dup: 0, near: 0, tiny: 0 };
    Object.keys(per).forEach(function (b) { o.n += per[b].n; o.dup += per[b].dup; o.near += per[b].near; o.tiny += per[b].tiny; });
    return o;
  }
  /* n 回押して 1 度も出なかったとき、95% の確かさで言える上限(何回に 1 回まで)。いわゆる 3 の法則 */
  function atMost(n) { return n > 0 ? Math.max(1, Math.floor(n / 3)) : 0; }
  /* 1 回押すごとに確率 p で起きる故障を、n 回のうちに 1 度は見つけられる確率 */
  function catchP(p, n) { return 1 - Math.pow(1 - p, n); }

  /* ---------- 3 ホイール ----------
   * ticks: [{v: 目盛りの数(下が正), t}]。dir = 回してもらった向き(1 = 下, -1 = 上) */
  function wheel(ticks, dir) {
    var good = 0, back = 0, at = [], run = 0;
    ticks.forEach(function (k, i) {
      if (k.v * dir > 0) { good += Math.abs(k.v); run = 0; }
      else if (k.v * dir < 0) { back += Math.abs(k.v); if (!run) at.push(i); run = 1; }
    });
    return { good: good, back: back, times: at.length, at: at };
  }

  /* ---------- 4 ポーリングレート ----------
   * ev: [{t, m: その報告で動いた量, dx, dy}]。動きのない報告は入れない。
   * 1 件ずつの間隔ではなく、100ms の中の件数で数える。ブラウザの時刻は 0.1ms きざみで、8000Hz(0.125ms おき)の間隔は正しく読めないため。 */
  function poll(ev) {
    if (ev.length < 12) return null;
    var W = TH.win, t0 = ev[0].t, t1 = ev[ev.length - 1].t, wins = [], i = 0, j = 0, s, k;
    for (s = t0; s + W <= t1 + 1; s += W / 2) {
      while (i < ev.length && ev[i].t < s) i++;
      j = i; var m = 0, big = 0;
      while (j < ev.length && ev[j].t <= s + W) { m += ev[j].m; if (j > i) big = Math.max(big, ev[j].t - ev[j - 1].t); j++; }
      var n = j - i; if (n < 5) continue;
      var span = ev[j - 1].t - ev[i].t; if (span < W * .6 || big > 40) continue;   // 止まっていた区切りは使わない
      wins.push({ t: s + W / 2, hz: (n - 1) / span * 1000, m: m / n });
    }
    if (wins.length < 3) return null;
    var full = wins.filter(function (w) { return w.m >= TH.move; }), slow = full.length < Math.max(3, wins.length * .3), use = slow ? wins : full;
    var r = use.map(function (w) { return w.hz; }), hz = median(r), lo = pct(r, .1), hi = pct(r, .95), a = mean(r), v = 0;
    r.forEach(function (x) { v += (x - a) * (x - a); });
    /* 途切れ: 動いている最中に、次の報告まで長くあいたところ */
    var lim = Math.max(TH.gapMs, 6000 / hz), gaps = [], d;
    for (k = 1; k < ev.length - 1; k++) { d = ev[k].t - ev[k - 1].t; if (d > lim && d < TH.stop && ev[k - 1].m >= TH.move && ev[k + 1].m >= TH.move) gaps.push({ i: k, t: ev[k].t, d: d }); }
    return { hz: hz, lo: lo, hi: hi, cv: Math.sqrt(v / r.length) / a, slow: slow, m: median(use.map(function (w) { return w.m; })), wins: wins, gaps: gaps, n: ev.length, std: std(hz), ms: t1 - t0 };
  }
  function std(hz) { var b = null; HZ.forEach(function (s) { if (hz >= s * .85 && hz <= s * 1.15) b = s; }); return b; }
  /* その Hz を出し切るのに必要な、マウスの速さ(cm/秒)。1 回の報告ごとに 1 カウント以上動いている必要がある */
  function needSpeed(hz, dpi) { return hz / dpi * 2.54; }
  /* 間隔の分布。横軸は対数で、[下の端, 上の端)ms */
  var BINS = [0, .18, .35, .7, 1.4, 2.8, 5.6, 11.2, 1e9], BINL = ['8000', '4000', '2000', '1000', '500', '250', '125', '途切れ'];
  function hist(ev) {
    var c = BINL.map(function () { return 0; }), n = 0, i, k;
    for (i = 1; i < ev.length; i++) { var d = ev[i].t - ev[i - 1].t; if (d >= TH.stop) continue; for (k = 0; k < c.length; k++) if (d < BINS[k + 1]) { c[k]++; n++; break; } }
    return { c: c, n: n };
  }

  /* ---------- 5 止まる・飛ぶ ---------- */
  function still(ev) { var x = 0, y = 0, p = 0; ev.forEach(function (e) { x += e.dx; y += e.dy; p += Math.abs(e.dx) + Math.abs(e.dy); }); return { n: ev.length, x: x, y: y, path: p }; }
  /* 飛び: 前後の報告と比べて、1 回だけ極端に大きく動いたところ。
   * 報告があいた直後は、あいた間の分がまとめて届くだけなので、時間でならして比べる。 */
  function jumps(ev) {
    var o = [], i, md = [], k;
    for (i = 1; i < ev.length; i++) { k = ev[i].t - ev[i - 1].t; if (k > 0 && k < 50) md.push(k); }
    var T = Math.max(.1, median(md) || 1);
    for (i = 2; i < ev.length - 2; i++) {
      var near = Math.max(ev[i - 2].m, ev[i - 1].m, ev[i + 1].m, ev[i + 2].m, 2), dt = Math.max(1, (ev[i].t - ev[i - 1].t) / T);
      if (ev[i].m >= 40 && ev[i].m / dt > near * 6) o.push(i);
    }
    return o;
  }

  /* ---------- 6 DPI 実測 ---------- */
  function dpi(x, y, cm) { return cm > 0 ? Math.sqrt(x * x + y * y) / (cm / 2.54) : NaN; }
  function tilt(x, y) { var a = Math.atan2(y, x) * 180 / Math.PI; if (a > 90) a -= 180; if (a < -90) a += 180; return a; }  // まっすぐ横から何度ずれたか(右下がりが正)
  var STD_DPI = [400, 450, 500, 600, 700, 800, 900, 1000, 1200, 1400, 1500, 1600, 1800, 2000, 2400, 2800, 3000, 3200, 4000, 4800, 5000, 6000, 6400, 8000, 12000, 16000, 26000];
  function nearDpi(v) { var b = null, e = 9; STD_DPI.forEach(function (s) { var d = Math.abs(Math.log(v / s)); if (d < e) { e = d; b = s; } }); return e < .06 ? b : null; }
  function spread(a) { return a.length > 1 ? (Math.max.apply(null, a) - Math.min.apply(null, a)) / mean(a) / 2 : 0; }  // ±

  /* ---------- 連打 ---------- */
  function cps(times, sec) { if (!times.length) return 0; var e = times[0] + sec * 1000; return times.filter(function (t) { return t < e; }).length / sec; }

  /* ---------- 判定 ----------  ok = 良好 / warn = 要確認 / bad = 異常の疑い / part = 途中 */
  var MIN = { left: 20, right: 20, hold: 10, wheel: 20, still: 10 };
  var judge = {
    btn: function (s) {
      var L = (s.per[0] || {}).n || 0, R = (s.per[2] || {}).n || 0;
      if (s.dup) return 'bad';
      if (s.near || s.tiny) return 'warn';
      return L >= MIN.left && R >= MIN.right ? 'ok' : 'part';
    },
    hold: function (s) { return s.drops >= 1 ? 'bad' : s.sec >= MIN.hold - .05 ? 'ok' : 'part'; },
    wheel: function (d, u) { if (d.good < MIN.wheel || u.good < MIN.wheel) return 'part'; var n = d.times + u.times; return n >= 2 ? 'bad' : n ? 'warn' : 'ok'; },
    poll: function (r, set) {
      if (!r) return 'part';
      if (r.slow && !(set && r.hz >= set * .9)) return 'part';
      if (set) { var q = r.hz / set; if (q >= .9) return r.gaps.length > 2 ? 'warn' : 'ok'; return q < .7 && set <= 1000 ? 'bad' : 'warn'; }
      return r.std && r.cv < .2 && r.gaps.length <= 2 ? 'ok' : 'warn';
    },
    sens: function (st, j) { if (!st) return 'part'; if (st.path > 20) return 'bad'; if (j && j.length >= 2) return 'bad'; return st.path > 4 || (j && j.length) ? 'warn' : j ? 'ok' : 'part'; },
    dpi: function (runs, set, raw) { if (runs.length < 3) return 'part'; if (spread(runs) > .03 || !raw) return 'warn'; if (!set) return 'ok'; var e = Math.abs(mean(runs) / set - 1); return e <= .05 ? 'ok' : 'warn'; }
  };

  var api = { TH: TH, HZ: HZ, KEY: KEY, MIN: MIN, BINL: BINL, median: median, mean: mean, clicks: clicks, atMost: atMost, catchP: catchP, wheel: wheel, poll: poll, std: std, needSpeed: needSpeed, hist: hist, still: still, jumps: jumps, dpi: dpi, tilt: tilt, nearDpi: nearDpi, spread: spread, cps: cps, judge: judge };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.MouseCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
