/*
 * エイムテストのページ側: 種目の一覧・設定・結果・記録・くらべる・共有。
 * 記録はこのブラウザの localStorage にだけ保存する(サーバーには送らない)。
 */
(function () {
  'use strict';
  var C = window.AimCore, R = window.AimRun, K = window.AimCalc, T = C.TESTS, $ = function (id) { return document.getElementById(id); };
  var AC = '#FF5A1F', coarse = matchMedia('(hover: none) and (pointer: coarse)').matches, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function nf(x, d) { return Number(x).toLocaleString('ja-JP', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function val(k, s) { return nf(s, T[k].dec); }
  function vu(k, s) { return val(k, s) + '<i>' + T[k].unit + '</i>'; }
  function vt(k, s) { return val(k, s) + (T[k].unit === '%' ? '%' : ' ' + T[k].unit); }
  function day(t, h) { var d = new Date(t), p = function (n) { return ('0' + n).slice(-2); }; return (d.getMonth() + 1) + '/' + d.getDate() + (h ? ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) : ''); }
  function each(q, f, r) { Array.prototype.forEach.call((r || document).querySelectorAll(q), f); }

  /* ---------- 記録 ---------- */
  var saved = true, db = (function () {
    try { var a = localStorage.getItem(C.KEY2); if (a) return C.clean(JSON.parse(a)); } catch (e) {}
    try { var b = localStorage.getItem(C.KEY1); if (b) return C.migrate(JSON.parse(b)); } catch (e) {}
    return C.blank();
  })();
  function save() { try { localStorage.setItem(C.KEY2, JSON.stringify(db)); saved = true; } catch (e) { saved = false; } return saved; }
  function id(k, w) { return k + '|' + (k === 'reaction' && w === 'v' ? 'c' : w); }  /* 反応速度は、狙いかたに関係しない */
  function runs(k, w) { return db.runs[id(k, w)] || []; }
  function best(k, w) { return db.best[id(k, w)] || null; }
  function ways() { return ['c', 'v', 't'].filter(function (w) { return C.ORDER.some(function (k) { return !(k === 'reaction' && w === 'v') && db.runs[k + '|' + w]; }); }); }

  var O = Object.assign({ way: 'c', game: 'valorant', sens: 0.35, dpi: 800, full: false, snd: false, cross: 'cross', color: '#3DF58B', tag: '', k: 1 }, (function () {
    /* 振り向き計算に入れた感度があれば、それを最初の値にする */
    try { var u = new URLSearchParams(localStorage.getItem('uaim.turn.v1') || ''), o = {}; if (u.get('g') && K.byId(u.get('g')) && +u.get('s') > 0) { o.game = u.get('g'); o.sens = +u.get('s'); } if (+u.get('dpi') > 0) o.dpi = +u.get('dpi'); return o; } catch (e) { return {}; }
  })(), db.opt || {});
  if (!K.byId(O.game)) O.game = 'valorant'; if (!(O.sens > 0)) O.sens = .35; if (!(O.dpi > 0)) O.dpi = 800; if (!(O.k > 0)) O.k = 1;
  function curWay() { return coarse ? 't' : O.way === 'v' ? 'v' : 'c'; }
  function apply() {
    var o = R.opt; o.deg = O.sens * K.byId(O.game).yaw * O.k; o.snd = O.snd; o.cross = O.cross; o.color = O.color; o.full = O.full;
    R.range.style.setProperty('--cur', 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="33" height="33"><g stroke="#000" stroke-opacity=".7" stroke-width="4"><path d="M16.5 4v8M16.5 21v8M4 16.500h8M21 16.500h8"/></g><g stroke="' + O.color + '" stroke-width="2"><path d="M16.5 5v7M16.5 21v7M5 16.500h7M21 16.500h7"/></g><circle cx="16.5" cy="16.5" r="1.5" fill="' + O.color + '"/></svg>') + '") 16 16, crosshair');
    db.opt = O; save();
  }

  /* ---------- 図 ---------- */
  function svg(w, h, s, lab) { return '<svg viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + esc(lab) + '">' + s + '</svg>'; }
  function tx(x, y, s, c, a, z) { return '<text x="' + x + '" y="' + y + '" class="' + (c || 'l') + '"' + (a ? ' text-anchor="' + a + '"' : '') + (z ? ' font-size="' + z + '"' : '') + '>' + s + '</text>'; }
  function stack(parts, lab) { /* 横の帯: [名前, ms, 色] */
    var sum = parts.reduce(function (a, p) { return a + p[1]; }, 0) || 1;
    return '<div class="ax-stack" role="img" aria-label="' + esc(lab + ': ' + parts.map(function (p) { return p[0] + ' ' + Math.round(p[1]) + 'ミリ秒'; }).join('、')) + '"><div class="b">' + parts.map(function (p) { return '<span style="flex:' + (p[1] < 1 ? 0 : Math.max(.02, p[1] / sum)).toFixed(3) + ';background:' + p[2] + '"></span>'; }).join('') + '</div><ul>' +
      parts.map(function (p) { return '<li><i style="background:' + p[2] + '"></i>' + p[0] + '<b>' + Math.round(p[1]) + '<small>ms</small></b></li>'; }).join('') + '</ul></div>';
  }
  function radar(a, b, size, names) { /* a = 塗る値, b = 線だけの値 */
    var n = 6, c = size / 2, r = size * .33, s = '';
    function pt(i, v) { var g = -Math.PI / 2 + i * Math.PI * 2 / n; return [(c + Math.cos(g) * r * v / 100).toFixed(1), (c + Math.sin(g) * r * v / 100).toFixed(1)]; }
    [25, 50, 75, 100].forEach(function (v) { var p = []; for (var i = 0; i < n; i++) p.push(pt(i, v).join()); s += '<polygon points="' + p.join(' ') + '" class="g' + (v === 50 ? ' g50' : '') + '"/>'; });
    for (var i = 0; i < n; i++) { var e = pt(i, 100); s += '<line x1="' + c + '" y1="' + c + '" x2="' + e[0] + '" y2="' + e[1] + '" class="g"/>'; }
    function poly(o, cl) { if (!o) return; var p = [], any = 0; C.ORDER.forEach(function (k, i) { var v = o[k]; if (v != null) any++; p.push(pt(i, v == null ? 0 : v).join()); }); if (any) s += '<polygon points="' + p.join(' ') + '" class="' + cl + '"/>'; }
    poly(b, 'pb'); poly(a, 'pa');
    C.ORDER.forEach(function (k, i) { var v = a && a[k], g = -Math.PI / 2 + i * Math.PI * 2 / n, x = c + Math.cos(g) * (r + size * .055), y = c + Math.sin(g) * (r + size * .075), an = Math.abs(Math.cos(g)) < .2 ? 'middle' : Math.cos(g) > 0 ? 'start' : 'end';
      if (v != null) { var q = pt(i, v); s += '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="3.5" class="dot"/>'; }
      s += tx(x.toFixed(1), (y - (an === 'middle' && Math.sin(g) < 0 ? 12 : 0)).toFixed(1), T[k].name, 'n', an) + tx(x.toFixed(1), (y + 17 - (an === 'middle' && Math.sin(g) < 0 ? 12 : 0)).toFixed(1), v == null ? '—' : v, 'v', an); });
    return svg(size, size, s, '6種目のものさし。' + C.ORDER.map(function (k) { return T[k].name + ' ' + (a && a[k] != null ? a[k] + '点' : '記録なし'); }).join('、'));
  }

  /* ---------- 結果の中身 ---------- */
  var P = ['#8FB8FF', '#FF5A1F', '#FFC24B', '#F4F2EE'];
  function dirName(a) { a = (Math.round(a / 45) * 45 + 360) % 360; return { 0: '右', 45: '右下', 90: '下', 135: '左下', 180: '左', 225: '左上', 270: '上', 315: '右上' }[a]; }
  var SHOW = {
    reaction: function (m, r) {
      var x = function (v) { return 20 + C.clamp((v - 100) / 300, 0, 1) * 420; }, s = '<line x1="20" y1="70" x2="440" y2="70" class="ax"/>';
      [100, 150, 200, 250, 300, 350, 400].forEach(function (v) { s += '<line x1="' + x(v) + '" y1="66" x2="' + x(v) + '" y2="74" class="ax"/>' + tx(x(v), 92, v, 'l', 'middle'); });
      s += '<line x1="' + x(273) + '" y1="22" x2="' + x(273) + '" y2="70" class="ref"/>' + tx(x(273) + 5, 30, '273: 世界の中央値', 'l');
      m.times.forEach(function (v, i) { s += '<circle cx="' + x(v).toFixed(1) + '" cy="' + (62 - i * 5) + '" r="6" class="dot"/>'; });
      var b = Math.min.apply(null, m.times), f = r.info.frame, tips = [];
      if (m.early >= 2) tips.push(['フライングが ' + m.early + ' 回', '待つ時間は毎回変わります。色が変わるのを見てから押すつもりで。']);
      if (m.sd > 45) tips.push(['ばらつきが大きめ', '5 回の散らばりは ±' + Math.round(m.sd) + ' ms。速さより、毎回同じ速さで押せることを先に。']);
      if (f && f > 12) tips.push(['画面だけで遅れがあります', 'この画面は約 ' + r.info.hz + ' Hz で、1 コマが ' + f.toFixed(1) + ' ms。144 Hz なら 1 コマ 6.9 ms なので、同じ反応でも数字が小さく出ます。']);
      return { fig: svg(460, 100, s, '5回の反応時間'), cap: '5 回の反応時間(ms)', st: [['いちばん速い', Math.round(b) + ' ms'], ['散らばり', '±' + Math.round(m.sd) + ' ms'], ['フライング', m.early + ' 回']], tips: tips };
    },
    flick: function (m, r) {
      var sp = m.shots.filter(function (s) { return s.sp; }), tips = [], st = [['1 発あたり', Math.round(m.avg) + ' ms'], ['命中率', nf(m.acc * 100, 1) + '%']], fig = '', av = function (k) { return C.mean(sp.map(function (s) { return s.sp[k]; })); };
      if (sp.length >= 14) {
        var q = { react: av('react'), main: av('main'), fix: av('fix'), dwell: av('dwell') }, ov = sp.filter(function (s) { return s.sp.over; }).length, un = sp.filter(function (s) { return s.sp.under; }).length;
        fig = stack([['動き出すまで', q.react, P[0]], ['大きな動き', q.main, P[1]], ['合わせ直し', q.fix, P[2]], ['押すまで', q.dwell, P[3]]], '1発の内訳');
        var X = function (v) { return 30 + C.clamp(v, 0, 1.4) / 1.4 * 400; }, L = '<line x1="30" y1="34" x2="430" y2="34" class="ax"/><rect x="' + X(.91) + '" y="14" width="' + (X(1.09) - X(.91)) + '" height="40" class="zone"/>' + tx(30, 72, '出発点', 'l') + tx(X(1), 72, '的', 'l', 'middle') + tx(430, 72, '行き過ぎ', 'l', 'end');
        sp.forEach(function (s, i) { L += '<circle cx="' + X(s.sp.ext).toFixed(1) + '" cy="' + (34 + ((i * 7) % 5 - 2) * 6) + '" r="4" class="' + (s.sp.over ? 'd2' : 'dot') + '"/>'; });
        fig += '<figure>' + svg(460, 80, L, '最初の大きな動きが止まった場所') + '<figcaption>最初の大きな動きが、どこで止まったか</figcaption></figure>';
        st.push(['行き過ぎ', ov + ' / ' + sp.length + ' 発']);
        var cand = [[q.dwell / 110, '的に入ってから、押すまでが長め', '平均 ' + Math.round(q.dwell) + ' ms。止まったのを見てから押す形になっています。的に入る瞬間に合わせて押すと、ここが縮みます。'],
          [q.fix / 190, '合わせ直しに時間を使っています', '平均 ' + Math.round(q.fix) + ' ms。最初の動きで的の近くまで届くと減ります。' + (ov >= un ? '行き過ぎの戻しが多いなら、感度を少し下げて比べる価値があります。' : '')],
          [q.react / 290, '動き出しが遅め', '平均 ' + Math.round(q.react) + ' ms。撃った場所を見続けず、画面全体をぼんやり見て次の的を待つと早まります。']].filter(function (c) { return c[0] > 1; }).sort(function (a, b) { return b[0] - a[0]; });
        if (ov >= sp.length * .25) tips.push(['行き過ぎが ' + ov + ' 発', '最初の動きが的を通り過ぎています。力を抜いて止めるか、感度を少し下げた記録と比べてみてください。']);
        if (cand[0]) tips.push([cand[0][1], cand[0][2]]);
      }
      var g = {}; m.shots.forEach(function (s) { var a = (Math.round(s.a) + 360) % 360, k = r.way === 'v' ? (a > 60 && a < 120 ? 90 : a > 240 && a < 300 ? 270 : a < 90 || a > 270 ? 0 : 180) : a; (g[k] = g[k] || []).push(s.mt); });
      var lr = [C.mean(m.shots.filter(function (s) { return Math.cos(s.a * Math.PI / 180) > .3; }).map(function (s) { return s.mt; })), C.mean(m.shots.filter(function (s) { return Math.cos(s.a * Math.PI / 180) < -.3; }).map(function (s) { return s.mt; }))];
      var ks = Object.keys(g).map(Number), mx = Math.max.apply(null, ks.map(function (k) { return C.mean(g[k]); })), rs = '<circle cx="80" cy="80" r="56" class="g"/><circle cx="80" cy="80" r="28" class="g"/>';
      var worst = ks.reduce(function (a, k) { return C.mean(g[k]) > C.mean(g[a]) ? k : a; }, ks[0]);
      ks.forEach(function (k) { var v = C.mean(g[k]) / mx * 56, a = k * Math.PI / 180, w = .3; rs += '<path d="M80 80L' + (80 + Math.cos(a - w) * v).toFixed(1) + ' ' + (80 + Math.sin(a - w) * v).toFixed(1) + 'A' + v.toFixed(1) + ' ' + v.toFixed(1) + ' 0 0 1 ' + (80 + Math.cos(a + w) * v).toFixed(1) + ' ' + (80 + Math.sin(a + w) * v).toFixed(1) + 'Z" class="' + (k === worst ? 'w2' : 'w1') + '"/>' + tx((80 + Math.cos(a) * 70).toFixed(1), (84 + Math.sin(a) * 70).toFixed(1), dirName(k), 'l', 'middle'); });
      fig = '<div class="ax-two"><div>' + fig + '</div><figure class="ax-rose">' + svg(160, 164, rs, '方向ごとの時間') + '<figcaption>方向ごとの時間<br>(長いほど遅い)' + (r.way === 'v' ? '<br>上下は距離が短め' : '') + '</figcaption></figure></div>';
      if (Math.abs(lr[0] - lr[1]) / Math.min(lr[0], lr[1]) > .15) { var s0 = lr[0] > lr[1]; tips.push([(s0 ? '右' : '左') + 'へのフリックが遅め', '逆向きより約 ' + Math.round(Math.abs(lr[0] - lr[1]) / Math.min(lr[0], lr[1]) * 100) + '% 長くかかっています。何回か続けて同じなら、手の置き方や、パッドの端が近くないかを見直してください。']); }
      return { fig: fig, cap: '', st: st, tips: tips };
    },
    precision: function (m) {
      var s = '<circle cx="110" cy="110" r="62" class="tg"/><circle cx="110" cy="110" r="31" class="g"/><path d="M110 40v140M40 110h140" class="g"/>', f = m.first.filter(function (q) { return !q.none; }), tips = [];
      f.forEach(function (q) { s += '<circle cx="' + (110 + C.clamp(q.x, -1.7, 1.7) * 62).toFixed(1) + '" cy="' + (110 + C.clamp(q.y, -1.7, 1.7) * 62).toFixed(1) + '" r="4.5" class="' + (q.hit ? 'dot' : 'd2') + '"/>'; });
      var bx = C.mean(f.map(function (q) { return C.clamp(q.x, -2, 2); })), by = C.mean(f.map(function (q) { return C.clamp(q.y, -2, 2); })), b = Math.hypot(bx, by);
      if (b > .28) tips.push(['着弾が' + dirName(Math.atan2(by, bx) * 180 / Math.PI) + 'に寄っています', '平均で、的の半径の ' + Math.round(b * 100) + '% ずれています。押す指の力でマウスが動いていないかを確かめてください。']);
      if (m.rate < .8 && m.avg && m.avg < 480) tips.push(['急ぎすぎかもしれません', '当てた的は平均 ' + Math.round(m.avg) + ' ms。残り時間に余裕があるので、もう一呼吸おいて一発で当てるほうが点は伸びます。']);
      if (m.rate >= .95 && m.off < .35) tips.push(['よく当たっています', 'この種目は時間に追われません。速さも欲しくなったら、フリックで命中率を保ったまま時間を縮めてみてください。']);
      if (m.lost >= 3) tips.push(['時間切れが ' + m.lost + ' 個', '2 秒で消えます。迷ったら、まず的の中に入れることを優先して。']);
      return { fig: '<div class="ax-two"><figure class="ax-hit">' + svg(220, 220, s, '最初の1発が当たった場所') + '</figure><div class="ax-side"><p>最初の 1 発が、的のどこに飛んだか</p><ul class="ax-key"><li><i class="k1"></i>当たり</li><li><i class="k2"></i>外れ</li></ul></div></div>', cap: '', st: [['一発で命中', nf(m.rate * 100, 0) + '%'], ['中心からのずれ', '半径の ' + Math.round(m.off * 100) + '%'], ['当てた的', m.avg ? Math.round(m.avg) + ' ms' : '—']], tips: tips };
    },
    tracking: function (m, r) { return chase(m, r, false); },
    strafe: function (m, r) { return chase(m, r, true); },
    swap: function (m) {
      var aim = m.tot / m.n - m.move - m.spill, tips = [], mx = Math.max.apply(null, m.ks), s = '<line x1="20" y1="84" x2="440" y2="84" class="ax"/>', w = 420 / m.ks.length;
      m.ks.forEach(function (v, i) { s += '<rect x="' + (20 + i * w + 2).toFixed(1) + '" y="' + (84 - v / mx * 70).toFixed(1) + '" width="' + (w - 4).toFixed(1) + '" height="' + (v / mx * 70).toFixed(1) + '" class="' + (v === mx ? 'w2' : 'w1') + '"/>'; });
      if (m.spill > 70) tips.push(['当て始めてから外れています', '1 体あたり平均 ' + Math.round(m.spill) + ' ms。勢いよく入って通り過ぎると増えます。入る前に少し減速して、消えるまで止める意識で。']);
      if (m.move > 520) tips.push(['次の的までの移動が長め', '平均 ' + Math.round(m.move) + ' ms。消える前に、次に行く的を目で決めておくと縮みます。']);
      return { fig: stack([['次の的まで', m.move, P[0]], ['当てている時間', aim, P[1]], ['外れていた時間', m.spill, P[2]]], '1体の内訳') + '<figure>' + svg(460, 92, s, '1体ごとにかかった時間') + '<figcaption>1 体ごとにかかった時間(濃い色がいちばん長かったところ)</figcaption></figure>', cap: '', st: [['1 体あたり', Math.round(m.tot / m.n) + ' ms'], ['全部で', nf(m.tot / 1000, 1) + ' 秒'], ['外れていた', Math.round(m.spill) + ' ms/体']], tips: tips };
    }
  };
  function chase(m, r, side) {
    var s = '<line x1="20" y1="84" x2="440" y2="84" class="ax"/>', n = m.bins.length, w = 420 / n, tips = [], S = m.S, c = '<circle cx="80" cy="80" r="26" class="tg"/><path d="M80 12v136M12 80h136" class="g"/>', st = [['的の上', nf(m.on, 1) + ' 秒 / 20 秒']];
    m.bins.forEach(function (v, i) { s += '<rect x="' + (20 + i * w + 2).toFixed(1) + '" y="14" width="' + (w - 4).toFixed(1) + '" height="70" class="w0"/><rect x="' + (20 + i * w + 2).toFixed(1) + '" y="' + (84 - v * 70).toFixed(1) + '" width="' + (w - 4).toFixed(1) + '" height="' + (v * 70).toFixed(1) + '" class="w1"/>'; });
    var step = Math.max(1, Math.floor(S.length / 260)); for (var i = 0; i < S.length; i += step) c += '<circle cx="' + (80 + C.clamp((S[i].ax - S[i].tx) / m.r * 26, -68, 68)).toFixed(1) + '" cy="' + (80 + C.clamp((S[i].ay - S[i].ty) / m.r * 26, -68, 68)).toFixed(1) + '" r="1.8" class="cl"/>';
    var L = m.lag && r.s > 8 ? m.lag.ms : null, td = m.turns && m.turns.length > 5 ? Math.round(C.median(m.turns)) : null;
    if (side) {
      /* 的の進む向きに対して、照準がどれだけ後ろにいるか(1 = 的の半分の幅) */
      var bh = 0, bn = 0; for (i = 4; i < S.length; i++) { var g = S[i].tx - S[i - 4].tx; if (Math.abs(g) > 2) { bh += (S[i].tx - S[i].ax) * (g > 0 ? 1 : -1) / m.r; bn++; } } bh = bn ? bh / bn : 0;
      st.push(['切り返しへの反応', td ? td + ' ms' : '—']); if (bh > .7) tips.push(['いつも的の後ろにいます', '平均で、的の半分の幅の ' + nf(bh, 1) + ' 倍ぶん遅れています。速さを的に合わせるだけでなく、一度追いついて体の真ん中まで戻す動きを足してください。']); else if (td) tips.push(td > 280 ? ['切り返しについていくまで ' + td + ' ms', '的の真ん中より少し手前(来た側)を狙い続けると、向きが変わったときに外れにくくなります。'] : ['切り返しに ' + td + ' ms で反応', '人の反応としては速めです。ここから伸ばすなら、向きが変わったあと、行き過ぎずに体の真ん中へ戻すことを意識して。']); }
    else if (L != null) { st.push(['的からの遅れ', L > 0 ? '約 ' + L + ' ms' : 'ほぼなし']); if (L >= 60) tips.push(['的より約 ' + L + ' ms 遅れて追っています', '的そのものではなく、的が進む少し先を見て手を動かすと、遅れが減ります。']); }
    var a = C.mean(m.bins.slice(0, 7)), b = C.mean(m.bins.slice(-7)); if (a - b > .13) tips.push(['後半で落ちています', '最初の 7 秒より ' + Math.round((a - b) * 100) + ' ポイント低め。力が入ってくると起こりやすいので、握りをゆるめて続けてみてください。']);
    return { fig: '<div class="ax-two"><figure>' + svg(460, 92, s, '1秒ごとの、的の上にいた割合') + '<figcaption>1 秒ごとに、的の上にいた割合</figcaption></figure><figure class="ax-rose">' + svg(160, 160, c, '的から見た照準の位置') + '<figcaption>的から見た照準の位置</figcaption></figure></div>', cap: '', st: st, tips: tips };
  }

  /* ---------- 種目を始める・終わる ---------- */
  var intro = $('axIntro'), res = $('axRes'), queue = null, setRes = null, lastTouch = false;
  function introHtml(k, msg) {
    var way = R.opt.way, i = queue ? queue.i + 1 : 0, no = C.ORDER.indexOf(k) + 1;
    var act = k === 'reaction' ? (way === 't' ? '画面をタップすると始まります' : 'クリックすると始まります') : k === 'tracking' || k === 'strafe' ? (way === 't' ? '的を指で押さえると動き出します' : '的に重ねると動き出します') : way === 't' ? 'まんなかの的をタップすると始まります' : 'まんなかの的を撃つと始まります';
    intro.innerHTML = '<p class="k">' + (queue ? '通し ' + i + ' / 6' : 'TEST ' + ('0' + no).slice(-2)) + '</p><h2>' + T[k].name + '</h2><p class="h">' + R.how[k][way === 't' ? 1 : 0] + '</p>' + (msg ? '<p class="m">' + msg + '</p>' : '') + (act ? '<p class="a">' + act + '</p>' : '');
  }
  function begin(k, msg) { res.hidden = true; introHtml(k, msg); intro.hidden = false; $('axClose').hidden = false; R.setup(k); }
  function launch(k, touch) {
    R.opt.way = touch ? 't' : O.way === 'v' && k === 'reaction' && !queue ? 'c' : curWay() === 't' ? 'c' : curWay(); R.open(); if (O.full) R.full(true);
    if (R.opt.way === 'v') {
      intro.innerHTML = '<p class="h">マウスを画面に固定しています…</p>'; intro.hidden = false; res.hidden = true; R.range.dataset.st = 'wait';
      R.lock().then(function (mode) { begin(k, mode === 'raw' ? '' : 'このブラウザは、Windows の「ポインターの精度を高める」やポインターの速度の影響を外せません。ゲームと同じ動きにするには、Chrome か Edge で開いてください。'); },
        function () { stopped(k, 'マウスを画面に固定できませんでした。Esc を押した直後は、ブラウザが 1〜2 秒ほど固定を断ります。少し待ってから、もう一度押してください。'); });
    } else begin(k);
  }
  function stopped(k, why) {
    intro.hidden = true; res.hidden = false; res.className = 'ax-res'; $('axClose').hidden = false;
    res.innerHTML = '<div class="ax-stop"><p class="k">' + T[k].name + '</p><h2>途中で止めました</h2><p>' + why + ' この回は記録していません。</p><div class="ax-btns"><button type="button" class="ax-go" data-act="again" data-k="' + k + '">もう一度</button><button type="button" class="ax-sub" data-act="close">ページに戻る</button></div></div>'; hold();
  }
  function hold() { /* 撃ち終わりの連打で、ボタンを押してしまわないようにする */
    res.classList.add('hold'); setTimeout(function () { res.classList.remove('hold'); var b = res.querySelector('.ax-go'); if (b) b.focus({ preventScroll: true }); }, 750);
  }
  function delta(k, s, arr) { /* いつもの実力(直前の 5 回のまんなか)との差 */
    var u = C.usual(arr); if (u == null || arr.length < 3) return ''; var d = s - u, good = T[k].lower ? d < 0 : d > 0; if (Math.abs(d) < Math.pow(10, -T[k].dec) / 2) return '<span class="eq">いつもと同じ</span>';
    return '<span class="' + (good ? 'up' : 'dn') + '">いつもより ' + (d > 0 ? '+' : '−') + vt(k, Math.abs(d)) + '</span>';
  }
  function gauge(k, s) { var p = C.points(k, s); return '<div class="ax-gauge"><div class="bar"><i style="width:' + p + '%"></i><em></em></div><p><b>' + p + '</b> / 100<span>当サイトのものさし(50 点の線は、' + nf(T[k].mid) + (T[k].unit === '%' ? '%' : ' ' + T[k].unit) + ')</span></p></div>'; }
  function envLine(r) {
    var i = r.info, a = []; if (i.hz) a.push('画面 約 ' + i.hz + ' Hz(1 コマ ' + i.frame.toFixed(1) + ' ms)'); if (r.way !== 't' && i.rate > 20 && r.key !== 'reaction') a.push('マウスの入力 1 秒に約 ' + i.rate + ' 回');
    a.push(C.WAYS[r.way] + (r.way === 'v' && r.key !== 'reaction' ? '(' + esc(K.byId(O.game).short) + ' ' + O.sens + ')' : '')); if (O.tag) a.push('条件: ' + esc(O.tag));
    return '<p class="ax-env">' + a.join('<span>/</span>') + '</p>' + (i.drop > .03 && i.frame < 40 ? '<p class="ax-warn">描画が ' + Math.round(i.drop * 100) + '% のコマで遅れました。ほかのタブや録画ソフトを閉じると、数字が安定します。</p>' : '') + (saved ? '' : '<p class="ax-warn">このブラウザでは記録を保存できませんでした(シークレットウィンドウなど)。</p>');
  }
  function done(r) {
    var w = r.key === 'reaction' && r.way === 'v' ? 'c' : r.way, before = runs(r.key, w).slice(), rec = { t: Date.now(), s: r.s, d: r.d, hz: r.info.hz, w: r.info.w }; if (O.tag) rec.c = O.tag; if (r.info.fs) rec.f = 1; if (r.way === 'v' && r.key !== 'reaction') rec.g = O.game + ' ' + O.sens;
    var up = C.add(db, r.key, w, rec); if (queue) { queue.r[r.key] = r.s; }
    save(); intro.hidden = true; recWay = queue ? r.way : w;
    if (queue && queue.i < 5) { queue.i++; var nk = C.ORDER[queue.i]; begin(nk, '<b>' + T[r.key].name + ' ' + vt(r.key, r.s) + '</b>' + (up && before.length ? ' 自己ベスト' : '')); renderAll(); return; }
    R.unlock(); var html;
    if (queue) { html = finishSet(r); queue = null; res.className = 'ax-res set'; }
    else {
      var x = SHOW[r.key](r.more, r), b = best(r.key, w); res.className = 'ax-res';
      html = '<div class="ax-r"><div class="ax-r1"><p class="k">' + T[r.key].name + (r.way === 'v' || r.way === 't' ? ' <span>' + C.WAYS[r.way] + '</span>' : '') + '</p><p class="big">' + vu(r.key, r.s) + '</p><p class="cmp">' + (up ? '<span class="nb">' + (before.length ? '自己ベスト更新' : 'はじめての記録') + '</span>' : '<span>自己ベスト ' + vt(r.key, b.s) + '</span>') + delta(r.key, r.s, before) + '</p>' + gauge(r.key, r.s) +
        '<dl class="ax-st">' + x.st.map(function (q) { return '<div><dt>' + q[0] + '</dt><dd>' + q[1] + '</dd></div>'; }).join('') + '</dl></div><div class="ax-r2">' + (x.cap ? '<figure>' + x.fig + '<figcaption>' + x.cap + '</figcaption></figure>' : x.fig) +
        (x.tips.length ? '<ul class="ax-tips">' + x.tips.slice(0, 2).map(function (t) { return '<li><b>' + t[0] + '</b>' + t[1] + '</li>'; }).join('') + '</ul>' : '') + '</div></div>' + envLine(r);
      var ni = (C.ORDER.indexOf(r.key) + 1) % 6;
      $('axLastB').innerHTML = html; $('axLast').hidden = false;
      html += '<div class="ax-btns"><button type="button" class="ax-go" data-act="again" data-k="' + r.key + '">もう一度<kbd>R</kbd></button><button type="button" class="ax-sub" data-act="next" data-k="' + C.ORDER[ni] + '">次は ' + T[C.ORDER[ni]].name + '<kbd>N</kbd></button><button type="button" class="ax-sub" data-act="close">ページに戻る<kbd>Esc</kbd></button></div>';
    }
    res.innerHTML = html; res.hidden = false; res.scrollTop = 0; $('axClose').hidden = true; hold(); renderAll();
  }
  function pts(o) { var p = {}; Object.keys(o).forEach(function (k) { if (o[k] != null) p[k] = C.points(k, o[k]); }); return p; }
  var GAME = { reaction: '出会い頭の撃ち合い', flick: '離れた敵への振り向き撃ち', precision: '遠くの敵やヘッドショット', tracking: '動く敵を撃ち続ける場面', strafe: '左右に動いて撃ち合う近距離戦', swap: '複数の敵を続けて倒す場面' };
  function finishSet(r) {
    var p = pts(queue.r), a = C.ORDER.slice().sort(function (x, y) { return p[y] - p[x]; }), sum = Math.round(C.mean(C.ORDER.map(function (k) { return p[k]; }))), prev = db.sets.filter(function (s) { return s.w === r.way; });
    var pre = prev.length ? prev[prev.length - 1] : null, hi = a[0], lo = a[5]; db.sets.push({ t: Date.now(), w: r.way, p: p, s: queue.r, a: sum, c: O.tag || undefined }); if (db.sets.length > 60) db.sets.shift(); save();
    return '<div class="ax-r"><div class="ax-r1"><p class="k">通しの結果 <span>' + C.WAYS[r.way] + '</span></p><p class="big">' + sum + '<i>/ 100</i></p><p class="cmp"><span>6 種目のものさしの平均</span>' + (pre ? '<span class="' + (sum >= pre.a ? 'up' : 'dn') + '">前回 ' + pre.a + '</span>' : '') + '</p><div class="ax-radar">' + radar(p, pre && pre.p, 380) + '</div>' + (pre ? '<p class="ax-note">細い線は前回の通し</p>' : '') + '</div><div class="ax-r2"><table class="ax-tb"><tbody>' +
      C.ORDER.map(function (k) { return '<tr><th>' + T[k].name + '</th><td>' + vt(k, queue.r[k]) + '</td><td class="b"><i style="width:' + p[k] + '%"></i></td><td class="p">' + p[k] + '</td></tr>'; }).join('') + '</tbody></table><ul class="ax-tips"><li><b>いちばん高いのは、' + T[hi].name + '</b>' + GAME[hi] + 'に近い力です。</li>' +
      (p[hi] - p[lo] >= 8 ? '<li><b>伸びしろは、' + T[lo].name + '</b>' + GAME[lo] + 'に近い種目です。まずこれを 1 日 5 回、何日か続けて「いつもの実力」が動くかを見てください。</li>' : '<li><b>かたよりが少ない結果です</b>どれも同じくらいです。よく遊ぶゲームに近い種目から伸ばすのがおすすめです。</li>') + '</ul></div></div>' + envLine(r) +
      '<div class="ax-btns"><button type="button" class="ax-go" data-act="close">記録を見る</button><button type="button" class="ax-sub" data-act="all">もう一度、通しで測る</button></div>';
  }
  R.on({ done: done, begin: function () { intro.hidden = true; }, abort: function (k, why) { R.unlock(); queue = null; stopped(k, why); } });
  function closeAll() { queue = null; res.hidden = true; intro.hidden = true; R.close(); renderAll(); }
  function start(k, e) { lastTouch = e && e.pointerType ? e.pointerType !== 'mouse' && e.pointerType !== '' && e.pointerType !== 'pen' : lastTouch && coarse || coarse; queue = null; if (k === 'all') { queue = { i: 0, r: {} }; k = C.ORDER[0]; } launch(k, lastTouch); }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-start]'); if (b) { start(b.dataset.start, e); return; }
    b = e.target.closest && e.target.closest('[data-act]'); if (!b || b.closest('.hold')) return;
    if (b.dataset.act === 'close') { var set = res.classList.contains('set'); closeAll(); if (set) $('axRec').scrollIntoView({ behavior: still ? 'auto' : 'smooth' }); } else start(b.dataset.act === 'all' ? 'all' : b.dataset.k, e);
  });
  document.addEventListener('keydown', function (e) {
    var st = R.state(); if (!document.documentElement.classList.contains('ax-lock')) return;
    if (e.key === 'Escape') { e.preventDefault(); if (st === 'run' || queue) { if (st !== 'end') R.abort('Esc が押されたので、止めました。'); } else closeAll(); return; }
    if (res.hidden || res.classList.contains('hold') || e.ctrlKey || e.metaKey) return;
    if (e.key === 'r' || e.key === 'R') { var a = res.querySelector('[data-act="again"],[data-act="all"]'); if (a) { e.preventDefault(); a.click(); } }
    if (e.key === 'n' || e.key === 'N') { var n = res.querySelector('[data-act="next"]'); if (n) { e.preventDefault(); n.click(); } }
  });
  $('axClose').addEventListener('click', function () { closeAll(); });

  /* ---------- 設定 ---------- */
  function renderOpt() {
    var g = K.byId(O.game), v = O.way === 'v' && !coarse; each('#axWay button', function (b) { b.setAttribute('aria-pressed', b.dataset.v === O.way); }); $('axV').hidden = !v; $('axWayBox').hidden = $('axColBox').hidden = coarse;
    $('axWayD').textContent = v ? '画面のまんなかに照準を固定し、視点を回して狙います。ゲームと同じ振り向きの距離で測れます(マウスが必要)。' : 'ふだんのカーソルで、画面の的を狙います。設定なしですぐ測れます。';
    $('axCm').innerHTML = '<b>' + nf(K.cm360(g, O.dpi, O.sens), 1) + '</b> cm で 1 周(360°)' + (O.k !== 1 ? '<small>補正 ×' + nf(O.k, 2) + ' <button type="button" id="axK0">補正をやめる</button></small>' : '');
    each('[data-opt]', function (b) { var k = b.dataset.opt; b.setAttribute('aria-pressed', b.dataset.v != null ? String(O[k]) === b.dataset.v : !!O[k]); });
    each('[data-start]', function (b) { if (b.dataset.start !== 'all') b.setAttribute('aria-label', T[b.dataset.start].name + 'を始める'); });
  }
  $('axGame').innerHTML = K.GAMES.map(function (g) { return '<option value="' + g.id + '">' + esc(g.name) + '</option>'; }).join(''); $('axGame').value = O.game; $('axSens').value = O.sens; $('axDpi').value = O.dpi; $('axTag').value = O.tag;
  function num(el) { var x = parseFloat(String(el.value).replace(/[０-９．]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); }).replace(',', '.')); return x > 0 && isFinite(x) ? x : null; }
  each('#axWay button', function (b) { b.addEventListener('click', function () { O.way = b.dataset.v; recWay = null; apply(); renderAll(); }); });
  $('axGame').addEventListener('change', function () { var cm = K.cm360(K.byId(O.game), O.dpi, O.sens); O.game = this.value; O.sens = K.roundSens(K.byId(O.game), K.sensForCm(K.byId(O.game), O.dpi, cm)); $('axSens').value = O.sens; apply(); renderOpt(); });
  ['axSens', 'axDpi'].forEach(function (i) { $(i).addEventListener('input', function () { var x = num(this); this.setAttribute('aria-invalid', x == null); if (x != null) { O[i === 'axSens' ? 'sens' : 'dpi'] = x; apply(); renderOpt(); } }); });
  each('[data-opt]', function (b) { b.addEventListener('click', function () { var k = b.dataset.opt; O[k] = b.dataset.v != null ? b.dataset.v : !O[k]; apply(); renderOpt(); }); });
  function setTag(v) { O.tag = String(v || '').replace(/[|<>]/g, '').trim().slice(0, 24); $('axTag').value = O.tag; apply(); renderTags(); renderCmp(); }
  $('axTag').addEventListener('change', function () { setTag(this.value); });
  $('axTag').addEventListener('keydown', function (e) { if (e.key === 'Enter') this.blur(); });
  function tags() { var c = {}; Object.keys(db.runs).forEach(function (i) { db.runs[i].forEach(function (r) { if (r.c) c[r.c] = Math.max(c[r.c] || 0, r.t); }); }); return Object.keys(c).sort(function (a, b) { return c[b] - c[a]; }); }
  function renderTags() {
    var a = tags(), h = a.slice(0, 8).map(function (t) { return '<button type="button" data-tag="' + esc(t) + '" aria-pressed="' + (t === O.tag) + '">' + esc(t) + '</button>'; }).join('');
    if (O.way === 'v' && !coarse) { var s = K.byId(O.game).short + ' ' + O.sens; if (a.indexOf(s) < 0) h += '<button type="button" data-tag="' + esc(s) + '" aria-pressed="' + (s === O.tag) + '">＋ ' + esc(s) + '</button>'; }
    if (O.tag) h += '<button type="button" data-tag="" class="x">条件なしに戻す</button>'; $('axTags').innerHTML = h;
  }
  $('axTags').addEventListener('click', function (e) { var b = e.target.closest('[data-tag]'); if (b) setTag(b.dataset.tag); });

  /* 10 cm 動かして、数えかたを確かめる */
  $('axCal').addEventListener('click', function () {
    var sum = 0, n = 0, on = false, box = R.range; R.opt.way = 'v'; R.open(); res.hidden = true; intro.hidden = false; $('axClose').hidden = false; box.dataset.st = 'cal';
    intro.innerHTML = '<p class="h">マウスを画面に固定しています…</p>';
    function draw() { intro.innerHTML = '<p class="k">10 cm チェック</p><h2>' + (on ? nf(Math.abs(sum)) + '<small>カウント</small>' : '定規を横に置く') + '</h2><p class="h">' + (on ? '右へ、まっすぐ 10 cm 動かしたらクリック' : 'マウスの左端を 0 に合わせて、クリックで数え始めます') + '</p>'; }
    function mv(e) { if (on) { sum += e.movementX * (R.chromium ? 1 : devicePixelRatio || 1); n++; draw(); } }
    function dn(e) { if (e.button) return; e.preventDefault(); if (!on) { on = true; sum = 0; draw(); return; } end(true); }
    function lc() { if (document.pointerLockElement !== box) end(false); }
    function end(ok) {
      box.removeEventListener('pointermove', mv); box.removeEventListener('mousedown', dn, true); document.removeEventListener('pointerlockchange', lc); R.unlock(); closeAll(); if (!ok) return;
      var d = Math.abs(sum) / (10 / 2.54), q = d / O.dpi, o = $('axCalR'); o.hidden = false;
      if (n < 5 || d < 50) { o.innerHTML = 'ほとんど動きがありませんでした。もう一度試してください。'; return; }
      if (q > .92 && q < 1.08) o.innerHTML = '<b>合っています。</b>10 cm で ' + nf(Math.abs(sum)) + ' カウント(約 ' + nf(d) + ' DPI)。入れた DPI ' + O.dpi + ' とほぼ同じなので、ゲームと同じ距離で振り向けます。';
      else { o.innerHTML = '<b>入れた DPI と合いません。</b>10 cm で ' + nf(Math.abs(sum)) + ' カウント(約 ' + nf(d) + ' DPI)でした。まず、マウスの DPI の設定と入力を見直してください。DPI が正しいなら、ブラウザの数えかたのずれなので、補正で合わせられます。<button type="button" id="axKset">DPI は正しいので、×' + nf(1 / q, 2) + ' で補正する</button>'; $('axKset').addEventListener('click', function () { O.k = 1 / q; apply(); renderOpt(); o.innerHTML = '補正しました。視点の動きが ×' + nf(O.k, 2) + ' になります。'; }); }
    }
    R.lock().then(function (m) { if (m !== 'raw') { $('axCalR').hidden = false; $('axCalR').textContent = 'このブラウザは Windows の設定(ポインターの速度など)の影響を外せないので、正しく数えられません。Chrome か Edge で開いてください。'; R.unlock(); closeAll(); return; } draw(); box.addEventListener('pointermove', mv); setTimeout(function () { box.addEventListener('mousedown', dn, true); }, 250); document.addEventListener('pointerlockchange', lc); },
      function () { closeAll(); $('axCalR').hidden = false; $('axCalR').textContent = 'マウスを画面に固定できませんでした。少し待ってから、もう一度押してください。'; });
  });
  document.addEventListener('click', function (e) { if (e.target.id === 'axK0') { O.k = 1; apply(); renderOpt(); } });

  /* ---------- 種目のカード ---------- */
  function renderCards() {
    var w = curWay(); each('.ax-card', function (c) { var k = c.dataset.start, a = runs(k, w), b = best(k, w); c.querySelector('.r').innerHTML = b ? '<span>ベスト<b>' + vt(k, b.s) + '</b></span><span>いつも<b>' + vt(k, C.usual(a)) + '</b></span>' : '<span class="no">まだ記録がありません</span>'; });
  }

  /* ---------- 記録 ---------- */
  var recWay = null;
  function chart(k, a) {
    a = a.slice(-40); if (a.length < 2) return '<p class="ax-one">2 回目から、伸びのグラフが出ます。</p>';
    var v = a.map(function (r) { return r.s; }), mn = Math.min.apply(null, v), mx = Math.max.apply(null, v), W = 640, H = 96, g = mx - mn || 1, X = function (i) { return 6 + i / (a.length - 1) * (W - 12); }, Y = function (s) { return 8 + (T[k].lower ? (s - mn) : (mx - s)) / g * (H - 16); }, s = '', md = [];
    v.forEach(function (_, i) { md.push(X(i).toFixed(1) + ',' + Y(C.median(v.slice(Math.max(0, i - 4), i + 1))).toFixed(1)); s += '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(v[i]).toFixed(1) + '" r="3" class="p"/>'; });
    return svg(W, H, s + '<polyline points="' + md.join(' ') + '" class="m"/>', T[k].name + 'の直近' + a.length + '回') ;
  }
  function renderRec() {
    var ws = ways(), h = $('axRecB'), any = ws.length || Object.keys(db.old).length; $('axRecNo').hidden = !!any; h.hidden = !any; $('axShare').hidden = !ws.length; if (!any) return;
    if (!recWay || ws.indexOf(recWay) < 0) recWay = ws.indexOf(curWay()) >= 0 ? curWay() : ws[0] || 'c'; var w = recWay, us = {}, bs = {};
    C.ORDER.forEach(function (k) { var a = runs(k, w), b = best(k, w); if (a.length) { us[k] = C.points(k, C.usual(a)); bs[k] = C.points(k, b.s); } });
    var sets = db.sets.filter(function (s) { return s.w === w; }).slice(-6).reverse();
    h.innerHTML = (ws.length > 1 ? '<div class="ax-seg" id="axRW">' + ws.map(function (x) { return '<button type="button" data-w="' + x + '" aria-pressed="' + (x === w) + '">' + (x === 'v' ? 'ゲームの感度' : x === 't' ? '指' : 'カーソル') + '</button>'; }).join('') + '</div>' : '') +
      '<div class="ax-rec"><div class="ax-rad"><div class="ax-radar lite">' + radar(us, bs, 400) + '</div><p class="ax-note"><i class="a"></i>いつもの実力(直近 5 回のまんなか)<i class="b"></i>自己ベスト</p>' + (sets.length ? '<div class="ax-sets"><h3>通しで測った結果</h3><ol>' + sets.map(function (s) { return '<li><span>' + day(s.t, 1) + (s.c ? ' ' + esc(s.c) : '') + '</span><b>' + s.a + '</b></li>'; }).join('') + '</ol></div>' : '') + '</div><div class="ax-list">' +
      C.ORDER.map(function (k) { var a = runs(k, w), b = best(k, w), o = w === 'c' && db.old[k]; return '<details class="ax-row"' + (a.length ? '' : ' data-no') + '><summary><span class="n">' + T[k].name + '</span><span class="v"><small>いつも</small>' + (a.length ? vu(k, C.usual(a)) : '—') + '</span><span class="v b"><small>ベスト</small>' + (b ? vu(k, b.s) : '—') + '</span><span class="c">' + a.length + ' 回</span></summary>' + (a.length ? chart(k, a) : '') +
        (a.length ? '<ol>' + a.slice(-8).reverse().map(function (r) { return '<li><span>' + day(r.t, 1) + '</span><span class="g">' + [r.c ? esc(r.c) : '', r.f ? '全画面' : '', r.hz ? r.hz + 'Hz' : ''].filter(Boolean).join(' · ') + '</span><b>' + vt(k, r.s) + '</b></li>'; }).join('') + '</ol>' : '') +
        (o ? '<p class="ax-old">前の版の記録: ベスト ' + (k === 'tracking' ? nf(o.best, 1) + '%' : k === 'flick' ? nf(o.best) + ' 点' : nf(o.best, 1) + ' 点') + '(' + o.n + ' 回)。的の出しかたが変わったので、いまの点とは比べられません。</p>' : '') + '</details>'; }).join('') + '</div></div>';
    each('#axRW button', function (b) { b.addEventListener('click', function () { recWay = b.dataset.w; renderRec(); renderShare(); renderCmp(); }); });
  }

  /* ---------- 条件をくらべる ---------- */
  var cmpK = null, cmpA = null, cmpB = null;
  function renderCmp() {
    var w = recWay || curWay(), by = {}; C.ORDER.forEach(function (k) { runs(k, w).forEach(function (r) { if (r.c) { by[k] = by[k] || {}; (by[k][r.c] = by[k][r.c] || []).push(r.s); } }); });
    var ks = C.ORDER.filter(function (k) { return by[k]; }), box = $('axCmpB'); if (!ks.length) { box.innerHTML = '<p class="ax-empty">まだ条件つきの記録がありません。上の「いまの条件」に名前(感度・マウス・パッドなど)を入れて測ると、ここで比べられます。</p>'; return; }
    if (ks.indexOf(cmpK) < 0) cmpK = ks.sort(function (a, b) { return Object.keys(by[b]).length - Object.keys(by[a]).length; })[0];
    var g = by[cmpK], ts = Object.keys(g).sort(function (a, b) { return g[b].length - g[a].length; }); if (ts.indexOf(cmpA) < 0) cmpA = ts[0]; if (ts.indexOf(cmpB) < 0 || cmpB === cmpA) cmpB = ts.filter(function (t) { return t !== cmpA; })[0] || null;
    var all = [].concat.apply([], ts.map(function (t) { return g[t]; })), mn = Math.min.apply(null, all), mx = Math.max.apply(null, all), X = function (v) { return 8 + (mx === mn ? .5 : (v - mn) / (mx - mn)) * (cw - 16); }, cw = innerWidth < 700 ? 330 : 640, msg = '';
    if (cmpB) {
      var p = C.mannWhitney(g[cmpA], g[cmpB]), ma = C.median(g[cmpA]), mb = C.median(g[cmpB]), win = C.better(cmpK, ma, mb) ? cmpA : cmpB, n = Math.min(g[cmpA].length, g[cmpB].length);
      msg = p == null ? '<p class="ax-say"><b>まだ決められません。</b>どちらも 5 回以上測ると判定します(少ないほうは、あと ' + (5 - n) + ' 回)。</p>' : p < .05 ? '<p class="ax-say ok"><b>「' + esc(win) + '」のほうが良さそうです。</b>まんなかの差は ' + vt(cmpK, Math.abs(ma - mb)) + '。この大きさの差が偶然だけで出ることは、' + (p < .01 ? '100 回に 1 回もありません。' : '100 回に約 ' + Math.max(1, Math.round(p * 100)) + ' 回です。') + '慣れの影響を除くには、交互に測るのが確実です。</p>' : '<p class="ax-say"><b>差があるとは言えません。</b>まんなかの差は ' + vt(cmpK, Math.abs(ma - mb)) + ' ですが、いつものばらつきの範囲です。好みで選んで大丈夫です。</p>';
    } else msg = '<p class="ax-say">もう 1 つ、別の条件で測ると比べられます。</p>';
    box.innerHTML = '<div class="ax-cmpt"><label>種目<select id="axCk">' + ks.map(function (k) { return '<option value="' + k + '"' + (k === cmpK ? ' selected' : '') + '>' + T[k].name + '</option>'; }).join('') + '</select></label>' + (ts.length > 2 ? ['axCa', 'axCb'].map(function (i, j) { return '<label>' + (j ? 'と' : 'くらべる') + '<select id="' + i + '">' + ts.map(function (t) { return '<option' + (t === (j ? cmpB : cmpA) ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select></label>'; }).join('') : '') + '</div><ul class="ax-cmp">' +
      ts.map(function (t) { var a = g[t], m = C.median(a); return '<li' + (t === cmpA || t === cmpB ? '' : ' class="off"') + '><b>' + esc(t) + '</b>' + svg(cw, 30, '<line x1="8" y1="15" x2="' + (cw - 8) + '" y2="15" class="ax"/>' + a.map(function (v) { return '<circle cx="' + X(v).toFixed(1) + '" cy="15" r="4.5" class="p"/>'; }).join('') + '<line x1="' + X(m).toFixed(1) + '" y1="3" x2="' + X(m).toFixed(1) + '" y2="27" class="m"/>', t + 'の記録の散らばり') + '<span>' + vu(cmpK, m) + '<small>' + a.length + ' 回のまんなか</small></span></li>'; }).join('') + '</ul>' + msg;
    $('axCk').addEventListener('change', function () { cmpK = this.value; cmpA = cmpB = null; renderCmp(); }); if ($('axCa')) { $('axCa').addEventListener('change', function () { cmpA = this.value; renderCmp(); }); $('axCb').addEventListener('change', function () { cmpB = this.value; renderCmp(); }); }
  }

  /* ---------- 共有 ---------- */
  function bestAll(w) { var o = {}; C.ORDER.forEach(function (k) { var b = best(k, w); if (b) o[k] = b.s; }); return o; }
  function shareUrl() { var w = recWay || curWay(); return location.origin + location.pathname + '?b=' + C.encode(w, bestAll(w)); }
  function shareText() { var w = recWay || curWay(), o = bestAll(w); return 'エイムテストの自己ベスト(' + C.WAYS[w] + ')\n' + C.ORDER.filter(function (k) { return o[k] != null; }).map(function (k) { return T[k].name + ' ' + vt(k, o[k]); }).join('\n') + '\n#AIMUNIVERSITY'; }
  function renderShare() { if ($('axShare').hidden) return; var u = shareUrl(); $('axUrl').value = u; $('axX').href = 'https://x.com/intent/post?text=' + encodeURIComponent(shareText()) + '&url=' + encodeURIComponent(u); $('axNat').hidden = !navigator.share; }
  function card() {
    var w = recWay || curWay(), o = bestAll(w), c = document.createElement('canvas'), x = c.getContext('2d'), F = '"Archivo","Noto Sans JP",system-ui,sans-serif', M = '"JetBrains Mono",ui-monospace,Menlo,monospace'; c.width = 1200; c.height = 630;
    x.fillStyle = '#0B0C0F'; x.fillRect(0, 0, 1200, 630); x.strokeStyle = 'rgba(255,255,255,.05)'; x.beginPath(); for (var i = 60; i < 1200; i += 60) { x.moveTo(i + .5, 0); x.lineTo(i + .5, 630); } for (i = 45; i < 630; i += 60) { x.moveTo(0, i + .5); x.lineTo(1200, i + .5); } x.stroke();
    x.fillStyle = AC; x.fillRect(0, 0, 1200, 8); x.font = '500 20px ' + M; x.fillStyle = AC; x.fillText('AIM UNIVERSITY / AIM TEST', 60, 74); x.font = '900 52px ' + F; x.fillStyle = '#fff'; x.fillText('エイムテスト 自己ベスト', 60, 140); x.font = '700 20px ' + F; x.fillStyle = '#9497A1'; x.fillText(C.WAYS[w] + 'で測定', 60, 178);
    C.ORDER.forEach(function (k, n) { var y = 236 + n * 58; x.font = '900 24px ' + F; x.fillStyle = '#C9CAD0'; x.fillText(T[k].name, 60, y); x.textAlign = 'right'; x.font = '900 34px ' + F; x.fillStyle = o[k] != null ? '#fff' : '#55575F'; x.fillText(o[k] != null ? vt(k, o[k]) : '—', 480, y + 2); x.textAlign = 'left'; x.fillStyle = 'rgba(255,255,255,.12)'; x.fillRect(60, y + 16, 420, 4); if (o[k] != null) { x.fillStyle = AC; x.fillRect(60, y + 16, 420 * C.points(k, o[k]) / 100, 4); } });
    var cx = 840, cy = 330, r = 190; function pt(i, v) { var g = -Math.PI / 2 + i * Math.PI / 3; return [cx + Math.cos(g) * r * v / 100, cy + Math.sin(g) * r * v / 100]; }
    x.strokeStyle = 'rgba(255,255,255,.16)'; x.lineWidth = 1.5; [25, 50, 75, 100].forEach(function (v) { x.beginPath(); for (var i = 0; i < 6; i++) x[i ? 'lineTo' : 'moveTo'].apply(x, pt(i, v)); x.closePath(); x.stroke(); });
    x.beginPath(); C.ORDER.forEach(function (k, i) { x[i ? 'lineTo' : 'moveTo'].apply(x, pt(i, o[k] != null ? C.points(k, o[k]) : 0)); }); x.closePath(); x.fillStyle = 'rgba(255,90,31,.32)'; x.fill(); x.strokeStyle = AC; x.lineWidth = 4; x.stroke();
    x.font = '900 22px ' + F; x.fillStyle = '#fff'; C.ORDER.forEach(function (k, i) { var p = pt(i, 116), q = Math.cos(-Math.PI / 2 + i * Math.PI / 3); x.textAlign = Math.abs(q) < .2 ? 'center' : q > 0 ? 'left' : 'right'; x.fillText(T[k].name, p[0] - (q > .2 ? 12 : q < -.2 ? -12 : 0), p[1] + 8); });
    x.textAlign = 'left'; x.font = '500 18px ' + M; x.fillStyle = '#9497A1'; x.fillText('aim.u-aim.com/app/aim-test/', 60, 596); return c;
  }
  $('axCopy').addEventListener('click', function () { var b = this, v = $('axUrl').value; (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(function () { b.textContent = 'コピーしました'; }, function () { $('axUrl').select(); b.textContent = '選択しました'; }); setTimeout(function () { b.textContent = 'リンクをコピー'; }, 2000); });
  $('axImg').addEventListener('click', function () { var a = document.createElement('a'); a.download = 'aim-test.png'; a.href = card().toDataURL('image/png'); a.click(); });
  $('axNat').addEventListener('click', function () { card().toBlob(function (bl) { var d = { title: 'エイムテスト', text: shareText(), url: shareUrl() }; try { var f = new File([bl], 'aim-test.png', { type: 'image/png' }); if (navigator.canShare && navigator.canShare({ files: [f] })) d.files = [f]; } catch (e) {} navigator.share(d).catch(function () {}); }); });
  function showShared() {
    var q = new URLSearchParams(location.search), d = C.decode(q.get('b')), box = $('axSharedB'), h = '';
    if (d) h = C.ORDER.filter(function (k) { return d.o[k] != null; }).map(function (k) { var m = best(k, d.way), c = m ? (m.s === d.o[k] ? '同じ' : C.better(k, m.s, d.o[k]) ? 'あなたが上' : '相手が上') : ''; return '<div><span>' + T[k].name + '</span><b>' + vu(k, d.o[k]) + '</b>' + (m ? '<small class="' + (c === 'あなたが上' ? 'w' : '') + '">あなた ' + vt(k, m.s) + '(' + c + ')</small>' : '<small>あなたの記録はまだありません</small>') + '</div>'; }).join('');
    else if (q.get('s')) { var N = { r: ['反応速度', ' ms', 0], t: ['トラッキング', '%', 1], f: ['フリック', ' 点', 0], p: ['クリック精度', ' 点', 1] }; q.get('s').split('_').forEach(function (p) { var n = N[p[0]], v = parseFloat(p.slice(1)); if (n && isFinite(v) && v >= 0 && v < 100000) h += '<div><span>' + n[0] + '</span><b>' + nf(v, n[2]) + '<i>' + n[1] + '</i></b></div>'; }); $('axSharedN').textContent = '前の版のエイムテストで作られたリンクです。反応速度のほかは的の出しかたが変わったので、いまの点とは比べられません。'; }
    if (!h) return; $('axShared').hidden = false; box.innerHTML = h; if (d) $('axSharedN').textContent = C.WAYS[d.way] + 'で測った自己ベストです。同じ狙いかたの、あなたの自己ベストと並べています。リンクの数字は本人の申告で、このサイトが確かめたものではありません。';
  }

  /* ---------- 書き出し・消す ---------- */
  $('axOut').addEventListener('click', function () { var a = document.createElement('a'), u = URL.createObjectURL(new Blob([JSON.stringify(db)], { type: 'application/json' })); a.href = u; a.download = 'aim-test-' + new Date().toISOString().slice(0, 10) + '.json'; a.click(); setTimeout(function () { URL.revokeObjectURL(u); }, 5000); });
  $('axIn').addEventListener('change', function () {
    var f = this.files[0], me = this; if (!f) return; f.text().then(function (t) {
      var n = C.clean(JSON.parse(t)), add = 0; if (!Object.keys(n.runs).length) throw new Error('empty');
      Object.keys(n.runs).forEach(function (i) { var a = db.runs[i] || [], seen = {}; a.forEach(function (r) { seen[r.t + '_' + r.s] = 1; }); n.runs[i].forEach(function (r) { if (!seen[r.t + '_' + r.s]) { a.push(r); add++; } }); a.sort(function (x, y) { return x.t - y.t; }); db.runs[i] = a.slice(-300); var k = i.split('|')[0], b = db.best[i]; if (!b || C.better(k, n.best[i].s, b.s)) db.best[i] = n.best[i]; });
      var sk = {}; db.sets.concat(n.sets).forEach(function (s) { sk[s.t] = s; }); db.sets = Object.keys(sk).sort().map(function (k) { return sk[k]; }).slice(-60); Object.keys(n.old).forEach(function (k) { if (!db.old[k]) db.old[k] = n.old[k]; });
      save(); renderAll(); $('axIoM').textContent = add + ' 回分の記録を足しました。';
    }).catch(function () { $('axIoM').textContent = 'このファイルは読み込めませんでした。このページで書き出したファイルを選んでください。'; }).then(function () { me.value = ''; });
  });
  var armed = 0; $('axDel').addEventListener('click', function () { var b = this; if (!armed) { armed = 1; b.textContent = 'もう一度押すと全部消えます'; setTimeout(function () { armed = 0; b.textContent = '記録をすべて消す'; }, 3500); return; } armed = 0; b.textContent = '記録をすべて消す'; db = C.blank(); O.tag = ''; $('axTag').value = ''; db.opt = O; save(); try { localStorage.removeItem(C.KEY1); } catch (e) {} $('axLast').hidden = true; renderAll(); });

  function renderAll() { renderOpt(); renderCards(); renderTags(); renderRec(); renderCmp(); renderShare(); }
  apply(); renderAll(); showShared();

  /* ---------- カードの中の小さな見本 ---------- */
  (function () {
    var L = []; each('.ax-card canvas', function (c) { L.push({ c: c, x: c.getContext('2d'), k: c.closest('.ax-card').dataset.start, on: false, seed: Math.random() * 1000 }); });
    var paths = { tracking: C.smoothPath(150, 80, 34, C.rng(5)), strafe: C.strafePath(150, 95, C.rng(9)) }, spot = [[-70, 10], [60, -22], [84, 26], [-20, -30], [-92, -16], [22, 30]], raf = 0, W = 260, H = 116;
    function ease(u) { u = C.clamp(u, 0, 1); return u * u * (3 - 2 * u); }
    function dot(x, a, b, r, hot) { x.fillStyle = hot ? AC : '#F4F2EE'; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); x.fillStyle = hot ? '#fff' : '#101116'; x.beginPath(); x.arc(a, b, r * .6, 0, 7); x.fill(); x.fillStyle = AC; x.beginPath(); x.arc(a, b, r * .25, 0, 7); x.fill(); }
    function ch(x, a, b) { x.strokeStyle = O.color; x.lineWidth = 2; x.beginPath(); x.moveTo(a - 10, b); x.lineTo(a - 4, b); x.moveTo(a + 4, b); x.lineTo(a + 10, b); x.moveTo(a, b - 10); x.lineTo(a, b - 4); x.moveTo(a, b + 4); x.lineTo(a, b + 10); x.stroke(); }
    function draw(o, t) {
      var x = o.x, cx = W / 2, cy = H / 2; x.clearRect(0, 0, W, H);
      if (o.k === 'reaction') { var q = t % 3.2, go = q > 1.9 && q < 2.35; x.fillStyle = go ? AC : 'rgba(255,255,255,.05)'; x.beginPath(); if (x.roundRect) x.roundRect(cx - 84, 20, 168, 76, 10); else x.rect(cx - 84, 20, 168, 76); x.fill(); x.fillStyle = go ? '#fff' : q >= 2.35 ? '#F4F2EE' : '#6B6E78'; x.font = '900 24px Archivo,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(go ? 'NOW' : q >= 2.35 ? '218 ms' : '· · ·', cx, cy + 1); return; }
      if (o.k === 'tracking' || o.k === 'strafe') { var p = o.k === 'tracking' ? paths.tracking : function (s) { return { x: paths.strafe.at(s), y: 0 }; }, u = t % 18, a = p(u), b = p(Math.max(0, u - .13)), hot = Math.hypot(a.x - b.x, a.y - b.y) < 15; if (o.k === 'tracking') { x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 1.5; x.beginPath(); for (var s = 0; s < 1.4; s += .05) { var z = p(Math.max(0, u - s)); x[s ? 'lineTo' : 'moveTo'](cx + z.x, cy + z.y); } x.stroke(); dot(x, cx + a.x, cy + a.y, 15, hot); } else { x.fillStyle = hot ? AC : '#F4F2EE'; x.beginPath(); if (x.roundRect) x.roundRect(cx + a.x - 13, cy - 34, 26, 68, 13); else x.rect(cx + a.x - 13, cy - 34, 26, 68); x.fill(); x.fillStyle = hot ? '#fff' : '#101116'; x.beginPath(); x.arc(cx + a.x, cy - 21, 8, 0, 7); x.fill(); x.fillStyle = AC; x.beginPath(); x.arc(cx + a.x, cy - 21, 3, 0, 7); x.fill(); } ch(x, cx + b.x, cy + b.y); return; }
      var P = o.k === 'precision' ? 1.15 : o.k === 'swap' ? 1 : .95, i = Math.floor(t / P), f = t / P - i, A = spot[i % 6], B = spot[(i + 1) % 6], e = ease((f - .22) / .42), r = o.k === 'precision' ? 7 : 15, px = A[0] + (B[0] - A[0]) * e, py = A[1] + (B[1] - A[1]) * e;
      if (o.k === 'precision') { px = A[0] * .5 + (B[0] - A[0]) * .5 * e; py = A[1] * .6 + (B[1] - A[1]) * .6 * e; dot(x, cx + B[0] * .5, cy + B[1] * .6, r); x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = 1.5; x.beginPath(); x.arc(cx + B[0] * .5, cy + B[1] * .6, 12, -1.57, -1.57 + 6.28 * (1 - f)); x.stroke(); }
      else if (o.k === 'swap') { [1, 2, 3].forEach(function (n) { var q = spot[(i + n) % 6]; dot(x, cx + q[0], cy + q[1], 13, n === 1 && e >= 1); }); if (e >= 1) { x.strokeStyle = AC; x.lineWidth = 3; x.beginPath(); x.arc(cx + B[0], cy + B[1], 18, -1.57, -1.57 + 6.28 * (1 - (f - .64) / .36)); x.stroke(); } }
      else dot(x, cx + B[0], cy + B[1], r);
      if (o.k === 'flick') { x.strokeStyle = 'rgba(143,184,255,.5)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(cx + A[0], cy + A[1]); x.lineTo(cx + px, cy + py); x.stroke(); if (f < .18) { x.strokeStyle = 'rgba(255,90,31,' + (1 - f / .18) + ')'; x.lineWidth = 2; x.beginPath(); x.arc(cx + A[0], cy + A[1], 15 + f * 60, 0, 7); x.stroke(); } }
      ch(x, cx + px, cy + py);
    }
    function fit(o) { var d = Math.min(2, devicePixelRatio || 1); o.c.width = W * d; o.c.height = H * d; o.x.setTransform(d, 0, 0, d, 0, 0); draw(o, o.k === 'reaction' ? 2.5 : 1.5); } L.forEach(fit); if (still || !('IntersectionObserver' in window)) return;
    function loop(n) { raf = 0; if (document.documentElement.classList.contains('ax-lock')) { setTimeout(kick, 400); return; } L.forEach(function (o) { if (o.on) draw(o, n / 1000 + o.seed); }); kick(); }
    function kick() { if (!raf && L.some(function (o) { return o.on; })) raf = requestAnimationFrame(loop); }
    var io = new IntersectionObserver(function (es) { es.forEach(function (e) { L.forEach(function (o) { if (o.c === e.target) o.on = e.isIntersecting; }); }); kick(); }); L.forEach(function (o) { io.observe(o.c); });
  })();
  window.AimPage = { db: function () { return db; } };
})();
