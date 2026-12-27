/*
 * マウスの形(簡易モデル)と手の図
 * 使うのは 長さ・幅・高さ・グリップ幅(公式の数字)と、こぶの位置・くびれ(メーカーやレビューの言葉)だけ。
 * 製品の輪郭をなぞったものではない。座標はすべて mm。上から見た図は 前(ボタン側)が y=0、中心が x=0。
 */
(function () {
  'use strict';
  function n(v) { return Math.round(v * 100) / 100; }
  function lerp(k, t) { // 決めた点の間をなめらかにつなぐ
    if (t <= k[0][0]) return k[0][1];
    for (var i = 1; i < k.length; i++) if (t <= k[i][0]) { var a = k[i - 1], b = k[i], u = (t - a[0]) / (b[0] - a[0]); u = u * u * (3 - 2 * u); return a[1] + (b[1] - a[1]) * u; }
    return k[k.length - 1][1];
  }
  var PEAK = { front: .42, center: .52, rear: .63, flat: .52 };
  function peak(m) { return PEAK[m.hump] || (m.shape === 'ergo' ? .57 : .54); }
  function grip(m) { return m.gw ? m.gw / m.width : m.waist === 'strong' ? .885 : m.waist === 'mild' ? .93 : m.waist === 'straight' ? .97 : .94; }

  /* 上から見た片側の幅(side: -1=左・親指側 / 1=右) */
  function half(m, t, side) {
    var g = grip(m), e = m.shape === 'ergo', W = m.width / 2, r = m.hump === 'rear' ? .74 : .68, k;
    if (!e) k = [[0, .9], [.1, .945], [.4, g], [r, 1], [1, .95]];
    else if (side < 0) k = [[0, .86], [.1, .9], [.4, g * .97], [.7, 1], [1, .97]];
    else k = [[0, .9], [.12, .97], [.3, 1], [.52, g * 1.01], [.72, .97], [1, .9]];
    var f = lerp(k, t);
    if (t < .07) f *= .8 + .2 * Math.sqrt(1 - Math.pow((.07 - t) / .07, 2));
    if (t > .68) f *= Math.pow(Math.max(0, 1 - Math.pow((t - .68) / .32, 2.5)), .5);
    return f * W;
  }
  function front(m, x) { // 前の縁。まん中が少し前、右手用は右が少し短い
    var u = x / (m.width / 2), y = 2.4 * u * u; if (m.shape === 'ergo') y += 1.6 * (u + 1); return y;
  }
  function topPts(m, N) {
    var r = [], l = [], i, t; N = N || 90;
    for (i = 0; i <= N; i++) { t = (1 - Math.cos(Math.PI * i / N)) / 2; var a = half(m, t, 1), b = half(m, t, -1), s = Math.max(0, 1 - t / .16); r.push([a, t * m.length + front(m, a) * s]); l.push([-b, t * m.length + front(m, -b) * s]); }
    var fr = []; for (i = 1; i < 10; i++) { var x = -half(m, 0, -1) + (half(m, 0, -1) + half(m, 0, 1)) * i / 10; fr.push([x, front(m, x)]); }
    return fr.concat(r, l.reverse());
  }
  /* 横から見た高さ */
  function height(m, t) {
    var p = peak(m), H = m.height, fl = m.hump === 'flat', a, b = fl ? .5 : .42, c = fl ? .5 : .34;
    if (t < p) { a = Math.sin(t / p * Math.PI / 2); return H * (b + (1 - b) * Math.pow(a, fl ? .85 : 1.12)); }
    a = Math.cos((t - p) / (1 - p) * Math.PI / 2); return H * (c + (1 - c) * Math.pow(Math.max(0, a), fl ? .62 : .78)) * (t > .86 ? Math.pow(Math.max(0, 1 - Math.pow((t - .86) / .14, 2.6)), .5) * .9 + .1 : 1);
  }
  function sidePts(m) { var o = [], i, N = 70; for (i = 0; i <= N; i++) { var t = 1 - Math.pow(1 - i / N, 1.7); o.push([t * m.length + (i ? 0 : .8), height(m, t)]); } return o; }
  /* 後ろから見た断面: v は -1(左)〜1(右)。高さの割合 */
  function arch(m, v) { var e = m.shape === 'ergo', s = e ? -.2 : 0, u = v < s ? (v - s) / (1 + s) : (v - s) / (1 - s), p = e && v > s ? 2 : 2.7; return Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), p)), e && v > s ? .62 : .5); }
  function path(p, close) { return 'M' + p.map(function (q) { return n(q[0]) + ' ' + n(q[1]); }).join('L') + (close ? 'Z' : ''); }

  var uid = 0;
  /* 上から見た図。fill: 塗り / line: 線 / lw: 線の太さ(mm) / solid: 本体らしく塗る */
  function top(m, o) {
    o = o || {}; var L = m.length, W = m.width, c = o.color || '#17181C', lw = o.lw || .7, id = 'mg' + (++uid), h = '';
    var d = path(topPts(m), true);
    if (o.solid) h += '<defs><linearGradient id="' + id + '" x1="0" x2="1" y1="0" y2=".35"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#F4F2ED"/><stop offset="1" stop-color="#DAD6CC"/></linearGradient></defs>';
    h += '<path d="' + d + '" fill="' + (o.solid ? 'url(#' + id + ')' : c) + '"' + (o.solid ? '' : ' fill-opacity="' + (o.fo == null ? .06 : o.fo) + '"') + ' stroke="' + c + '" stroke-width="' + lw + '"' + (o.dash ? ' stroke-dasharray="' + o.dash + '"' : '') + ' stroke-linejoin="round"/>';
    if (o.detail !== false) {
      var st = ' fill="none" stroke="' + c + '" stroke-width="' + n(lw * .62) + '" stroke-linecap="round"', b = L * .44, hw = half(m, .44, 1), hl = half(m, .44, -1);
      h += '<g opacity="' + (o.solid ? .75 : .55) + '"><path d="M0 .6V' + n(L * .1) + 'M0 ' + n(L * .265) + 'V' + n(b) + '"' + st + '/><path d="M' + n(-hl + 1.8) + ' ' + n(b - 1) + 'Q' + n(-hl * .4) + ' ' + n(b + 4) + ' 0 ' + n(b + 1.4) + 'T' + n(hw - 1.8) + ' ' + n(b - 1) + '"' + st + '/>' +
        '<rect x="-3.4" y="' + n(L * .1) + '" width="6.8" height="' + n(L * .165) + '" rx="3.4" fill="' + (o.solid ? c : 'none') + '" stroke="' + c + '" stroke-width="' + n(lw * .62) + '"/>';
      if (o.solid) for (var i = 1; i < 6; i++) h += '<path d="M-2.4 ' + n(L * (.1 + .0275 * i)) + 'h4.8" stroke="#fff" stroke-width=".35" opacity=".5"/>';
      [-1].concat(m.hand === 'both' ? [1] : []).forEach(function (s) { // サイドボタン
        var a = [], q; for (q = .33; q <= .575; q += .035) a.push([s * (half(m, q, s) + .35), q * L]);
        h += '<path d="' + path(a) + '" fill="none" stroke="' + c + '" stroke-width="' + n(lw * 2.3) + '" stroke-dasharray="' + n(L * .108) + ' 2.2"/>';
      });
      h += '</g>';
    }
    return h;
  }
  function side(m, o) { // 左が前。y=0 が床
    o = o || {}; var c = o.color || '#17181C', lw = o.lw || .7, p = sidePts(m).map(function (q) { return [q[0], -q[1]]; }), L = m.length, h = '';
    h += '<path d="M' + n(L * .985) + ' -1.2' + path(p.slice().reverse()).replace('M', 'L') + 'L2.6 -1.2Z" fill="' + (o.solid ? '#F4F2ED' : c) + '"' + (o.solid ? '' : ' fill-opacity="' + (o.fo == null ? .06 : o.fo) + '"') + ' stroke="' + c + '" stroke-width="' + lw + '" stroke-linejoin="round"' + (o.dash ? ' stroke-dasharray="' + o.dash + '"' : '') + '/>';
    if (o.detail !== false) {
      var y = function (t, k) { return n(-height(m, t) * k); }, st = ' fill="none" stroke="' + c + '" stroke-width="' + n(lw * .62) + '" stroke-linecap="round"';
      h += '<g opacity=".55"><path d="M1.6 ' + y(.02, .62) + 'Q' + n(L * .25) + ' ' + y(.25, .74) + ' ' + n(L * .5) + ' ' + y(.5, .8) + '"' + st + '/><path d="M' + n(L * .32) + ' ' + y(.32, .63) + 'L' + n(L * .435) + ' ' + y(.435, .66) + 'M' + n(L * .46) + ' ' + y(.46, .665) + 'L' + n(L * .575) + ' ' + y(.575, .66) + '" fill="none" stroke="' + c + '" stroke-width="' + n(lw * 3) + '" stroke-linecap="round"/>' +
        '<path d="M' + n(L * .1) + ' -.5h' + n(L * .12) + 'M' + n(L * .76) + ' -.5h' + n(L * .13) + '" stroke="' + c + '" stroke-width="1"/></g>';
    }
    return h;
  }
  function rear(m, o) { // 後ろから見た図。y=0 が床
    o = o || {}; var c = o.color || '#17181C', lw = o.lw || .7, p = [], i, N = 48, W = m.width / 2, H = m.height, g = grip(m);
    for (i = 0; i <= N; i++) { var v = -Math.cos(Math.PI * i / N), a = arch(m, v), x = v * W; p.push([x, -(1.2 + (H - 1.2) * (.3 + .7 * a))]); }
    var d = path(p) + 'L' + n(W * Math.min(.96, g)) + ' -1.2L' + n(-W * Math.min(.96, g)) + ' -1.2Z';
    return '<path d="' + d + '" fill="' + (o.solid ? '#F4F2ED' : c) + '"' + (o.solid ? '' : ' fill-opacity="' + (o.fo == null ? .06 : o.fo) + '"') + ' stroke="' + c + '" stroke-width="' + lw + '" stroke-linejoin="round"' + (o.dash ? ' stroke-dasharray="' + o.dash + '"' : '') + '/>';
  }

  /* ---------- 手(右手を上から) ---------- */
  function handGeo(H, B, g, m) {
    var pr = { palm: .95, claw: .7, tip: .8 }[g] || .95, y0 = { palm: 9, claw: 13, tip: 19 }[g] || 9, mid = .435 * H, pl = .565 * H * (g === 'claw' ? .95 : 1);
    var ky = y0 + mid * pr; return { y0: y0, ky: ky, wy: ky + pl, pr: pr, pl: pl };
  }
  function hand(H, B, g, m, o) {
    o = o || {}; var G = handGeo(H, B, g, m), W = m.width / 2, dx = B * .05, fw = B * .2, ky = G.ky, y0 = G.y0, id = 'hg' + (++uid), sg = m.shape === 'ergo' ? 1 : 0;
    var K = [[-.35, 5], [-.115, 0], [.12, 3], [.335, 10]].map(function (k) { return [dx + k[0] * B, ky + k[1]]; });
    var T = [[-W * .42, y0 + .035 * H * .8], [W * .3, y0], [W + fw * .02, y0 + .15 * H * (.6 + .4 * G.pr) - sg * 5], [W + fw * .1, y0 + .31 * H * (.62 + .38 * G.pr) - sg * 4]];
    var ty = y0 + .30 * H, th = [-W - fw * .3, ty], tb = [dx - B * .3, ky + G.pl * .46];
    var f = '';
    T.forEach(function (t, i) { var k = K[i], bow = i > 1 ? 3 : (i ? 1 : -1.5); f += '<path d="M' + n(t[0]) + ' ' + n(t[1] + fw * .42) + 'Q' + n((t[0] + k[0]) / 2 + bow) + ' ' + n((t[1] + k[1]) / 2) + ' ' + n(k[0]) + ' ' + n(k[1] + 13) + '" stroke-width="' + n(fw * (i === 3 ? .84 : i === 1 ? 1.02 : .98)) + '"/>'; });
    f += '<path d="M' + n(th[0]) + ' ' + n(th[1]) + 'C' + n(th[0] - fw * .5) + ' ' + n(th[1] + 22) + ' ' + n(tb[0] - B * .3) + ' ' + n(tb[1] - 34) + ' ' + n(tb[0]) + ' ' + n(tb[1]) + '" stroke-width="' + n(fw * 1.16) + '"/>';
    var L = dx - B * .45, R = dx + B * .44, wy = G.wy, wr = B * .33, pm = 'M' + n(L) + ' ' + n(ky + 6) + 'Q' + n(dx - B * .1) + ' ' + n(ky - 4) + ' ' + n(R) + ' ' + n(ky + 5) + 'C' + n(R + 1) + ' ' + n(ky + G.pl * .55) + ' ' + n(dx + wr + 2) + ' ' + n(wy - 24) + ' ' + n(dx + wr) + ' ' + n(wy) + 'L' + n(dx + wr) + ' ' + n(wy + 46) + 'H' + n(dx - wr) + 'L' + n(dx - wr) + ' ' + n(wy) + 'C' + n(dx - wr) + ' ' + n(wy - 26) + ' ' + n(L) + ' ' + n(ky + G.pl * .5) + ' ' + n(L) + ' ' + n(ky + 6) + 'Z';
    var nail = T.slice(0, 2).map(function (t) { return '<rect x="' + n(t[0] - fw * .3) + '" y="' + n(t[1] + fw * .08) + '" width="' + n(fw * .6) + '" height="' + n(fw * .66 * (g === 'palm' ? 1 : .8)) + '" rx="' + n(fw * .28) + '" fill="#fff" opacity=".45"/>'; }).join('');
    return '<defs><linearGradient id="' + id + '" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="' + n(wy - 8) + '" y2="' + n(wy + 40) + '"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="' + id + 'm" maskUnits="userSpaceOnUse" x="-120" y="-40" width="240" height="400"><rect x="-120" y="-40" width="240" height="400" fill="url(#' + id + ')"/></mask></defs>' +
      '<g class="hand" mask="url(#' + id + 'm)" opacity="' + (o.op || .62) + '"><g fill="#C98B66" stroke="#C98B66" stroke-linecap="round" stroke-linejoin="round"><g fill="none" transform="translate(0 0)">' + f.replace(/stroke-width="([\d.]+)"/g, function (a, b) { return 'stroke-width="' + n(+b + 1.6) + '"'; }) + '</g><path d="' + pm + '" stroke-width="1.6"/></g><g fill="#F0C3A2" stroke="#F0C3A2" stroke-linecap="round" stroke-linejoin="round"><g fill="none">' + f + '</g><path d="' + pm + '" stroke="none"/></g>' + nail + '</g>';
  }
  window.MouseShape = { half: half, height: height, arch: arch, top: top, side: side, rear: rear, hand: hand, handGeo: handGeo, peak: peak, front: front, grip: grip };
})();
