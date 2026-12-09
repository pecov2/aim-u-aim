/*
 * CPU・GPU の相性チェッカー
 * 推定のしかた(ページにも同じ説明を載せている)
 * - GPU 側の fps: ランキングの「重い19タイトルの平均 fps」(解像度別)
 * - CPU 側の上限 fps: RTX 5090 を 1080p で使ったときは CPU が上限になりやすいので、
 *   「Ryzen 7 9800X3D + RTX 5090 の 1080p 平均 fps(203.8)」を 9800X3D の上限とみなし、CPU の性能 % で比例させる
 * - 推定 fps = 2つの小さい方。どちらが小さいかで「ボトルネック」を判断する
 */
(function () {
  'use strict';
  var D = window.PCData, $ = function (id) { return document.getElementById(id); };
  var CPU_ANCHOR = 203.8 / 0.97;   // Ryzen 7 9850X3D(100%)相当の CPU 上限 fps
  var RES = { '1080': 'フルHD(1080p)', '1440': 'WQHD(1440p)', '2160': '4K(2160p)' };
  function nf(x, d) { return Number(x).toLocaleString('ja-JP', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function cap(c) { return CPU_ANCHOR * c.pct / 100; }
  function est(c, g, res) { var gf = g.fps[res], cf = cap(c); return { gpu: gf, cpu: cf, fps: Math.min(gf, cf), ratio: gf / cf }; }
  /* 紹介リンク(アフィリエイト): 商品名で各ショップを検索する。ID はサイト共通の公開用 ID */
  var AFF = { amazon: 'aim01-22', rakuten: '1d37b754.97b26f56.1d37b755.887edd0a', vcSid: '3574134', vcPid: '887147799' };
  function shops(name) {
    var q = encodeURIComponent(name), rs = 'https://search.rakuten.co.jp/search/mall/' + q + '/', ys = 'https://shopping.yahoo.co.jp/search?p=' + q;
    var rel = ' rel="sponsored nofollow noopener" target="_blank"';
    return '<span class="shops"><a class="s-am" href="https://www.amazon.co.jp/s?k=' + q + '&tag=' + AFF.amazon + '"' + rel + '>Amazon</a>' +
      '<a class="s-rk" href="https://hb.afl.rakuten.co.jp/hgc/' + AFF.rakuten + '/?pc=' + encodeURIComponent(rs) + '&m=' + encodeURIComponent(rs) + '"' + rel + '>楽天</a>' +
      '<a class="s-yh" href="https://ck.jp.ap.valuecommerce.com/servlet/referral?sid=' + AFF.vcSid + '&pid=' + AFF.vcPid + '&vc_url=' + encodeURIComponent(ys) + '"' + rel + '>Yahoo!</a></span>';
  }
  function byId(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }

  /* ---------- 選択肢 ---------- */
  function fill(sel, list, label) {
    var groups = {};
    list.forEach(function (x) { (groups[x.brand] = groups[x.brand] || []).push(x); });
    sel.innerHTML = Object.keys(groups).map(function (b) {
      return '<optgroup label="' + b + '">' + groups[b].map(function (x) { return '<option value="' + x.id + '">' + label(x) + '</option>'; }).join('') + '</optgroup>';
    }).join('');
  }
  fill($('cpu'), D.cpus, function (c) { return c.name; });
  fill($('gpu'), D.gpus, function (g) { return g.name; });

  /* ---------- 判定 ---------- */
  function esportsHz(c, g) {
    // 当サイトの目安: 競技 FPS(低設定)は CPU で上限が決まりやすい。GPU が極端に弱いときだけ GPU で下げる
    var hz = c.pct >= 85 ? 360 : c.pct >= 72 ? 240 : c.pct >= 60 ? 165 : 144;
    if (g.pct['1080'] < 30) hz = Math.min(hz, 144); else if (g.pct['1080'] < 40) hz = Math.min(hz, 240);
    return hz;
  }
  function psu(c, g) { var w = (g.watt + c.watt + 75) * 1.3; return Math.max(450, Math.ceil(w / 50) * 50); }

  function update() {
    var c = byId(D.cpus, $('cpu').value), g = byId(D.gpus, $('gpu').value), res = $('res').value;
    if (!c || !g) return;
    var e = est(c, g, res);
    $('rFps').textContent = nf(e.fps);
    $('rRes').textContent = RES[res] + '・重いゲームを最高設定';
    // バー: CPU と GPU の上限 fps を並べる
    var mx = Math.max(e.gpu, e.cpu) * 1.08;
    $('barCpu').style.width = (e.cpu / mx * 100) + '%'; $('barGpu').style.width = (e.gpu / mx * 100) + '%';
    $('vCpu').textContent = nf(e.cpu) + ' fps'; $('vGpu').textContent = nf(e.gpu) + ' fps';
    var v, cls, side;
    if (e.ratio > 1.15) { side = 'cpu'; v = 'CPU が先に上限になります(CPU ボトルネック)'; cls = 'cpu'; }
    else if (e.ratio < 0.87) { side = 'gpu'; v = 'GPU が先に上限になります(GPU ボトルネック)'; cls = 'gpu'; }
    else { side = 'both'; v = 'CPU と GPU のバランスが取れています'; cls = 'ok'; }
    var vEl = $('verdict'); vEl.textContent = v; vEl.className = 'pc-verdict ' + cls;
    $('verdictNote').textContent = side === 'cpu'
      ? 'GPU にはまだ余力があります。解像度や画質を上げても fps が下がりにくい組み合わせです。fps をもっと上げたいなら、先に CPU を替えると効果が出やすくなります。'
      : side === 'gpu'
        ? 'CPU にはまだ余力があります。画質や解像度を下げると fps が伸びやすい組み合わせです。fps をもっと上げたいなら、先に GPU を替えると効果が出やすくなります。'
        : 'どちらかだけを替えても、伸びは小さめです。替えるなら両方をそろえて上げるのがおすすめです。';
    // 競技 FPS の目安
    var hz = esportsHz(c, g);
    $('rHz').textContent = hz === 360 ? '360Hz 以上' : hz + 'Hz';
    $('rHzNote').textContent = 'VALORANT・CS2・Apex などを低設定で遊ぶ場合の目安です。競技 FPS は軽いぶん CPU で上限が決まりやすいため、主に CPU の性能から判断しています。';
    $('toHz').href = '/app/hz/';
    // 電源
    var w = psu(c, g);
    $('rPsu').textContent = nf(w) + ' W 以上';
    $('rPsuNote').textContent = 'GPU ' + g.watt + 'W + CPU 最大 ' + c.watt + 'W + その他 約75W に、約3割の余裕を足した目安です。GPU メーカーの推奨値とあわせて確認してください。';
    // 乗り換え
    upgrades(c, g, res, side, e);
    syncUrl();
  }

  function upgrades(c, g, res, side, e) {
    var out = [];
    if (side !== 'gpu') {   // CPU を替えると伸びる
      D.cpus.filter(function (x) { return x.pct >= c.pct * 1.08; }).sort(function (a, b) { return a.pct - b.pct; }).slice(0, 3).forEach(function (x) {
        var n = est(x, g, res); if (n.fps > e.fps * 1.03) out.push({ kind: 'CPU', name: x.name, fps: n.fps, note: x.arch });
      });
    }
    if (side !== 'cpu') {   // GPU を替えると伸びる
      D.gpus.filter(function (x) { return x.pct[res] >= g.pct[res] * 1.15; }).sort(function (a, b) { return a.msrp - b.msrp || b.pct[res] - a.pct[res]; }).slice(0, 3).forEach(function (x) {
        var n = est(c, x, res); if (n.fps > e.fps * 1.03) out.push({ kind: 'GPU', name: x.name, fps: n.fps, note: '発売時 $' + nf(x.msrp) });
      });
    }
    $('upList').innerHTML = out.length ? out.map(function (u) {
      return '<li><span class="up-k">' + u.kind + '</span><b>' + u.name + '</b><span class="up-n">' + u.note + '</span><span class="up-f">約 ' + nf(u.fps) + ' fps <em>(+' + nf((u.fps / e.fps - 1) * 100) + '%)</em></span><span class="up-shop">' + shops(u.name) + '</span></li>';
    }).join('') : '<li class="up-none">この組み合わせは、すでに上位です。乗り換えより、設定の見直しで fps を安定させるのがおすすめです。</li>';
  }

  /* ---------- 性能表 ---------- */
  var gres = '1080';
  function drawTables() {
    var gs = D.gpus.slice().sort(function (a, b) { return b.pct[gres] - a.pct[gres]; });
    var sel = $('gpu').value, selc = $('cpu').value;
    $('gpuTbl').innerHTML = gs.map(function (g) {
      return '<tr class="' + (g.id === sel ? 'src' : '') + '"><td>' + g.name + '</td><td class="barcell"><span class="pbar"><i style="width:' + g.pct[gres] + '%"></i></span><b>' + nf(g.pct[gres], 1) + '%</b></td><td class="num">' + nf(g.fps[gres], 1) + '</td><td class="num">' + g.watt + 'W</td><td class="num">$' + nf(g.msrp) + '</td><td>' + shops(g.name) + '</td></tr>';
    }).join('');
    $('cpuTbl').innerHTML = D.cpus.map(function (c) {
      return '<tr class="' + (c.id === selc ? 'src' : '') + '"><td>' + c.name + '</td><td class="barcell"><span class="pbar"><i style="width:' + c.pct + '%"></i></span><b>' + nf(c.pct, 1) + '%</b></td><td>' + c.arch + '</td><td class="num">' + c.cores + '</td><td class="num">' + c.watt + 'W</td><td>' + shops(c.name) + '</td></tr>';
    }).join('');
  }
  document.querySelectorAll('#gresTabs button').forEach(function (b) {
    b.onclick = function () { gres = b.dataset.r; document.querySelectorAll('#gresTabs button').forEach(function (x) { x.setAttribute('aria-selected', x === b); }); drawTables(); };
  });

  /* ---------- URL ---------- */
  function syncUrl() {
    var q = new URLSearchParams(); q.set('cpu', byId(D.cpus, $('cpu').value).name); q.set('gpu', byId(D.gpus, $('gpu').value).name); q.set('res', $('res').value);
    try { history.replaceState(null, '', '?' + q.toString()); } catch (e) {}
  }
  function readUrl() {
    var q = new URLSearchParams(location.search);
    function find(list, n) { for (var i = 0; i < list.length; i++) if (list[i].name === n) return list[i].id; return null; }
    $('cpu').value = find(D.cpus, q.get('cpu')) || find(D.cpus, 'Ryzen 7 7800X3D');
    $('gpu').value = find(D.gpus, q.get('gpu')) || find(D.gpus, 'GeForce RTX 5070');
    if (q.get('res') && RES[q.get('res')]) $('res').value = q.get('res');
  }

  ['cpu', 'gpu', 'res'].forEach(function (id) { $(id).addEventListener('change', function () { update(); drawTables(); }); });
  readUrl(); update(); drawTables();
})();
