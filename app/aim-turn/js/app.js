(function () {
  'use strict';
  var C = window.AimCalc;
  var $ = function (id) { return document.getElementById(id); };
  var DPIS = [400, 800, 1600, 3200];
  var mode = 'sens';

  /* ---------- 初期UI ---------- */
  var selGame = $('game');
  C.GAMES.forEach(function (g) {
    var o = document.createElement('option'); o.value = g.id; o.textContent = g.name; selGame.appendChild(o);
  });
  $('dpiChips').innerHTML = DPIS.map(function (d) { return '<button type="button" data-dpi="' + d + '">' + d + '</button>'; }).join('');
  $('yawTbl').querySelector('tbody').innerHTML = C.GAMES.map(function (g) {
    return '<tr><td>' + g.name + '</td><td class="num">' + g.yaw + '</td></tr>';
  }).join('');

  /* ---------- 表示ヘルパ ---------- */
  function nf(x, d) { return Number(x).toLocaleString('ja-JP', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function num(id) { var v = parseFloat($(id).value); return isFinite(v) ? v : NaN; }
  function setMode(m) {
    mode = m;
    $('tabSens').setAttribute('aria-selected', m === 'sens');
    $('tabCm').setAttribute('aria-selected', m === 'cm');
    $('panelSens').hidden = m !== 'sens';
    $('panelCm').hidden = m !== 'cm';
    update();
  }
  function levelText(cm) {
    if (cm < 20) return '目安: かなり高感度(小さな動きで大きく回る)';
    if (cm < 35) return '目安: 高め';
    if (cm < 55) return '目安: 標準的';
    if (cm < 80) return '目安: やや低め';
    return '目安: 低感度(腕全体で振り向くタイプ)';
  }
  function showMsg(t) { var m = $('msg'); m.textContent = t; m.hidden = !t; }

  /* ---------- 計算と描画 ---------- */
  function update() {
    var dpi = num('dpi'), cm, srcId = null;
    document.querySelectorAll('#dpiChips button').forEach(function (b) { b.className = (+b.dataset.dpi === dpi) ? 'on' : ''; });

    if (mode === 'sens') {
      var g = C.byId(selGame.value), s = num('sens');
      $('sensUnit').textContent = g.id === 'fortnite' ? '(%の数値。例: 6.5)' : '';
      if (!(dpi > 0) || !(s > 0)) return invalid();
      cm = C.cm360(g, dpi, s); srcId = g.id;
    } else {
      cm = num('cm');
      if (!(dpi > 0) || !(cm > 0)) return invalid();
    }
    if (cm > 5000 || cm < 0.5) return invalid('値が極端です。入力を確認してください。');
    showMsg('');

    $('rCm').textContent = nf(cm, 1);
    $('r180').textContent = nf(cm / 2, 1) + ' cm';
    $('r90').textContent = nf(cm / 4, 1) + ' cm';
    $('rIn').textContent = nf(cm / 2.54, 1);
    $('level').textContent = levelText(cm);
    if (mode === 'sens') $('rEdpi').textContent = nf(dpi * num('sens'), 0); else $('rEdpi').textContent = '-';

    var pad = num('pad'), note = $('padNote');
    if (pad > 0) {
      note.hidden = false;
      if (cm <= pad) note.textContent = 'パッド幅 ' + nf(pad, 0) + ' cm の中で、360°をマウスを持ち上げずに回れます。';
      else note.textContent = '360°回るにはパッド幅 ' + nf(pad, 0) + ' cm を約 ' + Math.ceil(cm / pad) + ' 回分動かす必要があります(持ち上げて戻す動作が増えます)。180°でも ' + nf(cm / 2, 1) + ' cm 動かします。' + (cm / 2 > pad ? ' 180°がパッド幅を超えています。' : '');
    } else note.hidden = true;

    var rows = C.convertAll(cm, dpi);
    $('tbl').querySelector('tbody').innerHTML = rows.map(function (r) {
      var big = Math.abs(r.diffPct) >= 1.5;
      return '<tr class="' + (r.game.id === srcId ? 'src' : '') + '"><td>' + r.game.name + '</td>' +
        '<td class="num">' + nf(r.sens, r.game.dec) + '</td>' +
        '<td class="diff' + (big ? ' warn' : '') + '">' + nf(r.realCm, 1) + ' <span class="pct">(' + (r.diffPct >= 0 ? '+' : '') + nf(r.diffPct, 1) + '%)</span></td>' +
        '<td><button class="copy" data-v="' + r.sens.toFixed(r.game.dec) + '">コピー</button></td></tr>';
    }).join('');
    syncUrl();
  }

  function invalid(msg) {
    showMsg(msg || 'DPIと感度(または振り向きcm)に、0より大きい数値を入れてください。');
    ['rCm', 'r180', 'r90', 'rIn', 'rEdpi'].forEach(function (id) { $(id).textContent = '-'; });
    $('level').textContent = ''; $('padNote').hidden = true;
    $('tbl').querySelector('tbody').innerHTML = '';
  }

  /* ---------- URL共有 ---------- */
  function syncUrl() {
    var q = new URLSearchParams();
    q.set('m', mode); q.set('dpi', $('dpi').value);
    if (mode === 'sens') { q.set('g', selGame.value); q.set('s', $('sens').value); } else q.set('cm', $('cm').value);
    if ($('pad').value) q.set('pad', $('pad').value);
    try { history.replaceState(null, '', '?' + q.toString()); } catch (e) { /* file:// など */ }
  }
  function readUrl() {
    var q = new URLSearchParams(location.search);
    if (q.get('dpi')) $('dpi').value = q.get('dpi');
    if (q.get('g') && C.byId(q.get('g'))) selGame.value = q.get('g');
    if (q.get('s')) $('sens').value = q.get('s');
    if (q.get('cm')) $('cm').value = q.get('cm');
    if (q.get('pad')) $('pad').value = q.get('pad');
    return q.get('m') === 'cm' ? 'cm' : 'sens';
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

  /* ---------- イベント ---------- */
  ['game', 'sens', 'dpi', 'cm', 'pad'].forEach(function (id) { $(id).addEventListener('input', update); });
  $('dpiChips').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (b) { $('dpi').value = b.dataset.dpi; update(); }
  });
  $('tabSens').onclick = function () { setMode('sens'); };
  $('tabCm').onclick = function () { setMode('cm'); };
  $('tbl').addEventListener('click', function (e) {
    var b = e.target.closest('.copy'); if (!b) return;
    copyText(b.dataset.v, function () { b.textContent = 'OK'; setTimeout(function () { b.textContent = 'コピー'; }, 900); });
  });
  $('btnShare').onclick = function () {
    copyText(location.href, function () { $('shareMsg').textContent = 'URLをコピーしました'; setTimeout(function () { $('shareMsg').textContent = ''; }, 1800); });
  };

  setMode(readUrl());
})();
