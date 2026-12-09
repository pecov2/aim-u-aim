/*
 * マウスパッド比較・診断
 * 位置(滑り⇄止め)は、メーカーが公表している滑り・止めの値があればそれから、なければメーカーの分類(スピード / バランス / コントロール)から決める。
 */
(function () {
  'use strict';
  var PADS = (window.PadData || []).slice().sort(function (a, b) { return (a.brand + a.name).localeCompare(b.brand + b.name); });
  var $ = function (id) { return document.getElementById(id); };
  var COLORS = ['#17181C', '#FF5A1F', '#1F6FEB'];
  var TYPE = { speed: 'スピード系', balance: 'バランス系', control: 'コントロール系' };
  var SURF = { cloth: '布', hybrid: 'ハイブリッド', glass: 'ガラス', plastic: '樹脂' };
  var HARD = { soft: 'やわらかめ', mid: 'ふつう', hard: 'かため' };
  var TV = { control: -0.6, balance: 0, speed: 0.6 };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function nf(x) { return x == null ? '—' : Number(x).toLocaleString('ja-JP', { maximumFractionDigits: 1 }); }
  function byId(id) { for (var i = 0; i < PADS.length; i++) if (PADS[i].id === id) return PADS[i]; return null; }

  var AFF = { amazon: 'aim01-22', rakuten: '1d37b754.97b26f56.1d37b755.887edd0a', vcSid: '3574134', vcPid: '887147799' };
  function shops(name) {
    var q = encodeURIComponent(name), rs = 'https://search.rakuten.co.jp/search/mall/' + q + '/', ys = 'https://shopping.yahoo.co.jp/search?p=' + q;
    var rel = ' rel="sponsored nofollow noopener" target="_blank"';
    return '<span class="shops"><a class="s-am" href="https://www.amazon.co.jp/s?k=' + q + '&tag=' + AFF.amazon + '"' + rel + '>Amazon</a>' +
      '<a class="s-rk" href="https://hb.afl.rakuten.co.jp/hgc/' + AFF.rakuten + '/?pc=' + encodeURIComponent(rs) + '&m=' + encodeURIComponent(rs) + '"' + rel + '>楽天</a>' +
      '<a class="s-yh" href="https://ck.jp.ap.valuecommerce.com/servlet/referral?sid=' + AFF.vcSid + '&pid=' + AFF.vcPid + '&vc_url=' + encodeURIComponent(ys) + '"' + rel + '>Yahoo!</a></span>';
  }

  /* 滑り⇄止めの位置: -1(止め) 〜 +1(滑り)。rated=true はメーカー公表値から */
  function pos(p) {
    // 滑りと止めの両方が公表されているときだけ値から。片方だけのときは、メーカーの分類の帯に置く
    if (p.speed_rating != null && p.stop_rating != null) return { v: Math.max(-1, Math.min(1, (p.speed_rating - p.stop_rating) / 10)), rated: true };
    if (p.type in TV) return { v: TV[p.type], rated: false };
    return null;
  }
  function short(n) { n = n.replace(/^NINJA FX\s*/, '').replace(/\s*\((MID|Soft)\)$/i, '').replace(/\s+[A-Z-]{3,}$/, ''); return n.length > 16 ? n.slice(0, 15) + '…' : n; }
  function maxSize(p) { return (p.sizes || []).reduce(function (a, s) { return !a || s.w * s.d > a.w * a.d ? s : a; }, null); }
  function sizesText(p) { return (p.sizes || []).map(function (s) { return (s.label ? s.label + ' ' : '') + s.w + '×' + s.d + (s.t ? '×' + s.t : '') + 'mm'; }).join(' / '); }
  function tag(p) { return p.type ? '<span class="pd-t pd-' + p.type + '">' + TYPE[p.type] + '</span>' : ''; }

  /* ---------- 診断 ---------- */
  function answers() {
    var f = $('padForm'), g = function (n) { var x = f.querySelector('input[name=' + n + ']:checked'); return x ? x.value : ''; };
    return { sens: g('sens'), game: g('game'), feel: g('feel'), hum: g('hum'), desk: +g('desk'), hard: g('hard') };
  }
  function diagnose() {
    var a = answers(), t = 0, why = [];
    if (a.sens === 'low') { t += 0.3; why.push('腕全体で大きく動かすので、軽い力で動かせる方が疲れにくい'); }
    if (a.sens === 'high') { t -= 0.3; why.push('手首の小さな動きで狙うので、止めやすさが効く'); }
    if (a.game === 'tac') { t -= 0.25; why.push('止めて撃つゲームは、ピタッと止まる方が狙いやすい'); }
    if (a.game === 'trk') { t += 0.25; why.push('敵を追い続けるゲームは、なめらかに動かせる方が合わせやすい'); }
    if (a.feel === 'stop') { t -= 0.35; why.push('止めやすさを重視'); }
    if (a.feel === 'glide') { t += 0.35; why.push('軽く速い操作感を重視'); }
    t = Math.max(-1, Math.min(1, t));
    var kind = t <= -0.3 ? 'control' : t >= 0.3 ? 'speed' : 'balance';
    var ranked = PADS.map(function (p) {
      var ps = pos(p), s = 100, notes = [];
      if (ps) s -= Math.abs(ps.v - t) * 45; else s -= 25;
      if (a.hum === 'yes') {
        if (p.surface === 'hybrid' || p.surface === 'glass' || p.surface === 'plastic') { s += 8; notes.push('湿気の影響を受けにくい素材'); }
        else if (p.humidity) { s += 4; notes.push('湿気対策の説明あり'); }
      }
      if (a.hard !== 'any' && p.hardness) { if (p.hardness === a.hard) { s += 6; notes.push('希望の硬さ'); } else s -= 6; }
      var fit = (p.sizes || []).filter(function (z) { return z.d <= a.desk; });
      if (!fit.length) { s -= 30; notes.push('机に収まるサイズがない'); }
      else if (a.desk < 9000) notes.push('置けるサイズ: ' + fit.map(function (z) { return z.label || (z.w + '×' + z.d); }).join(' / '));
      return { p: p, s: Math.round(Math.max(0, Math.min(100, s))), notes: notes };
    }).sort(function (x, y) { return y.s - x.s; });
    var pct = Math.round((t + 1) * 50);
    $('padResult').innerHTML =
      '<span class="lbl">あなたに合いそうなタイプ</span><span class="big">' + TYPE[kind] + '</span>' +
      '<div class="pd-meter"><i style="left:' + pct + '%"></i></div><div class="pd-meter-l"><span>止め寄り</span><span>中間</span><span>滑り寄り</span></div>' +
      '<p class="pd-why">' + (why.length ? why.map(esc).join('。') + '。' : '強いこだわりがなければ、中間のバランス系から試すのが失敗しにくい選び方です。') + '</p>';
    $('padRank').innerHTML = ranked.slice(0, 5).map(function (r, i) {
      var p = r.p;
      return '<li><span class="pd-n">' + (i + 1) + '</span><span class="pd-b"><small>' + esc(p.brand) + '</small><b>' + esc(p.name) + '</b>' +
        '<span class="pd-tags">' + tag(p) + (p.surface ? '<span>' + SURF[p.surface] + '</span>' : '') + (p.hardness ? '<span>' + HARD[p.hardness] + '</span>' : '') + '</span>' +
        (r.notes.length ? '<span class="pd-note">' + r.notes.map(esc).join(' ・ ') + '</span>' : '') + '</span>' +
        '<span class="pd-s">' + r.s + '<small>点</small></span>' +
        '<span class="pd-act"><button type="button" data-cmp="' + p.id + '">比べる</button>' + shops(p.brand + ' ' + p.name) + '</span></li>';
    }).join('');
  }

  /* ---------- 滑りと止めの位置 ---------- */
  function spectrum() {
    var W = 900, pad = 40, rows = [], items = PADS.map(function (p) { return { p: p, ps: pos(p) }; }).filter(function (x) { return x.ps; })
      .sort(function (a, b) { return a.ps.v - b.ps.v; });
    var placed = [];
    items.forEach(function (x) {
      var px = pad + (x.ps.v + 1) / 2 * (W - pad * 2), lane = 0;
      while (placed.some(function (q) { return q.lane === lane && Math.abs(q.x - px) < 150; })) lane++;
      placed.push({ x: px, lane: lane, it: x });
    });
    var lanes = placed.reduce(function (m, q) { return Math.max(m, q.lane); }, 0) + 1, H = 70 + lanes * 34;
    var band = function (a, b, c, t) { var x1 = pad + (a + 1) / 2 * (W - pad * 2), x2 = pad + (b + 1) / 2 * (W - pad * 2); return '<rect x="' + x1 + '" y="34" width="' + (x2 - x1) + '" height="' + (H - 40) + '" fill="' + c + '"/><text x="' + (x1 + x2) / 2 + '" y="24" class="bl">' + t + '</text>'; };
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="pd-svg">' +
      band(-1, -0.3, '#F4F2EE', 'コントロール系(止め寄り)') + band(-0.3, 0.3, '#FFFFFF', 'バランス系') + band(0.3, 1, '#FFF1EA', 'スピード系(滑り寄り)') +
      placed.map(function (q) {
        var y = 52 + q.lane * 34, p = q.it.p;
        return '<g class="pt" data-id="' + p.id + '"><circle cx="' + q.x + '" cy="' + y + '" r="6" ' + (q.it.ps.rated ? 'fill="#17181C"' : 'fill="#fff" stroke="#17181C" stroke-width="1.6"') + '/>' +
          '<text x="' + (q.x + 11) + '" y="' + (y + 4) + '">' + esc(short(p.name)) + '</text></g>';
      }).join('') + '</svg>';
    $('padSpectrum').innerHTML = svg;
  }

  /* ---------- 一覧 ---------- */
  var filt = { type: '', surface: '', hardness: '' };
  function cards() {
    $('padCards').innerHTML = PADS.filter(function (p) {
      return (!filt.type || p.type === filt.type) && (!filt.surface || p.surface === filt.surface) && (!filt.hardness || p.hardness === filt.hardness);
    }).map(function (p) {
      var bars = (p.speed_rating != null || p.stop_rating != null) ?
        '<div class="pd-bars">' + (p.speed_rating != null ? '<span>滑り<i><b style="width:' + p.speed_rating * 10 + '%"></b></i></span>' : '') +
        (p.stop_rating != null ? '<span>止め<i><b style="width:' + p.stop_rating * 10 + '%"></b></i></span>' : '') + '<small>メーカー公表: ' + esc(p.rating_note || '') + '</small></div>' : '';
      return '<article class="pd-card"><small>' + esc(p.brand) + '</small><h3>' + esc(p.name) + '</h3>' +
        '<p class="pd-tags">' + tag(p) + (p.surface ? '<span>' + SURF[p.surface] + '</span>' : '') + (p.hardness ? '<span>' + HARD[p.hardness] + (p.hardness_note ? '(' + esc(p.hardness_note) + ')' : '') + '</span>' : '') + '</p>' +
        bars + '<dl><dt>サイズ</dt><dd>' + esc(sizesText(p)) + '</dd>' + (p.surface_note ? '<dt>表面</dt><dd>' + esc(p.surface_note) + '</dd>' : '') + (p.base ? '<dt>裏面</dt><dd>' + esc(p.base) + '</dd>' : '') + '</dl>' +
        '<div class="pd-cact"><button type="button" data-cmp="' + p.id + '">比べる</button>' + shops(p.brand + ' ' + p.name) + '</div></article>';
    }).join('') || '<p class="small">条件に合う製品がありません。</p>';
  }

  /* ---------- 比較 ---------- */
  function options(selected) {
    var groups = {};
    PADS.forEach(function (p) { (groups[p.brand] = groups[p.brand] || []).push(p); });
    return '<option value="">— 選んでください —</option>' + Object.keys(groups).map(function (b) {
      return '<optgroup label="' + esc(b) + '">' + groups[b].map(function (p) { return '<option value="' + p.id + '"' + (p.id === selected ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</optgroup>';
    }).join('');
  }
  function compare() {
    var sel = [0, 1, 2].map(function (i) { return byId($('p' + i).value); }).filter(Boolean);
    // 大きさの重ね図
    var mw = 1000, md = 500;
    sel.forEach(function (p) { var z = maxSize(p); if (z) { mw = Math.max(mw, z.w); md = Math.max(md, z.d); } });
    var s = 640 / mw, padg = 24, W = mw * s + padg * 2, H = md * s + padg * 2, g = '';
    for (var x = 0; x <= mw; x += 100) g += '<path d="M' + (padg + x * s) + ' ' + padg + 'V' + (H - padg) + '" class="g"/>';
    for (var y = 0; y <= md; y += 100) g += '<path d="M' + padg + ' ' + (padg + y * s) + 'H' + (W - padg) + '" class="g"/>';
    var rects = sel.map(function (p, i) {
      var z = maxSize(p); if (!z) return '';
      return '<rect x="' + padg + '" y="' + padg + '" width="' + z.w * s + '" height="' + z.d * s + '" rx="6" fill="' + COLORS[i] + '" fill-opacity=".05" stroke="' + COLORS[i] + '" stroke-width="2.2"/>' +
        '<text x="' + (padg + z.w * s - 6) + '" y="' + (padg + z.d * s - 8 - i * 0) + '" text-anchor="end" class="lab" fill="' + COLORS[i] + '">' + esc((z.label ? z.label + ' ' : '') + z.w + '×' + z.d) + '</text>';
    }).join('');
    $('padSize').innerHTML = sel.length ? '<svg viewBox="0 0 ' + W + ' ' + H + '" class="mc-svg pd-szsvg">' + g + rects + '</svg>' : '';
    if (!sel.length) { $('padTable').innerHTML = ''; return; }
    var rows = [
      ['タイプ', function (p) { return p.type ? TYPE[p.type] + (p.type_basis ? '<small>' + esc(p.type_basis) + '</small>' : '') : '—'; }],
      ['表面素材', function (p) { return (p.surface ? SURF[p.surface] : '—') + (p.surface_note ? '<small>' + esc(p.surface_note) + '</small>' : ''); }],
      ['裏面', function (p) { return esc(p.base || '—'); }],
      ['硬さ', function (p) { return p.hardness ? HARD[p.hardness] + (p.hardness_note ? '<small>' + esc(p.hardness_note) + '</small>' : '') : '—'; }],
      ['滑り / 止め', function (p) { return p.speed_rating != null || p.stop_rating != null ? '滑り ' + nf(p.speed_rating) + ' / 止め ' + nf(p.stop_rating) + '<small>メーカー公表(10段階に換算): ' + esc(p.rating_note || '') + '</small>' : '—'; }],
      ['サイズ', function (p) { return (p.sizes || []).map(function (z) { return esc((z.label ? z.label + ': ' : '') + z.w + '×' + z.d + (z.t ? '×' + z.t : '') + 'mm'); }).join('<br>') || '—'; }],
      ['湿気・汗', function (p) { return esc(p.humidity || '—'); }],
      ['ふち', function (p) { return esc(p.edge || '—'); }],
      ['発売', function (p) { return p.release ? p.release + '年' : '—'; }],
      ['公式ページ', function (p) { return p.url ? '<a href="' + esc(p.url) + '" rel="noopener" target="_blank">開く</a>' : '—'; }],
      ['価格を見る <span class="prtag">PR</span>', function (p) { return shops(p.brand + ' ' + p.name); }]
    ];
    $('padTable').innerHTML = '<table class="mc-tbl"><tr><th></th>' + sel.map(function (p, i) { return '<th><span class="dot" style="background:' + COLORS[i] + '"></span>' + esc(p.brand) + '<br><b>' + esc(p.name) + '</b></th>'; }).join('') + '</tr>' +
      rows.map(function (r) { return '<tr><th>' + r[0] + '</th>' + sel.map(function (p) { return '<td>' + r[1](p) + '</td>'; }).join('') + '</tr>'; }).join('') + '</table>';
    var q = new URLSearchParams(); sel.forEach(function (p) { q.append('p', p.id); });
    try { history.replaceState(null, '', '?' + q.toString() + location.hash); } catch (e) {}
  }
  function addCompare(id) {
    var ids = [0, 1, 2].map(function (i) { return $('p' + i).value; });
    if (ids.indexOf(id) < 0) { var k = ids.indexOf(''); if (k < 0) { ids.shift(); ids.push(id); } else ids[k] = id; }
    [0, 1, 2].forEach(function (i) { $('p' + i).value = ids[i] || ''; });
    compare(); $('padCompareSec').scrollIntoView({ behavior: 'smooth' });
  }

  function init() {
    var q = new URLSearchParams(location.search).getAll('p');
    [0, 1, 2].forEach(function (i) { $('p' + i).innerHTML = options(q[i]); $('p' + i).addEventListener('change', compare); });
    $('padForm').addEventListener('change', diagnose);
    document.querySelectorAll('#padFilters .chips').forEach(function (c) {
      c.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        c.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
        filt[c.dataset.k] = b.dataset.v; cards();
      });
    });
    document.addEventListener('click', function (e) { var b = e.target.closest('[data-cmp]'); if (b) addCompare(b.dataset.cmp); });
    $('padSpectrum').addEventListener('click', function (e) { var g = e.target.closest('.pt'); if (g) addCompare(g.dataset.id); });
    diagnose(); spectrum(); cards(); compare();
  }
  init();
})();
