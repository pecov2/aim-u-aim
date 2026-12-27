/*
 * キーボード比較
 * 仕様は data/keyboards/*.json(build.py が js/data.js にする)。URL の ?m=id は共有リンクなので id を変えないこと。
 * 候補の点数と、指の速さはこのサイトが決めた目安。
 */
(function () {
  'use strict';
  var M = (window.KbData || []).filter(function (m) { return m.width; }), B = window.KBoard, T = window.KTravel, $ = function (id) { return document.getElementById(id); };
  var COL = ['#17181C', '#FF5A1F', '#1F6FEB'], KEY = 'uaim.kc.v1', PROS = 2450, GAP = 20, MOUSE = 65;
  var SIZE = { '60': '60%', '65': '65%', '75': '75%', tkl: 'テンキーレス', full: 'テンキーつき', pad: '左手用パッド' }, HAS = { '60': '', '65': 'a', '75': 'af', tkl: 'af', full: 'afn', pad: '' };
  var SW = { magnetic: '磁気スイッチ', inductive: '誘導式スイッチ', 'optical-analog': '光学アナログ', optical: '光学スイッチ', mechanical: 'メカニカル', capacitive: '静電容量', membrane: 'メンブレン' };
  var LAY = { jis: '日本語', ansi: '英語', iso: '欧州(ISO)' }, CONN = { 'wireless-2.4': '2.4GHz 無線', bluetooth: 'Bluetooth', wired: '有線' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function nf(x, d) { return x == null || isNaN(x) ? '—' : Number(x).toLocaleString('ja-JP', { maximumFractionDigits: d == null ? 1 : d }); }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function has(m, l) { return (m.layouts || []).indexOf(l) >= 0; }

  /* ---------- 下ごしらえ ---------- */
  var BY = {};
  M.forEach(function (m, i) { m.i = i; BY[m.id] = m; m.wl = (m.connection || []).some(function (c) { return c !== 'wired'; }); m.dual = m.act_min != null && m.act_max != null && m.act_max > m.act_min; });
  function buy(m) { return m.status !== 'ended' && (m.jp === 'official' || m.jp === 'retail'); }
  function fresh(m) { return m.price && (!/発売時|販売終了|売り切れ|在庫切れ|完売|休止/.test(m.price.src) || /2026年(9|1[0-2])月/.test(m.price.src) && /発売時/.test(m.price.src)); }
  function yen(m) { return m.price && m.status !== 'ended' ? m.price.yen : null; }
  function sold(m) { return /売り切れ|在庫切れ|在庫限定|納期は未定|休止/.test((m.status_ja || '') + (m.price ? m.price.src : '')); }
  function full(m) { return m.brand === 'Logicool G' && /^G[A-Z0-9]/.test(m.name) ? 'Logicool ' + m.name : m.brand + ' ' + m.name; }
  function layT(m) { return (m.layouts || []).map(function (l) { return LAY[l]; }).join('・'); }
  function rtT(m) { return m.rt ? (m.rt_part ? '付属の一部のキーだけ' : m.rt_min != null ? '最小 ' + nf(m.rt_min, 3) + 'mm' : 'あり') : m.rt === false ? 'なし' : '公式に確認できず'; }
  function actT(m) { return m.dual ? nf(m.act_min, 3) + '〜' + nf(m.act_max, 2) + 'mm' : m.act_min != null ? nf(m.act_min, 2) + 'mm(固定)' : '—'; }

  var AFF = { amazon: 'aim01-22', rakuten: '1d37b754.97b26f56.1d37b755.887edd0a', vcSid: '3574134', vcPid: '887147799' };
  function shops(m) {
    if (m.status === 'ended' && !m.price) return '';
    var q = encodeURIComponent(m.q || full(m)), rs = 'https://search.rakuten.co.jp/search/mall/' + q + '/', ys = 'https://shopping.yahoo.co.jp/search?p=' + q, rel = ' rel="sponsored nofollow noopener" target="_blank"';
    return '<span class="shops"><span class="kx-pr">PR</span><a class="s-am" href="https://www.amazon.co.jp/s?k=' + q + '&tag=' + AFF.amazon + '"' + rel + '>Amazon</a>' +
      '<a class="s-rk" href="https://hb.afl.rakuten.co.jp/hgc/' + AFF.rakuten + '/?pc=' + encodeURIComponent(rs) + '&m=' + encodeURIComponent(rs) + '"' + rel + '>楽天</a>' +
      '<a class="s-yh" href="https://ck.jp.ap.valuecommerce.com/servlet/referral?sid=' + AFF.vcSid + '&pid=' + AFF.vcPid + '&vc_url=' + encodeURIComponent(ys) + '"' + rel + '>Yahoo!</a></span>';
  }
  function price(m) { return m.price ? '<b>' + nf(m.price.yen, 0) + '円</b><small>' + esc(m.price.src) + '</small>' : m.usd ? '<b>' + nf(m.usd, 2) + 'ドル</b><small>海外の公式ストア、2026年12月。送料と税は別</small>' : ''; }
  function tags(m, brief) {
    var h = '<span>' + SIZE[m.size] + '</span>' + (m.rt && !m.rt_part ? '<span class="rt">ラピトリ</span>' : '') + (has(m, 'jis') ? '<span>日本語配列あり</span>' : m.size === 'pad' ? '' : '<span class="unk">英語配列だけ</span>') + (m.wl ? '<span>無線</span>' : '');
    if (!brief && m.polling_max >= 8000) h += '<span>' + nf(m.polling_max, 0) + 'Hz</span>';
    return '<span class="kx-tags">' + h + (m.pro ? '<span class="pro">プロ使用 ' + m.pro[0] + '位</span>' : '') + (m.status === 'ended' ? '<span class="end">生産・販売終了</span>' : m.status === 'unknown' ? '<span class="unk">販売は未確認</span>' : m.jp === 'import' ? '<span class="unk">海外通販</span>' : !m.jp ? '<span class="unk">国内の販売は未確認</span>' : '') + '</span>';
  }
  /* 横幅をそろえた縮尺の小さな図。460mm を基準にするので、並べると大きさの違いがそのまま見える */
  function thumb(m, full, gh) { var W = full ? m.width + 4 : 484, D = m.depth || 140, H = full ? D + 4 : 172; return '<svg viewBox="-2 -2 ' + W + ' ' + H + '" class="kx-th" aria-hidden="true"><g transform="translate(0 ' + (full ? 0 : Math.max(0, (168 - D) / 2)) + ')">' + (gh && m.width < 415 ? '<rect class="gh" x="1" y="' + (D - 137) + '" width="440" height="136" rx="6"/>' : '') + B.draw(m, { pref: S.lay }) + '</g></svg>'; }
  /* 深さの物差し: 0〜4.2mm。灰=押せる深さ、オレンジ=作動点を置ける範囲、白い線=固定の作動点 */
  function strip(m) {
    var W = 200, k = W / 4.2, tr = m.travel || Math.max(m.act_max || 0, 3.5), a = m.act_min, b = m.act_max;
    return '<svg viewBox="0 0 ' + W + ' 13" preserveAspectRatio="none" class="kx-st" aria-hidden="true"><rect width="' + W + '" height="13" rx="2" fill="#EAE7E0"/><rect width="' + tr * k + '" height="13" rx="2" fill="#CBC6B9"/>' + (m.dual ? '<rect x="' + a * k + '" width="' + (b - a) * k + '" height="13" fill="#FF5A1F"/>' : a != null ? '<rect x="' + (a * k - 2) + '" width="4" height="13" fill="#17181C"/>' : '') + '</svg>';
  }
  function nums(m) { return '<dl class="kx-nums"><div><dt>横幅</dt><dd>' + nf(m.width, 0) + '<small>mm</small></dd></div><div><dt>奥行き</dt><dd>' + nf(m.depth, 0) + '</dd></div><div><dt>高さ</dt><dd>' + nf(m.height, 0) + '</dd></div><div><dt>重さ</dt><dd>' + nf(m.weight, 0) + '<small>' + (m.weight ? 'g' : '') + '</small></dd></div></dl>'; }
  function depth(m) { return '<div class="kx-dp"><span>作動点 <b>' + (m.act_min == null ? '公式に記載なし' : actT(m)) + '</b></span><span>ラピトリ <b>' + rtT(m) + '</b></span>' + strip(m) + '</div>'; }

  /* ---------- 状態 ---------- */
  var S = { game: 'stop', lay: 'any', need: 'a', rt: 'like', conn: 'any', slim: '0', yen: 'any', jp: '1', desk: 100, turn: 40, cur: '' };
  var ENUM = { game: ['stop', 'move', 'other'], lay: ['any', 'jis', 'ansi'], rt: ['must', 'like', 'no'], conn: ['any', 'wl', 'wired'], slim: ['0', '1'], yen: ['any', '10000', '15000', '20000', '30000'], jp: ['0', '1'] }, RANGE = { desk: [50, 180], turn: [10, 120] };
  var GEN = { 'g-full': ['一般的なテンキーつき', 440, 'full'], 'g-96': ['一般的な96%', 380, 'full'], 'g-tkl': ['一般的なテンキーレス', 360, 'tkl'], 'g-75': ['一般的な75%', 325, '75'], 'g-65': ['一般的な65%', 315, '65'], 'g-60': ['一般的な60%', 297, '60'] };
  Object.keys(GEN).forEach(function (k) { GEN[k] = { id: k, name: GEN[k][0], brand: '', width: GEN[k][1], depth: /60|65/.test(k) ? 110 : 138, size: GEN[k][2], layouts: ['jis', 'ansi'], gen: true }; });
  function cur() { return BY[S.cur] || GEN[S.cur] || null; }
  function put(k, v) {
    if (ENUM[k]) { if (ENUM[k].indexOf(String(v)) >= 0) S[k] = String(v); }
    else if (RANGE[k]) { v = parseFloat(v); if (v > 0) S[k] = clamp(v, RANGE[k][0], RANGE[k][1]); }
    else if (k === 'need') S.need = 'afn'.split('').filter(function (c) { return String(v).indexOf(c) >= 0; }).join('');
    else if (k === 'cur') S.cur = BY[v] || GEN[v] ? v : '';
  }
  var turnFrom = '';
  function load(q) {
    var any = false; Object.keys(S).forEach(function (k) { if (q.has(k)) { any = true; put(k, q.get(k)); } }); if (any) return;
    var o = null; try { o = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {} if (o) Object.keys(o).forEach(function (k) { put(k, o[k]); });
    try { // 振り向き計算に入れた値があれば使う
      var t = new URLSearchParams(localStorage.getItem('uaim.turn.v1') || ''), C = window.AimCalc, g = C && t.get('g') && C.byId(t.get('g')), d = +t.get('dpi'), s = +t.get('s');
      if (g && g.yaw && d > 0 && s > 0) { var cm = 360 / (g.yaw * s * d) * 2.54; if (cm >= 10 && cm <= 120) { S.turn = Math.round(cm * 10) / 10; turnFrom = g.name || ''; } }
    } catch (e) {}
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  /* ---------- 机 ---------- */
  function room(m) { var r = S.desk * 10 - m.width - GAP - MOUSE; return { mm: Math.max(0, r), x: Math.max(0, r) / (S.turn * 5) }; } // マウスの中心が動ける幅と、180°の何回ぶんか
  function xT(x) { return x >= 2 ? '真ん中から左右どちらへも 180° 振り向ける' : x >= 1 ? '180° は振れるが、真ん中からだと左右どちらかで足りない' : '180° の途中でマウスを置き直すことになる'; }

  /* ---------- 候補 ---------- */
  function judge(m) {
    if (m.size === 'pad' || m.status === 'ended' || m.id === S.cur) return null;
    if (S.jp === '1' && !buy(m)) return null;
    if (S.lay !== 'any' && !has(m, S.lay)) return null;
    for (var i = 0; i < S.need.length; i++) if (HAS[m.size].indexOf(S.need[i]) < 0) return null;
    if (S.rt === 'must' && !(m.rt && !m.rt_part)) return null;
    if (S.conn === 'wl' && !m.wl || S.conn === 'wired' && m.wl) return null;
    if (S.slim === '1' && !(m.height && m.height <= 30)) return null;
    if (S.yen !== 'any' && !(yen(m) && yen(m) <= +S.yen)) return null;
    var c = 0, ok = [], ng = [], r = room(m), q = cur(), rt = m.rt && !m.rt_part;
    c += Math.max(0, 2 - r.x) * 9; if (m.size === 'full' && S.need.indexOf('n') < 0) c += 3.5; if (m.size === '60' && S.need === '') c += .3;
    ok.push('横幅 ' + nf(m.width, 0) + 'mm。マウスを動かせるのは約 ' + nf(r.mm / 10, 0) + 'cm(180° の ' + nf(r.x) + '回ぶん)'); if (r.x < 1) { ng.push(ok.pop() + '。' + xT(r.x)); }
    if (q) { var d = q.width - m.width; if (Math.abs(d) >= 8) (d > 0 ? ok : ng).push('いまより横幅が ' + nf(Math.abs(d), 0) + 'mm ' + (d > 0 ? '短く、そのぶんマウスを広く振れる' : '長い')); }
    if (rt) { ok.push('ラピッドトリガーあり' + (m.rt_min != null ? '(' + rtT(m) + ')' : '') + (m.dual ? '。作動点は ' + actT(m) : '')); if (S.rt === 'no') c += .5; }
    else { if (S.rt !== 'no') { c += S.game === 'stop' ? 8 : S.game === 'move' ? 5 : 1.5; ng.push(m.rt_part ? 'ラピッドトリガーが使えるのは付属の一部のキーだけ' : m.rt === false ? 'ラピッドトリガーはない' : 'ラピッドトリガーは公式に確認できず'); } }
    if (m.pro) { c -= (S.game === 'other' ? 1.2 : 4.6) - m.pro[0] * .2; ok.push('プロ ' + nf(PROS, 0) + '人中 ' + m.pro[1] + '人が使用' + (m.pro[2] ? '(' + m.pro[2] + ')' : '')); }
    if (m.polling_max >= 8000) c -= .7; else if (S.game !== 'other') { c += .3; }
    if (has(m, 'jis') && S.lay !== 'ansi') ok.push('日本語配列' + (has(m, 'ansi') ? 'と英語配列から選べる' : 'で売られている')); else if (!has(m, 'jis')) ng.push('英語配列だけ。記号の場所と Enter の形が変わる');
    if (S.need.indexOf('f') < 0 && HAS[m.size].indexOf('f') < 0) ng.push('F1〜F12 は Fn との組み合わせになる'); if (HAS[m.size].indexOf('a') < 0) ng.push('矢印キーがない');
    if (yen(m)) c += yen(m) / 10000 * .7; else c += 2.6; if (has(m, 'jis') && S.lay === 'any') c -= .5;
    if (m.price && !fresh(m)) ng.push('価格は発売時などのもの。いまの値段はお店で確かめる');
    if (m.status === 'unknown') { c += 4; ng.push('いま売られているかは確認できていない'); } if (sold(m)) { c += 3; ng.push('確認したときは、在庫が少ないか売り切れ'); }
    if (S.jp !== '1' && !buy(m)) { c += 2; ng.push('国内の取り扱いは確認できず、海外通販になる'); }
    if (m.release && m.release <= 2022) c += 1; if (m.weight == null) c += .3;
    return { m: m, c: c, ok: ok, ng: ng, r: r };
  }
  function pick() {
    var all = M.map(judge).filter(Boolean).sort(function (a, b) { return a.c - b.c || a.m.i - b.m.i; }), br = {}, fa = {}, main = [];
    all.forEach(function (r) { if (main.length < 3 && !br[r.m.brand]) { main.push(r); br[r.m.brand] = fa[r.m.family] = 1; } });
    all.forEach(function (r) { if (main.length < 3 && !fa[r.m.family]) { main.push(r); fa[r.m.family] = 1; } });
    main.sort(function (a, b) { return a.c - b.c; });
    var alt = [], used = main.map(function (r) { return r.m.id; }), lim = main[0] ? main[0].c + 9 : 0, near = function (f, s, k) { var l = all.filter(function (r) { return r.c <= lim && used.indexOf(r.m.id) < 0 && f(r.m); }).sort(s)[0]; if (l) { alt.push({ r: l, k: k }); used.push(l.m.id); } }, C = function (a, b) { return a.c - b.c; };
    if (main.length) {
      var lp = Math.min.apply(null, main.map(function (r) { return yen(r.m) || 1e6; })), lw = Math.min.apply(null, main.map(function (r) { return r.m.width; }));
      near(function (m) { return yen(m) && yen(m) < lp * .8 && (S.rt === 'no' || m.rt); }, function (a, b) { return yen(a.m) + a.c * 1200 - yen(b.m) - b.c * 1200; }, 'もっと安く');
      near(function (m) { return m.width < lw - 15; }, C, 'もっと小さく');
      if (S.conn !== 'wl' && !main.some(function (r) { return r.m.wl; })) near(function (m) { return m.wl; }, C, '無線で');
      if (S.slim !== '1') near(function (m) { return m.height && m.height <= 30; }, C, '背が低い(高さ30mm以下)');
      if (alt.length < 4 && S.lay === 'any' && !main.some(function (r) { return has(r.m, 'jis'); })) near(function (m) { return has(m, 'jis'); }, C, '日本語配列で');
    }
    return { main: main, alt: alt, n: all.length };
  }
  function rank(r, k) {
    var m = r.m;
    return '<li class="kx-r"><span class="kx-k">' + k + '</span><button type="button" class="kx-c-top" data-open="' + m.id + '" aria-label="' + esc(full(m)) + ' の詳しい仕様">' + thumb(m, false, true) + '</button>' +
      '<button type="button" class="kx-name" data-open="' + m.id + '"><small>' + esc(m.brand) + '</small><b>' + esc(m.name) + '</b></button>' + tags(m) + nums(m) + depth(m) +
      '<ul class="kx-why"><li>' + r.ok.map(esc).join('</li><li>') + '</li>' + r.ng.map(function (x) { return '<li class="ng">' + esc(x) + '</li>'; }).join('') + '</ul>' +
      '<div class="kx-r-f">' + (price(m) ? '<span class="kx-p">' + price(m) + '</span>' : '<span class="kx-p"><small>国内価格は確認できず</small></span>') + '<button type="button" class="kx-b" data-cmp="' + m.id + '">' + (cur() && !cur().gen ? 'いまのものと比べる' : '並べて比べる') + '</button>' + (m.dual ? '<button type="button" class="kx-b" data-lab="' + m.id + '">深さを試す</button>' : '') + shops(m) + '</div></li>';
  }
  var P = null, fig = 0;
  function desk() {
    var r = P.main[fig] || P.main[0], m = r ? r.m : cur(), box = $('kxFig'); if (!m) { box.innerHTML = ''; $('kxFigT').innerHTML = ''; return; }
    var D = S.desk * 10, R = room(m), x0 = m.width + GAP, w = D - x0, half = S.turn * 5, q = cur(), H = 330, KD = m.depth || 140, ky = 96, my = ky + KD / 2, cx = x0 + w / 2, h = '', i;
    for (i = 100; i < D; i += 100) h += '<path class="gr" d="M' + i + ' 0V' + H + '"/>' + (D <= 1000 || !(i % 200) ? '<text class="gt" x="' + i + '" y="' + (H - 8) + '">' + i / 10 + '</text>' : '');
    if (w > 0) {
      h += '<rect class="mp" x="' + x0 + '" y="22" width="' + w + '" height="' + (H - 52) + '" rx="8"/>';
      var ok = R.x >= 2, a = Math.min(half, R.mm / 2), y2 = my - 62;
      h += '<g class="sw' + (ok ? '' : ' no') + '"><path d="M' + (cx - a) + ' ' + y2 + 'H' + (cx + a) + 'M' + (cx - a) + ' ' + (y2 - 12) + 'v24M' + (cx + a) + ' ' + (y2 - 12) + 'v24M' + cx + ' ' + (y2 - 9) + 'v18"/></g>';
      if (R.mm > 60) h += '<g transform="translate(' + (cx - 31) + ' ' + (my - 34) + ')"><path class="ms" d="M31 0C52 0 62 14 62 40V84C62 110 50 122 31 122S0 110 0 84V40C0 14 10 0 31 0Z"/><path class="ml" d="M31 0V42M31 14v14"/></g>';
    }
    h += '<g transform="translate(0 ' + ky + ')">' + B.draw(m, { pref: S.lay }) + '</g>';
    if (q && q.id !== m.id) h += '<rect class="cu" x="0" y="' + (ky + KD - (q.depth || 140)) + '" width="' + q.width + '" height="' + (q.depth || 140) + '" rx="6"/>';
    box.innerHTML = '<svg viewBox="-6 0 ' + (D + 12) + ' ' + H + '" role="img" aria-label="幅 ' + S.desk + 'cm の机に ' + esc(m.name) + ' とマウスを置いた図">' + h + '</svg>';
    $('kxFigT').innerHTML = '<b>' + esc(full(m)) + '</b><span>マウスを動かせるのは約 <em>' + nf(R.mm / 10) + 'cm</em>。180° の振り向き(' + nf(S.turn / 2) + 'cm)の <em>' + nf(R.x) + '回ぶん</em>。' + xT(R.x) + (q && q.id !== m.id ? '。青い点線が、いまのキーボード' : '') + '</span>';
  }
  function diagnose() {
    P = pick(); fig = 0;
    $('kxTgt').innerHTML = '机の使える幅 <b>' + nf(S.desk) + '</b>cm、振り向き <b>' + nf(S.turn) + '</b>cm/360°';
    $('kxQ').innerHTML = P.main.map(function (r, i) { return '<button type="button" data-fig="' + i + '" aria-pressed="' + (!i) + '"><span>' + (i + 1) + '</span><b>' + esc(r.m.name) + '</b><small>' + esc(r.m.brand) + '<br>' + SIZE[r.m.size] + '</small></button>'; }).join('') || '<p>条件に合うキーボードがありません。ほしいキーか価格の条件を1つゆるめてください。</p>';
    $('kxN').textContent = P.n ? '条件に合う ' + P.n + '機種から' : '';
    $('kxMain').innerHTML = P.main.length ? P.main.map(function (r, i) { return rank(r, '候補 ' + (i + 1)); }).join('') : '<li class="kx-none">条件に合うキーボードがありません。上の条件を1つゆるめてください。</li>';
    $('kxAlt').innerHTML = P.alt.map(function (a) { var m = a.r.m; return '<li><button type="button" data-open="' + m.id + '"><i>' + a.k + '</i>' + thumb(m) + '<b>' + esc(full(m)) + '</b><small>' + [SIZE[m.size], '幅' + nf(m.width, 0) + 'mm', m.rt && !m.rt_part ? 'ラピトリ' : '', has(m, 'jis') ? '日本語配列あり' : '英語配列だけ', yen(m) ? nf(yen(m), 0) + '円' : ''].filter(Boolean).join('・') + '</small></button></li>'; }).join('');
    $('kxAltW').hidden = !P.alt.length; desk(); mark();
  }

  /* ---------- 深さの実験台 ---------- */
  var L = { sc: 'stop', sp: 1, act: .5, rt: .1, m: '', play: null, live: null }, SP = { slow: .6, mid: 1, fast: 1.6 };
  function lims() { var m = BY[L.m]; return { a0: m && m.act_min ? Math.max(.05, m.act_min) : .1, a1: m && m.act_max ? m.act_max : 3.8, r0: m && m.rt_min ? Math.max(.01, m.rt_min) : m ? .1 : .01, T: m && m.travel ? m.travel : m && m.act_max ? Math.max(m.act_max, m.act_max > 3.6 ? 4 : 3.5) : 4, rt: !m || m.rt === true }; }
  function lanes(Tm) { return [{ n: 'ふつうのメカニカル', s: '2.0mm で固定', o: { act: 2, hys: .2 }, T: 4, c: '#9A9CA6' }, { n: '作動点だけ浅くした', s: nf(L.act, 2) + 'mm で固定', o: { act: L.act }, c: '#5AA2FF' }, { n: 'ラピッドトリガー', s: '作動 ' + nf(L.act, 2) + '・戻り ' + nf(L.rt, 2) + 'mm', o: { act: L.act, rt: L.rt }, c: '#FF5A1F' }]; }
  var LAB = null;
  function lab() {
    var q = lims(), nar = innerWidth < 640; L.act = clamp(L.act, q.a0, q.a1); L.rt = clamp(L.rt, q.r0, 2);
    var Tm = q.T, sc = L.live ? { f: L.live.f, end: L.live.end, mark: [] } : T.scene(L.sc, Tm, L.sp), ln = lanes(Tm), W = nar ? 430 : 720, x0 = nar ? 46 : 44, x1 = W - 10, yT = 16, k = nar ? 40 : 44, yB = yT + Tm * k, X = function (t) { return x0 + (x1 - x0) * t / sc.end; }, Y = function (d) { return yT + d * k; }, h = '', i, t, p = '';
    for (i = 0; i <= Tm + .01; i += 1) h += '<path class="g" d="M' + x0 + ' ' + Y(i) + 'H' + x1 + '"/><text class="gt" x="' + (x0 - 7) + '" y="' + (Y(i) + 4) + '" text-anchor="end">' + i + (i ? '' : 'mm') + '</text>';
    for (t = 0; t <= sc.end; t += Math.max(1, sc.end / 260)) p += (p ? 'L' : 'M') + X(t).toFixed(1) + ' ' + Y(sc.f(t)).toFixed(1);
    h += (Tm > 3.8 ? '<path class="ln" d="M' + x0 + ' ' + Y(2) + 'H' + x1 + '" stroke="' + ln[0].c + '"/>' : '') + '<path class="ln" d="M' + x0 + ' ' + Y(L.act) + 'H' + x1 + '" stroke="#FFB089"/>';
    h += '<path class="cv" d="' + p + '"/>';
    sc.mark.forEach(function (m) { h += '<path class="mk" d="M' + X(m[0]) + ' ' + yT + 'V' + (yB + 132) + '"/><text class="mt" x="' + (X(m[0]) - 8) + '" y="' + Y(Tm * .72) + '" text-anchor="end">' + m[1] + '</text>'; });
    var fA = function (t) { return sc.f(t) * 4 / Tm; }, R = ln.map(function (l, j) {
      var s = T.sim(l.T ? fA : sc.f, sc.end, l.o), y = yB + 26 + j * 36; h += '<rect class="tr" x="' + x0 + '" y="' + y + '" width="' + (x1 - x0) + '" height="22" rx="4"/>' + s.map(function (v) { return '<rect x="' + X(v[0]) + '" y="' + y + '" width="' + Math.max(2, X(v[1]) - X(v[0])) + '" height="22" rx="4" fill="' + l.c + '"/>'; }).join('') + '<text class="ltx" x="' + (x0 - 7) + '" y="' + (y + 15) + '" text-anchor="end">' + 'ABC'[j] + '</text>'; return s;
    });
    h += '<path class="ph" id="kxPh" d="M0 0V0"/>';
    $('kxChart').innerHTML = '<svg viewBox="0 0 ' + W + ' ' + (yB + 138) + '" role="img" aria-label="キーの深さと、3つの方式がオンになっている時間">' + h + '</svg>';
    LAB = { sc: sc, R: R, X: X, y: yB + 134, T: Tm, ln: ln };
    $('kxLanes').innerHTML = ln.map(function (l, j) { return '<li><i style="background:' + l.c + '">' + 'ABC'[j] + '</i><b>' + l.n + '</b><small>' + l.s + '</small><em>' + out(R[j], sc) + '</em></li>'; }).join('');
    say(R, sc); key(L.live ? sc.f(sc.end) : 0); $('lAct').min = q.a0; $('lAct').max = q.a1; $('lAct').value = L.act; $('lRt').min = q.r0; $('lRt').value = L.rt; $('lActT').textContent = nf(L.act, 2); $('lRtT').textContent = nf(L.rt, 2); $('lRt').disabled = !q.rt; effect();
  }
  function rel(R, sc) { var m = sc.mark[0]; return m && R.length ? R[R.length - 1][1] - m[0] : null; }
  function out(R, sc) { if (L.live) return R.length + '回'; if (L.sc === 'stop') { var v = rel(R, sc); return v == null ? '—' : nf(v, 0) + '<small>ms で切れる</small>'; } if (L.sc === 'tap') return R.length + '<small>/ 5回 とどいた</small>'; return R.length > 1 ? (R.length - 1) + '<small>回の誤入力</small>' : '0<small>回の誤入力</small>'; }
  function say(R, sc) {
    var t = '';
    if (L.live) t = '押した深さに合わせて、3つの方式がそれぞれ何回オンになったかを数えています。';
    else if (L.sc === 'stop') { var a = rel(R[0], sc), b = rel(R[1], sc), c = rel(R[2], sc), d = a - c; t = '指を上げ始めてから入力が切れるまでの差は、A と C で <b>' + nf(d, 0) + 'ms</b>。240Hz の画面で約 <b>' + nf(d / (1000 / 240), 0) + 'コマ</b>ぶん、早く止まれます。' + (b > a + 1 ? 'B のように作動点を浅くするだけだと、離したあとに長く残り、A より <b>' + nf(b - a, 0) + 'ms 遅く</b>切れます。' : ''); }
    else if (L.sc === 'tap') t = '指を上げきらずに細かく5回押した場面です。A は ' + R[0].length + '回、B は ' + R[1].length + '回、C は ' + R[2].length + '回とどきました。ラピッドトリガーは、少し戻して押し直すだけで次の入力になります。';
    else t = 'キーに指を置いて、少しふるえている場面です。' + (R[2].length > 1 ? 'C は <b>' + (R[2].length - 1) + '回</b>、押すつもりのない入力が出ました。作動点を深くすると消えます。' : 'いまの設定では、置いているだけで入ることはありません。作動点を 0.2mm あたりまで浅くすると、誤入力が出始めます。');
    $('kxSay').innerHTML = t;
  }
  /* 数字の効きめ: 同じ「離す」場面で、設定を1つずつ変えたときの差 */
  function effect() {
    var s = T.scene('stop', 4, L.sp), m0 = s.mark[0][0], off = function (o) { var r = T.sim(s.f, s.end, o); return r[r.length - 1][1] - m0; }, on = function (a) { return T.sim(s.f, s.end, { act: a })[0][0]; };
    var base = off({ act: 2, hys: .2 }), e = [['ラピッドトリガー(0.1mm)を使う', base - off({ act: .5, rt: .1 }), '切れるまでの時間'], ['作動点を 2.0 → 0.5mm にする', on(2) - on(.5), '入るまでの時間'], ['ラピトリの感度を 0.1 → 0.01mm にする', off({ act: .5, rt: .1 }) - off({ act: .5, rt: .01 }), '切れるまでの時間'], ['ポーリングを 1000 → 8000Hz にする', .4375, '待ち時間の平均'] ], mx = e[0][1];
    $('kxEff').innerHTML = e.map(function (x) { return '<li><b>' + x[0] + '</b><span class="br"><i style="width:' + Math.max(.8, x[1] / mx * 100) + '%"></i></span><em>' + nf(x[1], x[1] < 1 ? 2 : 0) + '<small>ms</small></em><small>' + x[2] + '</small></li>'; }).join('');
  }
  /* 磁気スイッチの断面図。d = 深さ(mm)。縦は 1mm = 24 */
  function key(d) {
    var Tm = LAB ? LAB.T : 4, k = 24, y = d * k, h = '', bt = 84 + Tm * k, i, sp = '', s0 = 100 + y, s1 = bt + 26, act = L.act * k;
    for (i = 0; i <= 8; i++) sp += (i ? 'L' : 'M') + (i % 2 ? 134 : 86) + ' ' + (s0 + (s1 - s0) * i / 8).toFixed(1);
    h += '<path class="hs" d="M58 92H80V' + (bt + 30) + 'H140V92H162L172 ' + (bt + 30) + 'V' + (bt + 40) + 'H48V' + (bt + 30) + 'Z"/><path class="spr" d="' + sp + '"/>';
    h += '<g transform="translate(0 ' + y.toFixed(1) + ')"><path class="sm" d="M96 60h28v52H96z"/><rect class="mg" x="99" y="100" width="22" height="12" rx="2"/><path class="cp" d="M30 18q3-10 14-10h132q11 0 14 10l14 46q2 8-7 8H23q-9 0-7-8z"/><path class="ct" d="M50 6h120q8 0 10 7l7 26q1 7-6 7H39q-7 0-6-7l7-26q2-7 10-7z"/><text x="110" y="33">D</text></g>';
    h += '<path class="bs" d="M10 ' + (bt + 40) + 'H210v10H10z"/><rect class="sn" x="98" y="' + (bt + 42) + '" width="24" height="7" rx="2"/><text class="lb" x="110" y="' + (bt + 66) + '">センサーが磁石との距離を読む</text>';
    h += '<g class="rl"><path d="M228 8V' + (8 + Tm * k) + '"/>' + [0, 1, 2, 3, 4].filter(function (v) { return v <= Tm + .01; }).map(function (v) { return '<path d="M228 ' + (8 + v * k) + 'h7"/><text x="240" y="' + (12.5 + v * k) + '">' + v + '</text>'; }).join('') + '<path class="ac" d="M205 ' + (8 + act) + 'h30"/><path class="nw" d="M216 ' + (8 + y).toFixed(1) + 'l-12-6v12z"/></g>';
    $('kxKey').innerHTML = '<svg viewBox="4 0 256 252" aria-hidden="true">' + h + '</svg>';
  }
  function lamps(t) { document.querySelectorAll('#kxLanes li').forEach(function (li, j) { li.classList.toggle('on', t != null && LAB.R[j].some(function (v) { return t >= v[0] && t < v[1]; })); }); }
  function stop() { if (L.play) cancelAnimationFrame(L.play); L.play = null; $('kxPlay').textContent = 'ゆっくり再生'; if ($('kxPh')) $('kxPh').setAttribute('d', 'M0 0V0'); lamps(null); key(0); }
  function play() {
    if (L.play) { stop(); return; } if (L.live) setLab(L.m); var t0 = performance.now(), sl = L.sc === 'stop' ? 14 : 9; $('kxPlay').textContent = '止める';
    (function f(n) { var t = (n - t0) / sl; if (t > LAB.sc.end) { stop(); return; } key(LAB.sc.f(t)); $('kxPh').setAttribute('d', 'M' + LAB.X(t) + ' 8V' + LAB.y); lamps(t); L.play = requestAnimationFrame(f); })(t0);
  }
  /* 自分で押す: 断面図を上下にドラッグ */
  function bindKey() {
    var el = $('kxKey'), y0 = 0, pts = null, t0 = 0, fr = 0, d0 = 0, now = 0;
    function dep(e) { var r = el.getBoundingClientRect(); return clamp((e.clientY - y0) / (r.height / 252) / 24, 0, LAB.T); }
    function tick() { if (!pts) return; var t = performance.now() - t0; pts.push([t, now]); if (t > 6000) { end(); return; } key(now); live(); fr = requestAnimationFrame(tick); }
    function live() { var q = pts, last = q[q.length - 1][0], c = T.sim, f = function (t) { for (var i = q.length - 1; i > 0; i--) if (q[i][0] <= t) return q[i][1]; return 0; }; LAB.R = LAB.ln.map(function (l) { return c(l.T ? function (t) { return f(t) * 4 / LAB.T; } : f, last, l.o); }); lamps(last - .01); }
    function end() { if (!pts) return; cancelAnimationFrame(fr); var q = pts.slice(), e = Math.max(300, q[q.length - 1][0] + 60); q.push([e - 40, 0]); pts = null; if (q.length > 6) { L.live = { f: function (t) { return T.at(q, t); }, end: e }; document.querySelectorAll('#kxSc button').forEach(function (b) { b.setAttribute('aria-pressed', 'false'); }); lab(); key(0); lamps(null); } else key(0); }
    el.addEventListener('pointerdown', function (e) { if (L.play) stop(); L.live = null; e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (x) {} y0 = e.clientY; now = 0; t0 = performance.now(); pts = [[0, 0]]; tick(); });
    el.addEventListener('pointermove', function (e) { if (pts) now = dep(e); }); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }

  /* ---------- 並べて比べる ---------- */
  var C = ['', '', ''], view = 'stack', al = 'left', demo = false;
  function sel() { return C.map(function (id, i) { return BY[id] ? { m: BY[id], i: i } : null; }).filter(Boolean); }
  function ruler(x0, x1, y0, y1) { var g = '', v; for (v = Math.ceil(x0 / 50) * 50; v <= x1; v += 50) g += '<path d="M' + v + ' ' + y0 + 'V' + y1 + '"' + (v % 100 ? '' : ' class="g5"') + '/>' + (v % 100 ? '' : '<text x="' + v + '" y="' + (y1 + 13) + '"' + (v - x0 < 16 ? ' style="text-anchor:start"' : '') + '>' + v / 10 + 'cm</text>'); return '<g class="kx-gr">' + g + '</g>'; }
  function draw() {
    var s = sel(), box = $('kxView'), h = '', y = 0; $('kxAl').hidden = view !== 'over' || s.length < 2;
    $('kxCap').textContent = view === 'depth' ? '縦の長さがキーの深さ。オレンジは作動点を置ける範囲、黒い線は変えられない作動点です' : view === 'over' ? (al === 'wasd' ? 'W キーの場所をそろえています。左手の位置を変えずに買い替えたときの、右端の違いが見えます' : '左の手前の角をそろえています') : '同じ縮尺で並べています。右の余白が、そのままマウスの場所になります';
    if (!s.length) { box.innerHTML = '<p class="kx-none">比べたいキーボードを選んでください。</p>'; return; }
    var mx = Math.max.apply(null, s.map(function (q) { return q.m.width; }));
    if (view === 'stack') {
      var W = Math.max(460, mx + 60); s.forEach(function (q) { var D = q.m.depth || 140; h += '<g transform="translate(0 ' + y + ')">' + B.draw(q.m, { pref: S.lay, body: COL[q.i], accent: q.i === 1 ? '#17181C' : '#FF5A1F' }) + '<path class="kx-dm" d="M' + (q.m.width + 4) + ' ' + D / 2 + 'H' + (W - 2) + '"/><text class="kx-dt" x="' + (W - 4) + '" y="' + (D / 2 - 6) + '" text-anchor="end">' + nf(q.m.width, 0) + 'mm</text></g>'; y += D + 14; });
      box.innerHTML = '<svg viewBox="-4 -4 ' + (W + 8) + ' ' + (y + 14) + '" class="kx-ov">' + ruler(0, W, -4, y - 8) + h + '</svg>';
    } else if (view === 'over') {
      var g = s.map(function (q) { return B.geo(q.m, S.lay); }), off = g.map(function (q) { return al === 'wasd' ? g[0].wx - q.wx : 0; }), mn = Math.min.apply(null, off), R = Math.max.apply(null, g.map(function (q, i) { return q.W + off[i]; })), Dm = Math.max.apply(null, g.map(function (q) { return q.D; }));
      s.forEach(function (q, i) { h += '<g transform="translate(' + off[i] + ' ' + (Dm - g[i].D) + ')">' + (i ? '<rect width="' + g[i].W + '" height="' + g[i].D + '" rx="6" fill="none" stroke="' + COL[q.i] + '" stroke-width="2.4"' + (i === 2 ? ' stroke-dasharray="9 5"' : '') + '/>' : B.draw(q.m, { pref: S.lay, body: '#EFECE4', key: '#fff', stroke: COL[q.i], sw: 2.4 })) + '</g>'; });
      box.innerHTML = '<svg viewBox="' + (mn - 5) + ' -5 ' + (R - mn + 10) + ' ' + (Dm + 24) + '" class="kx-ov">' + ruler(mn, R, -3, Dm + 3) + h + '</svg>';
    } else {
      var k = 62, w = 170; s.forEach(function (q, j) { var m = q.m, tr = m.travel, x = 60 + j * w, bx = x + 34, bt = tr || Math.max(m.act_max || 0, 3.5); h += '<rect x="' + bx + '" y="20" width="56" height="' + bt * k + '" rx="6" class="dv"' + (tr ? '' : ' stroke-dasharray="5 4"') + '/>' + (m.dual ? '<rect x="' + bx + '" y="' + (20 + m.act_min * k) + '" width="56" height="' + (m.act_max - m.act_min) * k + '" fill="#FF5A1F"/>' : m.act_min != null ? '<rect x="' + (bx - 5) + '" y="' + (18 + m.act_min * k) + '" width="66" height="5" fill="#17181C"/>' : '') + '<text class="dn" x="' + (bx + 28) + '" y="' + (20 + bt * k + 20) + '">' + (tr ? '深さ ' + nf(tr) + 'mm' : '深さは記載なし') + '</text><text class="ds" x="' + (bx + 28) + '" y="' + (20 + bt * k + 38) + '">' + (m.dual ? '作動点 ' + actT(m) : m.act_min != null ? '作動点 ' + nf(m.act_min) + 'mm' : '作動点は記載なし') + '</text><circle cx="' + (bx + 28) + '" cy="8" r="5" fill="' + COL[q.i] + '"/>'; });
      var ax = ''; [0, 1, 2, 3, 4].forEach(function (v) { ax += '<path d="M36 ' + (20 + v * k) + 'H' + (50 + s.length * w) + '"/><text x="30" y="' + (24 + v * k) + '" text-anchor="end">' + v + 'mm</text>'; });
      box.innerHTML = '<svg viewBox="0 -2 ' + (60 + s.length * w) + ' 318" class="kx-ov dep"><g class="kx-gr">' + ax + '</g>' + h + '</svg>';
    }
  }
  function diffs() {
    var s = sel(), a = s[0];
    $('kxLg').innerHTML = s.map(function (q) {
      var m = q.m, t = [], b = a.m;
      if (q !== a) {
        var d = b.width - m.width; t.push(Math.abs(d) < 5 ? '横幅はほぼ同じ' : '横幅が <b>' + nf(Math.abs(d), 0) + 'mm</b> ' + (d > 0 ? '短く、そのぶんマウスを広く振れる' : '長い'));
        if (m.height && b.height && Math.abs(m.height - b.height) >= 5) t.push('高さが <b>' + nf(Math.abs(m.height - b.height), 0) + 'mm</b> ' + (m.height < b.height ? '低い' : '高い'));
        if (m.weight && b.weight && Math.abs(m.weight - b.weight) >= 80) t.push('<b>' + nf(Math.abs(m.weight - b.weight), 0) + 'g</b> ' + (m.weight < b.weight ? '軽い' : '重い'));
        if (!!(m.rt && !m.rt_part) !== !!(b.rt && !b.rt_part)) t.push(m.rt && !m.rt_part ? 'ラピッドトリガーがある' : 'ラピッドトリガーがない');
        if (yen(m) && yen(b) && yen(m) !== yen(b)) t.push('<b>' + nf(Math.abs(yen(m) - yen(b)), 0) + '円</b> ' + (yen(m) < yen(b) ? '安い' : '高い') + (fresh(m) && fresh(b) ? '' : '(発売時の価格を含む)'));
      }
      return '<li><i style="background:' + COL[q.i] + '"></i><b>' + esc(full(m)) + '</b><small>' + SIZE[m.size] + '・' + SW[m.sw] + '</small>' + (t.length ? '<p>1台目とくらべて、' + t.join('。') + '。</p>' : '') + '</li>';
    }).join('') + (s.length === 1 ? '<li class="hint">もう1台選ぶと、差を書き出します。</li>' : '');
  }
  var ROWS = [
    ['大きさ', function (m) { return SIZE[m.size] + '<small>' + [m.keys_jis ? '日本語 ' + m.keys_jis + 'キー' : '', m.keys_ansi ? '英語 ' + m.keys_ansi + 'キー' : ''].filter(Boolean).join('・') + '</small>'; }, 'size', 0], ['横幅', function (m) { return nf(m.width) + ' mm'; }, 'width', -1], ['奥行き', function (m) { return m.depth ? nf(m.depth) + ' mm' : '—'; }, 'depth', 0],
    ['高さ', function (m) { return m.height ? nf(m.height) + ' mm' : '—'; }, 'height', 0], ['重さ', function (m) { return m.weight ? nf(m.weight, 0) + ' g' + (m.weight_ja ? '<small>' + esc(m.weight_ja) + '</small>' : '') : '—'; }, 'weight', 0],
    ['配列', function (m) { return layT(m) || '—'; }], ['スイッチ', function (m) { return SW[m.sw] + '<small>' + esc(m.switch || '') + '</small>'; }, 'sw', 0], ['ラピトリ', function (m) { return rtT(m) + (m.rt_ja ? '<small>' + esc(m.rt_ja) + '</small>' : ''); }, 'rt_min', 0], ['作動点', actT, 'act_min', 0], ['キーの深さ', function (m) { return m.travel ? nf(m.travel) + ' mm' : '—'; }, 'travel', 0],
    ['押す重さ', function (m) { return m.force ? nf(m.force, 0) + ' g' + (m.force_end ? '<small>底まで ' + nf(m.force_end, 0) + ' g</small>' : '') : '—'; }, 'force', 0], ['同時押しの処理', function (m) { return m.socd ? esc(m.socd) + '<small>CS2 の公式サーバーではオフに</small>' : m.socd === false ? 'なし' : '—'; }],
    ['ポーリング', function (m) { return (m.polling_max ? nf(m.polling_max, 0) + ' Hz' : '—') + (m.polling_note ? '<small>' + esc(m.polling_note) + '</small>' : ''); }, 'polling_max', 1], ['接続', function (m) { return (m.connection || []).map(function (x) { return CONN[x]; }).join('・') || '—'; }],
    ['電池', function (m) { return m.battery_h ? nf(m.battery_h, 0) + ' 時間' + (m.battery_note ? '<small>' + esc(m.battery_note) + '</small>' : '') : m.wl ? '—' : '不要(有線)'; }], ['スイッチ交換', function (m) { return m.hotswap ? 'できる' + (m.hotswap_ja ? '<small>' + esc(m.hotswap_ja) + '</small>' : '') : m.hotswap === false ? 'できない' : '—'; }], ['設定', function (m) { return esc(m.software || '—'); }],
    ['発売', function (m) { return m.release ? m.release + '年' : '—'; }], ['価格', function (m) { return price(m) || '—'; }], ['販売', function (m) { return (m.status === 'ended' ? '<b class="kx-end">生産・販売終了</b>' : m.status === 'unknown' ? '未確認' : m.jp === 'import' ? '海外で販売' : m.jp ? '国内で販売' : '国内は未確認') + '<small>' + esc(m.status_ja || '') + '</small>'; }],
    ['くわしく', function (m) { return '<button type="button" class="kx-l" data-open="' + m.id + '">仕様と出典</button>'; }], ['お店で見る <span class="prtag">PR</span>', function (m) { return shops(m) || '—'; }]
  ];
  function table() {
    var s = sel(); if (!s.length) { $('kxTable').innerHTML = ''; return; } var only = $('kxOnly').checked && s.length > 1;
    $('kxTable').innerHTML = '<table class="kx-cmp n' + s.length + '"><thead><tr><th></th>' + s.map(function (q) { return '<th scope="col"><i style="background:' + COL[q.i] + '"></i><small>' + esc(q.m.brand) + '</small><b>' + esc(q.m.name) + '</b></th>'; }).join('') + '</tr></thead><tbody>' + ROWS.map(function (r) {
      var v = r[2] ? s.map(function (q) { return q.m[r[2]]; }) : [], k = v.filter(function (x) { return x != null; }), df = k.length > 1 && k.some(function (x) { return x !== k[0]; }), best = r[3] && df ? Math[r[3] < 0 ? 'min' : 'max'].apply(null, k) : null;
      if (only && r[2] && k.length === v.length && !df) return ''; return '<tr' + (df ? ' class="df"' : '') + '><th scope="row">' + r[0] + '</th>' + s.map(function (q) { return '<td' + (best != null && q.m[r[2]] === best ? ' class="best"' : '') + '>' + r[1](q.m) + '</td>'; }).join('') + '</tr>';
    }).join('') + '</tbody></table>';
  }
  function compare(url) {
    C.forEach(function (id, i) { $('k' + i).value = id; }); draw(); diffs(); table();
    if (url) { var q = new URLSearchParams(); C.forEach(function (id) { if (id) q.append('m', id); }); try { history.replaceState(null, '', location.pathname + (String(q) ? '?' + q : '') + location.hash); } catch (e) {} }
  }
  function add(id) {
    if (demo) { C = [BY[S.cur] && S.cur !== id ? S.cur : '', '', '']; demo = false; } if (C.indexOf(id) < 0) { var k = C.indexOf(''); if (k < 0) { C.splice(1, 1); C.push(''); k = 2; } C[k] = id; } compare(true); go('compareTop');
  }

  /* ---------- 大きさと配列 ---------- */
  var LV = { size: '75', jis: true }, INFO = {
    '60': ['文字と数字だけ。横幅 29〜31cm', 'F1〜F12、矢印、Delete、Home などがすべて Fn との組み合わせ', '机がせまい、ローセンシで大きく振る、文章はほとんど打たない'], '65': ['矢印キーを残した小型。横幅 31〜33cm', 'F1〜F12 がない。右 Shift が短い機種が多い', 'マウスの場所を広く取りつつ、矢印キーは使いたい'],
    '75': ['F1〜F12 と矢印をつめて残した形。横幅 32〜34cm', 'テンキーだけがない。キーのすきまが少なく、手探りでは押しまちがえやすい', 'ゲームとふだん使いを1台でまかなう'], tkl: ['すきまも含めて標準の並び。横幅 35〜37cm', 'テンキーだけがない', '標準の並びに慣れていて、手探りでも F キーや矢印を押したい'], full: ['数字を打つテンキーつき。横幅 43〜46cm(つめた 96% は 37〜40cm)', 'ない(96% は一部の並びが変わる)', '仕事や表計算で数字をよく打つ。机が広い']
  };
  function layout() {
    var wide = LV.size === 'full', d = B.labeled(LV.size, LV.jis, wide), b = ROOM[LV.size];
    $('kxLay').innerHTML = '<svg viewBox="0 0 ' + d.w + ' ' + d.h + '" class="' + (LV.jis ? 'jis' : 'ansi') + '" role="img" aria-label="' + SIZE[LV.size] + 'の' + (LV.jis ? '日本語' : '英語') + '配列の図">' + d.s + '</svg>'; $('kxLay').dataset.size = LV.size; $('kxJpK').hidden = !LV.jis;
    var i = INFO[LV.size]; $('kxLayT').innerHTML = '<div><dt>どんな形</dt><dd>' + i[0] + '。図は' + (LV.jis ? '日本語' : '英語') + '配列の ' + d.n + 'キー</dd></div><div><dt>単独では押せないキー</dt><dd>' + i[1] + '</dd></div><div><dt>向いている人</dt><dd>' + i[2] + '</dd></div><div><dt>このサイトの一覧</dt><dd>日本で買える ' + b.n + '機種のうち、日本語配列があるのは <b>' + b.j + '機種</b> <button type="button" class="kx-l" data-size="' + LV.size + '">一覧で見る</button></dd></div>';
  }
  var ROOM = {}; ['60', '65', '75', 'tkl', 'full'].forEach(function (z) { var l = M.filter(function (m) { return m.size === z && buy(m); }); ROOM[z] = { n: l.length, j: l.filter(function (m) { return has(m, 'jis'); }).length }; });

  /* ---------- 地図 ---------- */
  function map() {
    var nar = innerWidth < 700, W = nar ? 520 : 1080, H = nar ? 520 : 500, l = M.filter(function (m) { return buy(m) && yen(m) && m.size !== 'pad'; }), x0 = 285, x1 = 480, y1 = 66000, L0 = 58, R0 = W - 16, T0 = 18, B0 = H - 40, X = function (v) { return L0 + (R0 - L0) * (v - x0) / (x1 - x0); }, Y = function (v) { return B0 - (B0 - T0) * v / y1; }, h = '', v;
    for (v = 10000; v <= 60000; v += 10000) h += '<path class="g" d="M' + L0 + ' ' + Y(v) + 'H' + R0 + '"/><text class="t" x="' + (L0 - 8) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + v / 10000 + '万円</text>';
    for (v = 300; v <= 480; v += nar ? 40 : 20) h += '<path class="g" d="M' + X(v) + ' ' + T0 + 'V' + B0 + '"/><text class="t" x="' + X(v) + '" y="' + (B0 + 20) + '" text-anchor="middle">' + v / 10 + 'cm</text>';
    [['60〜65%', 308], ['75%', 331], ['テンキーレス', 361], ['96%', 387], ['テンキーつき', 444]].forEach(function (z) { h += '<text class="z" x="' + X(z[1]) + '" y="' + (T0 + 4) + '" text-anchor="middle">' + z[0] + '</text>'; });
    h += l.slice().sort(function (a, b) { return !!a.rt - !!b.rt; }).map(function (m) { return '<circle data-open="' + m.id + '" cx="' + X(m.width).toFixed(1) + '" cy="' + Y(yen(m)).toFixed(1) + '" r="' + (nar ? 7 : 6) + '" class="' + (m.rt && !m.rt_part ? 'rt' : 'no') + (fresh(m) ? '' : ' old') + '"><title>' + esc(full(m)) + ' ' + nf(m.width, 0) + 'mm ' + nf(yen(m), 0) + '円</title></circle>'; }).join('') + '<g id="mapMk"></g>';
    $('mapV').innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="横幅と価格の散布図">' + h + '</svg><p class="kx-tip" id="mapTip" hidden></p>'; $('mapV')._ = { X: X, Y: Y }; $('mapO').textContent = '日本で扱いがあり、円の価格を確かめられた ' + l.length + '機種。ふちだけの点は、価格が発売時などのものです。'; mark();
  }
  function mark() {
    var g = $('mapMk'), k = $('mapV')._; if (!g || !P) return; var at = []; g.innerHTML = P.main.map(function (r, i) { if (!yen(r.m)) return ''; var x = k.X(r.m.width), y = k.Y(yen(r.m)), n = 0; while (n++ < 4 && at.some(function (q) { return Math.abs(q[0] - x) < 25 && Math.abs(q[1] - y) < 25; })) y -= 26; at.push([x, y]); return '<g transform="translate(' + x + ' ' + y + ')"><circle r="12" class="mk" data-open="' + r.m.id + '"/><text y="4.5" text-anchor="middle">' + (i + 1) + '</text></g>'; }).join('');
  }
  function tip(e) { var c = e.target.closest('circle'), t = $('mapTip'); if (!t) return; if (!c) { t.hidden = true; return; } var m = BY[c.dataset.open], r = $('mapV').getBoundingClientRect(); t.hidden = false; t.innerHTML = '<b>' + esc(full(m)) + '</b>' + nf(m.width, 0) + 'mm・' + nf(yen(m), 0) + '円' + (fresh(m) ? '' : '(発売時など)'); var x = e.clientX - r.left; t.style.left = clamp(x - 90, 0, r.width - 200) + 'px'; t.style.top = (e.clientY - r.top + 16) + 'px'; }

  /* ---------- 一覧 ---------- */
  var F = { q: '', brand: '', size: '', sw: '', lay: '', buy: '1', set: '', sort: 'pop' }, SHOW = 12;
  var SETS = { rt: function (m) { return m.rt && !m.rt_part; }, pro: function (m) { return m.pro; }, cheap: function (m) { return yen(m) && yen(m) <= 10000; }, wl: function (m) { return m.wl; }, slim: function (m) { return m.height && m.height <= 30; }, hz: function (m) { return m.polling_max >= 8000; }, neo: function (m) { return m.release === 2026; }, hot: function (m) { return m.hotswap; } };
  function norm(s) { return String(s).toLowerCase().normalize('NFKC').replace(/[\s\-_・]/g, '').replace(/[ぁ-ん]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) + 96); }); }
  var KANA = { Razer: 'レイザー', 'Logicool G': 'logitech ロジクール ロジテック', SteelSeries: 'スティールシリーズ', Corsair: 'コルセア', 'ASUS ROG': 'エイスース', HyperX: 'ハイパーエックス', Wooting: 'ウーティング', Pulsar: 'パルサー', DrunkDeer: 'ドランクディア', ELECOM: 'エレコム', REALFORCE: 'リアルフォース 東プレ', ZENAIM: 'ゼンエイム 東海理化', Sony: 'ソニー インゾーン', PFU: 'hhkb ハッピーハッキング', FILCO: 'フィルコ マジェスタッチ', Keychron: 'キークロン', MelGeek: 'メルギーク', MonsGeek: 'モンスギーク', Akko: 'アッコ', NuPhy: 'ニューフィー', Glorious: 'グロリアス', Ducky: 'ダッキー', GravaStar: 'グラバスター' }, KN = [[/huntsman/i, 'ハンツマン'], [/blackwidow/i, 'ブラックウィドウ'], [/apex/i, 'エイペックス'], [/falchion/i, 'ファルシオン'], [/azoth/i, 'アゾス'], [/tartarus/i, 'タルタロス'], [/rapid/i, 'ラピッド']];
  M.forEach(function (m) { m.key = norm(full(m) + (m.q || '') + (KANA[m.brand] || '') + KN.filter(function (k) { return k[0].test(m.name); }).map(function (k) { return k[1]; }).join('') + (m.switch || '') + SIZE[m.size]); });
  function hit(m) { return (!F.q || F.q.split(/\s+/).every(function (w) { return m.key.indexOf(norm(w)) >= 0; })) && (!F.brand || m.brand === F.brand) && (!F.size || m.size === F.size) && (!F.sw || (F.sw === 'analog' ? /magnetic|inductive|optical-analog/.test(m.sw) : m.sw === F.sw)) && (!F.lay || has(m, F.lay)) && (F.buy === '1' ? buy(m) : F.buy === '2' ? m.status !== 'ended' : true) && (!F.set || SETS[F.set](m)); }
  var SORT = { pop: function (a, b) { return (a.pro ? a.pro[0] : 99) - (b.pro ? b.pro[0] : 99) || !!(b.rt && !b.rt_part) - !!(a.rt && !a.rt_part) || (b.release || 0) - (a.release || 0); }, price: function (a, b) { return (yen(a) || 1e7) - (yen(b) || 1e7); }, narrow: function (a, b) { return a.width - b.width; }, low: function (a, b) { return (a.height || 99) - (b.height || 99); }, light: function (a, b) { return (a.weight || 9e3) - (b.weight || 9e3); }, neo: function (a, b) { return (b.release || 0) - (a.release || 0); } };
  function cards() {
    var l = M.filter(hit).sort(function (a, b) { return SORT[F.sort](a, b) || a.i - b.i; });
    $('kxCount').innerHTML = '<b>' + l.length + '</b> 機種' + (F.buy === '1' && F.sort === 'pop' && !F.q && !F.brand && (!F.set || F.set === 'pro') ? '<small>プロの使用が1位の Wooting 80HE+ は、国内の扱いを確認できず入っていません。<button type="button" class="kx-l" data-all="1">海外通販も含める</button></small>' : '');
    $('kxCards').innerHTML = l.slice(0, SHOW).map(function (m) { return '<article class="kx-card"><button type="button" class="kx-c-top" data-open="' + m.id + '" aria-label="' + esc(full(m)) + ' の詳しい仕様">' + thumb(m) + '</button><button type="button" class="kx-name" data-open="' + m.id + '"><small>' + esc(m.brand) + '</small><b>' + esc(m.name) + '</b></button>' + tags(m) + nums(m) + depth(m) + '<div class="kx-c-f">' + (price(m) ? '<span class="kx-p">' + price(m) + '</span>' : '') + '<div><button type="button" class="kx-b" data-cmp="' + m.id + '">並べる</button>' + shops(m) + '</div></div></article>'; }).join('') || '<p class="kx-none">条件に合うキーボードがありません。<button type="button" class="kx-b" id="fReset">条件をリセット</button></p>';
    $('kxMore').hidden = l.length <= SHOW; $('kxMore').textContent = 'あと ' + (l.length - SHOW) + ' 機種を表示';
  }
  function setF(k, v) { F[k] = v; var e = $({ brand: 'lBrand', size: 'lSize', sw: 'lSw', lay: 'lLay', buy: 'lBuy', sort: 'lSort' }[k]); if (e) e.value = v; }
  function resetF() { F.q = ''; $('lQ').value = ''; setF('brand', ''); setF('size', ''); setF('sw', ''); setF('lay', ''); setF('buy', '1'); setF('sort', 'pop'); F.set = ''; press($('lSet'), $('lSet').querySelector('button')); SHOW = 12; }

  /* ---------- 詳細 ---------- */
  var DLG;
  function src(m) { return m.basis === 'official' ? 'メーカー公式' : m.basis === 'dealer' ? '販売店の仕様欄' : '発表記事の仕様'; }
  function open(id) {
    var m = BY[id]; if (!m) return; var suc = BY[m.successor], row = function (k, v) { return v ? '<dt>' + k + '</dt><dd>' + v + '</dd>' : ''; }, sm = function (t) { return t ? '<small>' + esc(t) + '</small>' : ''; }, R = room(m);
    var fam = M.filter(function (x) { return x !== m && x.family === m.family; }).slice(0, 6), near = M.filter(function (x) { return x !== m && x.family !== m.family && x.size === m.size && buy(x) && !!x.rt === !!m.rt && has(x, 'jis') >= has(m, 'jis'); }).sort(function (a, b) { var d = function (x) { return Math.abs(x.width - m.width) * .06 + (yen(x) && yen(m) ? Math.abs(yen(x) - yen(m)) / 4000 : 2) + (x.brand === m.brand ? 1.5 : 0) - (x.pro ? 1 : 0); }; return d(a) - d(b); }).slice(0, 4), it = function (x) { return '<li><button type="button" data-open="' + x.id + '"><small>' + esc(x.brand) + '・' + SIZE[x.size] + '</small><b>' + esc(x.name) + '</b><span>幅 ' + nf(x.width, 0) + 'mm' + (yen(x) ? '・' + nf(yen(x), 0) + '円' : '') + '</span></button></li>'; };
    $('kxDlgB').innerHTML = '<div class="kx-d-h"><small>' + esc(m.brand) + '</small><h2 id="kxDlgT">' + esc(m.name) + '</h2>' + tags(m) + '</div><div class="kx-dfig">' + thumb(m, true) + '</div><p class="kx-dcap">横幅・奥行きの中に、' + (m.size === 'pad' ? '仮のキー' : '一般的な' + SIZE[m.size] + 'の並び') + 'を置いた簡単な図です。実物のキーの並びとは違うことがあります</p>' + (m.note_ja ? '<blockquote>' + esc(m.note_ja) + '</blockquote>' : '') + depth(m) +
      '<dl>' + row('大きさ', SIZE[m.size] + '、幅 ' + nf(m.width) + '×奥行き ' + nf(m.depth) + '×高さ ' + nf(m.height) + ' mm' + sm([src(m) + 'の値', m.dims_ja].filter(Boolean).join('。'))) + row('机での余り', m.size === 'pad' ? '' : '幅 ' + S.desk + 'cm の机なら、マウスを約 ' + nf(R.mm / 10) + 'cm 動かせる' + sm('180° の ' + nf(R.x) + '回ぶん。' + xT(R.x))) + row('重さ', (m.weight ? nf(m.weight, 0) + ' g' : '公式に確認できず') + sm(m.weight_ja)) + row('配列', layT(m) + sm([m.keys_jis ? '日本語 ' + m.keys_jis + 'キー' : '', m.keys_ansi ? '英語 ' + m.keys_ansi + 'キー' : ''].filter(Boolean).join('・'))) +
      row('スイッチ', SW[m.sw] + sm([m.switch, m.sw_ja].filter(Boolean).join('。'))) + row('作動点', (m.act_min == null ? '公式に記載なし' : actT(m) + (m.act_step ? '、' + nf(m.act_step, 3) + 'mm 刻み' : ''))) + row('ラピトリ', rtT(m) + sm(m.rt_ja)) + row('キーの深さ', m.travel ? nf(m.travel) + ' mm' : '') + row('押す重さ', m.force ? nf(m.force, 0) + ' g' + (m.force_end ? '(底まで ' + nf(m.force_end, 0) + ' g)' : '') : '') + row('同時押しの処理', m.socd ? esc(m.socd) + '<small>CS2 の公式サーバーではキックの対象。<a href="/archives/2791/">ゲーム別のルール</a></small>' : m.socd === false ? 'なし' : '') +
      row('ポーリング', (m.polling_max ? '最大 ' + nf(m.polling_max, 0) + ' Hz' : '公式に確認できず') + sm(m.polling_note)) + row('公式の速さ表記', esc(m.scan_ja)) + row('接続', (m.connection || []).map(function (x) { return CONN[x]; }).join('・')) + row('電池', m.battery_h ? '最大 ' + nf(m.battery_h, 0) + ' 時間' + sm(m.battery_note) : '') + row('スイッチ交換', m.hotswap ? 'できる' + sm(m.hotswap_ja) : m.hotswap === false ? 'できない' : '') + row('キーキャップ', esc(m.keycap)) + row('ケース', esc(m.case_ja)) + row('リストレスト', m.rest ? '付属' : m.rest === false ? 'なし' : '') + row('設定', esc(m.software) + (m.onboard ? '<small>本体に保存できる</small>' : '')) +
      row('発売', m.release ? m.release + '年' : '') + row('価格', price(m)) + row('販売', esc(m.status_ja || '')) + (suc ? row('後継', '<button type="button" class="kx-l" data-open="' + suc.id + '">' + esc(full(suc)) + '</button>') : '') + row('プロの使用', m.pro ? nf(PROS, 0) + '人中 ' + m.pro[1] + '人(' + m.pro[0] + '位)' + sm((m.pro[2] ? m.pro[2] + '。' : '') + 'ProSettings の全タイトル集計、2026年12月') : '') + row('出典', m.url ? '<a href="' + esc(m.url) + '" rel="noopener" target="_blank">メーカーのページ</a>' : '') + '</dl>' +
      '<div class="kx-d-f">' + '<button type="button" class="kx-b on" data-cmp="' + m.id + '">並べて比べる</button>' + (m.dual ? '<button type="button" class="kx-b" data-lab="' + m.id + '">深さを試す</button>' : '') + (m.size === 'pad' ? '' : '<button type="button" class="kx-b" data-cur="' + m.id + '">いま使っている</button>') + shops(m) + '</div>' +
      (fam.length ? '<h3>同じシリーズ</h3><ul class="kx-sim">' + fam.map(it).join('') + '</ul>' : '') + (near.length ? '<h3>' + (m.status === 'ended' ? '代わりに選べる、同じ大きさのもの' : '大きさと価格が近いもの') + '</h3><ul class="kx-sim">' + near.map(it).join('') + '</ul>' : '');
    if (!DLG.open) DLG.showModal(); DLG.scrollTop = 0;
  }

  /* ---------- つなぎ ---------- */
  function options(head, f) {
    var g = {}; M.filter(f || function () { return true; }).forEach(function (m) { (g[m.brand] = g[m.brand] || []).push(m); });
    return (head ? '<option value="">' + head + '</option>' : '') + Object.keys(g).sort(function (a, b) { return g[b].length - g[a].length; }).map(function (b) { return '<optgroup label="' + esc(b) + '">' + g[b].map(function (m) { return '<option value="' + m.id + '">' + esc(full(m)) + (m.status === 'ended' ? '(終了)' : '') + '</option>'; }).join('') + '</optgroup>'; }).join('');
  }
  function go(id) { $(id).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' }); }
  function press(box, b) { box.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); }
  function fill() {
    Object.keys(ENUM).forEach(function (k) { var e = document.querySelector('#kxForm input[type=radio][name="' + k + '"][value="' + S[k] + '"]'); if (e) e.checked = true; }); $('fJp').checked = S.jp === '1'; $('fSlim').checked = S.slim === '1'; $('fYen').value = S.yen; $('fCur').value = S.cur;
    document.querySelectorAll('#kxForm input[name=need]').forEach(function (e) { e.checked = S.need.indexOf(e.value) >= 0; }); ranges();
  }
  function ranges(ex) { ['desk', 'turn'].forEach(function (k) { if ($(k + 'R') !== ex) $(k + 'R').value = S[k]; if ($(k) !== ex) $(k).value = S[k]; }); $('turnN').innerHTML = turnFrom ? '<a href="/app/aim-turn/">振り向き計算</a>に入れた ' + esc(turnFrom) + ' の値を使っています' : 'マウスを何cm動かすと1周回るか。<a href="/app/aim-turn/">振り向き計算</a>で分かります'; }
  function run() { save(); diagnose(); diffs(); }
  function copy(t, b) { var o = b.dataset.t || (b.dataset.t = b.textContent), d = function (m) { b.textContent = m; setTimeout(function () { b.textContent = o; }, 1800); }; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { d('コピーしました'); }, function () { window.prompt('このリンクをコピーしてください', t); }); }
  function setLab(id) { L.live = null; document.querySelectorAll('#kxSc button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.v === L.sc); }); L.m = BY[id] ? id : ''; $('lM').value = L.m; var m = BY[L.m]; if (m && !m.rt) L.rt = 2; else if (m && L.rt > 1.5) L.rt = .1; lab(); }

  function init() {
    document.body.insertAdjacentHTML('beforeend', '<dialog class="kx-dlg app google-anno-skip" id="kxDlg" aria-labelledby="kxDlgT"><button type="button" class="kx-x" aria-label="閉じる">×</button><div id="kxDlgB"></div></dialog>'); DLG = $('kxDlg');
    var q = new URLSearchParams(location.search), ms = q.getAll('m').filter(function (x) { return BY[x]; }).slice(0, 3); load(q);
    $('fCur').innerHTML = '<option value="">選ばない</option><optgroup label="機種が分からないとき">' + Object.keys(GEN).map(function (k) { return '<option value="' + k + '">' + GEN[k].name + '(幅 約' + GEN[k].width / 10 + 'cm)</option>'; }).join('') + '</optgroup>' + options('', function (m) { return m.size !== 'pad'; });
    [0, 1, 2].forEach(function (i) { $('k' + i).innerHTML = options(i ? '— 選んでください —' : '— 1台目を選んでください —'); $('k' + i).addEventListener('change', function () { demo = false; C[i] = this.value; compare(true); }); });
    $('lM').innerHTML = options('機種を決めずに試す', function (m) { return m.dual && m.rt !== null; });
    if (ms.length) ms.forEach(function (x, i) { C[i] = x; }); else { demo = true; ['razer-huntsman-v3-pro-tenkeyless', 'wooting-60he-v2', 'sony-inzone-kbd-h75'].forEach(function (x, i) { if (BY[x]) C[i] = x; }); }
    var bn = {}; M.forEach(function (m) { bn[m.brand] = (bn[m.brand] || 0) + 1; }); $('lBrand').innerHTML = '<option value="">メーカーすべて</option>' + Object.keys(bn).sort(function (a, b) { return bn[b] - bn[a]; }).map(function (b) { return '<option value="' + esc(b) + '">' + esc(b) + '(' + bn[b] + ')</option>'; }).join('');
    fill(); if (innerWidth < 1000) $('moreC').open = false;
    $('kxForm').addEventListener('change', function (e) {
      var t = e.target; if (t.name === 'need') S.need = [].map.call(document.querySelectorAll('#kxForm input[name=need]:checked'), function (x) { return x.value; }).join(''); else if (t.type === 'radio') put(t.name, t.value); else if (t.id === 'fJp') S.jp = t.checked ? '1' : '0'; else if (t.id === 'fSlim') S.slim = t.checked ? '1' : '0'; else if (t.id === 'fYen') put('yen', t.value);
      else if (t.id === 'fCur') { put('cur', t.value); if (BY[S.cur] && demo) { C = [S.cur, '', '']; compare(false); } } else { var k = t.id.replace(/R$/, ''); if (RANGE[k]) { put(k, t.value); if (k === 'turn') turnFrom = ''; ranges(); } } run();
    });
    $('kxForm').addEventListener('input', function (e) { var k = e.target.id.replace(/R$/, ''); if (!RANGE[k]) return; var v = +e.target.value; if (v >= RANGE[k][0] && v <= RANGE[k][1]) { put(k, v); if (k === 'turn') turnFrom = ''; ranges(e.target); run(); } });
    $('kxSc').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; stop(); press(this, b); L.sc = b.dataset.v; L.live = null; lab(); });
    $('kxSp').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; stop(); press(this, b); L.sp = SP[b.dataset.v]; lab(); });
    $('lAct').addEventListener('input', function () { if (L.play) stop(); L.act = +this.value; lab(); }); $('lRt').addEventListener('input', function () { if (L.play) stop(); L.rt = +this.value; lab(); }); $('lM').addEventListener('change', function () { stop(); setLab(this.value); }); $('kxPlay').addEventListener('click', play); bindKey();
    $('viewTabs').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; press(this, b); view = b.dataset.v; draw(); }); $('kxAl').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; press(this, b); al = b.dataset.a; draw(); }); $('kxOnly').addEventListener('change', table);
    $('laySize').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; press(this, b); LV.size = b.dataset.v; layout(); }); $('layKind').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; press(this, b); LV.jis = b.dataset.v === 'jis'; layout(); });
    $('mapV').addEventListener('pointermove', tip); $('mapV').addEventListener('pointerleave', function () { if ($('mapTip')) $('mapTip').hidden = true; });
    var mw = innerWidth < 700; addEventListener('resize', function () { if ((innerWidth < 700) !== mw) { mw = !mw; map(); lab(); } });
    [['lQ', 'q', 'input'], ['lBrand', 'brand', 'change'], ['lSize', 'size', 'change'], ['lSw', 'sw', 'change'], ['lLay', 'lay', 'change'], ['lBuy', 'buy', 'change'], ['lSort', 'sort', 'change']].forEach(function (x) { $(x[0]).addEventListener(x[2], function () { F[x[1]] = this.value.trim(); if (x[1] === 'q' && F.q) setF('buy', ''); SHOW = 12; cards(); }); });
    $('lSet').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; press(this, b); F.set = b.dataset.v; SHOW = 12; cards(); }); $('kxMore').addEventListener('click', function () { SHOW += 24; cards(); });
    $('shareD').addEventListener('click', function () { var o = new URLSearchParams(); Object.keys(S).forEach(function (k) { if (S[k] !== '' && S[k] !== 'any') o.set(k, S[k]); }); if (!S.need) o.set('need', '0'); copy(location.origin + location.pathname + '?' + o, this); });
    $('shareC').addEventListener('click', function () { var o = new URLSearchParams(); C.forEach(function (c) { if (c) o.append('m', c); }); copy(location.origin + location.pathname + '?' + o + '#compareTop', this); });
    document.addEventListener('click', function (e) {
      var b = e.target.closest('button,circle'); if (!b) return; var d = b.dataset, cl = function () { if (DLG.open) DLG.close(); };
      if (d.open) open(d.open); else if (d.fig) { fig = +d.fig; press($('kxQ'), b); desk(); } else if (d.cmp) { cl(); add(d.cmp); } else if (d.lab) { cl(); stop(); setLab(d.lab); go('press'); } else if (d.cur) { cl(); S.cur = d.cur; if (demo) C = [d.cur, '', '']; fill(); run(); compare(false); go('diag'); }
      else if (d.all) { setF('buy', '2'); cards(); } else if (d.size) { resetF(); setF('size', d.size); cards(); go('listSec'); } else if (b.id === 'fReset') { resetF(); cards(); }
    });
    DLG.querySelector('.kx-x').addEventListener('click', function () { DLG.close(); }); DLG.addEventListener('click', function (e) { if (e.target === DLG) DLG.close(); });
    diagnose(); lab(); compare(false); layout(); map(); cards(); if (demo && BY[S.cur]) { C = [S.cur, P.main[0] ? P.main[0].m.id : '', '']; compare(false); }
    if (ms.length && !location.hash) setTimeout(function () { $('compareTop').scrollIntoView(); }, 60);
  }
  init();
  window.KbTool = { S: S, pick: pick, BY: BY, open: open, put: put, M: M, L: L, lab: lab, setLab: setLab };
})();
