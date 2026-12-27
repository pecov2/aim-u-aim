/*
 * マウス比較・診断
 * 仕様は data/mice/*.json(build.py が js/mice.js にする)。URL の ?m=id は共有リンクとして残してあるので id を変えないこと。
 * 形の図は js/shape.js の簡易モデル。候補の点数はこのサイトが決めた目安。
 */
(function () {
  'use strict';
  var M = window.MiceData || [], SH = window.MouseShape, $ = function (id) { return document.getElementById(id); };
  var COL = ['#17181C', '#FF5A1F', '#1F6FEB'], KEY = 'uaim.mc.v1', PROS = 2450;
  var HUMP = { front: '前寄り', center: '中央', rear: '後ろ寄り', flat: '低く平ら' }, WAIST = { strong: 'くびれが強い', mild: '少しくびれる', straight: 'まっすぐ' };
  var GRIP = { palm: 'かぶせ持ち', claw: 'つかみ持ち', tip: 'つまみ持ち' }, CONN = { 'wireless-2.4': '2.4GHz 無線', bluetooth: 'Bluetooth', wired: '有線' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function nf(x, d) { return x == null || isNaN(x) ? '—' : Number(x).toLocaleString('ja-JP', { maximumFractionDigits: d == null ? 1 : d }); }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function sg(v, d) { var r = Math.abs(v) < .05 ? 0 : v; return (r > 0 ? '+' : r < 0 ? '−' : '±') + nf(Math.abs(r), d); }

  /* ---------- 下ごしらえ ---------- */
  var BY = {}, SAME = {};
  M.forEach(function (m, i) {
    m.i = i; BY[m.id] = m; m.wl = (m.connection || []).some(function (c) { return c !== 'wired'; });
    m.sk = m.brand + '|' + Math.round(m.length) + '|' + Math.round(m.width) + '|' + Math.round(m.height); (SAME[m.sk] = SAME[m.sk] || []).push(m);
  });
  // 図のためだけに、同じメーカー・同じ寸法の機種どうしで グリップ幅・こぶ・くびれ を補う(表には出さない)
  M.forEach(function (m) { var g = SAME[m.sk], f = function (k) { if (m[k]) return m[k]; for (var i = 0; i < g.length; i++) if (g[i][k]) return g[i][k]; return null; }; m.g = { length: m.length, width: m.width, height: m.height, shape: m.shape, hand: m.hand, gw: f('grip_w'), hump: f('hump'), waist: f('waist') }; });
  function same(m) { return SAME[m.sk].filter(function (x) { return x !== m && x.shape === m.shape; }); }
  function buy(m) { return m.status !== 'ended' && (m.jp === 'official' || m.jp === 'retail'); }
  function nowPrice(m) { return m.price && m.status !== 'ended' && !/発売時/.test(m.price.src) ? m.price.yen : null; }
  function full(m) { return m.brand === 'Logicool G' && /^G ?[A-Z0-9]/.test(m.name) ? 'Logicool ' + m.name : m.brand + ' ' + m.name; }

  var AFF = { amazon: 'aim01-22', rakuten: '1d37b754.97b26f56.1d37b755.887edd0a', vcSid: '3574134', vcPid: '887147799' };
  function shops(m) {
    if (m.status === 'ended' && !m.price) return '';
    var q = encodeURIComponent(m.q || full(m)), rs = 'https://search.rakuten.co.jp/search/mall/' + q + '/', ys = 'https://shopping.yahoo.co.jp/search?p=' + q, rel = ' rel="sponsored nofollow noopener" target="_blank"';
    return '<span class="shops"><span class="mx-pr">PR</span><a class="s-am" href="https://www.amazon.co.jp/s?k=' + q + '&tag=' + AFF.amazon + '"' + rel + '>Amazon</a>' +
      '<a class="s-rk" href="https://hb.afl.rakuten.co.jp/hgc/' + AFF.rakuten + '/?pc=' + encodeURIComponent(rs) + '&m=' + encodeURIComponent(rs) + '"' + rel + '>楽天</a>' +
      '<a class="s-yh" href="https://ck.jp.ap.valuecommerce.com/servlet/referral?sid=' + AFF.vcSid + '&pid=' + AFF.vcPid + '&vc_url=' + encodeURIComponent(ys) + '"' + rel + '>Yahoo!</a></span>';
  }
  function price(m) { return m.price ? '<b>' + nf(m.price.yen, 0) + '円</b><small>' + esc(m.price.src) + '</small>' : ''; }
  function tags(m) {
    return '<span class="mx-tags"><span>' + (m.shape === 'ergo' ? '右手用' : '左右対称') + '</span>' + (m.hand === 'both' ? '<span>左手でも可</span>' : '') + (m.wl ? '' : '<span>有線</span>') + (m.polling_max >= 4000 ? '<span>' + nf(m.polling_max, 0) + 'Hz</span>' : '') +
      (m.pro ? '<span class="pro">プロ使用 ' + m.pro[0] + '位</span>' : '') + (m.status === 'ended' ? '<span class="end">生産・販売終了</span>' : m.status === 'unknown' ? '<span class="unk">販売は未確認</span>' : m.jp === 'import' ? '<span class="unk">海外通販</span>' : !m.jp ? '<span class="unk">国内の販売は未確認</span>' : '') + '</span>';
  }
  function dims(m) { return nf(m.length) + '×' + nf(m.width) + '×' + nf(m.height); }
  function nums(m) { return '<dl class="mx-nums"><div><dt>重さ</dt><dd>' + (m.weight == null ? '—' : nf(m.weight)) + '<small>g</small></dd></div><div><dt>長さ</dt><dd>' + nf(m.length) + '</dd></div><div><dt>幅</dt><dd>' + nf(m.width) + '</dd></div><div><dt>高さ</dt><dd>' + nf(m.height) + '</dd></div></dl>'; }
  function thumb(m, w) { return '<svg viewBox="-42 -3 226 ' + (w || 140) + '" class="mx-th" aria-hidden="true">' + SH.top(m.g, { solid: 1, lw: .9 }) + '<g transform="translate(48 ' + (m.height > 60 ? 100 : 82) + ')">' + SH.side(m.g, { solid: 1, lw: .9 }) + '</g></svg>'; }

  /* ---------- 状態 ---------- */
  var S = { cur: '', want: '', len: 183, wid: 84, grip: 'claw', shape: 'any', conn: 'any', hz: 'any', max: 'any', yen: 'any', jp: '1' };
  var ENUM = { grip: ['palm', 'claw', 'tip'], shape: ['any', 'sym', 'ergo'], conn: ['any', 'wl', 'wired'], hz: ['any', '4000', '8000'], max: ['any', '60', '50', '40'], yen: ['any', '10000', '15000', '20000', '30000'], jp: ['0', '1'] };
  var RANGE = { len: [140, 230], wid: [60, 115] }, WANT = ['light', 'small', 'big', 'low', 'high'];
  function put(k, v) {
    if (ENUM[k]) { if (ENUM[k].indexOf(String(v)) >= 0) S[k] = String(v); }
    else if (RANGE[k]) { v = parseFloat(v); if (v > 0) S[k] = clamp(v, RANGE[k][0], RANGE[k][1]); }
    else if (k === 'cur') S.cur = BY[v] ? v : '';
    else if (k === 'want') S.want = String(v).split('.').filter(function (x) { return WANT.indexOf(x) >= 0; }).join('.');
  }
  function has(w) { return S.want.split('.').indexOf(w) >= 0; }
  function load(q) {
    var any = false; Object.keys(S).forEach(function (k) { if (q.has(k)) { any = true; put(k, q.get(k)); } }); if (any) return true;
    try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o) Object.keys(o).forEach(function (k) { put(k, o[k]); }); } catch (e) {}
    return false;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  /* ---------- 診断 ----------
     手の長さ→マウスの長さは、WLmouse と Pulsar が公表している「手の長さの目安」に合わせた直線。
     (116mm の機種が 16〜17cm、122mm が 16.5〜18.5cm、126mm が 18〜20cm) */
  function target() {
    var c = BY[S.cur];
    if (c) {
      var t = { L: c.length, W: c.width, H: c.height, rel: true, cur: c };
      if (has('small')) { t.L -= 5; t.W -= 1.8; } if (has('big')) { t.L += 5; t.W += 1.8; } if (has('low')) t.H -= 2.5; if (has('high')) t.H += 2.5; return t;
    }
    var L = 124 + .42 * (S.len - 185), W = 63.6 + .12 * (S.wid - 84), H = 39.3 + .05 * (S.len - 183);
    if (S.grip === 'palm') { L += 3; W += 1.5; H += 2.4; } if (S.grip === 'tip') { L -= 6; W -= 1.2; H -= 1.6; }
    if (S.shape === 'ergo') { W += 2; H += 1.8; } return { L: L, W: W, H: H, rel: false };
  }
  function gap(v, t, free) { return Math.max(0, Math.abs(v - t) - free); }
  function judge(m, T, loose) {
    if (m.id === S.cur || m.status === 'ended') return null;
    if (S.jp === '1' && !buy(m)) return null;
    if (S.shape !== 'any' && m.shape !== S.shape) return null;
    if (S.conn === 'wl' && !m.wl || S.conn === 'wired' && m.wl) return null;
    if (S.hz !== 'any' && !(m.polling_max >= +S.hz)) return null;
    if (S.max !== 'any' && !(m.weight != null && m.weight <= +S.max)) return null;
    if (S.yen !== 'any' && !(nowPrice(m) && nowPrice(m) <= +S.yen)) return null;
    var ok = [], ng = [], d = { l: m.length - T.L, w: m.width - T.W, h: m.height - T.H };
    var c = gap(m.length, T.L, 1) * 1.1 + gap(m.width, T.W, .6) * 1.7 + gap(m.height, T.H, .6) * 1.7;
    if (T.rel) {
      var q = T.cur; if (has('light')) { if (m.weight == null || q.weight != null && m.weight > q.weight - 4) return null; c += Math.max(0, m.weight - 40) * .12; }
      if (has('small') && m.length > q.length - 1.5 || has('big') && m.length < q.length + 1.5 || has('low') && m.height > q.height - .8 || has('high') && m.height < q.height + .8) return null;
      if (S.shape === 'any' && m.shape !== q.shape) c += 9;
      if (q.hump && m.hump) c += q.hump === m.hump ? -1 : 2.5; else c += 1;
      if (q.waist && m.waist) c += q.waist === m.waist ? -.5 : 1;
      var x = { l: m.length - q.length, w: m.width - q.width, h: m.height - q.height };
      ok.push(m.sk === q.sk ? 'いまのマウスと寸法が同じ' : 'いまのマウスとの差: 長さ ' + sg(x.l) + '、幅 ' + sg(x.w) + '、高さ ' + sg(x.h) + 'mm');
      if (q.weight != null && m.weight != null) { var g = m.weight - q.weight; (g > 1 && !has('light') ? ng : ok).push('重さは ' + sg(g) + 'g(' + nf(m.weight) + 'g)' + (g <= -3 ? '。1円玉 ' + Math.round(-g) + '枚ぶん軽い' : '')); }
      if (m.shape !== q.shape) ng.push(m.shape === 'ergo' ? '右手用の形に変わるので、慣れが要る' : '左右対称の形に変わるので、慣れが要る');
      else if (q.hump && m.hump && q.hump !== m.hump) ng.push('こぶの位置が違う(' + HUMP[q.hump] + '→' + HUMP[m.hump] + ')');
    } else {
      var hc = m.hand_ja && m.hand_ja.match(/手の長さ ([\d.]+)〜([\d.]+)cm/);
      if (Math.abs(d.l) <= 3.5) ok.push('長さ ' + nf(m.length) + 'mm は、手の長さから出した目安(' + Math.round(T.L) + 'mm 前後)に近い');
      else ng.push('長さ ' + nf(m.length) + 'mm は、目安より ' + nf(Math.abs(d.l), 0) + 'mm ' + (d.l > 0 ? '長い' : '短い'));
      if (hc) { var inn = S.len >= hc[1] * 10 && S.len <= hc[2] * 10; c += inn ? -2.5 : 5; (inn ? ok : ng).push('メーカーの目安は' + m.hand_ja); }
      else if (m.hand_ja) { var big = S.len >= 188, sm = S.len <= 172, wb = /大きめ/.test(m.hand_ja), ws = /小/.test(m.hand_ja); if (big && ws && !wb || sm && wb && !ws) { c += 3; ng.push('メーカーは「' + m.hand_ja + '」向けと案内'); } else if (big && wb || sm && ws) { c -= 1.5; ok.push('メーカーは「' + m.hand_ja + '」向けと案内'); } }
      if (m.grip) { if (m.grip.indexOf(S.grip) >= 0) { c -= 2; ok.push(m.grip_src === 'official' ? 'メーカーが' + GRIP[S.grip] + 'に向くと案内している' : 'レビューで' + GRIP[S.grip] + '向きと評価されている'); } else { c += 5; ng.push((m.grip_src === 'official' ? '公式' : 'レビュー') + 'がすすめるのは' + m.grip.map(function (x) { return GRIP[x]; }).join('・')); } } else c += .8;
      if (S.grip === 'palm') { if (m.height >= 41.5) { c -= 1; ok.push('高さ ' + nf(m.height) + 'mm で、手のひらに当たりやすい'); } if (m.hump === 'flat') { c += 3; ng.push('背が低く平らなので、手のひらは浮きやすい'); } if (m.shape === 'ergo') c -= .8; }
      if (S.grip === 'claw' && m.hump === 'rear') { c -= 1.2; ok.push('いちばん高い所が後ろ寄りで、手のつけ根に当たりやすい'); }
      if (S.grip === 'tip') { c += Math.max(0, (m.weight || 60) - 45) * .1; if (m.weight && m.weight <= 48) ok.push(nf(m.weight) + 'g と軽く、指先だけで動かしやすい'); if (m.height > 41) c += 2; }
    }
    if (c > 14) ng.unshift('大きさか形がかなり違う。条件に合う中でいちばん近い機種');
    if (m.weight != null) c += Math.max(0, m.weight - 58) * .1; else c += 2;
    if (m.weight != null && m.weight > 80) ng.push('重さ ' + nf(m.weight) + 'g は、いまの FPS 向けでは重め');
    if (m.pro) { c -= 1.6 - m.pro[0] * .08; ok.push('プロ' + nf(PROS, 0) + '人中 ' + m.pro[1] + '人が使用'); }
    if (m.status === 'unknown') { c += 4; ng.push('いま売られているかは確認できていない'); }
    if (/在庫切れ/.test(m.status_ja || '')) { c += 2.5; ng.push('確認したときは、公式の直販が在庫切れ'); }
    if (!buy(m)) { c += 2; if (m.jp === 'import') ng.push('国内の取り扱いは確認できず、海外通販になる'); }
    if (m.polling_max && m.polling_max < 4000 && /別売/.test(m.polling_note || '')) ng.push('箱の中身だけなら ' + nf(m.polling_max, 0) + 'Hz まで');
    return { m: m, c: c, ok: ok, ng: ng };
  }
  function pick() {
    var T = target(), all = M.map(function (m) { return judge(m, T); }).filter(Boolean).sort(function (a, b) { return a.c - b.c || (nowPrice(a.m) || 1e6) - (nowPrice(b.m) || 1e6) || a.m.i - b.m.i; });
    var sk = {}, br = {}, main = [], tot = all.length; all = all.filter(function (r, i) { return r.c <= Math.max(18, (all[0] ? all[0].c : 0) + 6); });
    all.forEach(function (r) { if (main.length < 3 && !sk[r.m.sk] && !br[r.m.brand]) { main.push(r); sk[r.m.sk] = br[r.m.brand] = 1; } });
    all.forEach(function (r) { if (main.length < 3 && !sk[r.m.sk]) { main.push(r); sk[r.m.sk] = 1; } });
    var alt = [], used = main.map(function (r) { return r.m.id; }), lim = main[0] ? main[0].c + 9 : 0, near = function (f, s, k) { var l = all.filter(function (r) { return r.c <= lim && used.indexOf(r.m.id) < 0 && f(r.m); }).sort(s)[0]; if (l) { alt.push({ r: l, k: k }); used.push(l.m.id); } };
    if (main.length) {
      var lw = Math.min.apply(null, main.map(function (r) { return r.m.weight || 999; })), lp = Math.min.apply(null, main.map(function (r) { return nowPrice(r.m) || 1e6; }));
      near(function (m) { return m.weight && m.weight < lw - 2; }, function (a, b) { return a.m.weight - b.m.weight || a.c - b.c; }, '近い大きさで、もっと軽い');
      near(function (m) { var y = nowPrice(m); return y && y < lp * .85; }, function (a, b) { return nowPrice(a.m) + a.c * 250 - nowPrice(b.m) - b.c * 250; }, '近い大きさで、もっと安い');
      near(function (m) { return m.shape !== main[0].m.shape; }, function (a, b) { return a.c - b.c; }, main[0].m.shape === 'ergo' ? '左右対称で選ぶなら' : '右手用の形で選ぶなら');
    }
    return { T: T, main: main, alt: alt, n: tot };
  }
  function vari(m) { // 同じ寸法の別の版(安い版・軽い版)
    var l = same(m).filter(function (x) { return x.status !== 'ended' && (S.jp !== '1' || buy(x)); }).slice(0, 4); if (!l.length) return '';
    return '<p class="mx-vari"><span>同じ寸法の別の版</span>' + l.map(function (x) { return '<em><button type="button" class="mx-l" data-open="' + x.id + '">' + esc(x.name) + '</button><small>' + [x.weight != null ? nf(x.weight) + 'g' : '', nowPrice(x) ? nf(nowPrice(x), 0) + '円' : ''].filter(Boolean).join('・') + '</small></em>'; }).join(' ') + '</p>';
  }
  function rank(r, k) {
    var m = r.m;
    return '<li class="mx-r"><span class="mx-k">' + k + '</span><button type="button" class="mx-c-top" data-open="' + m.id + '" aria-label="' + esc(full(m)) + ' の詳しい仕様">' + thumb(m) + '</button>' +
      '<button type="button" class="mx-name" data-open="' + m.id + '"><small>' + esc(m.brand) + '</small><b>' + esc(m.name) + '</b></button>' + nums(m) + tags(m) +
      '<ul class="mx-why"><li>' + r.ok.map(esc).join('</li><li>') + '</li>' + r.ng.map(function (x) { return '<li class="ng">' + esc(x) + '</li>'; }).join('') + '</ul>' + vari(m) +
      '<div class="mx-r-f">' + (m.price ? '<span class="mx-p">' + price(m) + '</span>' : '<span class="mx-p"><small>国内価格は公式で確認できず</small></span>') + '<button type="button" class="mx-b" data-cmp="' + m.id + '">' + (S.cur ? 'いまのマウスと重ねる' : '重ねて比べる') + '</button><button type="button" class="mx-b" data-real="' + m.id + '">実寸で見る</button>' + shops(m) + '</div></li>';
  }
  var P = null, fig = 0;
  function figure() {
    var r = P.main[fig] || P.main[0], m = r ? r.m : BY[S.cur]; if (!m) { $('mxFig').innerHTML = ''; return; }
    var G = SH.handGeo(S.len, S.wid, S.grip, m.g), H = Math.max(m.length, G.wy) + 26, out = G.wy - m.length, c = BY[S.cur];
    $('mxFig').innerHTML = '<svg viewBox="-74 -8 148 ' + Math.round(H) + '" role="img" aria-label="長さ ' + S.len + 'mm の手を ' + esc(m.name) + ' に置いた図"><g class="gr">' + [0, 50, 100, 150, 200].filter(function (y) { return y < H - 12; }).map(function (y) { return '<path d="M-74 ' + y + 'H74"/><text x="-72" y="' + (y - 1.4) + '">' + y + 'mm</text>'; }).join('') + '</g>' +
      SH.top(m.g, { solid: 1, lw: .8 }) + (c && c.id !== m.id ? '<g class="cur">' + SH.top(c.g, { color: '#1F6FEB', fo: 0, lw: .9, dash: '3 2', detail: false }) + '</g>' : '') + SH.hand(S.len, S.wid, S.grip, m.g) + '</svg>';
    $('mxFigT').innerHTML = '<b>' + esc(full(m)) + '</b><span>マウスの長さは手の長さの <em>' + Math.round(m.length / S.len * 100) + '%</em>。手首のしわは、マウスの後ろから約 ' + nf(out, 0) + 'mm の所' + (c && c.id !== m.id ? '。青い点線が、いまのマウス' : '') + '</span>';
  }
  function diagnose() {
    P = pick(); fig = 0; var T = P.T, h = '';
    $('mxTgt').innerHTML = T.rel ? 'いまの <b>' + esc(T.cur.name) + '</b> を基準に' : '目安の長さ <b>' + Math.round(T.L - 3) + '〜' + Math.round(T.L + 3) + '</b>mm・幅 <b>' + Math.round(T.W) + '</b>mm・高さ <b>' + Math.round(T.H) + '</b>mm';
    $('mxQ').innerHTML = P.main.map(function (r, i) { return '<button type="button" data-fig="' + i + '" aria-pressed="' + (!i) + '"><span>' + (i + 1) + '</span><b>' + esc(r.m.name) + '</b><small>' + esc(r.m.brand) + '・' + (r.m.weight != null ? nf(r.m.weight) + 'g' : '重さ不明') + '</small></button>'; }).join('') || '<p>条件に合うマウスがありません。重さ・価格・8000Hz などの条件を1つゆるめてください。</p>';
    $('mxN').textContent = P.n ? '条件に合う ' + P.n + '機種から' : '';
    $('mxMain').innerHTML = P.main.length ? P.main.map(function (r, i) { return rank(r, '候補 ' + (i + 1)); }).join('') : '<li class="mx-none">条件に合うマウスがありません。上の条件を1つゆるめてください。</li>';
    $('mxAlt').innerHTML = P.alt.map(function (a) { return '<li><button type="button" data-open="' + a.r.m.id + '"><i>' + a.k + '</i><b>' + esc(full(a.r.m)) + '</b><small>' + (a.r.m.wl ? '' : '有線・') + (a.r.m.weight != null ? nf(a.r.m.weight) + 'g・' : '') + dims(a.r.m) + 'mm' + (nowPrice(a.r.m) ? '・' + nf(nowPrice(a.r.m), 0) + '円' : '') + '</small></button></li>'; }).join('');
    $('mxAltW').hidden = !P.alt.length; $('wantBox').hidden = !S.cur; $('hintG').hidden = !S.cur; figure(); mark();
  }

  /* ---------- 重ねて比べる ---------- */
  var C = ['', '', ''], view = 'top', al = 'front', withHand = false, demo = false;
  function sel() { return C.map(function (id, i) { return BY[id] ? { m: BY[id], i: i } : null; }).filter(Boolean); }
  function grid(x0, x1, y0, y1) { var g = '', v; for (v = Math.ceil(x0 / 10) * 10; v <= x1; v += 10) g += '<path d="M' + v + ' ' + y0 + 'V' + y1 + '"' + (v % 50 ? '' : ' class="g5"') + '/>'; for (v = Math.ceil(y0 / 10) * 10; v <= y1; v += 10) g += '<path d="M' + x0 + ' ' + v + 'H' + x1 + '"' + (v % 50 ? '' : ' class="g5"') + '/>'; return '<g class="mx-gr">' + g + '</g>'; }
  var DASH = [null, '4 1.8', '1.6 1.6'];
  function draw() {
    var s = sel(), box = $('mxView'), mx = Math.max.apply(null, s.map(function (x) { return x.m.length; }).concat(110)); $('mc3d').hidden = view !== '3d'; box.hidden = view === '3d';
    $('mxHandW').hidden = view !== 'top'; $('mxAl').hidden = view === '3d' || view === 'rear' || s.length < 2; $('mxCap').textContent = view === '3d' ? 'ドラッグで回せます。同じ縮尺で並べています' : '1マス 10mm。' + (view === 'rear' ? '後ろ(手首側)から見た図です' : view === 'side' ? '左が前(ボタン側)です' : '上が前(ボタン側)です');
    if (view === '3d') { draw3d(); return; } if (!s.length) { box.innerHTML = '<p class="mx-none">比べたいマウスを選んでください。</p>'; return; }
    var off = function (m) { return al === 'front' ? 0 : al === 'back' ? mx - m.length : (mx - m.length) / 2; }, h = '';
    if (view === 'top') {
      var hh = withHand ? SH.handGeo(S.len, S.wid, S.grip, s[0].m.g).wy + 12 : mx, x = withHand ? 72 : 52;
      h = '<svg viewBox="' + -x + ' -8 ' + x * 2 + ' ' + (Math.max(mx, hh) + 14) + '" class="mx-ov top">' + grid(-x + 2, x - 2, -4, Math.max(mx, hh) + 4) + s.slice().reverse().map(function (q) { return '<g transform="translate(0 ' + off(q.m) + ')">' + SH.top(q.m.g, { detail: q === s[0], color: COL[q.i], fo: q === s[0] ? .05 : 0, lw: .9, dash: DASH[q.i] }) + '</g>'; }).join('') + (withHand ? '<g transform="translate(0 ' + off(s[0].m) + ')">' + SH.hand(S.len, S.wid, S.grip, s[0].m.g, { op: .5 }) + '</g>' : '') + '</svg>';
    } else if (view === 'side') h = '<svg viewBox="-6 -54 ' + (mx + 12) + ' 60" class="mx-ov">' + grid(0, mx, -50, 0) + s.slice().reverse().map(function (q) { return '<g transform="translate(' + off(q.m) + ' 0)">' + SH.side(q.m.g, { detail: q === s[0], color: COL[q.i], fo: q === s[0] ? .05 : 0, lw: .8, dash: DASH[q.i] }) + '</g>'; }).join('') + '</svg>';
    else h = '<svg viewBox="-52 -56 104 62" class="mx-ov rear">' + grid(-50, 50, -50, 0) + s.slice().reverse().map(function (q) { return SH.rear(q.m.g, { color: COL[q.i], fo: q === s[0] ? .05 : 0, lw: .7, dash: DASH[q.i] }); }).join('') + '</svg>';
    box.innerHTML = h;
  }
  function word(v, a, b) { return Math.abs(v) < .7 ? null : '<b>' + nf(Math.abs(v)) + 'mm</b> ' + (v > 0 ? a : b); }
  function diffs() {
    var s = sel(), a = s[0];
    $('mxLg').innerHTML = s.map(function (q) {
      var m = q.m, t = '';
      if (q !== a) {
        var b = a.m, w = [word(m.length - b.length, '長く', '短く'), word(m.width - b.width, '太く', '細く'), word(m.height - b.height, '高い', '低い')].filter(Boolean), g = m.weight != null && b.weight != null ? m.weight - b.weight : null;
        t = '<p>' + esc(b.name) + (w.length ? ' より ' + w.join('、').replace(/く$/, 'い') + '。' : ' と寸法の差はほとんどありません。') + (g == null ? '' : Math.abs(g) < 1 ? '重さはほぼ同じ。' : '重さは <b>' + nf(Math.abs(g)) + 'g</b> ' + (g < 0 ? '軽い' : '重い') + '(1円玉 ' + Math.max(1, Math.round(Math.abs(g))) + '枚ぶん)。') + (m.shape !== b.shape ? '形のタイプが違います(' + (m.shape === 'ergo' ? '右手用' : '左右対称') + ')。' : '') + (m.hump && b.hump && m.hump !== b.hump ? 'こぶは' + HUMP[m.hump] + '(' + esc(b.name) + ' は' + HUMP[b.hump] + ')。' : '') + '</p>';
      }
      return '<li><i style="background:' + COL[q.i] + '"></i><b>' + esc(full(m)) + '</b><small>' + dims(m) + 'mm・' + (m.weight != null ? nf(m.weight) + 'g' : '重さは公式に確認できず') + '</small>' + t + '</li>';
    }).join('') + (s.length === 1 ? '<li class="hint">もう1台選ぶと、差を mm と g で書き出します。</li>' : '');
  }
  function src(m) { return m.basis === 'official' ? 'メーカー公式' : m.basis === 'dealer' ? '販売店の仕様欄' : '発表記事の仕様'; }
  var ROWS = [
    ['重さ', function (m) { return m.weight != null ? nf(m.weight) + ' g' : '—'; }, 'weight', -1], ['長さ', function (m) { return nf(m.length) + ' mm'; }, 'length', 0], ['幅', function (m) { return nf(m.width) + ' mm'; }, 'width', 0],
    ['グリップ幅', function (m) { return m.grip_w ? nf(m.grip_w) + ' mm' : '—'; }, 'grip_w', 0], ['高さ', function (m) { return nf(m.height) + ' mm'; }, 'height', 0],
    ['形', function (m) { return (m.shape === 'ergo' ? '右手用' : '左右対称') + (m.waist ? '<small>' + WAIST[m.waist] + '</small>' : ''); }, 'shape', 0],
    ['こぶの位置', function (m) { return m.hump ? HUMP[m.hump] + '<small>' + (m.hump_src === 'official' ? 'メーカーの説明' : 'レビューの言葉') + 'から</small>' : '—<small>説明が見つからず</small>'; }, 'hump', 0],
    ['すすめる持ち方', function (m) { return m.grip ? m.grip.map(function (g) { return GRIP[g]; }).join('・') + '<small>' + (m.grip_src === 'official' ? 'メーカー' : 'レビュー') + '</small>' : '—'; }],
    ['接続', function (m) { return (m.connection || []).map(function (x) { return CONN[x]; }).join('・') || '—'; }],
    ['ポーリング', function (m) { return (m.polling_max ? nf(m.polling_max, 0) + ' Hz' : '—') + (m.polling_note ? '<small>' + esc(m.polling_note) + '</small>' : ''); }, 'polling_max', 1],
    ['電池', function (m) { return m.battery_h ? nf(m.battery_h, 0) + ' 時間' + (m.battery_note ? '<small>' + esc(m.battery_note) + '</small>' : '') : m.wl ? '—' : '不要(有線)'; }, 'battery_h', 1],
    ['スイッチ', function (m) { return esc(m.switch || '—'); }], ['センサー', function (m) { return esc(m.sensor || '—') + (m.dpi_max ? '<small>最大 ' + nf(m.dpi_max, 0) + ' DPI' + (m.ips_max ? '・' + nf(m.ips_max, 0) + ' IPS' : '') + '</small>' : ''); }],
    ['ボタンの数', function (m) { return m.buttons || '—'; }, 'buttons', 0], ['発売', function (m) { return m.release ? m.release + '年' : '—'; }],
    ['価格', function (m) { return price(m) || '—'; }], ['販売', function (m) { return (m.status === 'ended' ? '<b class="mx-end">生産・販売終了</b>' : m.status === 'unknown' ? '未確認' : m.jp === 'import' ? '海外で販売' : m.jp ? '国内で販売' : '国内は未確認') + '<small>' + esc(m.status_ja || '') + '</small>'; }],
    ['くわしく', function (m) { return '<button type="button" class="mx-l" data-open="' + m.id + '">仕様と出典</button>'; }], ['お店で見る <span class="prtag">PR</span>', function (m) { return shops(m) || '—'; }]
  ];
  function table() {
    var s = sel(); if (!s.length) { $('mxTable').innerHTML = ''; return; }
    var only = $('mxOnly').checked && s.length > 1;
    $('mxTable').innerHTML = '<table class="mx-cmp n' + s.length + '"><thead><tr><th></th>' + s.map(function (q) { return '<th scope="col"><i style="background:' + COL[q.i] + '"></i><small>' + esc(q.m.brand) + '</small><b>' + esc(q.m.name) + '</b></th>'; }).join('') + '</tr></thead><tbody>' + ROWS.map(function (r) {
      var v = r[2] ? s.map(function (q) { return q.m[r[2]]; }) : [], k = v.filter(function (x) { return x != null; }), df = k.length > 1 && k.some(function (x) { return x !== k[0]; }), best = r[3] && k.length > 1 && df ? Math[r[3] < 0 ? 'min' : 'max'].apply(null, k) : null;
      if (only && r[2] && k.length === v.length && !df) return ''; return '<tr' + (df ? ' class="df"' : '') + '><th scope="row">' + r[0] + '</th>' + s.map(function (q) { return '<td' + (best != null && q.m[r[2]] === best ? ' class="best"' : '') + '>' + r[1](q.m) + '</td>'; }).join('') + '</tr>';
    }).join('') + '</tbody></table>';
  }
  function compare(url) {
    C.forEach(function (id, i) { $('m' + i).value = id; }); draw(); diffs(); table(); simBase();
    if (url) { var q = new URLSearchParams(); C.forEach(function (id) { if (id) q.append('m', id); }); try { history.replaceState(null, '', location.pathname + (String(q) ? '?' + q : '') + location.hash); } catch (e) {} }
  }
  function add(id) {
    if (demo) { C = [S.cur && S.cur !== id ? S.cur : '', '', '']; demo = false; } if (C.indexOf(id) < 0) { var k = C.indexOf(''); if (k < 0) { C.splice(1, 1); C.push(''); k = 2; } C[k] = id; }
    compare(true); go('compareTop');
  }

  /* ---------- 3D: 面を塗って並べる ---------- */
  var rx = .95, ry = .62, drag = null, auto = true, raf = 0;
  function mesh(m) {
    var NU = 34, NV = 20, R = [], a, b;
    for (a = 0; a <= NU; a++) { var t = (1 - Math.cos(Math.PI * a / NU)) / 2, hr = SH.half(m, t, 1), hl = SH.half(m, t, -1), H = SH.height(m, t), row = []; for (b = 0; b <= NV; b++) { var v = -Math.cos(Math.PI * b / NV), x = v * (v < 0 ? hl : hr); row.push([x, t * m.length - m.length / 2 + SH.front(m, x) * Math.max(0, 1 - t / .16), 1 + (H - 1) * (.26 + .74 * SH.arch(m, v))]); } R.push(row); }
    return R;
  }
  function draw3d() {
    var cv = $('mc3d'), s = sel(); if (!cv || cv.hidden) return; var dpr = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; if (!W) return; cv.width = W * dpr; cv.height = H * dpr;
    var c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H); if (!s.length) return;
    var gapX = 84, wide = s.length * gapX, sc = Math.min(W / (wide + 50), H / 150), cR = Math.cos(ry), sR = Math.sin(ry), cX = Math.cos(rx), sX = Math.sin(rx), F = [];
    s.forEach(function (q, k) {
      var ox = (k - (s.length - 1) / 2) * gapX * sc + W / 2, oy = H * .56, P3 = function (p) { var x = p[0] * cR - p[1] * sR, y = p[0] * sR + p[1] * cR, z = p[2] - 18; return [ox + x * sc, oy + (y * cX - z * sX) * sc, y * sX + z * cX]; }, R = mesh(q.m.g), col = q.i === 0 ? [70, 72, 82] : q.i === 1 ? [255, 104, 48] : [52, 124, 240], a, b;
      c.fillStyle = 'rgba(23,24,28,.10)'; c.beginPath(); R.forEach(function (r, i) { var p = P3([r[r.length - 1][0] * 1.06 + 3, r[0][1] + 4, 0]); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); R.slice().reverse().forEach(function (r) { var p = P3([r[0][0] * 1.06, r[0][1] + 4, 0]); c.lineTo(p[0], p[1]); }); c.fill();
      var rim = [R.map(function (r) { return [r[0], [r[0][0] * .95, r[0][1], .5]]; }), R.map(function (r) { var e = r[r.length - 1]; return [[e[0] * .95, e[1], .5], e]; })]; // 側面の裾
      var quad = function (A, B, D, E) { var u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [E[0] - A[0], E[1] - A[1], E[2] - A[2]], nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0], l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; } var n2 = [(nx * cR - ny * sR) / l, (nx * sR + ny * cR) / l, nz / l], li = Math.max(0, -.45 * n2[0] - .35 * n2[1] + .82 * n2[2]); li = .42 + .66 * li + .5 * Math.pow(li, 14); var p = [A, B, D, E].map(P3); F.push({ z: (p[0][2] + p[1][2] + p[2][2] + p[3][2]) / 4, p: p, f: 'rgb(' + col.map(function (x) { return Math.min(255, Math.round(x * li)); }).join() + ')', k: k }); };
      for (a = 0; a < R.length - 1; a++) for (b = 0; b < R[0].length - 1; b++) quad(R[a][b], R[a][b + 1], R[a + 1][b + 1], R[a + 1][b]);
      rim.forEach(function (r) { for (a = 0; a < r.length - 1; a++) quad(r[a][0], r[a][1], r[a + 1][1], r[a + 1][0]); });
      F.sort(function (x, y) { return x.z - y.z; }).forEach(function (f) { c.fillStyle = c.strokeStyle = f.f; c.lineWidth = .8; c.beginPath(); f.p.forEach(function (p, i) { i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); c.closePath(); c.fill(); c.stroke(); }); F = [];
      var g = q.m.g, line = function (f, n, w, st) { c.strokeStyle = st; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); for (var i = 0; i <= n; i++) { var p = P3(f(i / n)); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); } c.stroke(); }, at = function (t, v) { var x = v * SH.half(g, t, v < 0 ? -1 : 1); return [x, t * g.length - g.length / 2, 1.4 + (SH.height(g, t) - 1) * (.26 + .74 * SH.arch(g, v))]; }, dk = 'rgba(0,0,0,.42)';
      line(function (u) { return at(.02 + u * .42, 0); }, 16, 1.2, dk); line(function (u) { return at(.44 + .02 * Math.sin(u * Math.PI), -.86 + u * 1.72); }, 16, 1, dk); line(function (u) { return at(.12 + u * .13, 0); }, 6, 6.4 * sc, '#1B1C21');
      c.fillStyle = '#25262C'; c.font = '700 12px sans-serif'; c.textAlign = 'center'; var nm = q.m.name, mw = gapX * sc - 6; while (nm.length > 4 && c.measureText(nm).width > mw) nm = nm.slice(0, -2) + '…'; c.fillText(nm, ox, H - 14);
    });
  }
  function spin() { cancelAnimationFrame(raf); if (!auto || view !== '3d' || matchMedia('(prefers-reduced-motion:reduce)').matches) return; var t0 = performance.now(), r0 = ry; (function f(t) { if (!auto || view !== '3d') return; ry = r0 + (t - t0) / 4200; draw3d(); raf = requestAnimationFrame(f); })(t0); }
  function bind3d() {
    var cv = $('mc3d'); cv.addEventListener('pointerdown', function (e) { auto = false; drag = [e.clientX, e.clientY, rx, ry]; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', function (e) { if (!drag) return; ry = drag[3] - (e.clientX - drag[0]) * .01; rx = clamp(drag[2] - (e.clientY - drag[1]) * .01, .1, 1.5); draw3d(); });
    ['pointerup', 'pointercancel'].forEach(function (n) { cv.addEventListener(n, function () { drag = null; }); });
    cv.addEventListener('keydown', function (e) { var k = { ArrowLeft: [0, -.15], ArrowRight: [0, .15], ArrowUp: [-.1, 0], ArrowDown: [.1, 0] }[e.key]; if (!k) return; e.preventDefault(); auto = false; rx = clamp(rx + k[0], .1, 1.5); ry += k[1]; draw3d(); });
    addEventListener('resize', draw3d);
  }

  /* ---------- 似たマウス ---------- */
  function likeness(a, b) {
    var d = Math.pow((a.length - b.length) / 6, 2) + Math.pow((a.width - b.width) / 3.5, 2) + Math.pow((a.height - b.height) / 2.5, 2); if (a.shape !== b.shape) d += 5;
    if (a.g.hump && b.g.hump) { if (a.g.hump !== b.g.hump) d += .5; } else d += .2; if (a.g.waist && b.g.waist) { if (a.g.waist !== b.g.waist) d += a.g.waist !== 'mild' && b.g.waist !== 'mild' ? .6 : .2; } else d += .1; if (a.grip_w && b.grip_w) d += Math.pow((a.grip_w - b.grip_w) / 3, 2) * .5;
    return d;
  }
  function similar(m, f, n) { return M.filter(function (x) { return x !== m && (!f || f(x)); }).map(function (x) { return { m: x, d: likeness(m, x) }; }).sort(function (a, b) { return a.d - b.d || (b.m.pro ? 1 : 0) - (a.m.pro ? 1 : 0) || (a.m.weight || 99) - (b.m.weight || 99); }).slice(0, n || 6); }
  function lk(d) { return d < .12 ? 'ほぼ同じ' : d < .7 ? 'とても近い' : d < 1.8 ? '近い' : d < 4 ? 'やや違う' : '違う'; }
  var sf = 'buy';
  function simBase() { if (C[0] && $('simBase').value !== C[0] && !$('simBase').dataset.own) { $('simBase').value = C[0]; } sim(); }
  function sim() {
    var b = BY[$('simBase').value]; if (!b) { $('simList').innerHTML = ''; return; }
    var f = { buy: buy, light: function (x) { return buy(x) && x.weight != null && b.weight != null && x.weight <= b.weight - 5; }, cheap: function (x) { var y = nowPrice(x), z = nowPrice(b) || 20000; return y && y < z * .8; }, all: null }[sf], sk = {}, l = similar(b, f, 60).filter(function (r) { var k = r.m.sk; if (k === b.sk) return true; if (sk[k]) return false; return sk[k] = 1; }).slice(0, 10);
    $('simList').innerHTML = l.map(function (r) { var x = r.m, w = x.weight != null && b.weight != null ? sg(x.weight - b.weight) + 'g' : ''; return '<li><span class="mx-lk l' + (r.d < .7 ? 3 : r.d < 1.8 ? 2 : 1) + '">' + (x.sk === b.sk && x.shape === b.shape ? '同じ寸法' : lk(r.d)) + '</span><button type="button" class="mx-name" data-open="' + x.id + '"><small>' + esc(x.brand) + '</small><b>' + esc(x.name) + '</b></button><span class="mx-df">' + (x.length === b.length && x.width === b.width && x.height === b.height ? '長さ・幅・高さが同じ' : '長さ ' + sg(x.length - b.length) + '・幅 ' + sg(x.width - b.width) + '・高さ ' + sg(x.height - b.height) + 'mm') + (w ? '<b>' + w + '</b>' : '') + '</span><span class="mx-sp">' + (nowPrice(x) ? nf(nowPrice(x), 0) + '円' : x.status === 'ended' ? '終了' : '') + '</span><button type="button" class="mx-b" data-pair="' + x.id + '">重ねる</button></li>'; }).join('') || '<li class="mx-none">この条件で近いマウスは見つかりませんでした。</li>';
  }

  /* ---------- 実寸 ---------- */
  var ppm = 96 / 25.4, cal = false; try { var pp = parseFloat(localStorage.getItem('uaim.mc.ppm')); if (pp > 1 && pp < 20) { ppm = pp; cal = true; } } catch (e) {}
  function real() {
    var m = BY[$('realM').value] || M[0], v = document.querySelector('#realV [aria-pressed="true"]').dataset.v, w = v === 'top' ? m.width + 12 : m.length + 8, h = v === 'top' ? m.length + 10 : m.height + 8;
    $('realS').innerHTML = '<svg style="width:' + (w * ppm).toFixed(1) + 'px;height:' + (h * ppm).toFixed(1) + 'px" viewBox="' + (v === 'top' ? -w / 2 + ' -5 ' : '-4 ' + (-m.height - 5) + ' ') + w + ' ' + h + '" role="img" aria-label="' + esc(m.name) + ' の実寸の図">' + (v === 'top' ? SH.top(m.g, { solid: 1, lw: .5 }) : SH.side(m.g, { solid: 1, lw: .5 })) + '</svg>';
    $('realT').innerHTML = '<b>' + esc(full(m)) + '</b>' + (v === 'top' ? '長さ ' + nf(m.length) + '×幅 ' + nf(m.width) + 'mm' : '長さ ' + nf(m.length) + '×高さ ' + nf(m.height) + 'mm') + (cal ? '' : '<em>まだ画面に合わせていません。カードの枠で合わせると実寸になります</em>');
    $('calC').style.width = (53.98 * ppm).toFixed(1) + 'px'; $('calC').style.height = (34 * ppm).toFixed(1) + 'px'; $('calR').value = Math.round(ppm * 100);
  }

  /* ---------- 地図 ---------- */
  var ax = 'lw', AX = { lw: { x: 'length', y: 'weight', xr: [104, 136], yr: [130, 24], xl: '長さ', yl: '重さ', xu: 'mm', yu: 'g', xs: 5, yt: [30, 40, 50, 60, 70, 80, 100, 120] }, wh: { x: 'width', y: 'height', xr: [54, 82], yr: [46, 33], xl: '幅', yl: '高さ', xu: 'mm', yu: 'mm', xs: 5, yt: [34, 36, 38, 40, 42, 44] } };
  function map() {
    var A = AX[ax], ph = innerWidth < 700, W = 1000, H = ph ? 1150 : 620, L = ph ? 96 : 64, B = ph ? 90 : 56, R = 24, Tp = 24, end = $('mapEnd').checked, h = '', ly = ax === 'lw' ? Math.log : function (v) { return v; };
    var X = function (v) { return L + (v - A.xr[0]) / (A.xr[1] - A.xr[0]) * (W - L - R); }, Y = function (v) { return Tp + (ly(v) - ly(A.yr[1])) / (ly(A.yr[0]) - ly(A.yr[1])) * (H - Tp - B); }, i, fs = ph ? 34 : 17, seen = {}, out = [];
    for (i = Math.ceil(A.xr[0] / A.xs) * A.xs; i <= A.xr[1]; i += A.xs) h += '<path class="g" d="M' + X(i) + ' ' + Tp + 'V' + (H - B) + '"/><text x="' + X(i) + '" y="' + (H - B + fs * 1.3) + '" text-anchor="middle" font-size="' + fs + '">' + i + '</text>';
    A.yt.forEach(function (v) { h += '<path class="g" d="M' + L + ' ' + Y(v) + 'H' + (W - R) + '"/><text x="' + (L - 10) + '" y="' + (Y(v) + fs * .36) + '" text-anchor="end" font-size="' + fs + '">' + v + '</text>'; });
    h += '<text x="' + (W - R) + '" y="' + (H - 6) + '" text-anchor="end" class="ax" font-size="' + fs + '">' + A.xl + '(' + A.xu + ')→</text><text x="' + (L + 8) + '" y="' + (Tp + fs) + '" class="ax" font-size="' + fs + '">↑ ' + (ax === 'lw' ? '軽い' : '高い') + '(' + A.yu + ')</text>';
    var t = P.T, x0 = ax === 'lw' ? t.L - 3 : t.W - 1.5, x1 = ax === 'lw' ? t.L + 3 : t.W + 1.5; h = '<rect class="bd" x="' + X(clamp(x0, A.xr[0], A.xr[1])) + '" y="' + Tp + '" width="' + Math.max(0, X(clamp(x1, A.xr[0], A.xr[1])) - X(clamp(x0, A.xr[0], A.xr[1]))) + '" height="' + (H - Tp - B) + '"/>' + h;
    var pk = P.main.map(function (r) { return r.m.id; }), lab = '', dots = '', r = ph ? 13 : 7.5, pos = [], lg = [];
    M.forEach(function (m) {
      if (m.status === 'ended' && !end && m.id !== S.cur) return; var vx = m[A.x], vy = m[A.y]; if (vx == null || vy == null) return; if (vx < A.xr[0] || vx > A.xr[1] || vy < A.yr[1] || vy > A.yr[0]) { out.push(m); return; }
      var x = X(vx), y = Y(vy), k = Math.round(x / r / 1.3) + '_' + Math.round(y / r / 1.3), n = seen[k] = (seen[k] || 0) + 1; if (n > 1) { var a = n * 2.4, q = r * .62 * Math.sqrt(n); x += Math.cos(a) * q; y += Math.sin(a) * q; }
      var p = pk.indexOf(m.id), c = m.id === S.cur, dot = '<circle data-open="' + m.id + '" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (p >= 0 || c ? r * 1.7 : r) + '" class="' + m.shape + (m.status === 'ended' ? ' e' : '') + (p >= 0 ? ' pk' : '') + (c ? ' cu' : '') + '"/>'; if (p >= 0 || c) lab = dot + lab; else dots += dot;
      if (p >= 0 || c) { // 名前が重なるときは上下にずらす。スマホは番号だけにして、名前は図の下に出す
        var rt = x > W * .66, ty = y + fs * .36; lab += '<text class="nb" x="' + x + '" y="' + (y + fs * (ph ? .26 : .3)) + '" text-anchor="middle" font-size="' + fs * (ph ? .72 : .84) + '">' + (c ? '今' : p + 1) + '</text>'; lg[c ? 0 : p + 1] = '<li><b>' + (c ? '今' : p + 1) + '</b>' + (c ? 'いまの ' : '') + esc(m.name) + '</li>';
        for (var g = 0; g < 6 && pos.some(function (z) { return Math.abs(z[1] - ty) < fs * 1.15 && Math.abs(z[0] - x) < 320; }); g++) ty += (y > pos[pos.length - 1][2] ? 1 : -1) * fs * .6; pos.push([x, ty, y]);
        if (!ph) lab += '<text class="lb" x="' + (x + (rt ? -1 : 1) * r * 2.1) + '" y="' + ty + '" text-anchor="' + (rt ? 'end' : 'start') + '" font-size="' + fs * 1.05 + '">' + (c ? 'いま: ' : '') + esc(m.name) + '</text>'; }
    });
    $('mapV').innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="mx-map" role="img" aria-label="' + A.xl + 'と' + A.yl + 'の分布図">' + h + dots + lab + '</svg><div class="mx-tip" id="mapTip" hidden></div>';
    $('mapG').innerHTML = ph ? lg.join('') : ''; $('mapO').innerHTML = out.length ? '図の外: ' + out.map(function (m) { return '<button type="button" class="mx-l" data-open="' + m.id + '">' + esc(m.name) + '</button>'; }).join('、') : '';
  }
  function mark() { if ($('mapV').innerHTML) map(); }
  function tip(e) {
    var c = e.target.closest && e.target.closest('circle'), t = $('mapTip'); if (!t) return; if (!c) { t.hidden = true; return; } var m = BY[c.dataset.open], b = $('mapV').getBoundingClientRect(), r = c.getBoundingClientRect();
    t.innerHTML = '<b>' + esc(full(m)) + '</b>' + (m.weight != null ? nf(m.weight) + 'g・' : '') + dims(m) + 'mm'; t.hidden = false; t.style.left = clamp(r.left - b.left + r.width / 2, 110, b.width - 110) + 'px'; t.style.top = (r.top - b.top - 8) + 'px';
  }

  /* ---------- 一覧 ---------- */
  var F = { q: '', brand: '', shape: '', buy: '1', set: '', sort: 'pop' }, SHOW = 12;
  var SETS = { light: function (m) { return m.weight != null && m.weight < 45; }, small: function (m) { return m.length < 119; }, large: function (m) { return m.length >= 126; }, hz: function (m) { return m.polling_max >= 8000; }, cheap: function (m) { return nowPrice(m) && nowPrice(m) <= 12000; }, wired: function (m) { return !m.wl; }, pro: function (m) { return !!m.pro; }, neo: function (m) { return m.release >= 2026; }, both: function (m) { return m.hand === 'both'; } };
  function norm(s) { return String(s).normalize('NFKC').toLowerCase().replace(/[\s\-・ー]/g, ''); }
  var KANA = { 'Logicool G': 'ロジクール logitech gpro グプロ', Razer: 'レイザー', ZOWIE: 'ゾーイ benq', Pulsar: 'パルサー', LAMZU: 'ラムズ', SteelSeries: 'スティールシリーズ', HyperX: 'ハイパーエックス', Corsair: 'コルセア', ASUS: 'エイスース', SONY: 'ソニー', エレコム: 'elecom', Finalmouse: 'ファイナルマウス', Ninjutso: 'ニンジュツォ', WLmouse: 'ダブルエルマウス', 'Endgame Gear': 'エンドゲームギア', Glorious: 'グロリアス', VAXEE: 'バクシー' }, KN = [[/superlight/i, 'スーパーライト スパラ gpx'], [/superstrike/i, 'スーパーストライク'], [/viper/i, 'ヴァイパー バイパー'], [/deathadder/i, 'デスアダー'], [/basilisk/i, 'バジリスク'], [/maya/i, 'マヤ'], [/atlantis/i, 'アトランティス'], [/cobra/i, 'コブラ'], [/naga/i, 'ナーガ'], [/tenz/i, 'テンズ'], [/harpe/i, 'ハープ']];
  M.forEach(function (m) { m.key = norm(full(m) + (m.q || '') + (KANA[m.brand] || '') + KN.filter(function (k) { return k[0].test(m.name); }).map(function (k) { return k[1]; }).join('') + (m.sensor || '')); });
  function hit(m) { return (!F.q || F.q.split(/\s+/).every(function (w) { return m.key.indexOf(norm(w)) >= 0; })) && (!F.brand || m.brand === F.brand) && (!F.shape || m.shape === F.shape) && (F.buy === '1' ? buy(m) : F.buy === '2' ? m.status !== 'ended' : true) && (!F.set || SETS[F.set](m)); }
  var SORT = { pop: function (a, b) { return (a.pro ? a.pro[0] : 99) - (b.pro ? b.pro[0] : 99) || (b.release || 0) - (a.release || 0); }, light: function (a, b) { return (a.weight || 999) - (b.weight || 999); }, short: function (a, b) { return a.length - b.length; }, long: function (a, b) { return b.length - a.length; }, price: function (a, b) { return (nowPrice(a) || 1e7) - (nowPrice(b) || 1e7); }, neo: function (a, b) { return (b.release || 0) - (a.release || 0); } };
  function cards() {
    var l = M.filter(hit).sort(function (a, b) { return SORT[F.sort](a, b) || a.i - b.i; });
    $('mxCount').innerHTML = '<b>' + l.length + '</b> 機種';
    $('mxCards').innerHTML = l.slice(0, SHOW).map(function (m) { return '<article class="mx-card"><button type="button" class="mx-c-top" data-open="' + m.id + '" aria-label="' + esc(full(m)) + ' の詳しい仕様">' + thumb(m) + '</button><button type="button" class="mx-name" data-open="' + m.id + '"><small>' + esc(m.brand) + '</small><b>' + esc(m.name) + '</b></button>' + nums(m) + tags(m) + '<div class="mx-c-f">' + (m.price ? '<span class="mx-p">' + price(m) + '</span>' : '') + '<div><button type="button" class="mx-b" data-cmp="' + m.id + '">重ねる</button>' + shops(m) + '</div></div></article>'; }).join('') || '<p class="mx-none">条件に合うマウスがありません。<button type="button" class="mx-b" id="fReset">条件をリセット</button></p>';
    $('mxMore').hidden = l.length <= SHOW; $('mxMore').textContent = 'あと ' + (l.length - SHOW) + ' 機種を表示';
  }

  /* ---------- 詳細 ---------- */
  var DLG;
  function open(id) {
    var m = BY[id]; if (!m) return; var suc = BY[m.successor], row = function (k, v) { return v ? '<dt>' + k + '</dt><dd>' + v + '</dd>' : ''; }, sm = function (t) { return t ? '<small>' + esc(t) + '</small>' : ''; }, sv = same(m), near = similar(m, function (x) { return x.sk !== m.sk && x.status !== 'ended'; }, 4);
    var fg = '<svg viewBox="-56 -12 252 162" class="mx-dfig" role="img" aria-label="' + esc(m.name) + ' の寸法図"><g class="dm">' + SH.top(m.g, { solid: 1, lw: .7 }) + '<path d="M' + -m.width / 2 + ' ' + (m.length + 7) + 'H' + m.width / 2 + 'M' + -m.width / 2 + ' ' + (m.length + 4.6) + 'v4.8M' + m.width / 2 + ' ' + (m.length + 4.6) + 'v4.8"/><path d="M-43 0V' + m.length + 'M-45.4 0h4.8M-45.4 ' + m.length + 'h4.8"/><text x="0" y="' + (m.length + 15) + '" text-anchor="middle">幅 ' + nf(m.width) + '</text><text transform="translate(-45.5 ' + m.length / 2 + ') rotate(-90)" text-anchor="middle">長さ ' + nf(m.length) + '</text><g transform="translate(58 58)">' + SH.side(m.g, { solid: 1, lw: .7 }) + '<path d="M' + (m.length + 5) + ' 0V' + -m.height + 'M' + (m.length + 2.6) + ' 0h4.8M' + (m.length + 2.6) + ' ' + -m.height + 'h4.8"/><text x="' + (m.length + 5) + '" y="' + (-m.height - 3.5) + '" text-anchor="end">高さ ' + nf(m.height) + '</text></g><g transform="translate(120 128)">' + SH.rear(m.g, { solid: 1, lw: .7 }) + '<text x="0" y="10" text-anchor="middle">後ろから</text></g></g></svg>';
    $('mxDlgB').innerHTML = '<div class="mx-d-h"><small>' + esc(m.brand) + '</small><h2 id="mxDlgT">' + esc(m.name) + '</h2>' + tags(m) + '</div>' + fg + '<p class="mx-dcap">寸法と、こぶ・くびれの言葉から描いた簡易モデルです(単位 mm)</p>' + (m.note_ja ? '<blockquote>' + esc(m.note_ja) + '</blockquote>' : '') +
      '<dl>' + row('重さ', m.weight != null ? nf(m.weight) + ' g' : '公式に確認できず') + row('寸法', '長さ ' + nf(m.length) + '×幅 ' + nf(m.width) + '×高さ ' + nf(m.height) + ' mm' + (m.grip_w && m.grip_w !== m.width ? '、グリップ幅 ' + nf(m.grip_w) + ' mm' : '') + sm([src(m) + 'の値', m.dims_ja].filter(Boolean).join('。'))) +
      row('形', (m.shape === 'ergo' ? '右手用' : '左右対称') + (m.hand === 'both' ? '(両側にボタン)' : '') + (m.waist ? '、' + WAIST[m.waist] : '') + (m.hump ? '、こぶは' + HUMP[m.hump] + sm((m.hump_ja || '').replace(/との?レビュー.*$/, '') + '(' + (m.hump_src === 'official' ? 'メーカーの説明' : 'レビューの言葉') + 'から)') : sm('こぶの位置は説明が見つかっていないので、図では中央あたりに置いています'))) +
      row('持ち方', m.grip ? m.grip.map(function (g) { return GRIP[g]; }).join('・') + sm(m.grip_src === 'official' ? 'メーカーのすすめ' : 'レビューでの評価') : '') + row('手の大きさ', esc(m.hand_ja)) + row('接続', (m.connection || []).map(function (x) { return CONN[x]; }).join('・')) +
      row('ポーリング', (m.polling_max ? '最大 ' + nf(m.polling_max, 0) + ' Hz(箱に入っているもので)' : '公式に確認できず') + sm(m.polling_note)) + row('電池', m.battery_h ? '最大 ' + nf(m.battery_h, 0) + ' 時間' + sm(m.battery_note) : '') + row('充電', esc(m.charge_ja)) + row('スイッチ', esc(m.switch)) + row('ホイール', esc(m.encoder)) +
      row('センサー', m.sensor ? esc(m.sensor) + sm([m.dpi_max ? '最大 ' + nf(m.dpi_max, 0) + ' DPI' : '', m.ips_max ? nf(m.ips_max, 0) + ' IPS' : '', m.accel_g ? nf(m.accel_g, 0) + ' G' : ''].filter(Boolean).join('・')) : '') + row('ボタン', m.buttons ? m.buttons + ' 個' : '') + row('発売', m.release ? m.release + '年' : '') + row('価格', price(m)) + row('販売', esc(m.status_ja || '')) +
      (suc ? row('後継', '<button type="button" class="mx-l" data-open="' + suc.id + '">' + esc(full(suc)) + '</button>') : '') + row('プロの使用', m.pro ? nf(PROS, 0) + '人中 ' + m.pro[1] + '人(' + m.pro[0] + '位)' + sm('ProSettings の全タイトル集計、2026年12月') : '') +
      (sv.length ? row('同じ寸法', sv.map(function (x) { return '<button type="button" class="mx-l" data-open="' + x.id + '">' + esc(x.name) + '</button>' + (x.weight != null ? '(' + nf(x.weight) + 'g)' : ''); }).join('、')) : '') + row('出典', m.url ? '<a href="' + esc(m.url) + '" rel="noopener" target="_blank">メーカーのページ</a>' : '') + '</dl>' +
      '<div class="mx-d-f"><button type="button" class="mx-b on" data-cmp="' + m.id + '">重ねて比べる</button><button type="button" class="mx-b" data-real="' + m.id + '">実寸で見る</button><button type="button" class="mx-b" data-cur="' + m.id + '">いま使っている</button>' + shops(m) + '</div>' +
      (near.length ? '<h3>' + (m.status === 'ended' ? '代わりに選べる、大きさと形が近いマウス' : '大きさと形が近いマウス') + '</h3><ul class="mx-sim">' + near.map(function (r) { return '<li><button type="button" data-open="' + r.m.id + '"><small>' + esc(r.m.brand) + '・' + lk(r.d) + '</small><b>' + esc(r.m.name) + '</b><span>' + (r.m.weight != null ? nf(r.m.weight) + 'g・' : '') + dims(r.m) + '</span></button></li>'; }).join('') + '</ul>' : '');
    if (!DLG.open) DLG.showModal(); DLG.scrollTop = 0;
  }

  /* ---------- つなぎ ---------- */
  function options(head) {
    var g = {}; M.forEach(function (m) { (g[m.brand] = g[m.brand] || []).push(m); });
    return (head ? '<option value="">' + head + '</option>' : '') + Object.keys(g).sort(function (a, b) { return g[b].length - g[a].length; }).map(function (b) { return '<optgroup label="' + esc(b) + '">' + g[b].map(function (m) { return '<option value="' + m.id + '">' + esc(full(m)) + (m.status === 'ended' ? '(終了)' : '') + '</option>'; }).join('') + '</optgroup>'; }).join('');
  }
  function go(id) { $(id).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' }); }
  function fill() {
    Object.keys(ENUM).forEach(function (k) { var e = document.querySelector('#mxForm input[name="' + k + '"][value="' + S[k] + '"]'); if (e) e.checked = true; }); $('fJp').checked = S.jp === '1'; $('fCur').value = S.cur; ['max', 'yen', 'hz'].forEach(function (k) { $('f_' + k).value = S[k]; });
    document.querySelectorAll('#wantBox input').forEach(function (e) { e.checked = has(e.value); }); moreN(); ranges();
  }
  function moreN() { var n = ['shape', 'conn', 'max', 'yen', 'hz'].filter(function (k) { return S[k] !== 'any'; }).length; $('moreN').textContent = n ? n + '件を指定中' : '指定なし'; }
  function ranges(ex) { ['len', 'wid'].forEach(function (k) { if ($(k + 'R') !== ex) $(k + 'R').value = S[k]; if ($(k) !== ex) $(k).value = S[k] / 10; }); $('lenN').textContent = S.len < 165 ? 'かなり小さめ' : S.len < 175 ? '小さめ(女性の平均 16.9cm)' : S.len < 191 ? 'ふつう(男性の平均 18.3cm)' : S.len < 200 ? '大きめ' : 'かなり大きめ'; }
  function run() { moreN(); save(); diagnose(); draw(); }
  function copy(t, b) { var o = b.dataset.t || (b.dataset.t = b.textContent), d = function (m) { b.textContent = m; setTimeout(function () { b.textContent = o; }, 1800); }; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { d('コピーしました'); }, function () { window.prompt('このリンクをコピーしてください', t); }); }
  function press(box, b) { box.querySelectorAll('button').forEach(function (x) { x.setAttribute(x.hasAttribute('role') ? 'aria-selected' : 'aria-pressed', x === b); }); }

  function init() {
    document.body.insertAdjacentHTML('beforeend', '<dialog class="mx-dlg app" id="mxDlg" aria-labelledby="mxDlgT"><button type="button" class="mx-x" aria-label="閉じる">×</button><div id="mxDlgB"></div></dialog>'); DLG = $('mxDlg');
    var q = new URLSearchParams(location.search), ms = q.getAll('m').filter(function (x) { return BY[x]; }).slice(0, 3); load(q);
    $('fCur').innerHTML = options('選ばない(手の大きさから探す)'); [0, 1, 2].forEach(function (i) { $('m' + i).innerHTML = options(i ? '— 選んでください —' : '— 1台目を選んでください —'); $('m' + i).addEventListener('change', function () { demo = false; C[i] = this.value; $('simBase').dataset.own = ''; compare(true); }); });
    $('simBase').innerHTML = options(); $('realM').innerHTML = options();
    if (ms.length) ms.forEach(function (x, i) { C[i] = x; }); else { demo = true; ['logitech-g-pro-x-superlight-2', 'razer-viper-v4-pro', 'razer-deathadder-v4-pro'].forEach(function (x, i) { if (BY[x]) C[i] = x; }); }
    $('realM').value = C[0] || M[0].id;
    var bn = {}; M.forEach(function (m) { bn[m.brand] = (bn[m.brand] || 0) + 1; }); $('lBrand').innerHTML = '<option value="">メーカーすべて</option>' + Object.keys(bn).sort(function (a, b) { return bn[b] - bn[a]; }).map(function (b) { return '<option value="' + esc(b) + '">' + esc(b) + '(' + bn[b] + ')</option>'; }).join('');
    fill(); if (innerWidth < 1000) $('moreC').open = false;
    $('mxForm').addEventListener('change', function (e) {
      var t = e.target; if (t.name === 'want') { var o = { small: 'big', big: 'small', low: 'high', high: 'low' }[t.value]; if (t.checked && o) document.querySelector('#wantBox input[value="' + o + '"]').checked = false; S.want = [].map.call(document.querySelectorAll('#wantBox input:checked'), function (x) { return x.value; }).join('.'); }
      else if (t.type === 'radio') put(t.name, t.value); else if (t.id === 'fJp') S.jp = t.checked ? '1' : '0'; else if (t.id === 'fCur') { put('cur', t.value); if (S.cur && demo) { C = [S.cur, '', '']; compare(false); } } else if (/^f_/.test(t.id)) put(t.id.slice(2), t.value); else if (RANGE[t.id.replace(/R$/, '')]) { var k = t.id.replace(/R$/, ''); put(k, /R$/.test(t.id) ? t.value : t.value * 10); ranges(); }
      run();
    });
    $('mxForm').addEventListener('input', function (e) { var k = e.target.id.replace(/R$/, ''); if (!RANGE[k]) return; var v = /R$/.test(e.target.id) ? +e.target.value : e.target.value * 10; if (v >= RANGE[k][0] && v <= RANGE[k][1]) { put(k, v); ranges(e.target); run(); } });
    $('viewTabs').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; press(this, b); view = b.dataset.v; draw(); spin(); });
    $('mxAl').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; press(this, b); al = b.dataset.a; draw(); });
    $('mxHand').addEventListener('change', function () { withHand = this.checked; draw(); }); $('mxOnly').addEventListener('change', table);
    $('simBase').addEventListener('change', function () { this.dataset.own = '1'; sim(); }); $('simF').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; press(this, b); sf = b.dataset.v; sim(); });
    $('realM').addEventListener('change', real); $('realV').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; press(this, b); real(); });
    $('calR').addEventListener('input', function () { ppm = this.value / 100; cal = true; try { localStorage.setItem('uaim.mc.ppm', ppm); } catch (e) {} real(); });
    $('mapA').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; press(this, b); ax = b.dataset.v; map(); }); $('mapEnd').addEventListener('change', map); $('mapV').addEventListener('pointermove', tip); $('mapV').addEventListener('pointerleave', function () { if ($('mapTip')) $('mapTip').hidden = true; });
    var mw = innerWidth < 700; addEventListener('resize', function () { if ((innerWidth < 700) !== mw) { mw = !mw; map(); } });
    [['lQ', 'q', 'input'], ['lBrand', 'brand', 'change'], ['lShape', 'shape', 'change'], ['lBuy', 'buy', 'change'], ['lSort', 'sort', 'change']].forEach(function (x) { $(x[0]).addEventListener(x[2], function () { F[x[1]] = this.value.trim(); if (x[1] === 'q' && F.q) { F.buy = ''; $('lBuy').value = ''; } SHOW = 12; cards(); }); });
    $('lSet').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; press(this, b); F.set = b.dataset.v; SHOW = 12; cards(); }); $('mxMore').addEventListener('click', function () { SHOW += 24; cards(); });
    $('shareD').addEventListener('click', function () { var o = new URLSearchParams(); Object.keys(S).forEach(function (k) { if (S[k] !== '' && S[k] !== 'any') o.set(k, S[k]); }); copy(location.origin + location.pathname + '?' + o, this); });
    $('shareC').addEventListener('click', function () { var o = new URLSearchParams(); C.forEach(function (c) { if (c) o.append('m', c); }); copy(location.origin + location.pathname + '?' + o + '#compareTop', this); });
    document.addEventListener('click', function (e) {
      var b = e.target.closest('button,circle'); if (!b) return; var d = b.dataset, cl = function () { if (DLG.open) DLG.close(); };
      if (d.open) open(d.open); else if (d.fig) { fig = +d.fig; press($('mxQ'), b); figure(); } else if (d.cmp) { cl(); add(d.cmp); } else if (d.pair) { demo = false; C = [$('simBase').value, d.pair, '']; compare(true); go('compareTop'); }
      else if (d.real) { cl(); $('realM').value = d.real; real(); go('realSec'); } else if (d.cur) { cl(); S.cur = d.cur; if (demo) C = [d.cur, '', '']; fill(); run(); compare(false); go('diag'); }
      else if (b.id === 'fReset') { F = { q: '', brand: '', shape: '', buy: '1', set: '', sort: 'pop' }; $('lQ').value = ''; $('lBrand').value = $('lShape').value = ''; $('lBuy').value = '1'; $('lSort').value = 'pop'; press($('lSet'), $('lSet').querySelector('button')); cards(); }
    });
    DLG.querySelector('.mx-x').addEventListener('click', function () { DLG.close(); }); DLG.addEventListener('click', function (e) { if (e.target === DLG) DLG.close(); });
    bind3d(); diagnose(); compare(false); real(); map(); cards(); if (demo && S.cur) { C = [S.cur, P.main[0] ? P.main[0].m.id : '', '']; compare(false); }
    if (ms.length && !location.hash) setTimeout(function () { $('compareTop').scrollIntoView(); }, 60);
  }
  init();
  window.MouseTool = { S: S, pick: pick, similar: similar, BY: BY, target: target, open: open, put: put };
})();
