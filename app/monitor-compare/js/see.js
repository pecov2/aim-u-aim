/*
 * モニター比較: 見え方の計算と図
 * - 敵の大きさ: 縦の視野角(16:9 で横103°になる角度)と距離から。頭の幅は 25cm と仮定
 * - ぼけ: 目で追って見たときの持続ぼけ = 動く速さ × 1コマの時間。1コマの時間は「PC の fps」と「モニターの Hz」の低いほうで決まる
 *   (GtG と MPRT の違い、1ms の持続で 1000px/秒の動きが 1px ぼける、という関係は blurbusters.com の解説による)
 * - 画素の切り替わりの遅れ・オーバードライブ・残像低減機能・表面の映り込みは入れていない
 */
(function (root) {
  'use strict';
  var VT = Math.tan(51.5 * Math.PI / 180) * 9 / 16, HEAD = .25;
  function geom(m) { var a = m.res[0] / m.res[1], D = m.size * 25.4, h = D / Math.sqrt(1 + a * a), w = a * h; return { w: w, h: h, pitch: h / m.res[1], ppi: 25.4 * m.res[1] / h }; }
  function head(m, dist) { var g = geom(m), px = m.res[1] / 2 / VT / dist * HEAD; return { px: px, mm: px * g.pitch }; }
  function hold(m, fps) { return 1000 / Math.max(1, Math.min(m.hz, fps || m.hz)); }
  /* sp: フルHD の画面で1秒に動く px。ほかの解像度では画面の高さに合わせて増える */
  function blur(m, fps, sp) { var g = geom(m), px = sp * m.res[1] / 1080 * hold(m, fps) / 1000; return { px: px, mm: px * g.pitch }; }
  /* 目から画面の中心まで d mm のとき、横に何度の広さに見えるか(曲面は端が近づくぶんを入れる) */
  function angle(m, d) { var w = geom(m).w, half = w / 2, sag = 0; if (m.curve) { half = m.curve * Math.sin(w / 2 / m.curve); sag = m.curve * (1 - Math.cos(w / 2 / m.curve)); } return 2 * Math.atan(half / Math.max(60, d - sag)) * 180 / Math.PI; }
  /* 机: 台座は壁ぎわ、画面は台座の真ん中、目は机の手前の端の上。アームは壁から 9cm */
  function eye(m, desk, arm) { var d = m.body && m.body.d || 230; return desk * 10 - (arm ? 90 : d / 2); }
  /* 圧縮なしで送るのに要る帯域(Gbps、CVT-RB2 の消灯時間、10bit) */
  function need(res, hz, bpc) { var vt = res[1], t = 1 / hz, vb = Math.max(14, Math.ceil(.00046 / ((t - .00046) / res[1])) + 1); vt += vb; return (res[0] + 80) * vt * hz * (bpc || 10) * 3 / 1e9; }

  /* ---------- 絵のもと: このサイトで描いた人影と壁 ---------- */
  function scene(c, W, H, mm, hd) { // mm: 1mm あたりの px、hd: 頭の幅 mm
    var X = W / 2, u = hd * mm, y = H * .5 - u * .55;
    c.fillStyle = '#C8BEA6'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#B7AC92'; c.fillRect(0, H * .74, W, H); c.fillStyle = '#9C917A'; c.fillRect(0, H * .735, W, Math.max(1, .12 * mm));
    c.fillStyle = '#D8CFBA'; c.fillRect(W * .06, H * .12, W * .16, H * .3); c.fillStyle = '#A99E86'; c.fillRect(W * .8, 0, W * .035, H * .74); c.fillRect(W * .87, 0, W * .012, H * .74);
    c.fillStyle = '#6F6757'; c.fillRect(W * .02, H * .56, W * .17, H * .2); c.fillStyle = '#847B69'; c.fillRect(W * .02, H * .56, W * .17, H * .03);
    c.save(); c.translate(X, y);
    c.fillStyle = '#23313B'; c.beginPath(); c.moveTo(-u * 1.05, u * 3.6); c.lineTo(-u * 1.02, u * 1.25); c.quadraticCurveTo(-u * .95, u * .72, -u * .36, u * .66); c.lineTo(u * .36, u * .66); c.quadraticCurveTo(u * .95, u * .72, u * 1.02, u * 1.25); c.lineTo(u * 1.05, u * 3.6); c.closePath(); c.fill();
    c.fillStyle = '#3E5563'; c.fillRect(-u * .5, u * 1.0, u, u * 1.15); c.fillStyle = '#2C3D48'; c.fillRect(-u * .5, u * 1.5, u, u * .12); c.fillRect(-u * .06, u * 1.0, u * .12, u * 1.15);
    c.fillStyle = '#D98A5B'; c.fillRect(-u * .22, u * .4, u * .44, u * .3);
    c.fillStyle = '#C2703F'; c.beginPath(); c.ellipse(0, 0, u * .5, u * .62, 0, 0, 7); c.fill();
    c.fillStyle = '#1B252D'; c.beginPath(); c.ellipse(0, -u * .1, u * .54, u * .56, 0, Math.PI, 0); c.lineTo(u * .54, u * .02); c.lineTo(-u * .54, u * .02); c.closePath(); c.fill();
    c.fillStyle = '#F2E9D6'; c.fillRect(-u * .36, u * .08, u * .72, u * .16); c.fillStyle = '#12181D'; c.fillRect(-u * .3, u * .1, u * .22, u * .11); c.fillRect(u * .08, u * .1, u * .22, u * .11);
    c.fillStyle = '#E4572E'; c.fillRect(u * .62, u * .95, u * .3, u * .2);
    c.restore();
  }
  /* のぞき窓: 画面の横 W mm ぶんを、実際の画素の並びで描いてから、動きのぶんだけ横に平均する */
  function lens(cv, m, o) {
    var dpr = Math.min(2, root.devicePixelRatio || 1), cw = cv.clientWidth, ch = cv.clientHeight; if (!cw || !ch) return;
    var OW = Math.round(cw * dpr), OH = Math.round(ch * dpr); if (cv.width !== OW) cv.width = OW; if (cv.height !== OH) cv.height = OH;
    var g = geom(m), wmm = o.wmm, hmm = wmm * ch / cw, hd = head(m, o.dist).mm, bl = o.sp ? blur(m, o.fps, o.sp).px : 0, pad = Math.ceil(bl / 2) + 2;
    var N = Math.ceil(wmm / g.pitch), R = Math.ceil(hmm / g.pitch), S = 6, k = document.createElement('canvas'), x, y, i, s; k.width = (N + pad * 2) * S; k.height = R * S;
    var c = k.getContext('2d', { willReadFrequently: true }); c.translate(pad * S, 0); c.fillStyle = '#C8BEA6'; c.fillRect(-pad * S, 0, k.width, k.height);
    scene(c, N * S, R * S, S / g.pitch, hd);
    var ed = c.getImageData(0, 0, k.width, k.height).data, NW = N + pad * 2, P = new Float64Array(NW * R * 3), xx, yy;
    // 壁と床は左右の余白にも続ける
    for (y = 0; y < R; y++) for (x = 0; x < NW; x++) {
      var q = [0, 0, 0], sx = Math.max(pad, Math.min(NW - pad - 1, x));
      for (yy = 0; yy < S; yy++) for (xx = 0; xx < S; xx++) { i = ((y * S + yy) * k.width + sx * S + xx) * 4; q[0] += ed[i]; q[1] += ed[i + 1]; q[2] += ed[i + 2]; }
      i = (y * NW + x) * 3; for (s = 0; s < 3; s++) P[i + s] = q[s] / S / S;
    }
    var ctx = cv.getContext('2d'), im = ctx.createImageData(OW, OH), D = im.data, sum = new Float64Array(NW + 1), row = new Uint8ClampedArray(OW * 4), last = -1, b = Math.max(bl, .001);
    var at = function (t) { t = Math.max(0, Math.min(NW, t)); var f = Math.floor(t); return sum[f] + (f < NW ? (sum[f + 1] - sum[f]) * (t - f) : 0); };
    for (y = 0; y < OH; y++) {
      var r = Math.min(R - 1, Math.floor(y / OH * hmm / g.pitch));
      if (r !== last) {
        last = r; for (s = 0; s < 3; s++) { for (x = 0; x < NW; x++) sum[x + 1] = sum[x] + P[(r * NW + x) * 3 + s]; for (x = 0; x < OW; x++) { var t = pad + (x + .5) / OW * wmm / g.pitch; row[x * 4 + s] = bl ? (at(t + b / 2) - at(t - b / 2)) / b : P[(r * NW + Math.min(NW - 1, Math.floor(t))) * 3 + s]; } }
        for (x = 0; x < OW; x++) row[x * 4 + 3] = 255;
      }
      D.set(row, y * OW * 4);
    }
    ctx.putImageData(im, 0, 0);
  }

  /* 正面: 実際の大きさの比で重ねる */
  function front(list, col) {
    var g = list.map(function (m) { return geom(m); }), W = Math.max.apply(null, g.map(function (x) { return x.w; }).concat(560)), H = Math.max.apply(null, g.map(function (x) { return x.h; }).concat(300)), pw = W + 90, s = '';
    for (var x = Math.ceil(-pw / 2 / 100) * 100; x < pw / 2; x += 100) s += '<path d="M' + x + ' 14V' + -(H + 24) + '" class="gr"/>'; for (var y = 0; y < H + 24; y += 100) s += '<path d="M' + -pw / 2 + ' ' + -y + 'H' + pw / 2 + '" class="gr"/>';
    list.map(function (m, i) { return i; }).sort(function (a, b) { return g[b].w * g[b].h - g[a].w * g[a].h; }).forEach(function (i) { var q = g[i]; s += '<rect x="' + (-q.w / 2).toFixed(1) + '" y="' + (-q.h).toFixed(1) + '" width="' + q.w.toFixed(1) + '" height="' + q.h.toFixed(1) + '" rx="4" fill="' + col[i] + '" fill-opacity=".09" stroke="' + col[i] + '" stroke-width="4"/>'; });
    return '<svg viewBox="' + (-pw / 2).toFixed(0) + ' ' + -(H + 26).toFixed(0) + ' ' + pw.toFixed(0) + ' ' + (H + 42).toFixed(0) + '" role="img" aria-label="選んだモニターの画面を同じ縮尺で重ねた図">' + s + '</svg>';
  }
  /* 真上: 机と目 */
  function desk(list, col, dk, arm) {
    var D = dk * 10, W = 1500, h = D + 330, s = '<rect x="-620" y="0" width="1240" height="' + D + '" rx="10" class="dk"/><path d="M-750 -3H750" class="wl"/>';
    list.map(function (m, i) { return i; }).reverse().forEach(function (i) {
      var m = list[i], g = geom(m), e = eye(m, dk, arm), y = D - e, bd = m.body && m.body.d || 230, w = g.w, c, path;
      if (m.curve) { var hw = m.curve * Math.sin(w / 2 / m.curve), sg = m.curve * (1 - Math.cos(w / 2 / m.curve)); path = 'M' + -hw + ' ' + (y + sg) + 'A' + m.curve + ' ' + m.curve + ' 0 0 1 ' + hw + ' ' + (y + sg); c = [hw, y + sg]; } else { path = 'M' + -w / 2 + ' ' + y + 'H' + w / 2; c = [w / 2, y]; }
      if (!arm) s += '<rect x="' + (-120 - i * 9) + '" y="6" width="' + (240 + i * 18) + '" height="' + (bd - 6) + '" rx="14" fill="' + col[i] + '" fill-opacity=".10" stroke="' + col[i] + '" stroke-opacity=".5" stroke-width="3" stroke-dasharray="9 7"/>';
      s += '<path d="M' + -c[0] + ' ' + c[1] + 'L0 ' + (D + 12) + 'L' + c[0] + ' ' + c[1] + '" fill="' + col[i] + '" fill-opacity=".07" stroke="' + col[i] + '" stroke-opacity=".55" stroke-width="2.5"/><path d="' + path + '" fill="none" stroke="' + col[i] + '" stroke-width="15" stroke-linecap="round"/>';
    });
    s += '<rect x="-210" y="' + (D - 190) + '" width="330" height="125" rx="10" class="kb"/><rect x="170" y="' + (D - 205) + '" width="62" height="112" rx="30" class="kb"/><circle cx="0" cy="' + (D + 74) + '" r="82" class="hd"/><circle cx="-30" cy="' + (D + 6) + '" r="9" class="ey"/><circle cx="30" cy="' + (D + 6) + '" r="9" class="ey"/>';
    return '<svg viewBox="-640 -20 1280 ' + (D + 190) + '" role="img" aria-label="奥行き' + dk + 'cmの机に置いて、真上から見た図">' + s + '</svg>';
  }
  root.MonSee = { geom: geom, head: head, hold: hold, blur: blur, angle: angle, eye: eye, need: need, lens: lens, front: front, desk: desk };
})(window);
