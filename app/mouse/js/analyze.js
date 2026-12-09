/*
 * マウス診断の計算(画面に依存しない純関数)
 */
(function (root) {
  'use strict';

  var STD_HZ = [125, 250, 500, 1000, 2000, 4000, 8000];
  var STD_DPI = [400, 500, 800, 1000, 1200, 1600, 2000, 2400, 3200, 4000, 6400];

  function median(a) {
    var b = a.slice().sort(function (x, y) { return x - y; }), n = b.length;
    if (!n) return NaN;
    return n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2;
  }
  function percentile(a, p) { // p: 0..1
    var b = a.slice().sort(function (x, y) { return x - y; });
    if (!b.length) return NaN;
    return b[Math.min(b.length - 1, Math.max(0, Math.floor(p * (b.length - 1))))];
  }
  function nearest(value, list, tol) {
    var best = null, bestErr = Infinity;
    list.forEach(function (s) {
      var err = Math.abs(Math.log(value / s));
      if (err < bestErr) { bestErr = err; best = s; }
    });
    return bestErr <= Math.log(1 + tol) ? best : null;
  }

  /* ポーリングレート: イベント時刻(ms)の配列から。動きが止まった間(maxGapMsより長い間隔)は除く */
  function pollingStats(ts, maxGapMs) {
    maxGapMs = maxGapMs || 25;
    var dts = [], i, sum = 0;
    for (i = 1; i < ts.length; i++) {
      var d = ts[i] - ts[i - 1];
      if (d > 0 && d <= maxGapMs) { dts.push(d); sum += d; }
    }
    if (dts.length < 5) return null;
    var mean = sum / dts.length, med = median(dts), v = 0;
    dts.forEach(function (d) { v += (d - mean) * (d - mean); });
    var hzMedian = 1000 / med;
    return {
      n: dts.length,
      hzMedian: hzMedian,
      hzMean: 1000 / mean,
      hzPeak: 1000 / percentile(dts, 0.05),
      jitter: Math.sqrt(v / dts.length) / mean,        // 間隔のばらつき(小さいほど安定)
      standard: nearest(hzMedian, STD_HZ, 0.2)          // 近い規格値(なければ null)
    };
  }

  /* チャタリング疑い: 同じボタンの mousedown の間隔が短すぎるもの */
  function chatterStats(downs, badMs, warnMs) {
    badMs = badMs || 30; warnMs = warnMs || 60;
    var last = {}, res = { total: downs.length, bad: 0, warn: 0, pairs: [], perButton: {} };
    downs.forEach(function (d) {
      res.perButton[d.b] = (res.perButton[d.b] || 0) + 1;
      var p = last[d.b];
      if (p !== undefined) {
        var dt = d.t - p;
        if (dt < warnMs) {
          res.pairs.push({ b: d.b, dt: dt });
          if (dt < badMs) res.bad++; else res.warn++;
        }
      }
      last[d.b] = d.t;
    });
    return res;
  }

  function cps(count, seconds) { return seconds > 0 ? count / seconds : 0; }

  /* DPI実測: 動かしたカウント数と距離(cm) */
  function dpiFromCounts(counts, cm) { return cm > 0 ? Math.abs(counts) / (cm / 2.54) : NaN; }
  function nearestDpi(dpi) { return nearest(dpi, STD_DPI, 0.08); }

  var api = { pollingStats: pollingStats, chatterStats: chatterStats, cps: cps, dpiFromCounts: dpiFromCounts,
    nearestDpi: nearestDpi, median: median, STD_HZ: STD_HZ };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.MouseAnalyze = api;
})(typeof window !== 'undefined' ? window : globalThis);
