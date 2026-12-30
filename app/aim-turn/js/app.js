(function () {
  'use strict';
  var C = window.AimCalc;
  var $ = function (id) { return document.getElementById(id); };
  var DPIS = [400, 800, 1600, 3200];
  var DPI_ROWS = [400, 800, 1000, 1200, 1600, 3200];
  var KEY = 'uaim.turn.v1', HKEY = 'uaim.turn.hist.v1';
  var mode = 'sens';
  var last = null; /* 直近の計算結果(コピー・入れかえ用) */

  /* ---------- 初期UI ---------- */
  function fillGames(sel) {
    var groups = { main: 'よく使うゲーム', more: 'そのほかのゲーム', trainer: 'エイム練習ソフト' };
    Object.keys(groups).forEach(function (k) {
      var og = document.createElement('optgroup'); og.label = groups[k];
      C.GAMES.forEach(function (g) {
        if (g.grp !== k) return;
        var o = document.createElement('option'); o.value = g.id; o.textContent = g.name; og.appendChild(o);
      });
      sel.appendChild(og);
    });
  }
  var selGame = $('game'), selTarget = $('target');
  fillGames(selGame); fillGames(selTarget);
  selTarget.value = 'cs2';
  $('dpiChips').innerHTML = DPIS.map(function (d) { return '<button type="button" data-dpi="' + d + '">' + d + '</button>'; }).join('');
  $('yawTbl').querySelector('tbody').innerHTML = C.GAMES.map(function (g) {
    var step = g.dec === 0 ? '整数' : (1 / Math.pow(10, g.dec)).toFixed(g.dec);
    return '<tr><td>' + g.name + '<small class="tn-src-m">' + (g.src || '') + '</small></td><td class="num">' + g.yaw + '</td><td class="num">' + step + '</td><td class="tn-src">' + (g.src || '') + '</td></tr>';
  }).join('');

  /* ---------- 表示ヘルパ ---------- */
  function nf(x, d) { return Number(x).toLocaleString('ja-JP', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function num(id) { var v = parseFloat($(id).value); return isFinite(v) ? v : NaN; }
  function sensStr(r) { return r.sens.toFixed(r.game.dec); }
  function diffStr(r) { return (r.diffPct >= 0 ? '+' : '') + nf(r.diffPct, 1) + '%'; }
  function setMode(m, noUpdate) {
    mode = m;
    $('tabSens').setAttribute('aria-selected', m === 'sens');
    $('tabCm').setAttribute('aria-selected', m === 'cm');
    $('tabSens').tabIndex = m === 'sens' ? 0 : -1;
    $('tabCm').tabIndex = m === 'cm' ? 0 : -1;
    $('panelSens').hidden = m !== 'sens';
    $('panelCm').hidden = m !== 'cm';
    if (!noUpdate) update();
  }
  var LEVELS = [[20, 'かなり高感度(小さな動きで大きく回る)'], [35, '高め'], [55, '標準的'], [80, 'やや低め'], [Infinity, '低感度(腕全体で振り向くタイプ)']];
  function levelText(cm) {
    for (var i = 0; i < LEVELS.length; i++) if (cm < LEVELS[i][0]) {
      var lo = i ? LEVELS[i - 1][0] : 0, hi = LEVELS[i][0];
      var range = !lo ? hi + 'cm未満' : (hi === Infinity ? lo + 'cm以上' : lo + '〜' + hi + 'cm');
      return '目安: ' + LEVELS[i][1] + '(このページの区切りで ' + range + ')';
    }
    return '';
  }
  function showMsg(t) { var m = $('msg'); m.textContent = t; m.hidden = !t; }

  /* 90°・180°・360°の距離を、パッド幅と並べて見せる */
  function drawRuler(cm, pad) {
    var max = Math.max(cm, pad || 0) * 1.04;
    var rows = [[90, cm / 4], [180, cm / 2], [360, cm]];
    var h = rows.map(function (r) {
      var w = Math.max(r[1] / max * 100, 0.6);
      var over = pad > 0 && r[1] > pad;
      return '<div class="tn-bar' + (over ? ' over' : '') + '"><span class="tn-bar-k">' + r[0] + '°</span>' +
        '<span class="tn-bar-t"><i style="width:' + w.toFixed(2) + '%"></i></span><span class="tn-bar-v">' + nf(r[1], 1) + ' cm</span></div>';
    }).join('');
    if (pad > 0) {
      var p = pad / max * 100;
      h += '<div class="tn-padline" style="left:calc(var(--tn-k) + (100% - var(--tn-k) - var(--tn-v)) * ' + (p / 100).toFixed(4) + ')"><span>パッド ' + nf(pad, 0) + ' cm</span></div>';
    }
    $('ruler').innerHTML = h;
    $('ruler').className = 'tn-ruler' + (pad > 0 ? ' has-pad' : '');
  }

  /* ---------- 計算と描画 ---------- */
  function update() {
    var dpi = num('dpi'), cm, srcId = null, src = null;
    document.querySelectorAll('#dpiChips button').forEach(function (b) { b.className = (+b.dataset.dpi === dpi) ? 'on' : ''; });

    if (mode === 'sens') {
      src = C.byId(selGame.value); var s = num('sens');
      $('sensUnit').textContent = src.hint ? '(' + src.hint + ')' : '';
      if (!(dpi > 0) || !(s > 0)) return invalid();
      cm = C.cm360(src, dpi, s); srcId = src.id;
    } else {
      cm = num('cm');
      if ($('cmUnit').value === 'in') cm *= 2.54;
      if (!(dpi > 0) || !(cm > 0)) return invalid();
    }
    if (cm > 5000 || cm < 0.5) return invalid('値が極端です。入力を確認してください。');
    showMsg('');

    $('rCm').textContent = nf(cm, 1);
    $('r180').textContent = nf(cm / 2, 1) + ' cm';
    $('r90').textContent = nf(cm / 4, 1) + ' cm';
    $('rIn').textContent = nf(cm / 2.54, 1);
    $('level').textContent = levelText(cm);
    $('rEdpi').textContent = mode === 'sens' ? nf(dpi * num('sens'), 0) : '-';
    $('gauge').hidden = false;
    $('gaugeMark').style.left = Math.min(Math.max(cm, 0), 100) + '%';

    var pad = num('pad'), note = $('padNote');
    if (pad > 0) {
      note.hidden = false;
      if (cm <= pad) note.textContent = 'パッドの横幅 ' + nf(pad, 0) + ' cm の中で、360°をマウスを持ち上げずに回れます。';
      else note.textContent = '360°回るにはパッドの横幅 ' + nf(pad, 0) + ' cm を約 ' + Math.ceil(cm / pad) + ' 回分動かします(持ち上げて戻す動作が入ります)。' +
        (cm / 2 > pad ? ' 180°でもパッドの横幅を超えています。' + padTip(pad, dpi, src) : ' 180°はパッドの中に収まります。');
    } else note.hidden = true;
    drawRuler(cm, pad > 0 ? pad : 0);

    /* 変換先 */
    var toDpi = num('toDpi'); if (!(toDpi > 0)) toDpi = dpi;
    var tg = C.byId(selTarget.value);
    var tr = C.convert(tg, cm, toDpi);
    $('tName').textContent = tg.name + (toDpi !== dpi ? '・' + nf(toDpi, 0) + ' DPI' : '') + ' なら';
    $('tSens').textContent = nf(tr.sens, tg.dec);
    $('tReal').textContent = '実際の振り向き ' + nf(tr.realCm, 1) + ' cm(' + diffStr(tr) + ')' + (Math.abs(tr.diffPct) >= 1.5 ? '。入力の桁が粗いので少しずれます' : '');
    $('tCopy').dataset.v = sensStr(tr);
    /* 入力の桁が粗くてずれるときは、ズレが小さくなるDPIを探して提案する */
    var fix = $('tFix'); fix.hidden = true;
    if (Math.abs(tr.diffPct) >= 1.5) {
      var best = bestDpi(tg, cm, toDpi, tr);
      if (best) {
        fix.hidden = false;
        fix.innerHTML = '変換先のDPIを <b>' + best.d + '</b> にすると、感度 ' + sensStr(best.c) + ' でズレ ' + diffStr(best.c) + ' まで合わせられます(マウスのソフトでDPIを50刻みで変えられる場合)。 <button type="button" class="tn-link" data-d="' + best.d + '">このDPIにする</button>';
      }
    }
    $('btnSwap').textContent = mode === 'sens' ? '⇄ 入れかえる' : '↑ この感度を入力にする';

    /* 全ゲーム表 */
    $('tblNote').textContent = toDpi !== dpi ? '変換先のDPI ' + nf(toDpi, 0) + ' で計算しています。' : '';
    var rows = C.convertAll(cm, toDpi);
    function rowFix(r) {
      if (Math.abs(r.diffPct) < 1.5) return '';
      var b = bestDpi(r.game, cm, toDpi, r);
      return b ? '<span class="tn-rowfix">' + b.d + ' DPIなら ' + sensStr(b.c) + '(' + diffStr(b.c) + ')</span>' : '';
    }
    $('tbl').querySelector('tbody').innerHTML = rows.map(function (r) {
      var big = Math.abs(r.diffPct) >= 1.5;
      var cls = (r.game.id === srcId && toDpi === dpi ? 'src' : '') + (r.game.id === tg.id ? ' tgt' : '');
      return '<tr class="' + cls + '"><td><button type="button" class="tn-pick" data-g="' + r.game.id + '">' + r.game.name + '</button></td>' +
        '<td class="num">' + nf(r.sens, r.game.dec) + '</td>' +
        '<td class="diff' + (big ? ' warn' : '') + '">' + nf(r.realCm, 1) + ' <span class="pct">(' + diffStr(r) + ')</span>' + rowFix(r) + '</td>' +
        '<td><button type="button" class="copy" data-v="' + sensStr(r) + '">コピー</button></td></tr>';
    }).join('');

    /* DPIを変えるとき */
    var g1 = src || tg, g2 = (src && src.id !== tg.id) ? tg : null;
    $('dpiTh1').textContent = g1.short;
    $('dpiTh2').textContent = g2 ? g2.short : '';
    $('dpiTh2').hidden = !g2;
    var dlist = DPI_ROWS.slice(); if (dlist.indexOf(dpi) < 0 && dpi >= 100 && dpi <= 64000 && dpi % 1 === 0) { dlist.push(dpi); dlist.sort(function (a, b) { return a - b; }); }
    $('dpiTbl').querySelector('tbody').innerHTML = dlist.map(function (d) {
      var a = C.convert(g1, cm, d), b = g2 ? C.convert(g2, cm, d) : null;
      return '<tr' + (d === dpi ? ' class="src"' : '') + '><td class="num">' + d + (d === dpi ? ' <small>(いま)</small>' : '') + '</td>' +
        '<td class="num">' + nf(a.sens, g1.dec) + '</td>' + (b ? '<td class="num">' + nf(b.sens, g2.dec) + '</td>' : '') + '</tr>';
    }).join('');

    drawDial(cm, pad > 0 ? pad : 0);
    measure(cm, dpi);
    last = { cm: cm, dpi: dpi, src: src, sens: num('sens'), tg: tg, tr: tr, toDpi: toDpi };
    syncUrl();
    if (mode === 'sens') { clearTimeout(update.h); update.h = setTimeout(remember, 2000); }
  }

  /* 入力の桁が粗いゲームで、ズレが半分以下になる近いDPIを探す(400〜3200を50刻み) */
  function bestDpi(g, cm, curDpi, cur) {
    var best = null;
    for (var d = 400; d <= 3200; d += 50) {
      var c = C.convert(g, cm, d), score = Math.abs(c.diffPct) + Math.abs(d - curDpi) / 4000;
      if (!best || score < best.score) best = { d: d, c: c, score: score };
    }
    return best && Math.abs(best.c.diffPct) < Math.abs(cur.diffPct) / 2 && best.d !== curDpi ? best : null;
  }

  /* 180°をパッドに収めるのに必要な感度(振り向き = パッド幅の2倍まで) */
  function padTip(pad, dpi, g) {
    if (!g) return ' 180°を収めるには、振り向きを ' + nf(pad * 2, 0) + ' cm 以下にします。';
    var s = C.sensForCm(g, dpi, pad * 2), step = Math.pow(10, -g.dec), up = Math.ceil(s / step - 1e-9) * step;
    return ' 180°を収めるには振り向き ' + nf(pad * 2, 0) + ' cm 以下、' + g.short + ' なら感度 ' + up.toFixed(g.dec) + ' 以上です。';
  }

  /* ---------- 動かした距離と回る角度(上から見た図) ---------- */
  var dial = { cm: 0, dist: null, auto: true };
  function arcPath(r, deg) {
    var a = Math.min(deg, 359.99) * Math.PI / 180, x = r * Math.sin(a), y = -r * Math.cos(a);
    return 'M0 0 L0 ' + (-r) + ' A' + r + ' ' + r + ' 0 ' + (deg > 180 ? 1 : 0) + ' 1 ' + x.toFixed(2) + ' ' + y.toFixed(2) + ' Z';
  }
  function drawDial(cm, pad) {
    var r = $('moveR'), max = Math.ceil(Math.max(cm * 1.25, pad || 0, 10));
    r.max = max;
    if (dial.auto || dial.dist === null) dial.dist = Math.round(cm / 2 * 10) / 10;
    if (dial.dist > max) dial.dist = max;
    dial.cm = cm; r.value = dial.dist; renderDial();
  }
  function renderDial() {
    var cm = dial.cm, d = dial.dist, deg = cm > 0 ? d / cm * 360 : 0, turns = Math.floor(deg / 360), rest = deg - turns * 360;
    var h = '<circle r="104" class="tn-d-ring"/>';
    for (var i = 0; i < 36; i++) { var a = i * 10 * Math.PI / 180, l = i % 9 === 0 ? 92 : 98; h += '<line class="tn-d-tick' + (i % 9 === 0 ? ' big' : '') + '" x1="' + (l * Math.sin(a)).toFixed(1) + '" y1="' + (-l * Math.cos(a)).toFixed(1) + '" x2="' + (104 * Math.sin(a)).toFixed(1) + '" y2="' + (-104 * Math.cos(a)).toFixed(1) + '"/>'; }
    if (turns > 0) h += '<circle r="78" class="tn-d-full"/>';
    if (rest > 0.05) h += '<path class="tn-d-arc" d="' + arcPath(78, rest) + '"/>';
    var a2 = deg * Math.PI / 180;
    h += '<line class="tn-d-start" x1="0" y1="0" x2="0" y2="-104"/>';
    h += '<g transform="rotate(' + (deg % 360).toFixed(2) + ')"><path class="tn-d-view" d="M0 0 L-20 -60 A64 64 0 0 1 20 -60 Z"/><line class="tn-d-aim" x1="0" y1="0" x2="0" y2="-112"/><circle cx="0" cy="-112" r="5" class="tn-d-dot"/></g>';
    h += '<circle r="13" class="tn-d-me"/><text class="tn-d-lbl" y="5">YOU</text>';
    h += '<text class="tn-d-n" x="0" y="-121" text-anchor="middle">正面</text>';
    $('dial').innerHTML = h;
    $('moveCm').textContent = nf(d, 1);
    $('moveDeg').textContent = nf(deg, 0) + '°' + (turns > 0 ? '(' + turns + '周と' + nf(rest, 0) + '°)' : '');
    var near = [[45, '斜めの敵'], [90, '真横'], [180, '真後ろ'], [360, '1周']].filter(function (x) { return Math.abs(deg - x[0]) < 3; })[0];
    var pad = num('pad');
    $('moveNote').textContent = (near ? near[1] + 'に向くのに ' + nf(cm * near[0] / 360, 1) + ' cm。' : '') + (pad > 0 ? (d > pad ? 'この距離はパッドの横幅 ' + nf(pad, 0) + ' cm を超えます。' : 'パッドの横幅 ' + nf(pad, 0) + ' cm の中に収まります。') : 'マウスパッドの横幅を入れると、収まるかもわかります。');
    document.querySelectorAll('#moveChips button').forEach(function (b) { b.className = Math.abs(deg - +b.dataset.a) < 0.6 ? 'on' : ''; });
  }

  /* ---------- 実測して確かめる: 測った1周の距離から、マウスの実際のDPIを出す ---------- */
  function measure(cm, dpi) {
    var m = num('measCm'), o = $('measOut');
    if (!(m > 0)) { o.hidden = true; return; }
    o.hidden = false;
    var eff = dpi * cm / m, pct = (m - cm) / cm * 100;
    if (Math.abs(pct) < 2) { o.innerHTML = '計算(' + nf(cm, 1) + ' cm)との差は <b>' + (pct >= 0 ? '+' : '') + nf(pct, 1) + '%</b> で、測り方の誤差の範囲です。DPIも係数も合っています。'; return; }
    if (Math.abs(pct) > 40) { o.innerHTML = '計算(' + nf(cm, 1) + ' cm)と ' + nf(Math.abs(pct), 0) + '% も違います。ゲームや感度、DPIの入れ間違いか、マウスの加速(ポインターの精度を高めるなど)が効いているかもしれません。'; return; }
    o.innerHTML = '計算(' + nf(cm, 1) + ' cm)より <b>' + (pct >= 0 ? '+' : '') + nf(pct, 1) + '%</b> ' + (pct > 0 ? '長い' : '短い') + 'ので、マウスの実際のDPIは約 <b>' + nf(eff, 0) + '</b> です(表示は ' + nf(dpi, 0) + ')。' +
      'ゲームどうしの換算は、同じマウスならこのズレに関係なく合います。cmで目標を決めるときや、マウスを買い替えるときは実際のDPIで計算してください。 <button type="button" class="tn-link" id="measUse" data-d="' + Math.round(eff) + '">DPIを ' + nf(eff, 0) + ' にして計算する</button>';
  }

  /* ---------- 最近の設定(このブラウザだけ) ---------- */
  function hist() { try { var a = JSON.parse(localStorage.getItem(HKEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function remember() {
    if (mode !== 'sens' || !last || !last.src) return;
    var it = { g: last.src.id, s: $('sens').value, dpi: $('dpi').value }, a = hist().filter(function (x) { return !(x.g === it.g && x.s === it.s && x.dpi === it.dpi); });
    a.unshift(it); a = a.slice(0, 6);
    try { localStorage.setItem(HKEY, JSON.stringify(a)); } catch (e) { /* 保存できない */ }
    drawHist();
  }
  function drawHist() {
    var a = hist().filter(function (x) { return C.byId(x.g) && +x.s > 0 && +x.dpi > 0; });
    $('hist').hidden = a.length < 2;
    $('histList').innerHTML = a.map(function (x, i) {
      var g = C.byId(x.g), cur = mode === 'sens' && selGame.value === x.g && $('sens').value === x.s && $('dpi').value === x.dpi;
      return '<button type="button" data-i="' + i + '"' + (cur ? ' class="on" aria-current="true"' : '') + '><b>' + g.short + '</b> ' + x.s + '<small>/' + x.dpi + '</small></button>';
    }).join('');
  }

  function invalid(msg) {
    showMsg(msg || 'DPIと感度(または振り向き)に、0より大きい数値を入れてください。');
    ['rCm', 'r180', 'r90', 'rIn', 'rEdpi', 'tSens'].forEach(function (id) { $(id).textContent = '-'; });
    $('level').textContent = ''; $('padNote').hidden = true; $('gauge').hidden = true;
    $('ruler').innerHTML = ''; $('tReal').textContent = ''; $('tFix').hidden = true; $('tCopy').dataset.v = '';
    $('tbl').querySelector('tbody').innerHTML = '';
    $('dpiTbl').querySelector('tbody').innerHTML = '';
    $('dial').innerHTML = ''; $('moveCm').textContent = '-'; $('moveDeg').textContent = '-'; $('moveNote').textContent = ''; $('measOut').hidden = true;
    last = null;
  }

  /* ---------- URL共有と保存(URLの形は以前のまま。t/to/u は追加分) ---------- */
  function state() {
    var q = new URLSearchParams();
    q.set('m', mode); q.set('dpi', $('dpi').value);
    if (mode === 'sens') { q.set('g', selGame.value); q.set('s', $('sens').value); }
    else { q.set('cm', $('cm').value); if ($('cmUnit').value === 'in') q.set('u', 'in'); }
    if ($('pad').value) q.set('pad', $('pad').value);
    q.set('t', selTarget.value);
    if ($('toDpi').value) q.set('to', $('toDpi').value);
    return q;
  }
  var used = false; ['input', 'change', 'click'].forEach(function (k) { document.addEventListener(k, function (e) { if (e.isTrusted && e.target.closest && e.target.closest('.app input,.app select,.app button')) used = true; }, true); });
  function syncUrl() {
    var q = state().toString();
    try { history.replaceState(null, '', '?' + q); } catch (e) { /* file:// など */ }
    if (!used && !location.search) return; // 開いただけの値は残さない(ほかのツールが「入れた値」として使うため)
    try { if (used || localStorage.getItem(KEY)) localStorage.setItem(KEY, q); } catch (e) { /* 保存できない環境 */ }
  }
  function apply(q) {
    if (q.get('dpi')) $('dpi').value = q.get('dpi');
    if (q.get('g') && C.byId(q.get('g'))) selGame.value = q.get('g');
    if (q.get('s')) $('sens').value = q.get('s');
    if (q.get('cm')) $('cm').value = q.get('cm');
    $('cmUnit').value = q.get('u') === 'in' ? 'in' : 'cm';
    if (q.get('pad')) $('pad').value = q.get('pad');
    if (q.get('t') && C.byId(q.get('t'))) selTarget.value = q.get('t');
    else selTarget.value = selGame.value === 'cs2' ? 'valorant' : 'cs2';
    if (q.get('to')) $('toDpi').value = q.get('to');
    return q.get('m') === 'cm' ? 'cm' : 'sens';
  }
  function readUrl() {
    var q = new URLSearchParams(location.search);
    if (!q.get('dpi') && !q.get('g') && !q.get('s') && !q.get('cm')) {
      try { var saved = localStorage.getItem(KEY); if (saved) q = new URLSearchParams(saved); } catch (e) { /* なし */ }
    }
    var want = new URLSearchParams(location.search).get('t');   // ?t= だけのとき(ゲーム別のまとめから来たとき)は、前の値を残して合わせ先だけ変える
    if (want && C.byId(want)) { if (!q.get('g') && selGame.value === want) q.set('g', want === 'valorant' ? 'cs2' : 'valorant'); if ((q.get('g') || selGame.value) !== want) q.set('t', want); }
    return apply(q);
  }

  function copyText(t, done) {
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (e) { /* 失敗しても続行 */ }
      document.body.removeChild(ta); done();
    }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(done, fallback); else fallback();
  }
  function flash(t) { $('shareMsg').textContent = t; clearTimeout(flash.t); flash.t = setTimeout(function () { $('shareMsg').textContent = ''; }, 1800); }
  function okBtn(b) { var o = b.textContent; b.textContent = 'OK'; setTimeout(function () { b.textContent = o === 'OK' ? 'コピー' : o; }, 900); }

  function summary() {
    if (!last) return '';
    var head = last.src ? last.src.name + ' 感度' + $('sens').value + ' / ' + last.dpi + 'DPI' : last.dpi + 'DPI';
    return head + ' → 振り向き ' + nf(last.cm, 1) + 'cm/360°(' + nf(last.cm / 2.54, 1) + 'inch・180°は' + nf(last.cm / 2, 1) + 'cm)\n' +
      last.tg.name + (last.toDpi !== last.dpi ? '(' + last.toDpi + 'DPI)' : '') + 'なら 感度 ' + sensStr(last.tr) + '\n' + location.href;
  }

  /* ---------- イベント ---------- */
  ['game', 'sens', 'dpi', 'cm', 'cmUnit', 'pad', 'target', 'toDpi', 'measCm'].forEach(function (id) { $(id).addEventListener('input', update); });
  $('moveR').addEventListener('input', function () { dial.auto = false; dial.dist = +this.value; renderDial(); });
  $('moveChips').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b || !dial.cm) return; dial.auto = +b.dataset.a === 180; dial.dist = Math.round(dial.cm * b.dataset.a / 360 * 10) / 10; if (dial.dist > +$('moveR').max) $('moveR').max = Math.ceil(dial.dist); $('moveR').value = dial.dist; renderDial(); });
  $('meas').addEventListener('click', function (e) { var b = e.target.closest('#measUse'); if (b) { $('dpi').value = b.dataset.d; $('measCm').value = ''; update(); $('result').scrollIntoView({ behavior: 'smooth', block: 'start' }); } });
  $('histList').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return; var x = hist()[+b.dataset.i]; if (!x || !C.byId(x.g)) return;
    selGame.value = x.g; $('sens').value = x.s; $('dpi').value = x.dpi; if (selTarget.value === x.g) selTarget.value = x.g === 'valorant' ? 'cs2' : 'valorant';
    setMode('sens'); drawHist();
  });
  $('histClear').onclick = function () { try { localStorage.removeItem(HKEY); } catch (e) { /* なし */ } drawHist(); };
  if (navigator.share) { $('btnNative').hidden = false; $('btnNative').onclick = function () { var t = summary(); if (t) navigator.share({ title: document.title, text: t.split('\n').slice(0, 2).join('\n'), url: location.href }).catch(function () { /* 閉じた */ }); }; }
  $('cmUnit').addEventListener('change', update);
  $('dpiChips').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (b) { $('dpi').value = b.dataset.dpi; update(); }
  });
  $('tabSens').onclick = function () { setMode('sens'); };
  $('tabCm').onclick = function () { setMode('cm'); };
  $('tabSens').parentNode.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    var m = mode === 'sens' ? 'cm' : 'sens'; setMode(m); $(m === 'sens' ? 'tabSens' : 'tabCm').focus(); e.preventDefault();
  });
  $('tbl').addEventListener('click', function (e) {
    var b = e.target.closest('.copy');
    if (b) { copyText(b.dataset.v, function () { okBtn(b); }); return; }
    var p = e.target.closest('.tn-pick');
    if (p) { selTarget.value = p.dataset.g; update(); $('conv').scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  });
  var quick = $('quickTbl');
  if (quick) quick.addEventListener('click', function (e) {
    var b = e.target.closest('.tn-try'); if (!b) return;
    selGame.value = b.dataset.f; selTarget.value = b.dataset.t; $('sens').value = b.dataset.s; $('toDpi').value = '';
    setMode('sens');
    $('conv').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  $('tFix').addEventListener('click', function (e) { var b = e.target.closest('.tn-link'); if (b) { $('toDpi').value = b.dataset.d; update(); } });
  $('tCopy').onclick = function () { var b = this; if (b.dataset.v) copyText(b.dataset.v, function () { okBtn(b); }); };
  $('btnSwap').onclick = function () {
    if (!last) return;
    var oldSrc = last.src ? last.src.id : null;
    selGame.value = last.tg.id;
    $('sens').value = sensStr(last.tr);
    $('dpi').value = last.toDpi;
    $('toDpi').value = '';
    if (oldSrc && oldSrc !== last.tg.id) selTarget.value = oldSrc;
    else if (selTarget.value === last.tg.id) selTarget.value = last.tg.id === 'valorant' ? 'cs2' : 'valorant';
    setMode('sens');
    $('result').scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  $('btnShare').onclick = function () { copyText(location.href, function () { flash('URLをコピーしました'); }); };
  $('btnText').onclick = function () { var t = summary(); if (t) copyText(t, function () { flash('結果をコピーしました'); }); };

  setMode(readUrl());
  drawHist();
})();
