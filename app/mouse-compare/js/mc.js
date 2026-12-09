/*
 * マウス比較(形・スペック・似たマウス)
 * 形は、メーカー公表の 長さ・幅・高さ と 形のタイプ(左右対称 / 右手用エルゴ)から作る「簡易モデル」。
 * 実物の細かな曲線(くびれ・こぶの位置・角度)は表せないので、ページにもそう明記している。
 */
(function () {
  'use strict';
  var MICE = (window.MiceData || []).slice().sort(function (a, b) { return (a.brand + a.name).localeCompare(b.brand + b.name); });
  var $ = function (id) { return document.getElementById(id); };
  var COLORS = ['#17181C', '#FF5A1F', '#1F6FEB'];
  var AFF = { amazon: 'aim01-22', rakuten: '1d37b754.97b26f56.1d37b755.887edd0a', vcSid: '3574134', vcPid: '887147799' };
  function shops(name) {
    var q = encodeURIComponent(name), rs = 'https://search.rakuten.co.jp/search/mall/' + q + '/', ys = 'https://shopping.yahoo.co.jp/search?p=' + q;
    var rel = ' rel="sponsored nofollow noopener" target="_blank"';
    return '<span class="shops"><a class="s-am" href="https://www.amazon.co.jp/s?k=' + q + '&tag=' + AFF.amazon + '"' + rel + '>Amazon</a>' +
      '<a class="s-rk" href="https://hb.afl.rakuten.co.jp/hgc/' + AFF.rakuten + '/?pc=' + encodeURIComponent(rs) + '&m=' + encodeURIComponent(rs) + '"' + rel + '>楽天</a>' +
      '<a class="s-yh" href="https://ck.jp.ap.valuecommerce.com/servlet/referral?sid=' + AFF.vcSid + '&pid=' + AFF.vcPid + '&vc_url=' + encodeURIComponent(ys) + '"' + rel + '>Yahoo!</a></span>';
  }
  function nf(x, d) { return x == null ? '—' : Number(x).toLocaleString('ja-JP', { maximumFractionDigits: d == null ? 1 : d }); }
  function byId(id) { for (var i = 0; i < MICE.length; i++) if (MICE[i].id === id) return MICE[i]; return null; }
  var sel = [];

  /* ---------- 形の簡易モデル ---------- */
  // 上から見た輪郭: 前(t=0)→後ろ(t=1) の位置ごとの、右側・左側の幅(mm)
  function halfW(m, t, side) {
    var W = m.width / 2, ergo = m.shape === 'ergo';
    // 角の丸い四角に近い形(前は少し細く、お尻は丸め)。超楕円で作る
    var u = 2 * t - 1, p = u < 0 ? 3.2 : 2.3;
    var k = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), p)), 1 / p);
    k *= 0.9 + 0.1 * Math.min(1, t / 0.55);                                  // 前は 9 割くらいの幅
    k *= 1 - 0.06 * Math.exp(-Math.pow((t - 0.5) / 0.13, 2));               // つかむあたりのくびれ
    if (ergo) k *= side < 0 ? (0.93 + 0.13 * t) : (1.04 - 0.09 * t);      // 右手用: 左(親指側)が後ろで張り出す
    return Math.max(0, Math.min(1, k)) * W;
  }
  // 横から見た高さ: 前→後ろ。こぶは左右対称で 55%、エルゴで 62% あたり(推定)
  function heightAt(m, t) {
    var peak = m.shape === 'ergo' ? 0.62 : 0.55, H = m.height;
    var f = t < peak ? Math.sin((t / peak) * Math.PI / 2) : Math.cos(((t - peak) / (1 - peak)) * Math.PI / 2 * 0.82);
    var h = (0.34 + 0.66 * Math.pow(f, 1.2)) * H;
    if (t > 0.94) h *= Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.94) / 0.06, 2)));   // お尻の丸み
    if (t < 0.03) h *= 0.6 + 0.4 * (t / 0.03);                                        // 前の角
    return h;
  }
  function outline(m, n) {
    var L = m.length, r = [], l = [];
    for (var i = 0; i <= n; i++) { var t = (1 - Math.cos(Math.PI * i / n)) / 2; r.push([halfW(m, t, 1), t * L]); l.push([-halfW(m, t, -1), t * L]); }
    return r.concat(l.reverse());
  }

  /* ---------- 2D の図(上から / 横から) ---------- */
  function svgTop() {
    var maxL = 140, maxW = 80, s = 3.2, pad = 30;
    var w = maxW * s + pad * 2, h = maxL * s + pad * 2, cx = w / 2;
    var grid = '';
    for (var y = 0; y <= maxL; y += 10) grid += '<path d="M' + pad + ' ' + (pad + y * s) + 'H' + (w - pad) + '" class="g' + (y % 50 ? '' : ' g5') + '"/>';
    for (var x = -40; x <= 40; x += 10) grid += '<path d="M' + (cx + x * s) + ' ' + pad + 'V' + (h - pad) + '" class="g' + (x % 50 ? '' : ' g5') + '"/>';
    var paths = sel.map(function (m, i) {
      var pts = outline(m, 60).map(function (p) { return (cx + p[0] * s).toFixed(1) + ' ' + (pad + p[1] * s).toFixed(1); });
      return '<path d="M' + pts.join('L') + 'Z" fill="' + COLORS[i] + '" fill-opacity=".06" stroke="' + COLORS[i] + '" stroke-width="2.2"/>';
    }).join('');
    var lab = '<text x="' + pad + '" y="18" class="lab">上から見た形(前が上) — 1マス 10mm</text>';
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" class="mc-svg">' + lab + grid + paths + '</svg>';
  }
  function svgSide() {
    var maxL = 140, maxH = 50, s = 3.2, pad = 30;
    var w = maxL * s + pad * 2, h = maxH * s + pad * 2 + 10, base = h - pad;
    var grid = '';
    for (var x = 0; x <= maxL; x += 10) grid += '<path d="M' + (pad + x * s) + ' ' + pad + 'V' + base + '" class="g' + (x % 50 ? '' : ' g5') + '"/>';
    for (var y = 0; y <= maxH; y += 10) grid += '<path d="M' + pad + ' ' + (base - y * s) + 'H' + (w - pad) + '" class="g' + (y % 50 ? '' : ' g5') + '"/>';
    var paths = sel.map(function (m, i) {
      var pts = [];
      for (var k = 0; k <= 80; k++) { var t = k / 80; pts.push((pad + t * m.length * s).toFixed(1) + ' ' + (base - heightAt(m, t) * s).toFixed(1)); }
      return '<path d="M' + pad + ' ' + base + 'L' + pts.join('L') + 'L' + (pad + m.length * s) + ' ' + base + 'Z" fill="' + COLORS[i] + '" fill-opacity=".06" stroke="' + COLORS[i] + '" stroke-width="2.2"/>';
    }).join('');
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" class="mc-svg">' +
      '<text x="' + pad + '" y="18" class="lab">横から見た形(左が前)— 1マス 10mm</text>' + grid + '<path d="M' + pad + ' ' + base + 'H' + (w - pad) + '" class="base"/>' + paths + '</svg>';
  }

  /* ---------- 3D(ドラッグで回せるワイヤーフレーム) ---------- */
  var rotX = -0.55, rotY = 0.6, drag = null;
  function mesh(m) {
    var NU = 26, NV = 14, rows = [];
    for (var a = 0; a <= NU; a++) {
      var t = (1 - Math.cos(Math.PI * a / NU)) / 2, row = [], hr = halfW(m, t, 1), hl = halfW(m, t, -1), H = heightAt(m, t);
      for (var b = 0; b <= NV; b++) {
        var v = b / NV * 2 - 1, half = v >= 0 ? hr : hl, x = v * half, z = H * Math.pow(Math.max(0, 1 - v * v), 0.35);
        row.push([x, t * m.length - m.length / 2, z]);
      }
      rows.push(row);
    }
    return rows;
  }
  function draw3d() {
    var cv = $('mc3d'); if (!cv || cv.offsetParent === null) return;
    var dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    var c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    var sc = Math.min(W, H) / 170, cx = W / 2, cy = H * 0.58;
    function P(p) {
      var x = p[0], y = p[1], z = p[2];
      var x1 = x * Math.cos(rotY) - y * Math.sin(rotY), y1 = x * Math.sin(rotY) + y * Math.cos(rotY);
      var y2 = y1 * Math.cos(rotX) - z * Math.sin(rotX), z2 = y1 * Math.sin(rotX) + z * Math.cos(rotX);
      return [cx + x1 * sc, cy - z2 * sc + y2 * sc * 0.0, y2];
    }
    // 床の目盛り
    c.strokeStyle = '#E3E0DA'; c.lineWidth = 1;
    for (var g = -70; g <= 70; g += 10) {
      var a = P([g, -70, 0]), b = P([g, 70, 0]), d = P([-70, g, 0]), e = P([70, g, 0]);
      c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.moveTo(d[0], d[1]); c.lineTo(e[0], e[1]); c.stroke();
    }
    sel.forEach(function (m, i) {
      var rows = mesh(m).map(function (r) { return r.map(P); });
      c.strokeStyle = COLORS[i]; c.globalAlpha = sel.length > 1 ? 0.75 : 0.9; c.lineWidth = 1.1;
      rows.forEach(function (r) { c.beginPath(); r.forEach(function (p, k) { k ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); c.stroke(); });
      for (var k = 0; k < rows[0].length; k++) { c.beginPath(); rows.forEach(function (r, j) { j ? c.lineTo(r[k][0], r[k][1]) : c.moveTo(r[k][0], r[k][1]); }); c.stroke(); }
      c.globalAlpha = 1;
    });
    c.fillStyle = '#6F717A'; c.font = '11px ui-monospace,Menlo,monospace'; c.fillText('ドラッグで回転 — 寸法からの簡易モデル', 12, 18);
  }
  function bind3d() {
    var cv = $('mc3d');
    cv.addEventListener('pointerdown', function (e) { drag = [e.clientX, e.clientY, rotX, rotY]; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', function (e) {
      if (!drag) return; rotY = drag[3] + (e.clientX - drag[0]) * 0.01; rotX = Math.max(-1.5, Math.min(0.2, drag[2] + (e.clientY - drag[1]) * 0.01)); draw3d();
    });
    cv.addEventListener('pointerup', function () { drag = null; });
    addEventListener('resize', draw3d);
  }

  /* ---------- スペック表 ---------- */
  var ROWS = [
    ['重さ', function (m) { return m.weight != null ? nf(m.weight, 1) + ' g' : '—'; }, 'weight', -1],
    ['長さ', function (m) { return nf(m.length) + ' mm'; }, 'length', 0],
    ['幅', function (m) { return nf(m.width) + ' mm'; }, 'width', 0],
    ['高さ', function (m) { return nf(m.height) + ' mm'; }, 'height', 0],
    ['形', function (m) { return m.shape === 'ergo' ? '右手用エルゴ' : m.shape === 'sym' ? '左右対称' : '—'; }],
    ['センサー', function (m) { return m.sensor || '—'; }],
    ['最大 DPI', function (m) { return m.dpi_max ? nf(m.dpi_max, 0) : '—'; }, 'dpi_max', 1],
    ['最大 IPS', function (m) { return m.ips_max ? nf(m.ips_max, 0) : '—'; }, 'ips_max', 1],
    ['ポーリングレート', function (m) { return m.polling_max ? nf(m.polling_max, 0) + ' Hz' + (m.polling_note ? '<small>' + m.polling_note + '</small>' : '') : '—'; }, 'polling_max', 1],
    ['スイッチ', function (m) { return m.switch || '—'; }],
    ['エンコーダー', function (m) { return m.encoder || '—'; }],
    ['接続', function (m) { return (m.connection || []).map(function (x) { return { 'wireless-2.4': '2.4GHz', bluetooth: 'Bluetooth', wired: '有線' }[x] || x; }).join(' / ') || '—'; }],
    ['バッテリー', function (m) { return m.battery_h ? '最大 ' + nf(m.battery_h, 0) + ' 時間' : '—'; }],
    ['ボタン数', function (m) { return m.buttons || '—'; }],
    ['発売', function (m) { return m.release ? m.release + '年' : '—'; }]
  ];
  function specTable() {
    if (!sel.length) return '';
    var head = '<tr><th></th>' + sel.map(function (m, i) { return '<th><span class="dot" style="background:' + COLORS[i] + '"></span>' + m.brand + '<br><b>' + m.name + '</b></th>'; }).join('') + '</tr>';
    var body = ROWS.map(function (r) {
      var best = null;
      if (r[2] && sel.length > 1 && r[3]) {
        var vals = sel.map(function (m) { return m[r[2]]; }).filter(function (v) { return v != null; });
        if (vals.length > 1) best = r[3] < 0 ? Math.min.apply(null, vals) : Math.max.apply(null, vals);
      }
      return '<tr><th>' + r[0] + '</th>' + sel.map(function (m) { return '<td' + (best != null && m[r[2]] === best ? ' class="best"' : '') + '>' + r[1](m) + '</td>'; }).join('') + '</tr>';
    }).join('');
    var links = '<tr><th>公式ページ</th>' + sel.map(function (m) { return '<td>' + (m.url ? '<a href="' + m.url + '" rel="noopener" target="_blank">開く</a>' : '—') + '</td>'; }).join('') + '</tr>';
    var buy = '<tr><th>価格を見る <span class="prtag">PR</span></th>' + sel.map(function (m) { return '<td>' + shops(m.brand + ' ' + m.name) + '</td>'; }).join('') + '</tr>';
    return '<table class="mc-tbl">' + head + body + links + buy + '</table>';
  }

  /* ---------- 似たマウス ---------- */
  function similar(m) {
    return MICE.filter(function (x) { return x.id !== m.id; }).map(function (x) {
      var d = Math.pow((x.length - m.length) / 6, 2) + Math.pow((x.width - m.width) / 3.5, 2) + Math.pow((x.height - m.height) / 2.5, 2);
      if (x.shape && m.shape && x.shape !== m.shape) d += 4;
      var score = Math.round(100 * Math.exp(-d / 6));
      return { m: x, score: score };
    }).sort(function (a, b) { return b.score - a.score; }).slice(0, 8);
  }
  function diff(a, b, k) { var v = a[k] - b[k]; return (v > 0 ? '+' : v < 0 ? '−' : '±') + nf(Math.abs(v)) ; }
  function drawSimilar() {
    var base = byId($('simBase').value); if (!base) return;
    $('simList').innerHTML = similar(base).map(function (r) {
      var x = r.m;
      return '<li><span class="sim-s">' + r.score + '<small>%</small></span><span class="sim-n"><small>' + x.brand + '</small><b>' + x.name + '</b></span>' +
        '<span class="sim-d">長さ ' + diff(x, base, 'length') + ' / 幅 ' + diff(x, base, 'width') + ' / 高さ ' + diff(x, base, 'height') + ' mm' + (x.weight != null ? ' ・ ' + nf(x.weight, 1) + 'g' : '') + '</span>' +
        '<button type="button" data-id="' + x.id + '">比べる</button></li>';
    }).join('');
  }

  /* ---------- 選択 ---------- */
  function options(selected) {
    var groups = {};
    MICE.forEach(function (m) { (groups[m.brand] = groups[m.brand] || []).push(m); });
    return '<option value="">— 選んでください —</option>' + Object.keys(groups).map(function (b) {
      return '<optgroup label="' + b + '">' + groups[b].map(function (m) { return '<option value="' + m.id + '"' + (m.id === selected ? ' selected' : '') + '>' + m.name + '</option>'; }).join('') + '</optgroup>';
    }).join('');
  }
  function render() {
    sel = [0, 1, 2].map(function (i) { return byId($('m' + i).value); }).filter(Boolean);
    var view = document.querySelector('#viewTabs [aria-selected="true"]').dataset.v;
    $('viewTop').hidden = view !== 'top'; $('viewSide').hidden = view !== 'side'; $('view3d').hidden = view !== '3d';
    $('viewTop').innerHTML = sel.length ? svgTop() : ''; $('viewSide').innerHTML = sel.length ? svgSide() : '';
    draw3d();
    $('specs').innerHTML = specTable();
    $('legend').innerHTML = sel.map(function (m, i) { return '<span><i style="background:' + COLORS[i] + '"></i>' + m.name + ' <small>' + nf(m.length) + '×' + nf(m.width) + '×' + nf(m.height) + 'mm</small></span>'; }).join('');
    var q = new URLSearchParams(); sel.forEach(function (m) { q.append('m', m.id); });
    try { history.replaceState(null, '', '?' + q.toString()); } catch (e) {}
  }
  function init() {
    var q = new URLSearchParams(location.search).getAll('m');
    var defs = q.length ? q : MICE.slice(0, 2).map(function (m) { return m.id; });
    [0, 1, 2].forEach(function (i) { $('m' + i).innerHTML = options(defs[i]); $('m' + i).addEventListener('change', render); });
    $('simBase').innerHTML = options(defs[0]).replace('<option value="">— 選んでください —</option>', '');
    $('simBase').addEventListener('change', drawSimilar);
    $('simList').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      $('m0').value = $('simBase').value; $('m1').value = b.dataset.id; render();
      $('compareTop').scrollIntoView({ behavior: 'smooth' });
    });
    document.querySelectorAll('#viewTabs button').forEach(function (b) {
      b.onclick = function () { document.querySelectorAll('#viewTabs button').forEach(function (x) { x.setAttribute('aria-selected', x === b); }); render(); };
    });
    $('count').textContent = MICE.length;
    bind3d(); render(); drawSimilar();
  }
  init();
})();
