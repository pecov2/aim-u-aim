/*
 * マウスパッド比較・診断
 * 滑りの位置(step 1〜5)は、メーカー自身の説明・区分・段階表示を5段に並べたもの。このサイトで測った値ではない。
 * データは data/pads/*.json(build.py が js/pads.js にする)。URL の ?p=id は共有リンクとして残してあるので id を変えないこと。
 */
(function () {
  'use strict';
  var PADS = (window.PadData || []), $ = function (id) { return document.getElementById(id); };
  var STEP = ['', '止め重視', '止め寄り', '中間', '滑り寄り', '滑り重視'];
  var SURF = { cloth: '布', hybrid: 'コーティング布', glass: 'ガラス', plastic: '樹脂' };
  var HARD = { xsoft: 'とてもやわらかい', soft: 'やわらかい', mid: 'ふつう', hard: 'かたい' };
  var HV = { xsoft: 0, soft: 1, mid: 2, hard: 3 };
  var COL = ['#17181C', '#FF5A1F', '#1F6FEB'];
  var KB = { full: ['フルサイズ', 44], tkl: ['テンキーレス', 36], s60: ['60%前後', 30], none: ['置かない', 0] };
  var KB_D = 14, MOUSE = 6.5, KEY = 'uaim.pad.v1';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function nf(x, d) { return x == null || isNaN(x) ? '—' : Number(x).toLocaleString('ja-JP', { maximumFractionDigits: d == null ? 1 : d }); }
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }

  /* ---------- データの下ごしらえ ---------- */
  var BY = {}, FAM = {}, FAMS = [];
  PADS.forEach(function (p, i) {
    p.i = i; BY[p.id] = p;
    p.fname = p.name.replace(/\s*\((XSOFT|SOFT|MID|FIRM)\)$/, '');
    p.vname = p.fname === p.name ? '' : p.name.slice(p.fname.length).replace(/[\s()]/g, '');
    p.nick = nick(p);
    if (!FAM[p.family]) { FAM[p.family] = { id: p.family, pads: [], brand: p.brand, name: p.fname }; FAMS.push(FAM[p.family]); }
    FAM[p.family].pads.push(p);
  });
  function nick(p) {
    var n = p.name;
    if (p.brand === 'ARTISAN') n = n.replace(/^NINJA FX\s*/, '').replace(/^CLASSIC\s*/, 'CLASSIC ').replace(/\s*(TYPE-99|ZERO|HAYATE-OTSU|HAYATE-KOU|KEY-83|HIEN|RAIDEN|SHIDENKAI)/, '');
    n = n.replace(/\s*eSports Mousepad.*/, '').replace(/ Glass Mousepad.*/, '').replace(/^ゲーミングマウスパッド .*$/, 'MP-G09・G11').replace(/^THE SHOOTER .*$/, 'Glass Nexus').replace(/\s*\/.*$/, '').replace(/[((](?!XSOFT|SOFT|MID|FIRM).*$/, '');
    return n.replace(/\s*\((XSOFT|SOFT|MID|FIRM)\)$/, ' $1').trim();
  }
  function fnick(p) { return p.vname ? p.nick.replace(' ' + p.vname, '') : p.nick; }
  function lab(z) { return z.label || (z.w + '×' + z.d); }
  function big(p) { return p.sizes.reduce(function (a, s) { return !a || s.w * s.d > a.w * a.d ? s : a; }, null); }
  function buyable(p) { return p.status !== 'ended' && (p.jp === 'official' || p.jp === 'retail'); }

  var AFF = { amazon: 'aim01-22', rakuten: '1d37b754.97b26f56.1d37b755.887edd0a', vcSid: '3574134', vcPid: '887147799' };
  function shops(p) {
    if (p.status === 'ended') return '';
    var q = encodeURIComponent(p.q || (p.brand + ' ' + p.name)), rs = 'https://search.rakuten.co.jp/search/mall/' + q + '/', ys = 'https://shopping.yahoo.co.jp/search?p=' + q;
    var rel = ' rel="sponsored nofollow noopener" target="_blank"';
    return '<span class="shops"><span class="pm-pr">PR</span><a class="s-am" href="https://www.amazon.co.jp/s?k=' + q + '&tag=' + AFF.amazon + '"' + rel + '>Amazon</a>' +
      '<a class="s-rk" href="https://hb.afl.rakuten.co.jp/hgc/' + AFF.rakuten + '/?pc=' + encodeURIComponent(rs) + '&m=' + encodeURIComponent(rs) + '"' + rel + '>楽天</a>' +
      '<a class="s-yh" href="https://ck.jp.ap.valuecommerce.com/servlet/referral?sid=' + AFF.vcSid + '&pid=' + AFF.vcPid + '&vc_url=' + encodeURIComponent(ys) + '"' + rel + '>Yahoo!</a></span>';
  }
  function meter(p) {
    if (!p.step) return '<span class="pm-st none">位置は公式の説明なし</span>';
    var h = ''; for (var i = 1; i <= 5; i++) h += '<i' + (i === p.step ? ' class="on"' : '') + '></i>';
    return '<span class="pm-st" role="img" aria-label="滑りの位置 5段階の' + p.step + ' ' + STEP[p.step] + '">' + h + '<em>' + STEP[p.step] + '</em></span>';
  }
  function tags(p) {
    return '<span class="pm-tags"><span class="t-' + p.surface + '">' + SURF[p.surface] + '</span>' + (p.hardness && p.surface !== 'glass' && p.surface !== 'plastic' ? '<span>' + HARD[p.hardness] + '</span>' : '') +
      (p.status === 'ended' ? '<span class="end">販売終了</span>' : p.status === 'unknown' ? '<span class="unk">販売は未確認</span>' : '') +
      (p.jp === 'import' && p.status !== 'ended' ? '<span class="imp">海外通販</span>' : '') + (p.pro ? '<span class="pro">プロ使用 ' + p.pro[0] + '位</span>' : '') + '</span>';
  }
  function price(p) { return p.price ? '<b>' + nf(p.price.yen, 0) + '円</b><small>' + esc((p.price.size && !/ワンサイズ/.test(p.price.size) ? p.price.size + '・' : '') + p.price.src + (/20\d\d/.test(p.price.src) ? '' : '、2026年12月')) + '</small>' : ''; }

  /* 表面の拡大模様。素材の違いを示す絵で、実物の写真ではない */
  var DEFS = '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>' +
    '<pattern id="sf-cloth" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#2A2C33"/><path d="M0 1.5h3M3 4.5h3" stroke="#4A4D58" stroke-width="1.6"/><path d="M4.5 0v3M1.5 3v3" stroke="#3A3C46" stroke-width="1.6"/></pattern>' +
    '<pattern id="sf-hybrid" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#23303B"/><path d="M0 3.5h3.5M3.5 7V3.5M3.5 0h3.5" stroke="#3E5668" stroke-width="1.5" fill="none"/><circle cx="1.6" cy="1.6" r=".8" fill="#9CC4DB"/><circle cx="5.2" cy="5.4" r=".6" fill="#7BA5BE"/></pattern>' +
    '<pattern id="sf-glass" width="9" height="9" patternUnits="userSpaceOnUse"><rect width="9" height="9" fill="#C9DAE2"/><path d="M0 9 9 0" stroke="#fff" stroke-width="1.2" opacity=".8"/><circle cx="3" cy="3" r=".7" fill="#8FAAB7"/><circle cx="7" cy="6.5" r=".7" fill="#8FAAB7"/></pattern>' +
    '<pattern id="sf-plastic" width="5" height="5" patternUnits="userSpaceOnUse"><rect width="5" height="5" fill="#6A6D78"/><circle cx="1.2" cy="1.2" r=".65" fill="#8C8F9B"/><circle cx="3.7" cy="3.7" r=".65" fill="#565964"/></pattern></defs></svg>';

  /* ---------- 状態 ---------- */
  var S = { cur: '', want: 'same', cm: 35, game: 'tac', feel: '0', hum: '0', hard: 'any', surf: 'any', jp: '1', dw: 120, dd: 60, kb: 'tkl' };
  var ENUM = { want: ['same', 'glide', 'stop'], game: ['tac', 'trk', 'mix'], feel: ['-1', '0', '1'], hum: ['0', '1'], hard: ['any', 'soft', 'hard'], surf: ['any', 'cloth', 'glass'], jp: ['0', '1'], kb: ['full', 'tkl', 's60', 'none'] };
  var RANGE = { cm: [10, 120], dw: [60, 200], dd: [35, 100] };
  function put(k, v) {
    if (ENUM[k]) { if (ENUM[k].indexOf(String(v)) >= 0) S[k] = String(v); }
    else if (RANGE[k]) { v = parseFloat(v); if (v > 0) S[k] = clamp(v, RANGE[k][0], RANGE[k][1]); }
    else if (k === 'cur') S.cur = BY[v] ? v : '';
  }
  var hasSaved = false;
  function load(q) {
    var any = false; Object.keys(S).forEach(function (k) { if (q.has(k)) { any = true; put(k, q.get(k)); } });
    if (any) return true;
    try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o) { Object.keys(o).forEach(function (k) { put(k, o[k]); }); return true; } } catch (e) {}
    return false;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  /* ---------- 大きさの判定 ----------
     180°振り向く長さ(cm/360 の半分)にマウスの幅を足した分が、パッドの上でマウスを動かせる幅に入るか。
     横80cm以上のパッドは、キーボードを上に載せて使うものとして残りの幅で見る。 */
  function sizeInfo(z) {
    var w = z.w / 10, d = z.d / 10, kb = KB[S.kb][1], mat = w >= 80 && kb > 0;
    var area = mat ? w - kb - 2 : w, total = mat || !kb ? w : kb + 2 + w, need = S.cm / 2 + MOUSE;
    return { z: z, w: w, d: d, mat: mat, area: area, total: total, need: need, over: Math.max(0, total - S.dw), overD: Math.max(0, d - S.dd), fits: total <= S.dw && d <= S.dd, turn: need <= area, spare: area - need };
  }
  function bestSize(p) {
    var l = p.sizes.map(sizeInfo).filter(function (x) { return x.fits; });
    if (!l.length) return null;
    var ok = l.filter(function (x) { return x.turn; });
    if (ok.length) {
      // 必要な幅を満たし、奥行き30cm以上ある中で、机に余裕が残る普通のサイズを優先
      ok.sort(function (a, b) { return cost(a) - cost(b); }); return ok[0];
    }
    return l.sort(function (a, b) { return b.area - a.area; })[0];
    function cost(x) { return (x.mat ? 30 : 0) + (x.d < 30 ? 12 : 0) + Math.abs(x.w - 49) * .5; }
  }

  /* ---------- 診断 ---------- */
  function target() {
    var c = BY[S.cur], why = [];
    if (c && c.step) {
      var t0 = c.step + (S.want === 'glide' ? 1 : S.want === 'stop' ? -1 : 0);
      why.push('いまの ' + fnick(c) + ' は5段階の' + c.step + '「' + STEP[c.step] + '」');
      why.push(S.want === 'glide' ? 'もう少し滑らせたいので1段滑り側へ' : S.want === 'stop' ? 'もう少し止めたいので1段止め側へ' : '同じ滑りの別のパッドから');
      if (t0 < 1 || t0 > 5) why.push('ただし、いまのパッドがすでに' + (t0 < 1 ? 'いちばん止め側' : 'いちばん滑り側') + 'なので、同じ段から選んでいます');
      return { t: clamp(t0, 1, 5), why: why, rel: true };
    }
    var t = 3;
    if (S.cm >= 45) { t += .6; why.push('振り向き ' + nf(S.cm) + 'cm は腕で大きく動かすので、軽く動く方へ'); }
    else if (S.cm < 25) { t -= .6; why.push('振り向き ' + nf(S.cm) + 'cm は小さな動きで狙うので、止めやすい方へ'); }
    if (S.game === 'tac') { t -= .6; why.push('止めて撃つ遊び方なので、止めやすい方へ'); }
    if (S.game === 'trk') { t += .6; why.push('追いかけて撃つ遊び方なので、なめらかに動く方へ'); }
    if (S.feel === '-1') { t -= .9; why.push('ピタッと止めたい好みを反映'); }
    if (S.feel === '1') { t += .9; why.push('軽く速く動かしたい好みを反映'); }
    return { t: clamp(t, 1, 5), why: why, rel: false };
  }
  function judge(p, t) {
    if (!p.step || p.status === 'ended' || p.id === S.cur) return null;
    if (S.jp === '1' && !buyable(p)) return null;
    if (S.surf === 'cloth' && (p.surface === 'glass' || p.surface === 'plastic')) return null;
    if (S.surf === 'glass' && p.surface !== 'glass') return null;
    var z = bestSize(p); if (!z) return null;
    var c = Math.abs(p.step - t) * 30, ok = [], ng = [], hd = p.surface === 'glass' || p.surface === 'plastic';
    ok.push(p.basis_ja ? '公式の説明: ' + p.basis_ja : STEP[p.step]);
    if (p.surface_ja) ok.push('表面: ' + p.surface_ja);
    if (S.hum === '1') {
      if (hd) { c -= 6; ok.push('布ではないので汗を吸わない'); }
      else if (p.humidity_ja && !/記載なし|記述なし|記載はなし|記述はなし/.test(p.humidity_ja)) { c -= 6; ok.push('汗・湿気の公式説明: ' + p.humidity_ja); }
      else { c += 2; ng.push('汗や湿気への強さは公式に説明がない'); }
    }
    if (S.hard !== 'any') {
      if (!p.hardness) { c += 5; ng.push('硬さは公式に表記がない'); }
      else { var want = S.hard === 'soft' ? .5 : 3, gap = Math.abs(HV[p.hardness] - want); c += gap * 5; if (gap <= .5) ok.push('硬さは「' + HARD[p.hardness] + '」'); else ng.push('硬さは「' + HARD[p.hardness] + '」で、希望とは少し違う'); }
    }
    if (hd && S.surf === 'any') { c += t < 2.6 ? 22 : 9; }
    if (p.surface === 'glass') ng.push(p.sole_ja ? 'ソール: ' + p.sole_ja : 'ガラスに使えるソールか確かめる');
    if (z.turn) ok.push(lab(z.z) + ' なら180°を1回で振り向ける'); else { c += 8; ng.push('置けるサイズでは180°に ' + nf(z.need - z.area) + 'cm 足りず、持ち上げ直しが要る'); }
    if (p.status === 'unknown') { c += 4; ng.push('いま売られているかは確認できていない'); }
    if (p.jp === 'import') { c += 3; ng.push('国内では買いにくい(' + (p.jp_ja || '海外通販') + ')'); }
    if (z.w < 40) c += 2;
    var cv = BY[S.cur]; // 硬さの希望がないときは、いまのパッドに近い硬さ、なければ中くらいのやわらかさを先に
    if (S.hard === 'any' && p.hardness && p.vname) c += Math.abs(HV[p.hardness] - (cv && cv.hardness ? HV[cv.hardness] : 1)) * .5;
    if (p.pro) c -= 3 - p.pro[0] * .4;
    return { p: p, c: c, z: z, ok: ok, ng: ng };
  }
  function pick() {
    var T = target(), all = PADS.map(function (p) { return judge(p, T.t); }).filter(Boolean).sort(function (a, b) { return a.c - b.c || a.p.i - b.p.i; });
    var fam = {}, curFam = BY[S.cur] && BY[S.cur].family;
    all = all.filter(function (r) { if (fam[r.p.family] || (r.p.family === curFam && S.want !== 'same')) return false; fam[r.p.family] = 1; return true; });
    var main = [], brand = {};
    all.forEach(function (r) { if (main.length < 3 && !brand[r.p.brand]) { main.push(r); brand[r.p.brand] = 1; } });
    all.forEach(function (r) { if (main.length < 3 && main.indexOf(r) < 0) main.push(r); });
    // 使ってみて合わないときの1枚は、並びの順番があてになる「同じメーカーの中」を先に見る
    var m0 = main[0], base = m0 ? m0.p.step : 3, rest = all.filter(function (r) { return main.indexOf(r) < 0; });
    var alt = function (f) { var l = rest.filter(f).sort(function (a, b) { return Math.abs(a.p.step - base) - Math.abs(b.p.step - base) || (a.p.brand === m0.p.brand ? 0 : 1) - (b.p.brand === m0.p.brand ? 0 : 1) || a.c - b.c; }); return l[0]; };
    return { T: T, main: main, stop: T.rel && S.want === 'glide' ? null : alt(function (r) { return r.p.step < base; }), glide: T.rel && S.want === 'stop' ? null : alt(function (r) { return r.p.step > base; }), n: all.length };
  }
  function rankHtml(r, k) {
    var p = r.p;
    return '<li class="pm-r"><div class="pm-r-h"><span class="pm-k">' + k + '</span>' + meter(p) + '</div>' +
      '<button type="button" class="pm-name" data-open="' + p.id + '"><small>' + esc(p.brand) + '</small><b>' + esc(p.name) + '</b></button>' + tags(p) +
      '<ul class="pm-why"><li>' + r.ok.map(esc).join('</li><li>') + '</li>' + r.ng.map(function (x) { return '<li class="ng">' + esc(x) + '</li>'; }).join('') + '</ul>' +
      '<div class="pm-r-f"><button type="button" class="pm-b" data-desk="' + p.id + '" data-z="' + p.sizes.indexOf(r.z.z) + '">' + esc(lab(r.z.z)) + ' を机に置く</button><button type="button" class="pm-b" data-cmp="' + p.id + '">比べる</button>' + (p.price ? '<span class="pm-p">' + price(p) + '</span>' : '') + shops(p) + '</div></li>';
  }
  var P = null;
  function diagnose() {
    P = pick(); var T = P.T, base = Math.round(T.t), need = S.cm / 2 + MOUSE, h = '';
    for (var i = 1; i <= 5; i++) h += '<li' + (i === base ? ' class="on"' : '') + '><i></i>' + STEP[i] + '</li>';
    $('pmRes').innerHTML = '<p class="pm-res-k">合いそうな滑り</p><p class="pm-res-v">' + STEP[base] + '</p><ol class="pm-scale">' + h + '</ol>' +
      '<p class="pm-res-w">' + T.why.map(esc).join('。') + (T.why.length ? '。' : '条件の偏りがないので、中間から選んでいます。') + '</p>' +
      '<dl class="pm-res-s"><div><dt>180°振り向く長さ</dt><dd>' + nf(S.cm / 2) + '<small>cm</small></dd></div><div><dt>ほしいパッドの幅</dt><dd>' + Math.ceil(need) + '<small>cm 以上</small></dd></div></dl>' +
      (P.main.length ? '<div class="pm-res-q"><p>候補</p>' + P.main.map(function (r, i) { return '<button type="button" data-open="' + r.p.id + '"><span>' + (i + 1) + '</span><b>' + esc(r.p.nick) + '</b><small>' + esc(r.p.brand) + '・' + esc(lab(r.z.z)) + '</small></button>'; }).join('') + '<a href="#picks">理由とお店を見る ↓</a></div>' : '');
    paintMap();
    $('pmMain').innerHTML = P.main.length ? P.main.map(function (r, i) { return rankHtml(r, '候補 ' + (i + 1)); }).join('') : '<li class="pm-none">この条件で置けるパッドがありません。机の大きさか「日本で買えるもの」の条件をゆるめてください。</li>';
    var a = (P.stop ? rankHtml(P.stop, 'もっと止めたくなったら') : '') + (P.glide ? rankHtml(P.glide, 'もっと滑らせたくなったら') : '');
    $('pmAlt').innerHTML = a; $('pmAltW').hidden = !a;
    $('wantBox').hidden = !S.cur; $('feelBox').classList.toggle('off', !!(BY[S.cur] && BY[S.cur].step));
    $('feelBox').querySelectorAll('input').forEach(function (x) { x.disabled = !!(BY[S.cur] && BY[S.cur].step); });
    $('gameBox').classList.toggle('off', !!(BY[S.cur] && BY[S.cur].step));
    $('gameBox').querySelectorAll('input').forEach(function (x) { x.disabled = !!(BY[S.cur] && BY[S.cur].step); });
  }

  /* ---------- 机に置いてみる ---------- */
  var D = { id: '', z: 0, auto: true };
  function desk() {
    if (D.auto && P && P.main[0]) { D.id = P.main[0].p.id; D.z = P.main[0].p.sizes.indexOf(P.main[0].z.z); }
    var p = BY[D.id] || PADS[0]; D.id = p.id; if (!p.sizes[D.z]) D.z = 0;
    $('dkPad').value = p.id;
    $('dkSizes').innerHTML = p.sizes.map(function (z, i) { var s = sizeInfo(z); return '<button type="button" data-dz="' + i + '" aria-pressed="' + (i === D.z) + '"' + (s.fits ? '' : ' class="no"') + '>' + esc(lab(z)) + '<small>' + z.w / 10 + '×' + z.d / 10 + '</small></button>'; }).join('');
    var x = sizeInfo(p.sizes[D.z]), kb = KB[S.kb][1];
    var W = Math.max(S.dw, x.total) + 6, H = Math.max(S.dd, x.d + 2) + 9, k = 1000 / W, n = function (v) { return +(v * k).toFixed(1); };
    var ox = (W - S.dw) / 2, oy = 5, left = (W - x.total) / 2, front = oy + S.dd;
    var padX = x.mat || !kb ? left : left + kb + 2, padY = Math.max(oy - (x.d > S.dd ? x.d - S.dd : 0), front - x.d - (S.dd - x.d > 6 ? 3 : 0)), kbX = x.mat ? left + 1 : left, kbY = clamp(padY + x.d / 2 - KB_D / 2, padY + .5, front - KB_D - .5);
    var g = '', i;
    for (i = 10; i < S.dw; i += 10) g += '<path d="M' + n(ox + i) + ' ' + n(oy) + 'V' + n(front) + '"/>';
    for (i = 10; i < S.dd; i += 10) g += '<path d="M' + n(ox) + ' ' + n(oy + i) + 'H' + n(ox + S.dw) + '"/>';
    var ax = x.mat ? padX + kb + 2 : padX, cx = ax + x.area / 2, cy = padY + x.d / 2, half = S.cm / 4, L = cx - half, R = cx + half, dir = x.turn ? '#FF5A1F' : '#FF8A5C';
    var keys = ''; if (kb) for (var r = 0; r < 5; r++) for (var c = 0; c < Math.round(kb / 2.2); c++) keys += '<rect x="' + n(kbX + .8 + c * (kb - 1.4) / Math.round(kb / 2.2)) + '" y="' + n(kbY + .9 + r * 2.45) + '" width="' + n((kb - 1.4) / Math.round(kb / 2.2) - .35) + '" height="' + n(2.1) + '" rx="' + n(.3) + '"/>';
    var fs = W > 0 ? 24 : 12;
    $('dkView').innerHTML = '<svg viewBox="0 0 1000 ' + n(H) + '" role="img" aria-label="机 ' + S.dw + '×' + S.dd + 'cm に ' + esc(p.name) + ' を置いた図">' +
      '<rect x="' + n(ox) + '" y="' + n(oy) + '" width="' + n(S.dw) + '" height="' + n(S.dd) + '" rx="10" class="dk"/><g class="gr">' + g + '</g>' +
      '<text x="' + n(ox + S.dw / 2) + '" y="' + n(oy - 1.6) + '" class="tx" text-anchor="middle">机 ' + nf(S.dw) + 'cm × ' + nf(S.dd) + 'cm(1マス10cm)</text>' +
      '<rect x="' + n(padX) + '" y="' + n(padY) + '" width="' + n(x.w) + '" height="' + n(x.d) + '" rx="8" fill="url(#sf-' + p.surface + ')" class="pd' + (x.fits ? '' : ' bad') + '"/>' +
      (kb ? '<g class="kb"><rect x="' + n(kbX) + '" y="' + n(kbY) + '" width="' + n(kb) + '" height="' + n(KB_D) + '" rx="8"/><g>' + keys + '</g></g>' : '') +
      '<g stroke="' + dir + '" class="sw' + (x.turn ? '' : ' ng') + '"><path d="M' + n(L) + ' ' + n(cy) + 'H' + n(R) + '"/><path d="M' + n(L) + ' ' + n(cy - 1.8) + 'v' + n(3.6) + 'M' + n(R) + ' ' + n(cy - 1.8) + 'v' + n(3.6) + '"/></g>' +
      '<g class="ms"><path d="M' + n(cx - 3.1) + ' ' + n(cy + 1) + 'v' + n(-3.4) + 'a' + n(3.1) + ' ' + n(3.6) + ' 0 0 1 ' + n(6.2) + ' 0v' + n(3.4) + 'a' + n(3.1) + ' ' + n(4.6) + ' 0 0 1 ' + n(-6.2) + ' 0z"/><path d="M' + n(cx) + ' ' + n(cy - 5.6) + 'v' + n(3) + '"/></g>' +
      '<text x="' + n(clamp(cx, padX + 9, padX + x.w - 9)) + '" y="' + n(Math.min(cy + 9.4, padY + x.d - .8)) + '" class="tl' + (p.surface === 'glass' ? ' dk2' : '') + '" text-anchor="middle">180° = ' + nf(S.cm / 2) + 'cm</text></svg>';
    var m = [];
    m.push(x.fits ? '<li class="ok"><b>机に収まる。</b>横に ' + nf(S.dw - x.total) + 'cm、奥に ' + nf(S.dd - x.d) + 'cm の余り' + (x.mat ? '(キーボードはパッドの上)' : kb ? '(キーボード込み)' : '') + '</li>' :
      '<li class="ng"><b>机からはみ出す。</b>' + [x.over ? '横に ' + nf(x.over) + 'cm' : '', x.overD ? '奥に ' + nf(x.overD) + 'cm' : ''].filter(Boolean).join('、') + (x.over && kb ? '。キーボードを斜めに置くか、小さいキーボードなら入ることがあります' : '') + '</li>');
    m.push(x.turn ? '<li class="ok"><b>180°を1回で振り向ける。</b>あと ' + nf(x.spare) + 'cm の余裕</li>' : '<li class="ng"><b>180°には ' + nf(-x.spare) + 'cm 足りない。</b>途中で1回持ち上げる必要があります</li>');
    m.push('<li>90°なら ' + nf(S.cm / 4) + 'cm、360°なら ' + nf(S.cm) + 'cm' + (S.cm + MOUSE <= x.area ? '。360°もこの上で回れます' : '') + '</li>');
    if (p.sizes[D.z].t == null) m.push('<li>厚みは公式に確認できませんでした</li>'); else m.push('<li>厚み ' + nf(p.sizes[D.z].t) + 'mm</li>');
    $('dkMsg').innerHTML = m.join('');
  }

  /* ---------- メーカー別の並び ---------- */
  var mapAll = false;
  function mapView() {
    var br = {}, order = [];
    FAMS.forEach(function (f) {
      f.pads.forEach(function (p) {
        if (!p.step || (p.status === 'ended' && !$('mapEnd').checked)) return;
        if (!br[p.brand]) { br[p.brand] = { n: 0, c: { 1: {}, 2: {}, 3: {}, 4: {}, 5: {} } }; order.push(p.brand); }
        var c = br[p.brand].c[p.step]; (c[f.id] = c[f.id] || []).push(p); br[p.brand].n++;
      });
    });
    order.sort(function (a, b) { return br[b].n - br[a].n; });
    var most = order.filter(function (b) { return br[b].n >= 3; }), few = order.filter(function (b) { return br[b].n < 3; });
    var cell = function (bs, s) {
      var h = '';
      bs.forEach(function (b) {
        Object.keys(br[b].c[s]).forEach(function (f) {
          var l = br[b].c[s][f], p = l[0], all = FAM[f].pads.filter(function (q) { return q.step; }).length;
          var suf = all > 1 && l.length < all ? ' ' + l.map(function (q) { return q.vname; }).join('・') : '';
          h += '<button type="button" class="pm-pill s-' + p.surface + (p.status === 'ended' ? ' end' : '') + '" data-open="' + p.id + '">' + (bs.length > 1 ? '<small>' + esc(b) + '</small>' : '') + esc(fnick(p)) + (suf ? '<i>' + esc(suf) + '</i>' : '') + '</button>';
        });
      });
      return h;
    };
    var row = function (name, bs, more) { var h = '<tr' + (more ? ' class="more"' : '') + '><th scope="row">' + esc(name) + '</th>'; for (var s = 1; s <= 5; s++) h += '<td data-s="' + STEP[s] + '">' + cell(bs, s) + '</td>'; return h + '</tr>'; };
    var hd = '<tr><th></th>'; for (var s = 1; s <= 5; s++) hd += '<th scope="col"><span>' + s + '</span>' + STEP[s] + '</th>';
    $('mapView').innerHTML = '<table class="pm-map"><thead>' + hd + '</tr></thead><tbody>' + most.map(function (b, i) { return row(b, [b], !mapAll && i > 4); }).join('') + (few.length ? row('そのほか', few, !mapAll) : '') + '</tbody></table>';
    $('mapMore').hidden = mapAll; $('mapMore').textContent = 'ほかの ' + (order.length - 5) + ' メーカーも表示';
    paintMap();
  }

  /* 診断の段と候補を、並びの表にも出す */
  function paintMap() {
    var t = document.querySelector('.pm-map'); if (!t || !P) return;
    var b = Math.round(P.T.t), ids = P.main.map(function (r) { return r.p.family; });
    t.querySelectorAll('tr').forEach(function (tr) { [].forEach.call(tr.children, function (c, i) { c.classList.toggle('hit', i === b); }); });
    t.querySelectorAll('.pm-pill').forEach(function (x) { var p = BY[x.dataset.open], on = ids.indexOf(p.family) >= 0 && P.main.some(function (r) { return r.p.family === p.family && r.p.step === p.step; }); x.classList.toggle('pick', on); });
  }

  /* ---------- 一覧 ---------- */
  var F = { q: '', step: '', surface: '', hardness: '', brand: '', buy: '1', wide: '', sort: 'pop' }, SHOW = 12;
  function norm(s) { return String(s).normalize('NFKC').toLowerCase().replace(/[\s\-・]/g, ''); }
  var KANA = { '零': 'ゼロ zero れい', '雷電': 'ライデン raiden', '飛燕': 'ヒエン hien', '紫電改': 'シデンカイ shidenkai', '疾風乙': 'ハヤテ乙 おつ hayate', '疾風甲': 'ハヤテ甲 こう hayate', '99式': '九九式 type99', 'キ83': 'key83' };
  PADS.forEach(function (p) { var k = ''; Object.keys(KANA).forEach(function (x) { if (p.name.indexOf(x) >= 0) k += KANA[x] + ' '; }); if (p.brand === 'Logicool G') k += 'ロジクール logitech '; if (p.brand === 'ARTISAN') k += 'アーティサン'; if (/WALLHACK|SkyPAD/.test(p.brand)) k += 'skypad スカイパッド'; if (/Razer/.test(p.brand)) k += 'レイザー'; if (/SteelSeries/.test(p.brand)) k += 'スティールシリーズ'; if (/Pulsar/.test(p.brand)) k += 'パルサー'; if (/ZOWIE/.test(p.brand)) k += 'ゾーイ benq'; if (/VAXEE/.test(p.brand)) k += 'バクシー'; p.key = norm(p.brand + p.name + (p.q || '') + k); });
  function hit(p) {
    return (!F.q || F.q.split(/\s+/).every(function (w) { return p.key.indexOf(norm(w)) >= 0; })) && (!F.step || p.step === +F.step) && (!F.surface || p.surface === F.surface) &&
      (!F.hardness || (F.hardness === 'soft' ? p.hardness === 'soft' || p.hardness === 'xsoft' : p.hardness === F.hardness)) && (!F.brand || p.brand === F.brand) &&
      (F.buy === '1' ? buyable(p) : F.buy === '2' ? p.status !== 'ended' : true) && (!F.wide || p.sizes.some(function (z) { return F.wide === 's' ? z.w < 400 : F.wide === 'm' ? z.w >= 400 && z.w < 600 : z.w >= 600; }));
  }
  function sil(p) {
    var s = 1.5, h = '';
    p.sizes.slice().sort(function (a, b) { return b.w * b.d - a.w * a.d; }).forEach(function (z, i) { h += '<rect x="0" y="' + (90 - z.d / 10 * s).toFixed(1) + '" width="' + (z.w / 10 * s).toFixed(1) + '" height="' + (z.d / 10 * s).toFixed(1) + '" rx="2"' + (i ? ' class="in"' : ' fill="url(#sf-' + p.surface + ')"') + '/>'; });
    return '<svg viewBox="-1 -1 184 92" class="pm-sil" aria-hidden="true">' + h + '</svg>';
  }
  function sortKey(l) {
    if (F.sort === 'stop') return function (a, b) { return (a.p.step || 9) - (b.p.step || 9) || a.p.i - b.p.i; };
    if (F.sort === 'glide') return function (a, b) { return (b.p.step || 0) - (a.p.step || 0) || a.p.i - b.p.i; };
    if (F.sort === 'price') return function (a, b) { return (a.p.price ? a.p.price.yen : 1e9) - (b.p.price ? b.p.price.yen : 1e9) || a.p.i - b.p.i; };
    if (F.sort === 'new') return function (a, b) { return (b.p.release || 0) - (a.p.release || 0) || a.p.i - b.p.i; };
    return function (a, b) { return (a.p.pro ? a.p.pro[0] : 9) - (b.p.pro ? b.p.pro[0] : 9) || a.p.i - b.p.i; };
  }
  function cards() {
    var l = FAMS.map(function (f) { var h = f.pads.filter(hit); return h.length ? { f: f, h: h, p: h.filter(function (p) { return p.vname === 'SOFT'; })[0] || h[0] } : null; }).filter(Boolean);
    l.sort(sortKey());
    $('padCount').innerHTML = '<b>' + l.length + '</b> 種類' + (l.length ? '(硬さ違いを入れて ' + l.reduce(function (n, x) { return n + x.h.length; }, 0) + ' 枚)' : '');
    $('padCards').innerHTML = l.slice(0, SHOW).map(function (x) {
      var p = x.p, f = x.f, v = f.pads.length > 1 ? '<div class="pm-var">' + f.pads.map(function (q) { return '<button type="button" data-open="' + q.id + '"' + (x.h.indexOf(q) < 0 ? ' class="dim"' : '') + '>' + esc(q.vname) + '</button>'; }).join('') + '</div>' : '';
      return '<article class="pm-card"><button type="button" class="pm-c-top" data-open="' + p.id + '" aria-label="' + esc(p.brand + ' ' + p.fname) + ' の詳しい仕様">' + sil(p) + '</button>' +
        '<button type="button" class="pm-name" data-open="' + p.id + '"><small>' + esc(p.brand) + '</small><b>' + esc(p.fname) + '</b></button>' + meter(p) + tags(f.pads.length > 1 ? Object.assign({}, p, { hardness: null }) : p) + v +
        '<p class="pm-ba">' + esc(p.basis_ja || p.surface_ja || '') + '</p><p class="pm-sz">' + p.sizes.map(function (z) { return esc(z.w / 10 + '×' + z.d / 10); }).join('<i>/</i>') + ' cm</p>' +
        '<div class="pm-c-f">' + (p.price ? '<span class="pm-p">' + price(p) + '</span>' : '') + '<div><button type="button" class="pm-b" data-cmp="' + p.id + '">比べる</button>' + shops(p) + '</div></div></article>';
    }).join('') || '<p class="pm-none">条件に合うパッドがありません。<button type="button" class="pm-b" id="fReset">条件をリセット</button></p>';
    $('padMore').hidden = l.length <= SHOW; $('padMore').textContent = 'あと ' + (l.length - SHOW) + ' 種類を表示';
  }

  /* ---------- 似ているパッド ---------- */
  function similar(p) {
    if (!p.step) return [];
    var fam = {}, b = big(p);
    return PADS.filter(function (q) { return q.family !== p.family && q.step && buyable(q); }).map(function (q) {
      var c = Math.abs(q.step - p.step) * 30 + (q.surface === p.surface ? 0 : (q.surface === 'glass') !== (p.surface === 'glass') ? 60 : 12);
      c += p.hardness && q.hardness ? Math.abs(HV[p.hardness] - HV[q.hardness]) * 5 : 6;
      c += Math.min.apply(null, q.sizes.map(function (z) { return Math.abs(z.w - b.w) / 40 + Math.abs(z.d - b.d) / 40; })) + (q.brand === p.brand ? 3 : 0);
      return { q: q, c: c };
    }).sort(function (a, b) { return a.c - b.c; }).filter(function (x) { if (fam[x.q.family]) return false; fam[x.q.family] = 1; return x.c < 60; }).slice(0, 4);
  }

  /* ---------- 詳細 ---------- */
  var DLG;
  function open(id) {
    var p = BY[id]; if (!p) return;
    var f = FAM[p.family], suc = p.successor && BY[p.successor], sim = similar(p);
    var row = function (k, v) { return v ? '<dt>' + k + '</dt><dd>' + v + '</dd>' : ''; };
    $('pmDlgB').innerHTML = '<div class="pm-d-h">' + sil(p) + '<div><small>' + esc(p.brand) + '</small><h2 id="pmDlgT">' + esc(p.fname) + '</h2>' + meter(p) + tags(p) + '</div></div>' +
      (f.pads.length > 1 ? '<div class="pm-var big">' + f.pads.map(function (q) { return '<button type="button" data-open="' + q.id + '" aria-pressed="' + (q === p) + '">' + esc(q.vname) + '<small>' + (q.hardness ? HARD[q.hardness] : '') + '</small></button>'; }).join('') + '</div>' : '') +
      (p.basis_ja ? '<blockquote><p>' + esc(p.basis_ja) + '</p><footer>' + (p.brand === 'VAXEE' ? '公式発表の内容(ニュース・公式Xから要約)' : 'メーカーの説明を要約') + (p.rating_note && (p.speed_rating != null) ? '。段階表示: ' + esc(p.rating_note) : '') + '</footer></blockquote>' : '') +
      '<dl>' + row('サイズ', p.sizes.map(function (z) { return '<span class="pm-zr"><b>' + esc(z.label || 'ワンサイズ') + '</b>' + z.w + '×' + z.d + (z.t != null ? '×' + z.t : '') + 'mm</span>'; }).join('')) +
      row('表面', esc(p.surface_ja || SURF[p.surface])) + row('裏面', esc(p.base_ja)) + row('硬さ', p.hardness ? HARD[p.hardness] + (p.hardness_note ? '<small>' + esc(p.hardness_note) + '</small>' : '') : '公式に表記なし') +
      row('ふち', esc(p.edge_ja)) + row('汗・湿気', esc(p.humidity_ja)) + row('手入れ', esc(p.care_ja)) + row('ソール', esc(p.sole_ja)) + row('発売', p.release ? p.release + '年' : '') + row('価格', price(p)) +
      row('販売状況', esc(p.status_ja) + (p.jp_ja ? '<small>' + esc(p.jp_ja) + '</small>' : '')) + (suc ? row('後継', '<button type="button" class="pm-l" data-open="' + suc.id + '">' + esc(suc.brand + ' ' + suc.fname) + '</button>') : '') +
      row('プロの使用', p.pro ? 'VALORANT のプロ708人中 ' + p.pro[1] + '人(ProSettings、2026年12月。硬さの区別なし)' : '') + (p.unsure_ja ? row('注意', esc(p.unsure_ja)) : '') +
      row('出典', p.url ? '<a href="' + esc(p.url) + '" rel="noopener" target="_blank">' + (p.brand === 'VAXEE' ? '公式サイト' : '公式の製品ページ') + '</a>' : '') + '</dl>' +
      '<div class="pm-d-f"><button type="button" class="pm-b on" data-cmp="' + p.id + '">比べる</button><button type="button" class="pm-b" data-desk="' + p.id + '">机に置く</button><button type="button" class="pm-b" data-cur="' + p.id + '">いま使っている</button>' + shops(p) + '</div>' +
      (sim.length ? '<h3>' + (p.status === 'ended' ? '代わりに選べる、近いパッド' : '近いパッド') + '</h3><ul class="pm-sim">' + sim.map(function (x) { return '<li><button type="button" data-open="' + x.q.id + '"><small>' + esc(x.q.brand) + '</small><b>' + esc(x.q.name) + '</b>' + meter(x.q) + '</button></li>'; }).join('') + '</ul><p class="small">滑りの位置・素材・硬さ・大きさの近さで選んでいます。触り心地が同じという意味ではありません。</p>' : '');
    if (!DLG.open) DLG.showModal(); $('pmDlgB').scrollTop = 0; DLG.scrollTop = 0;
  }

  /* ---------- くらべる ---------- */
  var C = [{ id: '', z: 0 }, { id: '', z: 0 }, { id: '', z: 0 }];
  function options(sel, head) {
    var g = {}; PADS.forEach(function (p) { (g[p.brand] = g[p.brand] || []).push(p); });
    return '<option value="">' + head + '</option>' + Object.keys(g).sort(function (a, b) { return g[b].length - g[a].length; }).map(function (b) {
      return '<optgroup label="' + esc(b) + '">' + g[b].map(function (p) { return '<option value="' + p.id + '"' + (p.id === sel ? ' selected' : '') + '>' + esc(p.brand + ' ' + p.name) + (p.status === 'ended' ? '(販売終了)' : '') + '</option>'; }).join('') + '</optgroup>';
    }).join('');
  }
  function common(p) { var i = p.sizes.findIndex(function (z) { return z.w >= 440 && z.w <= 510; }); return i < 0 ? p.sizes.indexOf(big(p)) : i; }
  function compare(url) {
    var sel = C.map(function (c, i) { $('p' + i).value = c.id; return BY[c.id] ? { p: BY[c.id], z: BY[c.id].sizes[c.z] || BY[c.id].sizes[0], i: i } : null; }).filter(Boolean);
    C.forEach(function (c, i) {
      var p = BY[c.id]; $('z' + i).hidden = !p;
      if (p) $('z' + i).innerHTML = p.sizes.map(function (z, j) { return '<option value="' + j + '"' + (j === c.z ? ' selected' : '') + '>' + esc((z.label ? z.label + ' ' : '') + z.w / 10 + '×' + z.d / 10 + 'cm') + '</option>'; }).join('');
    });
    if (!sel.length) { $('padSize').innerHTML = ''; $('padTable').innerHTML = '<p class="pm-none">比べたいパッドを選んでください。</p>'; return; }
    var mw = 50, md = 45; sel.forEach(function (s) { mw = Math.max(mw, s.z.w / 10); md = Math.max(md, s.z.d / 10); }); mw = Math.ceil(mw / 10) * 10; md = Math.ceil(md / 10) * 10;
    var k = 900 / mw, g = '', H = md * k; for (var x = 0; x <= mw; x += 10) g += '<path d="M' + x * k + ' 0V' + H + '"/>'; for (var y = 0; y <= md; y += 10) g += '<path d="M0 ' + y * k + 'H900"/>';
    var ln = S.cm / 2 * k;
    $('padSize').innerHTML = '<svg viewBox="-4 -4 908 ' + (H + 78) + '" class="pm-ov' + (mw > 70 ? ' wide' : '') + '"><g class="g">' + g + '</g>' + sel.map(function (s) {
      return '<rect x="0" y="0" width="' + s.z.w / 10 * k + '" height="' + s.z.d / 10 * k + '" rx="8" fill="' + COL[s.i] + '" fill-opacity=".06" stroke="' + COL[s.i] + '" stroke-width="4"' + (s.i ? ' stroke-dasharray="' + (s.i === 1 ? '18 8' : '6 7') + '"' : '') + '/>';
    }).join('') + (ln <= 900 ? '<path d="M0 ' + (H + 18) + 'H' + ln + 'M0 ' + (H + 8) + 'v20M' + ln + ' ' + (H + 8) + 'v20" class="tn"/><text x="4" y="' + (H + 62) + '" class="tt">180°振り向く長さ ' + nf(S.cm / 2) + 'cm</text>' : '') + '</svg>' +
      '<ul class="pm-lg">' + sel.map(function (s) { return '<li><i style="background:' + COL[s.i] + '"></i><b>' + esc(s.p.nick) + '</b>' + s.z.w / 10 + '×' + s.z.d / 10 + 'cm<small>面積 ' + nf(s.z.w * s.z.d / 100, 0) + 'cm²</small></li>'; }).join('') + '</ul>';
    var rows = [
      ['滑りの位置', function (s) { return meter(s.p) + (s.p.basis_ja ? '<small>' + esc(s.p.basis_ja) + '</small>' : ''); }, function (s) { return s.p.step; }],
      ['素材', function (s) { return SURF[s.p.surface] + '<small>' + esc(s.p.surface_ja || '') + '</small>'; }, function (s) { return s.p.surface; }],
      ['硬さ', function (s) { return s.p.hardness ? HARD[s.p.hardness] + (s.p.hardness_note ? '<small>' + esc(s.p.hardness_note) + '</small>' : '') : '—<small>公式に表記なし</small>'; }, function (s) { return s.p.hardness; }],
      ['厚み', function (s) { return s.z.t != null ? nf(s.z.t) + 'mm' : '—<small>公式に確認できず</small>'; }, function (s) { return s.z.t; }],
      ['サイズ展開', function (s) { return s.p.sizes.map(function (z) { return esc((z.label ? z.label + ' ' : '') + z.w / 10 + '×' + z.d / 10); }).join('<br>'); }],
      ['裏面', function (s) { return esc(s.p.base_ja || '—'); }], ['ふち', function (s) { return esc(s.p.edge_ja || '—'); }],
      ['汗・湿気', function (s) { return esc(s.p.humidity_ja || '—'); }], ['手入れ', function (s) { return esc(s.p.care_ja || '—'); }],
      ['価格', function (s) { return price(s.p) || '—'; }],
      ['販売状況', function (s) { return (s.p.status === 'ended' ? '<b class="pm-end">販売終了</b>' : s.p.status === 'unknown' ? '未確認' : s.p.jp === 'import' ? '海外で販売' : '販売中') + '<small>' + esc(s.p.jp_ja || '') + '</small>'; }],
      ['詳しく', function (s) { return '<button type="button" class="pm-l" data-open="' + s.p.id + '">仕様と出典</button>'; }],
      ['お店で見る <span class="prtag">PR</span>', function (s) { return shops(s.p) || '—'; }]
    ];
    $('padTable').innerHTML = '<table class="pm-cmp n' + sel.length + '"><thead><tr><th></th>' + sel.map(function (s) { return '<th scope="col"><i style="background:' + COL[s.i] + '"></i><small>' + esc(s.p.brand) + '</small><b>' + esc(s.p.name) + '</b></th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) { var d = r[2] && sel.length > 1 && sel.some(function (s) { return r[2](s) !== r[2](sel[0]); }); return '<tr' + (d ? ' class="df"' : '') + '><th scope="row">' + r[0] + '</th>' + sel.map(function (s) { return '<td>' + r[1](s) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>';
    if (url) { var q = new URLSearchParams(); sel.forEach(function (s) { q.append('p', s.p.id); q.append('z', s.p.sizes.indexOf(s.z)); }); try { history.replaceState(null, '', '?' + q + location.hash); } catch (e) {} }
  }
  function addCompare(id) {
    var i = C.findIndex(function (c) { return c.id === id; });
    if (demo) { C.forEach(function (c) { c.id = ''; }); demo = false; i = -1; }
    if (i < 0) { var k = C.findIndex(function (c) { return !c.id; }); if (k < 0) { C.shift(); C.push({}); k = 2; } C[k] = { id: id, z: common(BY[id]) }; }
    compare(true); go('padCompareSec');
  }
  var demo = false;
  function go(id) { var e = $(id), r = matchMedia('(prefers-reduced-motion:reduce)').matches; e.scrollIntoView({ behavior: r ? 'auto' : 'smooth', block: 'start' }); }

  /* ---------- フォーム ---------- */
  function fill() {
    ['want', 'game', 'feel', 'hum', 'hard', 'surf', 'kb'].forEach(function (k) { var e = document.querySelector('input[name="' + k + '"][value="' + S[k] + '"]'); if (e) e.checked = true; });
    $('fJp').checked = S.jp === '1'; $('fCur').value = S.cur; nums();
  }
  function nums(except) { ['cm', 'dw', 'dd'].forEach(function (k) { [k, k + 'R'].forEach(function (i) { if ($(i) !== except) $(i).value = S[k]; }); }); $('cmNote').textContent = S.cm < 25 ? 'ハイセンシ寄り(手首中心)' : S.cm < 45 ? 'ふつうの範囲' : 'ローセンシ寄り(腕中心)'; }
  function run() { save(); diagnose(); desk(); compare(false); }
  function calc() {
    var A = window.AimCalc, g = A && A.byId($('cG').value), d = parseFloat($('cD').value), s = parseFloat($('cS').value);
    if (!g || !(d > 0) || !(s > 0)) { $('cOut').textContent = 'DPI と感度を入れると、上の振り向きに入ります。'; return; }
    var v = A.cm360(g, d, s); if (!isFinite(v)) return;
    $('cOut').textContent = '振り向き ' + nf(v) + 'cm' + (v < 10 || v > 120 ? '(10〜120cm の範囲で計算します)' : ''); put('cm', Math.round(v * 10) / 10); nums(); run();
  }
  function copy(t, b) { var o = b.dataset.t || (b.dataset.t = b.textContent), done = function (m) { b.textContent = m; setTimeout(function () { b.textContent = o; }, 1800); }; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { done('コピーしました'); }, function () { window.prompt('このリンクをコピーしてください', t); }); }

  function init() {
    document.body.insertAdjacentHTML('beforeend', DEFS + '<dialog class="pm-dlg app" id="pmDlg" aria-labelledby="pmDlgT"><button type="button" class="pm-x" aria-label="閉じる">×</button><div id="pmDlgB"></div></dialog>');
    DLG = $('pmDlg');
    var q = new URLSearchParams(location.search), ps = q.getAll('p').filter(function (x) { return BY[x]; }), zs = q.getAll('z');
    load(q);
    $('fCur').innerHTML = options('', '選ばない(条件から探す)'); $('dkPad').innerHTML = options('', 'パッドを選ぶ');
    [0, 1, 2].forEach(function (i) {
      $('p' + i).innerHTML = options('', '— 選んでください —');
      $('p' + i).addEventListener('change', function () { demo = false; C[i] = { id: this.value, z: this.value ? common(BY[this.value]) : 0 }; compare(true); });
      $('z' + i).addEventListener('change', function () { C[i].z = +this.value; compare(true); });
    });
    if (!ps.length) { demo = true; ps = ['artisan-zero-fx-soft', 'pulsar-es-saturn-pro-soft', 'razer-gigantus-v2'].filter(function (x) { return BY[x]; }); zs = []; }
    ps.slice(0, 3).forEach(function (id, i) { C[i] = { id: id, z: zs[i] != null && BY[id].sizes[+zs[i]] ? +zs[i] : common(BY[id]) }; });
    if (window.AimCalc) {
      $('cG').innerHTML = AimCalc.GAMES.map(function (g) { return '<option value="' + g.id + '">' + esc(g.name) + '</option>'; }).join('');
      try { var t = new URLSearchParams(localStorage.getItem('uaim.turn.v1') || ''); if (t.get('g') && AimCalc.byId(t.get('g'))) $('cG').value = t.get('g'); if (t.get('dpi')) $('cD').value = t.get('dpi'); if (t.get('s')) $('cS').value = t.get('s'); } catch (e) {}
      ['cG', 'cD', 'cS'].forEach(function (k) { $(k).addEventListener('input', calc); });
      $('cBox').addEventListener('toggle', function () { if (this.open) calc(); });
    } else $('cBox').hidden = true;
    var bn = {}; PADS.forEach(function (p) { bn[p.brand] = (bn[p.brand] || 0) + 1; });
    $('lBrand').innerHTML = '<option value="">メーカーすべて</option>' + Object.keys(bn).sort(function (a, b) { return bn[b] - bn[a]; }).map(function (b) { return '<option>' + esc(b) + '</option>'; }).join('');
    fill();
    $('padForm').addEventListener('change', function (e) {
      var t = e.target; if (/^c[GDS]$/.test(t.id)) return;
      if (t.type === 'radio') put(t.name, t.value); if (t.id === 'fJp') S.jp = t.checked ? '1' : '0'; if (t.id === 'fCur') { put('cur', t.value); }
      if (RANGE[t.id.replace(/R$/, '')]) { put(t.id.replace(/R$/, ''), t.value); nums(); }
      D.auto = true; run();
    });
    $('padForm').addEventListener('input', function (e) { var k = e.target.id.replace(/R$/, ''); if (RANGE[k] && +e.target.value >= RANGE[k][0]) { put(k, e.target.value); nums(e.target); run(); } });
    $('dkPad').addEventListener('change', function () { if (!BY[this.value]) return; D = { id: this.value, z: Math.max(0, BY[this.value].sizes.indexOf((bestSize(BY[this.value]) || {}).z)), auto: false }; desk(); });
    $('mapEnd').addEventListener('change', mapView); $('mapMore').addEventListener('click', function () { mapAll = true; mapView(); });
    document.querySelectorAll('#padFilters .chips').forEach(function (c) {
      c.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; c.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); }); F[c.dataset.k] = b.dataset.v; SHOW = 12; cards(); });
    });
    [['lQ', 'q', 'input'], ['lBrand', 'brand', 'change'], ['lBuy', 'buy', 'change'], ['lSort', 'sort', 'change'], ['lHard', 'hardness', 'change'], ['lWide', 'wide', 'change']].forEach(function (x) { $(x[0]).addEventListener(x[2], function () { F[x[1]] = this.value.trim(); if (x[1] === 'q' && F.q) { F.buy = ''; $('lBuy').value = ''; } SHOW = 12; cards(); }); });
    $('padMore').addEventListener('click', function () { SHOW += 24; cards(); });
    $('shareD').addEventListener('click', function () { var o = new URLSearchParams(); Object.keys(S).forEach(function (k) { if (S[k] !== '') o.set(k, S[k]); }); copy(location.origin + location.pathname + '?' + o, this); });
    $('shareC').addEventListener('click', function () { var o = new URLSearchParams(); C.forEach(function (c) { if (c.id) { o.append('p', c.id); o.append('z', c.z); } }); copy(location.origin + location.pathname + '?' + o + '#padCompareSec', this); });
    document.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; var d = b.dataset;
      if (d.open) open(d.open);
      else if (d.cmp) { if (DLG.open) DLG.close(); addCompare(d.cmp); }
      else if (d.desk) { if (DLG.open) DLG.close(); var p = BY[d.desk], bs = bestSize(p); D = { id: p.id, z: d.z != null ? +d.z : bs ? p.sizes.indexOf(bs.z) : common(p), auto: false }; desk(); go('deskSec'); }
      else if (d.dz) { D.z = +d.dz; D.auto = false; desk(); }
      else if (d.cur) { DLG.close(); S.cur = d.cur; D.auto = true; fill(); run(); go('diag'); }
      else if (b.id === 'fReset') { F = { q: '', step: '', surface: '', hardness: '', brand: '', buy: '1', wide: '', sort: 'pop' }; $('lQ').value = ''; ['lBrand', 'lHard', 'lWide'].forEach(function (i) { $(i).value = ''; }); $('lBuy').value = '1'; $('lSort').value = 'pop'; document.querySelectorAll('#padFilters .chips').forEach(function (c) { c.querySelectorAll('button').forEach(function (x, i) { x.setAttribute('aria-pressed', i === 0); }); }); cards(); }
    });
    DLG.querySelector('.pm-x').addEventListener('click', function () { DLG.close(); });
    DLG.addEventListener('click', function (e) { if (e.target === DLG) DLG.close(); });
    diagnose(); desk(); mapView(); cards(); compare(false);
    document.documentElement.classList.add('pm-on');
    if (!demo && !location.hash) setTimeout(function () { $('padCompareSec').scrollIntoView(); }, 60);
  }
  init();
  window.PadTool = { S: S, pick: pick, sizeInfo: sizeInfo, similar: similar, BY: BY };
})();
