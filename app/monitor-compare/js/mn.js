/*
 * モニター比較
 * 仕様は data/monitors/*.json(build.py が js/monitors.js にする)。URL の ?m=id は共有リンクなので id を変えないこと。
 * 見え方の計算と図は js/see.js。候補の点数はこのサイトが決めた目安。
 */
(function () {
  'use strict';
  var M = window.MonData || [], SEE = window.MonSee, $ = function (id) { return document.getElementById(id); };
  var COL = ['#F4F1EA', '#FF5A1F', '#4C9BFF'], INK = ['#17181C', '#FF5A1F', '#1F6FEB'], KEY = 'uaim.mon.v1', PROS = 2453;
  var PCOL = { OLED: '#FF5A1F', IPS: '#1F6FEB', TN: '#17181C', VA: '#0E9F7A' }, PJ = { OLED: '有機EL', IPS: 'IPS', TN: 'TN', VA: 'VA' };
  var RN = { '1920x1080': 'フルHD', '2560x1440': 'WQHD', '3840x2160': '4K', '3440x1440': 'ウルトラワイドWQHD', '5120x1440': 'スーパーウルトラワイド', '5120x2160': '5K2K', '5120x2880': '5K', '7680x2160': 'デュアル4K' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function nf(x, d) { return x == null || isNaN(x) ? '—' : Number(x).toLocaleString('ja-JP', { maximumFractionDigits: d == null ? 1 : d }); }
  function f1(x) { return x >= 10 ? nf(x, 0) : x.toFixed(1); }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }

  /* ---------- 下ごしらえ ---------- */
  var BY = {}, STD = [[23.8, 1080, 60], [23.8, 1080, 144], [24.5, 1080, 240], [27, 1440, 144], [27, 2160, 60]].map(function (x) { return { id: 'std-' + Math.round(x[0]) + '-' + x[1] + '-' + x[2], std: 1, brand: '基準', name: (x[0] === 23.8 ? '24' : x[0]) + '型・' + (x[1] === 1080 ? 'フルHD' : x[1] === 1440 ? 'WQHD' : '4K') + '・' + x[2] + 'Hz のふつうの画面', size: x[0], res: [x[1] * 16 / 9, x[1]], hz: x[2], curve: 0, ports: [], resp: [], vrr: [] }; });
  STD.forEach(function (m) { BY[m.id] = m; });
  M.forEach(function (m, i) { m.i = i; m.ports = m.ports || []; m.resp = m.resp || []; m.vrr = m.vrr || []; BY[m.id] = m; m.g = SEE.geom(m); m.cls = m.res[0] / m.res[1] > 2 ? 'uw' : m.size < 25.6 ? 's' : m.size < 29 ? 'm' : 'l'; });
  function buy(m) { return m.status !== 'ended' && (m.jp === 'official' || m.jp === 'retail'); }
  function nowPrice(m) { return m.price && m.status !== 'ended' && !/発売時|予想|想定|完売|最終|在庫切れ|在庫なし|売り切れ/.test(m.price.src) ? m.price.yen : null; }
  function full(m) { return m.std ? m.name : m.brand === 'Alienware' && /^Alienware/.test(m.name) ? m.name : m.brand + ' ' + m.name; }
  function rn(m) { return RN[m.res[0] + 'x' + m.res[1]] || m.res.join('×'); }
  function ver(p) { var v = parseFloat(p.v); return v > 0 ? v : null; }
  function hdmi(m) { return m.ports.filter(function (p) { return p.t === 'HDMI'; }).sort(function (a, b) { return (ver(b) || 0) - (ver(a) || 0) || (b.hz || 0) - (a.hz || 0); })[0]; }
  function burn(m) { if (m.panel !== 'OLED') return null; var w = m.warr_ja || ''; return /対象外/.test(w) ? 'no' : /日本での公式保証は確認できず|記載なし|明記なし/.test(w) || !w ? 'unk' : /焼き付き(は|も|さらに|保証|を?含|込)|焼き付き含/.test(w) ? 'ok' : 'unk'; }

  var AFF = { amazon: 'aim01-22', rakuten: '1d37b754.97b26f56.1d37b755.887edd0a', vcSid: '3574134', vcPid: '887147799' };
  function shops(m) {
    if (m.std || m.status === 'ended' && !m.price) return '';
    var q = encodeURIComponent(m.q || full(m)), rs = 'https://search.rakuten.co.jp/search/mall/' + q + '/', ys = 'https://shopping.yahoo.co.jp/search?p=' + q, rel = ' rel="sponsored nofollow noopener" target="_blank"';
    return '<span class="shops"><span class="mn-pr">PR</span><a class="s-am" href="https://www.amazon.co.jp/s?k=' + q + '&tag=' + AFF.amazon + '"' + rel + '>Amazon</a>' +
      '<a class="s-rk" href="https://hb.afl.rakuten.co.jp/hgc/' + AFF.rakuten + '/?pc=' + encodeURIComponent(rs) + '&m=' + encodeURIComponent(rs) + '"' + rel + '>楽天</a>' +
      '<a class="s-yh" href="https://ck.jp.ap.valuecommerce.com/servlet/referral?sid=' + AFF.vcSid + '&pid=' + AFF.vcPid + '&vc_url=' + encodeURIComponent(ys) + '"' + rel + '>Yahoo!</a></span>';
  }
  function price(m) { return m.price ? '<b>' + nf(m.price.yen, 0) + '円</b><small>' + esc(m.price.src) + '</small>' : ''; }
  function tags(m) {
    var b = burn(m);
    return '<span class="mn-tags"><span class="p-' + m.panel + '">' + PJ[m.panel] + (m.miniled ? '・ミニLED' : '') + '</span>' + (m.curve ? '<span>曲面 ' + m.curve + 'R</span>' : '') + (m.dual ? '<span>' + (RN[m.dual.res.join('x')] || m.dual.res[1] + 'p') + 'なら ' + m.dual.hz + 'Hz</span>' : '') + (b === 'ok' ? '<span>焼き付き保証あり</span>' : b === 'no' ? '<span class="unk">焼き付きは保証外</span>' : '') +
      (m.pro >= 10 ? '<span class="pro">プロ ' + m.pro + '人</span>' : '') + (m.status === 'ended' ? '<span class="end">販売終了</span>' : m.status === 'unknown' ? '<span class="unk">販売は未確認</span>' : m.jp === 'import' ? '<span class="unk">海外通販・並行輸入</span>' : !m.jp ? '<span class="unk">国内の販売は未確認</span>' : '') + '</span>';
  }
  function bar(m) { var ms = 1000 / m.hz; return '<span class="mn-fb" style="--w:' + clamp(ms / 8.4 * 100, 4, 100).toFixed(1) + '%"><i></i><em>1コマ ' + ms.toFixed(ms < 3 ? 2 : 1) + 'ms</em></span>'; }
  function nums(m) { return '<dl class="mn-nums"><div><dt>最大</dt><dd>' + nf(m.hz, 0) + '<small>Hz</small></dd></div><div><dt>大きさ</dt><dd>' + nf(m.size) + '<small>型</small></dd></div><div><dt>解像度</dt><dd class="ja">' + (m.cls === 'uw' ? m.res[0] + '×' + m.res[1] : rn(m)) + '</dd></div></dl>' + bar(m); }
  /* 画面だけを同じ縮尺で描く(57型まで入る枠) */
  function thumb(m) { var g = m.g || SEE.geom(m), W = m.cls === 'uw' ? 1300 : 860, H = W * .5, y = H * .88, u = g.h / 9, sx = 0, rf = Math.abs(g.w - 542.4) > 16 ? '<rect x="-271" y="' + (y - 40 - 305) + '" width="542" height="305" rx="4" fill="none" stroke="' + (g.w > 542 ? '#7C808A' : '#A9A599') + '" stroke-width="3" stroke-dasharray="12 10"/>' : ''; return '<svg viewBox="' + -W / 2 + ' 0 ' + W + ' ' + H + '" class="mn-th" aria-hidden="true"><path d="M' + -W / 2 + ' ' + y + 'H' + W / 2 + '" stroke="#D3CEC2" stroke-width="3"/><path d="M-26 ' + (y - 60) + 'h52v56h-52zM-105 ' + (y - 8) + 'h210v8h-210z" fill="#A9A599"/><rect x="' + -g.w / 2 + '" y="' + (y - 40 - g.h) + '" width="' + g.w + '" height="' + g.h + '" rx="5" fill="' + PCOL[m.panel] + '"/><rect x="' + (-g.w / 2 + 7) + '" y="' + (y - 33 - g.h) + '" width="' + (g.w - 14) + '" height="' + (g.h - 14) + '" fill="#22252B"/><g stroke="' + (m.panel === 'TN' ? '#9BA0AA' : PCOL[m.panel]) + '" stroke-width="5" fill="none" transform="translate(' + sx + ' ' + (y - 40 - g.h / 2) + ')"><circle r="' + u * 1.5 + '"/><path d="M0 ' + -u * 2.4 + 'V' + -u * .8 + 'M0 ' + u * .8 + 'V' + u * 2.4 + 'M' + -u * 2.4 + ' 0H' + -u * .8 + 'M' + u * .8 + ' 0H' + u * 2.4 + '"/></g>' + rf + (m.curve ? '<path d="M' + -g.w / 2 + ' ' + (y - 40 - g.h - 14) + 'Q0 ' + (y - 40 - g.h - 14 - Math.min(40, g.w * g.w / 8 / m.curve)) + ' ' + g.w / 2 + ' ' + (y - 40 - g.h - 14) + '" stroke="' + PCOL[m.panel] + '" stroke-width="4" fill="none"/>' : '') + '</svg>'; }

  /* ---------- 状態 ---------- */
  var S = { use: 'comp', dev: 'pc', fps: 240, now: '', desk: 70, arm: '0', fix: '0', size: 'any', pan: 'any', yen: 'any', jp: '1', dist: 20, sp: '1200' };
  var ENUM = { use: ['comp', 'mix'], arm: ['0', '1'], fix: ['0', '1'], size: ['any', 's', 'm', 'l', 'uw'], pan: ['any', 'oled', 'lcd'], yen: ['any', '25000', '40000', '60000', '80000', '120000', '200000'], jp: ['0', '1'], sp: ['0', '400', '1200', '2400'] };
  var RANGE = { fps: [60, 720], desk: [45, 100], dist: [5, 50] };
  function put(k, v) {
    if (ENUM[k]) { if (ENUM[k].indexOf(String(v)) >= 0) S[k] = String(v); }
    else if (RANGE[k]) { v = parseFloat(v); if (v > 0) S[k] = clamp(Math.round(v), RANGE[k][0], RANGE[k][1]); }
    else if (k === 'now') S.now = BY[v] ? v : '';
    else if (k === 'dev') { v = String(v).split('.').filter(function (x) { return ['pc', 'ps5', 'xbox', 'sw2'].indexOf(x) >= 0; }); S.dev = (v.length ? v : ['pc']).join('.'); }
  }
  function dev(x) { return S.dev.split('.').indexOf(x) >= 0; }
  function load(q) { var any = false; Object.keys(S).forEach(function (k) { if (q.has(k)) { any = true; put(k, q.get(k)); } }); if (any) return; try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o) Object.keys(o).forEach(function (k) { put(k, o[k]); }); } catch (e) {} }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  /* ---------- つなぐ機器 ----------
     n: 数字、t: 補足、v: VRR(1 使える見込み / 0 使えない / null 未確認)、o: 公式が書いている */
  function link(m, k) {
    var H = m.res[1], h = hdmi(m), v = h && ver(h), hz = h && h.hz, uw = m.res[0] / m.res[1] > 2, R = H >= 2160 ? '2160' : String(H), rj = { 1080: 'フルHD', 1440: 'WQHD', 2160: '4K' }[R];
    if (k === 'dp' || k === 'hd') {
      var p = k === 'hd' ? h : m.ports.filter(function (x) { return x.t === 'DP'; }).sort(function (a, b) { return (b.hz || 0) - (a.hz || 0); })[0]; if (!p) return { n: '—', t: '端子なし' };
      return p.hz ? { n: p.hz + 'Hz', o: 1, t: (p.v ? (k === 'hd' ? 'HDMI ' : 'DP ') + p.v : '') + (p.hz < m.hz ? '。この端子では最大に届かない' : ''), w: p.hz < m.hz } : { n: '?', t: '端子ごとの最大 Hz は公式に記載なし' + (p.v ? '(' + p.v + ')' : '') };
    }
    if (!h) return { n: '×', t: 'HDMI がない' };
    if (R === '2160' && H !== 2160) return { n: '?', t: '4K の信号を受けられるかは未確認' };
    var out, off = k === 'ps5' && m.ps5 && m.ps5[R], v1 = v >= 2.1 && m.vrr.length ? 1 : null, side = uw ? '。左右に黒い帯が出る' : '';
    if (k === 'ps5' && v != null && v < 2.1) v1 = 0; if (k === 'ps5' && m.ps5 && m.ps5.vrr != null) v1 = m.ps5.vrr ? 1 : 0;
    if (off) return { n: rj + ' ' + off + 'Hz', o: 1, v: v1, t: '公式に記載' + side };
    if (k === 'sw2' && R === '2160') return { n: '4K 60Hz', v: v1, t: '120Hz はフルHD・WQHD を選んだとき' + side };
    if (R === '2160') out = v >= 2.1 || hz >= 120 ? 120 : v ? 60 : null; else out = hz ? Math.min(120, hz) : v >= 2 ? 120 : null;
    if (hz && hz < 120) out = 60;
    return out ? { n: rj + ' ' + out + 'Hz', v: v1, w: out < 120, t: '端子の規格からの見込み' + side } : { n: '?', v: v1, t: 'HDMI の規格・Hz が公式に記載なし' };
  }

  /* ---------- のぞき窓(3台の見え方) ---------- */
  var C = ['', '', ''], demo = false, tab = 'size', WMM = 15;
  function sel() { return C.map(function (id, i) { return BY[id] ? { m: BY[id], i: i } : null; }).filter(Boolean); }
  function facts(m) { var h = SEE.head(m, S.dist), b = SEE.blur(m, S.fps, +S.sp), t = SEE.hold(m, S.fps), lim = S.fps < m.hz; return { h: h, b: b, t: t, lim: lim, hz: Math.min(S.fps, m.hz) }; }
  function lensCards() {
    $('mnLens').innerHTML = C.map(function (id, i) {
      var m = BY[id]; if (!m) return '<div class="mn-l off"><p>もう1台選べます</p></div>';
      return '<div class="mn-l" style="--c:' + COL[i] + '"><div class="mn-cvw"><canvas id="lens' + i + '" role="img" aria-label="' + esc(full(m)) + ' での敵の見え方"></canvas><span class="mn-hz"><b id="lh' + i + '"></b><small>Hz で届く</small></span></div><p class="mn-ln">' + esc(m.std ? m.name.replace(' のふつうの画面', '') : m.name.replace(/^(ROG (Swift|Strix) |UltraGear |MOBIUZ )/, '')) + '</p><dl id="lf' + i + '"></dl><p class="mn-lb" id="lb' + i + '"></p></div>';
    }).join('');
  }
  function lensDraw() {
    var s = sel(); s.forEach(function (q) {
      var m = q.m, f = facts(m), r = f.b.mm / f.h.mm;
      SEE.lens($('lens' + q.i), m, { dist: S.dist, sp: +S.sp, fps: S.fps, wmm: WMM });
      $('lh' + q.i).textContent = f.hz;
      $('lf' + q.i).innerHTML = '<div><dt>頭の幅</dt><dd><b>' + f1(f.h.mm) + '</b>mm<small>' + f1(f.h.px) + 'px</small></dd></div><div><dt>動くときのぼけ</dt><dd><b>' + (+S.sp ? f1(f.b.mm) : '0') + '</b>mm<small>' + (+S.sp ? '頭の幅の ' + nf(r * 100, 0) + '%' : '止まっている') + '</small></dd></div><div><dt>1コマ</dt><dd><b>' + f.t.toFixed(f.t < 3 ? 2 : 1) + '</b>ms<small>' + (f.lim ? '上限は PC の fps' : f.hz === S.fps ? 'fps と同じ' : '上限はモニター') + '</small></dd></div>';
    });
    s.forEach(function (q) { // 残像低減をオンにしたとき: 公式の MPRT があればその値で計算、なければ「数字なし」と書く
      var m = q.m, e = $('lb' + q.i), mp = m.resp.filter(function (r) { return r.t === 'MPRT'; }).sort(function (a, b) { return a.ms - b.ms; })[0], t = SEE.hold(m, S.fps);
      e.innerHTML = m.std ? '比べるための基準です。実物は、液晶の遅れが加わります' : m.panel === 'OLED' ? '有機EL は切り替わりが速く、実物もこの絵に近くなります' + (m.blur ? '。黒を挟む <b>' + esc(m.blur.name) + '</b> でさらに減らせます' : '') : !m.blur ? '液晶なので、実物はここに応答の遅れが加わります' : mp && mp.ms < t ? '<b>' + esc(m.blur.name) + '</b> をオンにすると、公式の MPRT ' + nf(mp.ms, 2) + 'ms なら、ぼけは ' + f1(+S.sp * m.res[1] / 1080 * mp.ms / 1000 * SEE.geom(m).pitch) + 'mm の計算' : '<b>' + esc(m.blur.name) + '</b> をオンにすると、ぼけはこれより減ります(どれだけかは公式に数字なし)';
    });
    // 一言
    var t = []; if (s.length > 1) {
      var F = s.map(function (q) { return { q: q, f: facts(q.m) }; }), byb = F.slice().sort(function (a, b) { return a.f.b.px / a.f.h.px - b.f.b.px / b.f.h.px; }), byh = F.slice().sort(function (a, b) { return b.f.h.mm - a.f.h.mm; }), L = function (x) { return '<b style="color:' + COL[x.q.i] + '">' + esc(x.q.m.std ? x.q.m.name.replace(' のふつうの画面', '') : x.q.m.name) + '</b>'; };
      var ra = function (x) { return x.f.b.px / x.f.h.px; }, w = byb[byb.length - 1], b0 = byb[0];
      if (+S.sp) { if (ra(w) - ra(b0) < .03) t.push('この条件では、ぼけの差はほとんどありません。' + (F.every(function (x) { return x.f.lim; }) ? 'どれも PC の fps(' + S.fps + ')が先に上限になるためです。' : '')); else { var fi = byb.filter(function (x) { return ra(x) - ra(b0) < .03; }); t.push(fi.map(L).join('と') + (fi.length > 1 ? 'は同じくらいで、' : 'が、') + 'ぼけがいちばん小さく、' + L(w) + ' の約' + (ra(w) / ra(b0) >= 1.95 ? (ra(w) / ra(b0)).toFixed(1).replace('.0', '') + '分の1' : nf(ra(b0) / ra(w) * 100, 0) + '%') + 'です。'); if (fi.length > 1 && fi.some(function (x) { return x.f.lim; }) && Math.max.apply(null, fi.map(function (x) { return x.q.m.hz; })) > S.fps) t.push('fps が ' + S.fps + ' なので、それより上の Hz は活かせていません。'); } }
      if (byh[0].f.h.mm / byh[byh.length - 1].f.h.mm > 1.04) t.push('敵の頭は ' + L(byh[0]) + ' がいちばん大きく、' + L(byh[byh.length - 1]) + ' より ' + nf((byh[0].f.h.mm / byh[byh.length - 1].f.h.mm - 1) * 100, 0) + '% 大きく映ります。');
    }
    $('mnSay').innerHTML = t.join('');
  }
  function space() {
    var s = sel(), l = s.map(function (q) { return q.m; }), c = s.map(function (q) { return COL[q.i]; }), D = S.desk, arm = S.arm === '1';
    $('mnFig').innerHTML = !s.length ? '' : tab === 'size' ? SEE.front(l, c) : SEE.desk(l, c, D, arm);
    $('mnFigC').textContent = tab === 'size' ? '1マス 10cm。映る部分だけを、同じ縮尺で重ねています' : '机の幅は120cmで描いています。画面は台座の真ん中、目は机の手前の端の上としています';
    $('mnFigL').innerHTML = s.map(function (q) {
      var m = q.m, g = SEE.geom(m), e = SEE.eye(m, D, arm), a = SEE.angle(m, e), bd = m.body && m.body.d, left = D - (bd || 230) / 10, t;
      if (tab === 'size') t = '横 <b>' + nf(g.w / 10) + '</b>cm × 縦 <b>' + nf(g.h / 10) + '</b>cm。1インチに <b>' + nf(g.ppi, 0) + '</b> 画素' + (m.body && m.body.h ? '<small>スタンド込みの高さ ' + (m.body.h[0] === m.body.h[1] ? nf(m.body.h[0] / 10) : nf(m.body.h[0] / 10) + '〜' + nf(m.body.h[1] / 10)) + 'cm</small>' : '');
      else t = '目まで約 <b>' + nf(e / 10, 0) + '</b>cm、画面は <b>' + nf(a, 0) + '</b>° の広さ' + (e < 400 ? '<em>40cm より近い。アームか奥行きのある机を</em>' : a > 68 ? '<em>端を見るのに目を大きく動かす広さ</em>' : a > 58 ? '<small>視界いっぱい。没入しやすい</small>' : '<small>全体が目に入りやすい</small>') + (arm ? '' : '<small>台座の手前に残る奥行き ' + nf(left, 0) + 'cm' + (bd ? '' : '(台座の奥行きは23cmと仮定)') + '</small>');
      return '<li style="--c:' + COL[q.i] + '"><b class="nm">' + esc(m.std ? m.name : m.name) + '</b><span>' + t + '</span></li>';
    }).join('');
    $('deskBox').hidden = tab !== 'desk';
  }
  function sync() { // 同じ値のつまみをそろえる
    ['fps', 'dist', 'desk'].forEach(function (k) { document.querySelectorAll('[data-r="' + k + '"]').forEach(function (e) { if (e !== document.activeElement || e.type === 'range') e.value = S[k]; }); document.querySelectorAll('[data-o="' + k + '"]').forEach(function (e) { e.textContent = S[k]; }); });
    document.querySelectorAll('[data-c="arm"]').forEach(function (e) { e.checked = S.arm === '1'; });
    document.querySelectorAll('#mnSp button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.v === S.sp); });
  }

  /* ---------- 比べる表 ---------- */
  function devCell(x) { return '<span class="mn-dv' + (x.w ? ' w' : '') + '"><b>' + x.n + '</b>' + (x.v === 1 ? '<i>VRR ' + (x.o ? '○' : '見込み○') + '</i>' : x.v === 0 ? '<i class="n">VRR ×</i>' : '') + '<small>' + esc(x.t) + '</small></span>'; }
  function respT(m) { return m.resp.length ? m.resp.map(function (r) { return nf(r.ms, 2) + 'ms<small>' + (r.t === '?' ? '測り方の記載なし' : r.t === 'GtG' ? 'GtG(色の切り替わり)' : 'MPRT(動きのぼけ)') + (r.ja ? '・' + esc(r.ja) : '') + '</small>'; }).join('') : '公式に記載なし'; }
  function portT(m) { return m.ports.map(function (p) { return '<span class="mn-pt">' + p.t + (p.v ? ' ' + esc(p.v) : '') + (p.n > 1 ? ' ×' + p.n : '') + (p.hz ? '<small>' + nf(p.hz, 0) + 'Hz まで' + (p.ja ? '・' + esc(p.ja) : '') + '</small>' : p.ja ? '<small>' + esc(p.ja) + '</small>' : '') + '</span>'; }).join('') || '—'; }
  function adjT(m) { var a = m.adj; if (!a) return '—'; return [a.h ? '高さ' + (a.h === true ? '' : ' ' + nf(a.h, 0) + 'mm') : a.h === false ? '<b class="mn-ng">高さは変えられない</b>' : '高さは未確認', a.swivel ? '左右' : '', a.pivot ? '縦回転' : ''].filter(Boolean).join('・'); }
  function bodyT(m) { var b = m.body; return b ? '幅 ' + nf(b.w / 10) + ' × 奥行き ' + nf(b.d / 10) + 'cm<small>高さ ' + (b.h ? (b.h[0] === b.h[1] ? nf(b.h[0] / 10) : nf(b.h[0] / 10) + '〜' + nf(b.h[1] / 10)) + 'cm' : '—') + '</small>' : '—'; }
  function needT(m) { var n = SEE.need(m.res, m.hz, 10); return 'およそ ' + nf(n, 0) + ' Gbps<small>' + (n <= 25.92 ? 'DP 1.4 でも圧縮なしで足りる' : n <= 42 ? 'DP 1.4 は圧縮(DSC)、HDMI 2.1 なら圧縮なし' : n <= 77.37 ? 'DP 1.4・HDMI 2.1 は圧縮(DSC)、DP 2.1 の UHBR20 なら圧縮なし' : 'どの端子でも圧縮(DSC)を使う') + '</small>'; }
  var ROWS = [
    ['見え方'], ['最大 Hz', function (m) { return '<b class="mn-big">' + nf(m.hz, 0) + '</b> Hz' + (m.hz_note ? '<small>' + esc(m.hz_note) + '</small>' : ''); }, function (m) { return m.hz; }, 1], ['1コマの時間', function (m) { return (1000 / m.hz).toFixed(2) + ' ms'; }, function (m) { return 1000 / m.hz; }, -1],
    ['切り替えモード', function (m) { return m.dual ? (RN[m.dual.res.join('x')] || m.dual.res.join('×')) + ' ' + m.dual.hz + 'Hz<small>' + esc(m.dual.ja || '') + '</small>' : '—'; }], ['大きさ', function (m) { return nf(m.size) + ' 型' + (m.curve ? '<small>曲面 ' + m.curve + 'R</small>' : ''); }, function (m) { return m.size; }],
    ['解像度', function (m) { return rn(m) + '<small>' + m.res.join('×') + '・' + nf(SEE.geom(m).ppi, 0) + 'ppi</small>'; }, function (m) { return m.res[0]; }], ['パネル', function (m) { return m.std ? '—' : PJ[m.panel] + (m.miniled ? '・ミニLED' + (m.miniled > 1 ? ' ' + nf(m.miniled, 0) + '分割' : '') : '') + '<small>' + esc(m.panel_ja || '') + '</small>'; }, function (m) { return m.panel; }],
    ['応答速度(公式の数字)', respT], ['残像を減らす機能', function (m) { return m.blur ? esc(m.blur.name) + '<small>' + esc(m.blur.ja || '条件の記載なし') + '</small>' : '—'; }], ['表面', function (m) { return { matte: 'つや消し', glossy: 'つやあり', semi: '半つや' }[m.coat] || '—'; }, function (m) { return m.coat; }],
    ['明るさ・HDR', function (m) { return (m.nit && (m.nit.sdr || m.nit.hdr) ? (m.nit.sdr ? nf(m.nit.sdr, 0) + ' cd/m²' : '') + (m.nit.hdr ? (m.nit.sdr ? '、' : '') + 'HDR ' + nf(m.nit.hdr, 0) : '') : '—') + '<small>' + esc([m.hdr, m.nit && m.nit.ja].filter(Boolean).join('・')) + '</small>'; }], ['色域', function (m) { return esc(m.gamut || '—'); }],
    ['つなぐ機器で出る Hz'], ['PC(DisplayPort)', function (m) { return m.std ? '—' : devCell(link(m, 'dp')); }], ['PC(HDMI)', function (m) { return m.std ? '—' : devCell(link(m, 'hd')); }], ['PS5', function (m) { return m.std ? '—' : devCell(link(m, 'ps5')); }], ['Xbox Series X|S', function (m) { return m.std ? '—' : devCell(link(m, 'xbox')); }], ['Switch 2', function (m) { return m.std ? '—' : devCell(link(m, 'sw2')); }],
    ['端子', portT], ['ティアリング対策', function (m) { return m.vrr.map(esc).join('<br>') || '—'; }], ['最大 Hz に要る帯域', function (m) { return needT(m); }],
    ['置く・使う'], ['外形', bodyT, function (m) { return m.body && m.body.w; }], ['スタンド', adjT], ['重さ', function (m) { return m.kg ? nf(m.kg) + ' kg' : '—'; }, function (m) { return m.kg; }, -1], ['アーム用の穴', function (m) { return m.vesa === 'none' ? 'なし' : m.vesa ? esc(m.vesa.replace('x', '×')) + 'mm' : '—'; }], ['スピーカー', function (m) { return m.sp === true ? 'あり' : m.sp === false ? 'なし' : '—'; }], ['USB など', function (m) { return esc(m.usb_ja || '—'); }],
    ['FPS 向けの機能', function (m) { return (m.extra || []).map(esc).join('<br>') || '—'; }], ['保証', function (m) { return esc(m.warr_ja || '—'); }], ['発売', function (m) { return m.release ? m.release + '年' : '—'; }], ['価格', function (m) { return price(m) || '—'; }],
    ['販売', function (m) { return m.std ? '—' : (m.status === 'ended' ? '<b class="mn-ng">販売終了</b>' : m.status === 'unknown' ? '未確認' : m.jp === 'import' ? '海外通販・並行輸入' : m.jp ? '国内で販売' : '国内は未確認') + '<small>' + esc(m.status_ja || '') + '</small>'; }], ['くわしく', function (m) { return m.std ? '—' : '<button type="button" class="mn-lk" data-open="' + m.id + '">仕様と出典</button>'; }], ['お店で見る <span class="prtag">PR</span>', function (m) { return shops(m) || '—'; }]
  ];
  function table() {
    var s = sel(); if (!s.length) { $('mnTable').innerHTML = ''; return; } var only = $('mnOnly').checked && s.length > 1;
    $('mnTable').innerHTML = '<table class="mn-cmp n' + s.length + '"><thead><tr><th></th>' + s.map(function (q) { return '<th scope="col"><i style="background:' + INK[q.i] + '"></i><small>' + esc(q.m.brand) + '</small><b>' + esc(q.m.name) + '</b></th>'; }).join('') + '</tr></thead><tbody>' + ROWS.map(function (r) {
      if (r.length === 1) return '<tr class="hd"><th colspan="' + (s.length + 1) + '" scope="colgroup">' + r[0] + '</th></tr>';
      var v = r[2] ? s.map(function (q) { return r[2](q.m); }) : [], k = v.filter(function (x) { return x != null; }), df = k.length > 1 && k.some(function (x) { return x !== k[0]; }), best = r[3] && df ? Math[r[3] < 0 ? 'min' : 'max'].apply(null, k) : null, cells = s.map(function (q) { return r[1](q.m); });
      if (only && cells.every(function (x) { return x === cells[0]; })) return ''; return '<tr><th scope="row">' + r[0] + '</th>' + cells.map(function (x, i) { return '<td' + (best != null && v[i] === best ? ' class="best"' : '') + '>' + x + '</td>'; }).join('') + '</tr>';
    }).join('') + '</tbody></table>';
  }
  function url() { var q = new URLSearchParams(); if (!demo) C.forEach(function (id) { if (id) q.append('m', id); }); try { history.replaceState(null, '', location.pathname + (String(q) ? '?' + q : '') + location.hash); } catch (e) {} }
  function compare(u) { C.forEach(function (id, i) { $('m' + i).value = id; }); lensCards(); lensDraw(); space(); table(); if (u) url(); }
  function add(id) { if (demo) { C = [S.now && S.now !== id ? S.now : '', '', '']; demo = false; } if (C.indexOf(id) < 0) { var k = C.indexOf(''); if (k < 0) { C.splice(1, 1); C.push(''); k = 2; } C[k] = id; } compare(true); go('see'); }

  /* ---------- 診断 ---------- */
  function goal() { return dev('pc') ? S.fps : 120; }
  function judge(m) {
    if (m.id === S.now || m.status === 'ended') return null; if (S.jp === '1' && !buy(m)) return null;
    if (S.size !== 'any' && m.cls !== S.size) return null; if (S.size === 'any' && m.cls === 'uw' && S.use === 'comp') return null;
    if (S.pan === 'oled' && m.panel !== 'OLED' || S.pan === 'lcd' && m.panel === 'OLED') return null;
    var y = nowPrice(m); if (S.yen !== 'any' && !(y && y <= +S.yen)) return null;
    var ok = [], ng = [], c = 0, T = goal(), comp = S.use === 'comp', e = Math.min(m.hz, T), H = m.res[1], e0 = SEE.eye(m, S.desk, S.arm === '1'), ang = SEE.angle(m, e0), n = BY[S.now], pc = dev('pc'), cons = dev('ps5') || dev('xbox') || dev('sw2');
    // Hz
    c += (1000 / e - 1000 / T) * (comp ? 4.6 : 2);
    if (m.hz >= T) ok.push(pc ? T + 'fps をそのまま映せる ' + nf(m.hz, 0) + 'Hz' : 'ゲーム機の上限の 120Hz に足りる'); else ng.push('最大 ' + m.hz + 'Hz なので、' + T + 'fps のうち見えるのは ' + m.hz + 'コマぶん');
    if (m.hz > T * 1.4 && pc) { c += (m.hz / T - 1.4) * 1.6; ng.push('いまの fps だと、' + nf(m.hz, 0) + 'Hz のうち ' + T + 'Hz ぶんしか活かせない'); }
    if (!pc && m.hz > 180) { c += (m.hz - 180) * .012; ng.push('ゲーム機では 120Hz まで。それより上は PC をつなぐときのもの'); }
    if (n && n.hz) { var a = 1000 / Math.min(n.hz, T), b = 1000 / e; if (a - b > .25) ok.push('いまのモニターより、1コマが ' + a.toFixed(1) + '→' + b.toFixed(1) + 'ms に縮まり、動くときのぼけも ' + nf((1 - b / a) * 100, 0) + '% 減る計算'); else if (b - a > .25) { c += 4; ng.push('いまのモニターより 1コマが長くなる'); } else ng.push('Hz の面では、いまのモニターとほとんど変わらない'); }
    // 解像度
    if (comp) c += H >= 2160 ? 4.2 : H >= 1440 ? .7 : 0; else c += H >= 2160 ? .8 : H >= 1440 ? 0 : 3.2; if (!pc) c += H >= 2160 ? -1.4 : 0;
    if (pc && H >= 2160) ng.push('4K は PC に重い。重いゲームでは fps がフルHD の4割ほどになる' + (m.dual ? '(' + (RN[m.dual.res.join('x')] || m.dual.res[1] + 'p') + 'に落とせば ' + m.dual.hz + 'Hz)' : '')); else if (pc && H === 1440 && T >= 200) ng.push('WQHD は、重いゲームでは fps がフルHD の7割ほどになる');
    // 大きさと机
    var hd = SEE.head(m, 20); if (ang > (comp ? 60 : 68)) { c += (ang - (comp ? 60 : 68)) * .3; ng.push('この机だと画面が ' + nf(ang, 0) + '° に広がり、端を見るのに目を動かす広さ'); } else if (e0 >= 400) ok.push('目まで約' + nf(e0 / 10, 0) + 'cm で ' + nf(ang, 0) + '° の広さ。' + (ang > 56 ? '視界いっぱいに入る' : '全体が目に入りやすい')); if (e0 < 400) { c += (400 - e0) * .03; ng.push('台座の奥行きのぶん、目までが約' + nf(e0 / 10, 0) + 'cm と近い。アームで下げられる'); }
    if (!comp) c += m.size < 26 ? 2 : m.cls === 'uw' ? .8 : 0;
    // パネル
    if (m.panel === 'OLED') { c -= comp ? 1.9 : 2.6; ok.push('有機EL なので、色の切り替わりの遅れがごく小さい'); if (S.fix === '1') { c += 5; ng.push('同じ画面を長く出す使い方は、焼き付きの心配がある'); } var bn = burn(m); if (bn === 'ok') { c -= .6; ok.push('焼き付きも保証に入る(' + (/(\d)年/.exec(m.warr_ja) || [])[0] + (/条件/.test(m.warr_ja) ? '、条件つき' : '') + ')'); } else if (bn === 'no') { c += 1.4; ng.push('焼き付きは保証の対象外'); } else { c += .5; ng.push('焼き付きが保証に入るかは、公式に書かれていない'); } }
    if (m.panel === 'VA') { c += comp ? 2 : .8; ng.push('VA は黒が濃いかわりに、暗い色の切り替わりが遅くなりやすい'); } if (m.panel === 'TN') { c += comp ? 0 : 3; if (!comp) ng.push('TN は斜めから見ると色が変わりやすい'); }
    if (m.panel !== 'OLED' && m.blur && comp) { c -= .9; ok.push('残像を減らす機能(' + m.blur.name + ')つき'); } if (m.miniled && !comp) { c -= 1; ok.push('ミニLED' + (m.miniled > 1 ? ' ' + nf(m.miniled, 0) + '分割' : '') + 'で、明るい所と暗い所の差が出る'); }
    // ゲーム機
    [['ps5', 'PS5'], ['xbox', 'Xbox'], ['sw2', 'Switch 2']].forEach(function (d) { if (!dev(d[0])) return; var l = link(m, d[0]); if (l.n === '?') { c += 2.2; ng.push(d[1] + ' での Hz は公式の情報では分からない'); } else if (l.w) { c += 4; ng.push(d[1] + ' では ' + l.n + ' まで'); } else { ok.push(d[1] + ' で ' + l.n + (l.o ? '' : '(見込み)') + (l.v === 1 ? '、VRR も' + (l.o ? '可' : '使える見込み') : '')); if (d[0] === 'ps5' && l.v === 0) { c += 1; ng.push('HDMI 2.1 ではないので、PS5 の VRR は使えない'); } } });
    if (pc && !cons) { var dl = link(m, 'hd'); if (dl.w && dl.n !== '—') ng.push('HDMI では ' + dl.n + ' まで。PC とは DisplayPort でつなぐ'); }
    // そのほか
    if (m.adj && m.adj.h === false) { c += 1.4; ng.push('スタンドの高さを変えられない'); } if (m.pro) { c -= m.pro >= 100 ? 1.4 : m.pro >= 20 ? .7 : .2; if (m.pro >= 10) ok.push('プロ' + nf(PROS, 0) + '人中 ' + m.pro + '人が使用'); }
    if (m.status === 'unknown') { c += 3; ng.push('いま売られているかは確認できていない'); } if (!buy(m)) { c += 1.5; ng.push(m.jp === 'import' ? '国内の公式販売がなく、並行輸入になる' : '国内の販売を確認できていない'); }
    if (y) c += y / (S.yen === 'any' ? 21000 : 34000); else { c += 5; ng.push(m.price ? 'いまの国内価格は確認できていない' : '国内価格は確認できていない'); } if (m.release && m.release < 2023) c += 1;
    return { m: m, c: c, ok: ok, ng: ng, a: ang };
  }
  var P = { main: [], alt: [], n: 0 };
  function kind(m) { return (m.cls === 'uw' ? '横長' : rn(m)) + 'の' + (m.panel === 'OLED' ? '有機EL' : '液晶'); }
  function pick() {
    var all = M.map(judge).filter(Boolean).sort(function (a, b) { return a.c - b.c || a.m.i - b.m.i; }), main = [], alt = [], used = {}, br = {}, take = function (r) { main.push(r); used[r.m.id] = 1; br[r.m.brand] = 1; };
    // 1台目はいちばん合うもの、2・3台目は「液晶か有機ELか」「解像度」の違うものから
    var kd = {}; all.forEach(function (r) { if (main.length < 3 && !br[r.m.brand] && !kd[kind(r.m)] && r.c < all[0].c + 6) { take(r); kd[kind(r.m)] = 1; } }); all.forEach(function (r) { if (main.length < 3 && !br[r.m.brand] && r.c < all[0].c + 7) take(r); }); all.forEach(function (r) { if (main.length < 3 && !used[r.m.id]) take(r); });
    var near = function (f, s, k, d) { var l = all.filter(function (r) { return !used[r.m.id] && r.c <= all[0].c + d && f(r.m); }).sort(s)[0]; if (l) { alt.push({ r: l, k: k }); used[l.m.id] = 1; } };
    if (main.length) {
      var lp = Math.min.apply(null, main.map(function (r) { return nowPrice(r.m) || 1e9; })), hz = Math.max.apply(null, main.map(function (r) { return r.m.hz; })), ol = main.filter(function (r) { return r.m.panel === 'OLED'; }).length, by = function (a, b) { return a.c - b.c; };
      near(function (m) { var y = nowPrice(m); return y && y < lp * .82; }, by, 'もっと安く', 9); if (ol < 1) near(function (m) { return m.panel === 'OLED'; }, by, '有機EL にするなら', 9); else if (ol > 1) near(function (m) { return m.panel !== 'OLED'; }, by, '液晶にするなら', 9);
      near(function (m) { return m.hz > hz * 1.25; }, by, 'もっと高い Hz なら', 11); var sz = main[0].m; near(function (m) { return m.size > sz.size + 2; }, by, 'ひとまわり大きく', 10); near(function (m) { return m.res[1] > sz.res[1]; }, by, 'もっと細かい画面なら', 11);
    }
    P = { main: main, alt: alt.slice(0, 4), n: all.length }; return P;
  }
  function rank(r, i) {
    var m = r.m; return '<li class="mn-r"><span class="mn-k">候補 ' + (i + 1) + '<em>' + kind(m) + '</em></span><button type="button" class="mn-c-top" data-open="' + m.id + '" aria-label="' + esc(full(m)) + ' の詳しい仕様">' + thumb(m) + '</button><button type="button" class="mn-name" data-open="' + m.id + '"><small>' + esc(m.brand) + '</small><b>' + esc(m.name) + '</b></button>' + nums(m) + tags(m) +
      '<ul class="mn-why">' + r.ok.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + r.ng.map(function (x) { return '<li class="ng">' + esc(x) + '</li>'; }).join('') + '</ul><div class="mn-r-f">' + (m.price ? '<span class="mn-p">' + price(m) + '</span>' : '<span class="mn-p"><small>国内価格は確認できず</small></span>') + '<button type="button" class="mn-b" data-cmp="' + m.id + '">見え方を比べる</button>' + shops(m) + '</div></li>';
  }
  function diagnose() {
    pick(); var n = BY[S.now], T = goal();
    $('mnTgt').innerHTML = dev('pc') ? '<b>' + T + '</b>fps なら、1コマは <b>' + (1000 / T).toFixed(1) + '</b>ms。モニターも <b>' + T + '</b>Hz 前後あれば、そのまま見えます' : 'ゲーム機の上限は <b>120</b>Hz。それより高い Hz は PC で使うときのためのものです';
    $('mnQ').innerHTML = P.main.map(function (r, i) { return '<li><a href="#picks"><span>' + (i + 1) + '</span><b>' + esc(r.m.name) + '</b><small>' + esc(r.m.brand) + '・' + nf(r.m.size) + '型 ' + rn(r.m) + '・' + nf(r.m.hz, 0) + 'Hz' + (nowPrice(r.m) ? '・' + nf(nowPrice(r.m), 0) + '円' : '') + '</small></a></li>'; }).join('') || '<li class="no">条件に合うモニターがありません。予算・大きさ・パネルを1つゆるめてください。</li>';
    $('mnCmp3').hidden = P.main.length < 2; $('mnN').textContent = P.n ? '条件に合う ' + P.n + '機種から' : '';
    $('mnMain').innerHTML = P.main.map(rank).join('') || '<li class="mn-none">条件に合うモニターがありません。上の条件を1つゆるめてください。</li>';
    $('mnAlt').innerHTML = P.alt.map(function (a) { var m = a.r.m; return '<li><button type="button" data-open="' + m.id + '"><i>' + a.k + '</i><b>' + esc(full(m)) + '</b><small>' + nf(m.size) + '型・' + rn(m) + '・' + nf(m.hz, 0) + 'Hz・' + PJ[m.panel] + (nowPrice(m) ? '・' + nf(nowPrice(m), 0) + '円' : '') + '</small></button></li>'; }).join(''); $('mnAltW').hidden = !P.alt.length;
    $('fpsBox').hidden = !dev('pc'); if ($('mapV').innerHTML) map();
  }

  /* ---------- カタログの ms ---------- */
  function catalog() {
    var g = 0, q = 0, x = 0, r = 0, z = 0; M.forEach(function (m) { var t = m.resp.map(function (e) { return e.t; }); if (!t.length) z++; if (t.indexOf('GtG') >= 0) g++; if (t.indexOf('MPRT') >= 0) r++; if (t.indexOf('?') >= 0) q++; });
    $('msN').innerHTML = '<div><b>' + g + '</b><span>機種が <em>GtG</em><small>色が切り替わる時間</small></span></div><div><b>' + r + '</b><span>機種が <em>MPRT</em><small>動きのぼけの時間</small></span></div><div><b>' + q + '</b><span>機種は <em>種類不明</em><small>どちらの ms か書いていない</small></span></div>' + (z ? '<div><b>' + z + '</b><span>機種は <em>数字なし</em><small>公式に ms の記載がない</small></span></div>' : '');
  }
  function timeline() {
    var hz = +$('msHz').value, t = 1000 / hz, ph = innerWidth < 700, W = ph ? 560 : 1000, TM = ph ? 9 : 18, X = function (v) { return 36 + v / TM * (W - 80); }, lcd = $('msP').querySelector('[aria-pressed="true"]').dataset.v === 'lcd', tr = lcd ? 3 : .1, s = '', i, lv = function (a) { return 205 - a * 135; };
    for (i = 0; i <= TM; i += 2) s += '<path d="M' + X(i) + ' 60V212" class="gr"/><text x="' + X(i) + '" y="234" text-anchor="middle">' + i + 'ms</text>';
    s += '<rect x="' + X(1) + '" y="62" width="' + (X(Math.min(TM, 1 + t)) - X(1)) + '" height="146" class="ho"/>';
    var kk = 2.2 / tr, top = 1 - Math.exp(-kk * t), p = 'M' + X(0) + ' ' + lv(0), k, u, L0; // 10%→90% がちょうど tr になる曲線
    for (k = 0; k <= 340; k++) { u = k / 20 - 0; L0 = u < 0 ? 0 : u <= t ? 1 - Math.exp(-kk * u) : top * Math.exp(-kk * (u - t)); if (1 + u <= TM) p += 'L' + X(1 + u).toFixed(1) + ' ' + lv(L0).toFixed(1); }
    s += '<path d="' + p + '" class="cu"/><path d="M' + X(1) + ' 44H' + X(Math.min(TM, 1 + t)) + 'M' + X(1) + ' 37v14' + (1 + t <= TM ? 'M' + X(1 + t) + ' 37v14' : '') + '" class="a1"/><text x="' + (X(1) + 6) + '" y="28" class="t1">同じ絵が出たままの時間 ' + t.toFixed(t < 3 ? 2 : 1) + 'ms' + (ph ? '(ぼけのもと)' : '(目で追うと、このぶんぼける)') + '</text>';
    var gx = X(1 + 2.303 / kk); s += '<path d="M' + X(1 + .105 / kk) + ' 256H' + Math.max(gx, X(1) + 4) + '" class="a2"/><text x="' + (Math.max(gx, X(1) + 4) + 10) + '" y="262" class="t2">' + (ph ? 'GtG' : '色が切り替わる時間(GtG)。' + (lcd ? '液晶' : '有機EL')) + ' の例: ' + (lcd ? '3ms' : '0.1ms') + '</text>';
    $('msFig').innerHTML = '<svg viewBox="0 0 ' + W + ' 276" role="img" aria-label="1コマの時間と、色が切り替わる時間の関係の図">' + s + '</svg>'; $('msHzV').textContent = hz;
    $('msSay').innerHTML = lcd && t < 4.5 ? '<b>' + hz + 'Hz の液晶</b>では、切り替わりが終わる前に次の絵が来はじめます。Hz を上げるほど、GtG の速さが効いてきます。' : '<b>' + hz + 'Hz</b> では、ぼけのほとんどは「出たままの時間」から来ます。GtG が ' + (lcd ? '1ms でも 0.5ms' : '0.1ms でも 0.03ms') + ' でも、見た目の差は小さくなります。';
  }

  /* ---------- 地図 ---------- */
  var ax = 'price';
  function map() {
    var ph = innerWidth < 700, W = 1000, H = ph ? 1200 : 640, L = ph ? 104 : 70, B = ph ? 92 : 58, R = 26, TT = 26, fs = ph ? 34 : 17, end = $('mapEnd').checked, h = '', dots = '', lab = '', out = [], seen = {}, pos = [], lg = [], pr = ax === 'price';
    var xr = pr ? [12000, 300000] : [80, 172], yr = [115, 1150], X = function (v) { return L + (pr ? Math.log(v / xr[0]) / Math.log(xr[1] / xr[0]) : (v - xr[0]) / (xr[1] - xr[0])) * (W - L - R); }, Y = function (v) { return H - B - Math.log(v / yr[0]) / Math.log(yr[1] / yr[0]) * (H - B - TT); };
    (pr ? (ph ? [20000, 50000, 100000, 200000] : [15000, 20000, 30000, 50000, 80000, 100000, 150000, 200000, 300000]) : [80, 100, 120, 140, 160]).forEach(function (v) { h += '<path class="g" d="M' + X(v) + ' ' + TT + 'V' + (H - B) + '"/><text x="' + X(v) + '" y="' + (H - B + fs * 1.35) + '" text-anchor="middle" font-size="' + fs + '">' + (pr ? v / 10000 + '万' : v) + '</text>'; });
    [120, 144, 180, 240, 360, 480, 600, 1000].forEach(function (v) { h += '<path class="g" d="M' + L + ' ' + Y(v) + 'H' + (W - R) + '"/><text x="' + (L - 10) + '" y="' + (Y(v) + fs * .36) + '" text-anchor="end" font-size="' + fs + '">' + v + '</text>'; });
    if (dev('pc')) h = '<rect class="bd" x="' + L + '" y="' + Y(clamp(S.fps * 1.4, yr[0], yr[1])) + '" width="' + (W - L - R) + '" height="' + (Y(clamp(S.fps, yr[0], yr[1])) - Y(clamp(S.fps * 1.4, yr[0], yr[1]))) + '"/>' + h;
    h += '<text x="' + (W - R) + '" y="' + (H - 8) + '" text-anchor="end" class="ax" font-size="' + fs + '">' + (pr ? '価格(円)→' : '画素の細かさ(ppi)→') + '</text><text x="' + (L + 8) + '" y="' + (TT + fs) + '" class="ax" font-size="' + fs + '">↑ Hz</text>';
    var pk = P.main.map(function (r) { return r.m.id; }), r = ph ? 13 : 7.5, np = 0;
    M.forEach(function (m) {
      if (!end && !buy(m) && m.id !== S.now) return; var vx = pr ? (nowPrice(m) || null) : m.g.ppi; if (vx == null) { np++; return; } if (vx < xr[0] || vx > xr[1]) { out.push(m); return; }
      var x = X(vx), y = Y(m.hz), k = Math.round(x / r / 1.3) + '_' + Math.round(y / r / 1.3), n = seen[k] = (seen[k] || 0) + 1; if (n > 1) { var a = n * 2.4, q = r * .7 * Math.sqrt(n); x += Math.cos(a) * q; y += Math.sin(a) * q; }
      var p = pk.indexOf(m.id), c = m.id === S.now, dot = '<circle data-open="' + m.id + '" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (p >= 0 || c ? r * 1.7 : r) + '" fill="' + PCOL[m.panel] + '" class="' + (p >= 0 || c ? 'pk' : '') + '"/>'; if (p < 0 && !c) { dots += dot; return; }
      var rt = x > W * .64, ty = y + fs * .36; lab += dot + '<text class="nb" x="' + x + '" y="' + (y + fs * .3) + '" text-anchor="middle" font-size="' + fs * .8 + '">' + (c ? '今' : p + 1) + '</text>'; lg[c ? 0 : p + 1] = '<li><b>' + (c ? '今' : p + 1) + '</b>' + esc(full(m)) + '</li>';
      if (!ph) { for (var g = 0; g < 8 && pos.some(function (z) { return Math.abs(z[1] - ty) < fs * 1.15 && Math.abs(z[0] - x) < 340; }); g++) ty += fs * .7; pos.push([x, ty]); lab += '<text class="lb" x="' + (x + (rt ? -1 : 1) * r * 2.2) + '" y="' + ty + '" text-anchor="' + (rt ? 'end' : 'start') + '" font-size="' + fs * 1.05 + '">' + esc(m.name) + '</text>'; }
    });
    $('mapV').innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="mn-map" role="img" aria-label="' + (pr ? '価格' : '画素の細かさ') + 'と Hz の分布図">' + h + dots + lab + '</svg><div class="mn-tip" id="mapTip" hidden></div>'; $('mapG').innerHTML = ph ? lg.join('') : '';
    $('mapO').innerHTML = (np && pr ? 'いまの価格を確認できていない ' + np + '機種は、この図に出していません。' : '') + (out.length ? '図の外: ' + out.map(function (m) { return '<button type="button" class="mn-lk" data-open="' + m.id + '">' + esc(m.name) + '</button>'; }).join('、') : '');
  }
  function tip(e) { var c = e.target.closest && e.target.closest('circle'), t = $('mapTip'); if (!t) return; if (!c) { t.hidden = true; return; } var m = BY[c.dataset.open], b = $('mapV').getBoundingClientRect(), r = c.getBoundingClientRect(); t.innerHTML = '<b>' + esc(full(m)) + '</b>' + nf(m.size) + '型・' + rn(m) + '・' + nf(m.hz, 0) + 'Hz' + (nowPrice(m) ? '・' + nf(nowPrice(m), 0) + '円' : ''); t.hidden = false; t.style.left = clamp(r.left - b.left + r.width / 2, 120, b.width - 120) + 'px'; t.style.top = (r.top - b.top - 8) + 'px'; }

  /* ---------- 一覧 ---------- */
  var F = { q: '', brand: '', size: '', res: '', buy: '1', set: '', sort: 'pop' }, SHOW = 12;
  var SETS = { oled: function (m) { return m.panel === 'OLED'; }, hz: function (m) { return m.hz >= 360; }, cheap: function (m) { return nowPrice(m) && nowPrice(m) <= 30000; }, oc: function (m) { return m.panel === 'OLED' && nowPrice(m) && nowPrice(m) <= 80000; }, pro: function (m) { return m.pro > 0; }, con: function (m) { return m.ports.some(function (p) { return p.t === 'HDMI' && ver(p) >= 2.1; }); }, dual: function (m) { return !!m.dual; }, tn: function (m) { return m.panel === 'TN'; }, mini: function (m) { return !!m.miniled; }, burn: function (m) { return burn(m) === 'ok'; }, neo: function (m) { return m.release >= 2026; } };
  function norm(s) { return String(s).normalize('NFKC').toLowerCase().replace(/[\s\-・ー]/g, ''); }
  var KANA = { ZOWIE: 'ゾーイ benq ベンキュー', BenQ: 'ベンキュー モビウズ', ASUS: 'エイスース アスース', MSI: 'エムエスアイ', GIGABYTE: 'ギガバイト aorus オーラス', LG: 'エルジー ウルトラギア', Samsung: 'サムスン オデッセイ', Alienware: 'エイリアンウェア dell デル', Dell: 'デル', Acer: 'エイサー ニトロ プレデター', HP: 'オーメン ハイパーエックス', Lenovo: 'レノボ レギオン', AOC: 'エーオーシー', SONY: 'ソニー インゾーン', 'I-O DATA': 'アイオーデータ ギガクリスタ', Pixio: 'ピクシオ', KTC: 'ケーティーシー', JAPANNEXT: 'ジャパンネクスト', Xiaomi: 'シャオミ', iiyama: 'イイヤマ', Philips: 'フィリップス エブニア' };
  M.forEach(function (m) { m.key = norm(full(m) + m.id + (m.q || '') + (KANA[m.brand] || '') + rn(m) + PJ[m.panel] + (m.panel === 'OLED' ? 'oled' : '') + (m.panel_ja || '') + m.hz + 'hz' + m.size + '型' + (m.blur ? m.blur.name : '')); });
  function hit(m) { return (!F.q || F.q.split(/\s+/).every(function (w) { return m.key.indexOf(norm(w)) >= 0; })) && (!F.brand || m.brand === F.brand) && (!F.size || m.cls === F.size) && (!F.res || String(m.res[1]) === F.res && m.cls !== 'uw') && (F.buy === '1' ? buy(m) : F.buy === '2' ? m.status !== 'ended' : true) && (!F.set || SETS[F.set](m)); }
  var SORT = { pop: function (a, b) { return (b.pro || 0) - (a.pro || 0) || (b.release || 0) - (a.release || 0) || (nowPrice(a) || 1e7) - (nowPrice(b) || 1e7); }, hz: function (a, b) { return b.hz - a.hz; }, price: function (a, b) { return (nowPrice(a) || 1e7) - (nowPrice(b) || 1e7); }, small: function (a, b) { return a.size - b.size; }, large: function (a, b) { return b.size - a.size; }, neo: function (a, b) { return (b.release || 0) - (a.release || 0); } };
  function cards() {
    var l = M.filter(hit).sort(function (a, b) { return SORT[F.sort](a, b) || a.i - b.i; }); var bu = F.buy, more = 0; if (bu && F.q) { F.buy = ''; more = M.filter(hit).length - l.length; F.buy = bu; } $('mnCount').innerHTML = '<b>' + l.length + '</b> 機種' + (more ? '<button type="button" class="mn-lk" data-all="1">終了・海外の機種にも ' + more + '件あります</button>' : '');
    $('mnCards').innerHTML = l.slice(0, SHOW).map(function (m) { return '<article class="mn-card"><button type="button" class="mn-c-top" data-open="' + m.id + '" aria-label="' + esc(full(m)) + ' の詳しい仕様">' + thumb(m) + '</button><button type="button" class="mn-name" data-open="' + m.id + '"><small>' + esc(m.brand) + '</small><b>' + esc(m.name) + '</b></button>' + nums(m) + tags(m) + '<div class="mn-c-f">' + (m.price ? '<span class="mn-p">' + price(m) + '</span>' : '') + '<div><button type="button" class="mn-b" data-cmp="' + m.id + '">見え方を比べる</button>' + shops(m) + '</div></div></article>'; }).join('') || '<p class="mn-none">条件に合うモニターがありません。<button type="button" class="mn-b" id="fReset">条件をリセット</button></p>';
    $('mnMore').hidden = l.length <= SHOW; $('mnMore').textContent = 'あと ' + (l.length - SHOW) + ' 機種を表示';
  }

  /* ---------- 詳細 ---------- */
  var DLG;
  function near(m) { return M.filter(function (x) { return x !== m && x.status !== 'ended' && buy(x); }).map(function (x) { return { m: x, d: Math.abs(Math.log(x.hz / m.hz)) * 3 + Math.abs(x.size - m.size) * .5 + (x.res[0] === m.res[0] && x.res[1] === m.res[1] ? 0 : 3) + (x.panel === m.panel ? 0 : 1.5) + (nowPrice(x) ? nowPrice(x) / 120000 : 1) }; }).sort(function (a, b) { return a.d - b.d; }).slice(0, 4); }
  function open(id) {
    var m = BY[id]; if (!m || m.std) return; var suc = BY[m.successor], row = function (k, v) { return v && v !== '—' ? '<dt>' + k + '</dt><dd>' + v + '</dd>' : ''; }, h = SEE.head(m, 20), b = burn(m), L = [['dp', 'PC(DP)'], ['hd', 'PC(HDMI)'], ['ps5', 'PS5'], ['xbox', 'Xbox'], ['sw2', 'Switch 2']];
    $('mnDlgB').innerHTML = '<div class="mn-d-h"><small>' + esc(m.brand) + '</small><h2 id="mnDlgT">' + esc(m.name) + '</h2>' + tags(m) + '</div><div class="mn-d-n">' + nums(m) + '</div>' + (m.note_ja ? '<blockquote>' + esc(m.note_ja) + '</blockquote>' : '') +
      '<h3>つなぐ機器で出る Hz</h3><ul class="mn-d-l">' + L.map(function (x) { return '<li><em>' + x[1] + '</em>' + devCell(link(m, x[0])) + '</li>'; }).join('') + '</ul>' +
      '<h3>仕様</h3><dl>' + row('画面', nf(m.size) + '型・' + m.res.join('×') + (m.curve ? '・曲面 ' + m.curve + 'R' : '・平面') + '<small>映る部分 ' + nf(m.g.w / 10) + '×' + nf(m.g.h / 10) + 'cm、' + nf(m.g.ppi, 0) + 'ppi。20m 先の頭は約 ' + f1(h.mm) + 'mm(' + f1(h.px) + 'px)</small>') + row('最大 Hz', nf(m.hz, 0) + ' Hz' + (m.hz_note ? '<small>' + esc(m.hz_note) + '</small>' : '')) + row('切り替え', m.dual ? m.dual.res.join('×') + ' で ' + m.dual.hz + 'Hz<small>' + esc(m.dual.ja || '') + '</small>' : '') + row('パネル', PJ[m.panel] + '<small>' + esc([m.panel_ja, m.miniled ? 'ミニLED' + (m.miniled > 1 ? ' ' + nf(m.miniled, 0) + '分割' : '(分割数の記載なし)') : ''].filter(Boolean).join('・')) + '</small>') +
      row('応答速度', respT(m)) + row('残像低減', m.blur ? esc(m.blur.name) + '<small>' + esc(m.blur.ja || '使える条件は公式に記載なし') + '</small>' : '') + row('端子', portT(m)) + row('VRR', m.vrr.map(esc).join('、')) + row('帯域', needT(m)) + row('HDR・明るさ', ROWS[10][1](m)) + row('色域', esc(m.gamut)) + row('表面', ROWS[9][1](m)) + row('外形', bodyT(m) + (m.base_d_ja ? '<small>' + esc(m.base_d_ja) + '</small>' : '')) + row('スタンド', adjT(m) + (m.vesa && m.vesa !== 'none' ? '<small>アーム用の穴 ' + esc(m.vesa.replace('x', '×')) + 'mm</small>' : '')) + row('重さ', m.kg ? nf(m.kg) + ' kg' : '') + row('スピーカー', m.sp === true ? 'あり' : m.sp === false ? 'なし' : '') + row('USB', esc(m.usb_ja)) + row('機能', (m.extra || []).map(esc).join('、')) + row('消費電力', m.power_w ? nf(m.power_w) + ' W<small>公式の値。測る条件はメーカーで違う</small>' : '') +
      row('保証', esc(m.warr_ja)) + row('発売', m.release ? m.release + '年' : '') + row('価格', price(m)) + row('販売', esc(m.status_ja)) + (suc ? row('後継', '<button type="button" class="mn-lk" data-open="' + suc.id + '">' + esc(full(suc)) + '</button>') : '') + row('プロの使用', m.pro ? nf(PROS, 0) + '人中 ' + m.pro + '人<small>ProSettings の全タイトル集計、2026年12月</small>' : '') + row('出典', (m.url ? '<a href="' + esc(m.url) + '" rel="noopener" target="_blank">メーカーのページ</a>' : '') + '<small>' + (m.basis === 'official' ? '数値は主にメーカー公式から' : m.basis === 'dealer' ? '数値は主に販売店の仕様欄から' : '数値は主に発表記事の仕様から') + '</small>') + '</dl>' +
      '<div class="mn-d-f"><button type="button" class="mn-b on" data-cmp="' + m.id + '">見え方を比べる</button><button type="button" class="mn-b" data-now="' + m.id + '">いま使っている</button>' + shops(m) + '</div><h3>' + (m.status === 'ended' ? '代わりに選べる、近いモニター' : '近いモニター') + '</h3><ul class="mn-sim">' + near(m).map(function (r) { var x = r.m; return '<li><button type="button" data-open="' + x.id + '"><small>' + esc(x.brand) + '</small><b>' + esc(x.name) + '</b><span>' + nf(x.size) + '型・' + nf(x.hz, 0) + 'Hz・' + PJ[x.panel] + (nowPrice(x) ? '・' + nf(nowPrice(x), 0) + '円' : '') + '</span></button></li>'; }).join('') + '</ul>';
    if (!DLG.open) DLG.showModal(); DLG.scrollTop = 0;
  }

  /* ---------- つなぎ ---------- */
  function options(head, std) { var g = {}; M.forEach(function (m) { (g[m.brand] = g[m.brand] || []).push(m); }); return (head ? '<option value="">' + head + '</option>' : '') + (std ? '<optgroup label="' + std + '">' + STD.map(function (m) { return '<option value="' + m.id + '">' + esc(m.name) + '</option>'; }).join('') + '</optgroup>' : '') + Object.keys(g).sort(function (a, b) { return g[b].length - g[a].length; }).map(function (b) { return '<optgroup label="' + esc(b) + '">' + g[b].map(function (m) { return '<option value="' + m.id + '">' + esc(full(m)) + (m.status === 'ended' ? '(終了)' : '') + '</option>'; }).join('') + '</optgroup>'; }).join(''); }
  function go(id) { $(id).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' }); }
  function fill() {
    ['use', 'size', 'pan'].forEach(function (k) { var e = document.querySelector('#mnForm input[name="' + k + '"][value="' + S[k] + '"]'); if (e) e.checked = true; }); document.querySelectorAll('#mnForm input[name="dev"]').forEach(function (e) { e.checked = dev(e.value); });
    $('fNow').value = S.now; $('f_yen').value = S.yen; $('fJp').checked = S.jp === '1'; $('fFix').checked = S.fix === '1'; sync();
  }
  var raf = 0; function soon(d) { cancelAnimationFrame(raf); raf = requestAnimationFrame(function () { lensDraw(); space(); if (d) diagnose(); }); }
  function copy(t, b) { var o = b.dataset.t || (b.dataset.t = b.textContent), d = function (m) { b.textContent = m; setTimeout(function () { b.textContent = o; }, 1800); }; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { d('コピーしました'); }, function () { window.prompt('このリンクをコピーしてください', t); }); }
  function press(box, b) { box.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); }

  function init() {
    document.body.insertAdjacentHTML('beforeend', '<dialog class="mn-dlg app" id="mnDlg" aria-labelledby="mnDlgT"><button type="button" class="mn-x" aria-label="閉じる">×</button><div id="mnDlgB"></div></dialog>'); DLG = $('mnDlg');
    var q = new URLSearchParams(location.search), ms = q.getAll('m').filter(function (x) { return BY[x]; }).slice(0, 3); load(q);
    $('fNow').innerHTML = options('選ばない', '型番が分からないとき'); [0, 1, 2].forEach(function (i) { $('m' + i).innerHTML = options(i ? '— 選んでください —' : '— 1台目を選んでください —', '基準になる画面'); $('m' + i).addEventListener('change', function () { demo = false; C[i] = this.value; compare(true); }); });
    if (ms.length) ms.forEach(function (x, i) { C[i] = x; }); else { demo = true; C = [S.now || 'std-24-1080-60', 'zowie-xl2540x-plus', 'asus-pg27ucdm'].map(function (x) { return BY[x] ? x : ''; }); }
    var bn = {}; M.forEach(function (m) { bn[m.brand] = (bn[m.brand] || 0) + 1; }); $('lBrand').innerHTML = '<option value="">メーカーすべて</option>' + Object.keys(bn).sort(function (a, b) { return bn[b] - bn[a]; }).map(function (b) { return '<option value="' + esc(b) + '">' + esc(b) + '(' + bn[b] + ')</option>'; }).join('');
    fill();
    document.addEventListener('input', function (e) { var k = e.target.dataset && e.target.dataset.r; if (!k) return; var v = +e.target.value; if (!(v >= RANGE[k][0] && v <= RANGE[k][1])) return; put(k, v); sync(); save(); soon(k !== 'dist'); });
    document.addEventListener('change', function (e) { var t = e.target; if (t.dataset && t.dataset.c === 'arm') { S.arm = t.checked ? '1' : '0'; sync(); save(); soon(true); } else if (t.dataset && t.dataset.r) sync(); });
    $('mnForm').addEventListener('change', function (e) {
      var t = e.target; if (t.dataset.r || t.dataset.c) return; if (t.name === 'dev') { put('dev', [].map.call(document.querySelectorAll('#mnForm input[name="dev"]:checked'), function (x) { return x.value; }).join('.')); fill(); } else if (t.type === 'radio') put(t.name, t.value); else if (t.id === 'fJp') S.jp = t.checked ? '1' : '0'; else if (t.id === 'fFix') S.fix = t.checked ? '1' : '0'; else if (t.id === 'f_yen') put('yen', t.value); else if (t.id === 'fNow') { put('now', t.value); if (demo) { C[0] = S.now || 'std-24-1080-60'; compare(false); } }
      save(); diagnose();
    });
    $('mnSp').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; put('sp', b.dataset.v); sync(); save(); soon(false); });
    $('mnTab').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; press(this, b); tab = b.dataset.v; space(); });
    $('mnOnly').addEventListener('change', table); $('msHz').addEventListener('input', timeline); $('msP').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { press(this, b); timeline(); } });
    $('mnCmp3').addEventListener('click', function () { demo = false; C = ['', '', '']; P.main.forEach(function (r, i) { C[i] = r.m.id; }); compare(true); go('see'); });
    $('shareC').addEventListener('click', function () { copy(location.origin + location.pathname + '?' + C.filter(Boolean).map(function (x) { return 'm=' + x; }).join('&') + '&fps=' + S.fps + '&dist=' + S.dist + '&sp=' + S.sp + '#see', this); });
    $('shareD').addEventListener('click', function () { var p = new URLSearchParams(); ['use', 'dev', 'fps', 'now', 'desk', 'arm', 'fix', 'size', 'pan', 'yen', 'jp'].forEach(function (k) { if (S[k] !== '') p.set(k, S[k]); }); copy(location.origin + location.pathname + '?' + p + '#picks', this); });
    $('mapA').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { press(this, b); ax = b.dataset.v; map(); } }); $('mapEnd').addEventListener('change', map); $('mapV').addEventListener('pointermove', tip); $('mapV').addEventListener('pointerleave', function () { var t = $('mapTip'); if (t) t.hidden = true; });
    $('lQ').addEventListener('input', function () { F.q = this.value.trim(); SHOW = 12; cards(); }); [['lBrand', 'brand'], ['lSize', 'size'], ['lRes', 'res'], ['lBuy', 'buy'], ['lSort', 'sort']].forEach(function (x) { $(x[0]).addEventListener('change', function () { F[x[1]] = this.value; SHOW = 12; cards(); }); });
    $('lSet').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; press(this, b); F.set = b.dataset.v; SHOW = 12; cards(); }); $('mnMore').addEventListener('click', function () { SHOW += 24; cards(); });
    document.addEventListener('click', function (e) {
      var t = e.target.closest && e.target.closest('[data-open],[data-cmp],[data-now],[data-all],#fReset,.mn-x'); if (!t) { if (e.target === DLG) DLG.close(); return; }
      if (t.id === 'fReset') { F = { q: '', brand: '', size: '', res: '', buy: '1', set: '', sort: F.sort }; ['lQ', 'lBrand', 'lSize', 'lRes'].forEach(function (i) { $(i).value = ''; }); $('lBuy').value = '1'; press($('lSet'), $('lSet').firstElementChild); cards(); }
      else if (t.dataset.all) { F.buy = $('lBuy').value = ''; cards(); }
      else if (t.dataset.open) open(t.dataset.open); else if (t.classList.contains('mn-x')) DLG.close(); else if (t.dataset.cmp) { if (DLG.open) DLG.close(); add(t.dataset.cmp); } else if (t.dataset.now) { DLG.close(); put('now', t.dataset.now); fill(); save(); if (demo) { C[0] = S.now; compare(false); } diagnose(); go('diag'); }
    });
    var rw = innerWidth; addEventListener('resize', function () { if (innerWidth === rw) return; rw = innerWidth; soon(false); timeline(); if ($('mapV').innerHTML) map(); });
    compare(false); diagnose(); catalog(); timeline(); cards(); map();
    if (location.hash && $(location.hash.slice(1))) setTimeout(function () { $(location.hash.slice(1)).scrollIntoView(); }, 60);
  }
  init();
})();
