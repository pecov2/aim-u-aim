/*
 * キーの深さの実験台。指の動き(深さ mm × 時間 ms)を決めて、3つの方式がいつオン・オフになるかを計算する。
 * 指の速さは仮の値。電気の遅れやチャタリング対策の待ち時間は入れていない。
 */
(function () {
  'use strict';
  function ease(x) { return x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x); }
  // 区切り [[ms, mm], …] をなめらかにつなぐ
  function at(pts, t) { for (var i = 1; i < pts.length; i++) if (t <= pts[i][0]) { var a = pts[i - 1], b = pts[i]; return a[1] + (b[1] - a[1]) * ease((t - a[0]) / (b[0] - a[0] || 1)); } return pts[pts.length - 1][1]; }
  /* o: {act, rt(0=なし), hys} → オンの区間 [[始め, 終わり], …] */
  function sim(fn, end, o) {
    var on = false, S = [], pk = 0, lo = 0, armed = false, st = 0, t, d;
    for (t = 0; t <= end; t += .25) {
      d = fn(t);
      if (!o.rt) { if (!on && d >= o.act) { on = true; st = t; } else if (on && d < o.act - (o.hys || 0)) { on = false; S.push([st, t]); } continue; }
      if (on) { if (d > pk) pk = d; if (d <= pk - o.rt || d < o.act) { on = false; lo = d; armed = d >= o.act; S.push([st, t]); } }
      else { if (d < lo) lo = d; if (d < o.act) armed = false; if (armed ? d >= lo + o.rt : d >= o.act) { on = true; pk = d; st = t; armed = true; } }
    }
    if (on) S.push([st, end]); return S;
  }
  /* 場面。v = 指の速さの倍率(1 = ふつう) */
  function scene(k, T, v) {
    var s = function (x) { return x / v; }, p = [[0, 0]], x = 20, add = function (dt, d) { x += dt; p.push([x, d]); }, mark = [];
    p.push([20, 0]);
    if (k === 'stop') { add(s(45), T); add(90, T); mark.push([x, '指を上げ始める']); add(s(70), 0); add(40, 0); }
    else if (k === 'tap') { add(s(45), T); [.42, .52, .36, .47].forEach(function (r) { add(s(38), T * r); add(s(38), T * (r < .4 ? .9 : .97)); }); add(20, T * .97); add(s(70), 0); add(30, 0); }
    else { add(60, T * .03); [.06, .03, .055, .035, .07, .04].forEach(function (r) { add(26, T * r); }); add(30, T * .05); add(s(45), T); add(50, T); add(s(70), T * .05); add(30, T * .065); add(26, T * .035); add(30, T * .05); }
    return { p: p, end: x, mark: mark, f: function (t) { return at(p, t); } };
  }
  window.KTravel = { sim: sim, scene: scene, at: at };
})();
