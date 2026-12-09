/*
 * キーボード診断
 * ブラウザで分かること: どのキーが反応するか、同時に何キー押せるか、押していた時間、チャタリングらしき入力、連打の速さ、入力イベントの間隔。
 * 分からないこと: キーボード内部の遅延(スキャン・デバウンス・USB 送信)。ページにもそう書いている。
 */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  function nf(x, d) { return Number(x).toLocaleString('ja-JP', { maximumFractionDigits: d || 0 }); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* [表示, code, 幅(1=1キー)]。null は隙間 */
  var ROWS = [
    [['Esc', 'Escape'], null, ['F1', 'F1'], ['F2', 'F2'], ['F3', 'F3'], ['F4', 'F4'], null, ['F5', 'F5'], ['F6', 'F6'], ['F7', 'F7'], ['F8', 'F8'], null, ['F9', 'F9'], ['F10', 'F10'], ['F11', 'F11'], ['F12', 'F12']],
    [['`', 'Backquote'], ['1', 'Digit1'], ['2', 'Digit2'], ['3', 'Digit3'], ['4', 'Digit4'], ['5', 'Digit5'], ['6', 'Digit6'], ['7', 'Digit7'], ['8', 'Digit8'], ['9', 'Digit9'], ['0', 'Digit0'], ['-', 'Minus'], ['=', 'Equal'], ['¥', 'IntlYen'], ['BS', 'Backspace', 1.5]],
    [['Tab', 'Tab', 1.5], ['Q', 'KeyQ'], ['W', 'KeyW'], ['E', 'KeyE'], ['R', 'KeyR'], ['T', 'KeyT'], ['Y', 'KeyY'], ['U', 'KeyU'], ['I', 'KeyI'], ['O', 'KeyO'], ['P', 'KeyP'], ['[', 'BracketLeft'], [']', 'BracketRight'], ['\\', 'Backslash', 1.5]],
    [['Caps', 'CapsLock', 1.75], ['A', 'KeyA'], ['S', 'KeyS'], ['D', 'KeyD'], ['F', 'KeyF'], ['G', 'KeyG'], ['H', 'KeyH'], ['J', 'KeyJ'], ['K', 'KeyK'], ['L', 'KeyL'], [';', 'Semicolon'], ["'", 'Quote'], ['Enter', 'Enter', 2.25]],
    [['Shift', 'ShiftLeft', 2.25], ['Z', 'KeyZ'], ['X', 'KeyX'], ['C', 'KeyC'], ['V', 'KeyV'], ['B', 'KeyB'], ['N', 'KeyN'], ['M', 'KeyM'], [',', 'Comma'], ['.', 'Period'], ['/', 'Slash'], ['ろ', 'IntlRo'], ['Shift', 'ShiftRight', 1.75]],
    [['Ctrl', 'ControlLeft', 1.25], ['Win', 'MetaLeft', 1.25], ['Alt', 'AltLeft', 1.25], ['無変換', 'NonConvert', 1.25], ['Space', 'Space', 3.5], ['変換', 'Convert', 1.25], ['かな', 'KanaMode', 1.25], ['Alt', 'AltRight', 1.25], ['Ctrl', 'ControlRight', 1.25]]
  ];
  var NAV = [
    [['Ins', 'Insert'], ['Home', 'Home'], ['PgUp', 'PageUp']],
    [['Del', 'Delete'], ['End', 'End'], ['PgDn', 'PageDown']],
    [null, null, null],
    [null, ['↑', 'ArrowUp'], null],
    [['←', 'ArrowLeft'], ['↓', 'ArrowDown'], ['→', 'ArrowRight']]
  ];
  var NAME = {};
  function row(r) {
    return '<div class="kb-row">' + r.map(function (k) {
      if (!k) return '<span class="kb-gap"></span>';
      NAME[k[1]] = k[0];
      return '<span class="kb-k" data-c="' + k[1] + '" style="flex:' + (k[2] || 1) + '">' + esc(k[0]) + '</span>';
    }).join('') + '</div>';
  }
  $('kbBoard').innerHTML = '<div class="kb-main">' + ROWS.map(row).join('') + '</div><div class="kb-nav">' + [[null, null, null]].concat(NAV).map(row).join('') + '</div>';
  function keyEl(code) { return document.querySelector('.kb-k[data-c="' + code + '"]'); }
  function label(code) { return NAME[code] || code.replace(/^Key|^Digit|^Numpad/, function (m) { return m === 'Numpad' ? 'テンキー' : ''; }); }

  /* ---------- 状態 ---------- */
  var down = {}, seen = {}, lastUp = {}, holds = [], chatter = {}, maxN = 0, maxSet = [], log = [], active = false, lastEv = 0;
  var CHAT_MS = 30;   // 離してからこの時間内に同じキーが押されたら、チャタリングの疑い
  function updateStats() {
    var now = Object.keys(down);
    $('kbNow').textContent = now.length;
    $('kbMax').textContent = maxN;
    $('kbMaxSet').textContent = maxSet.length ? maxSet.map(label).join(' + ') : '—';
    $('kbSeen').textContent = Object.keys(seen).length;
    var hs = holds.slice(-30);
    $('kbHold').textContent = hs.length ? nf(hs.reduce(function (a, b) { return a + b; }, 0) / hs.length) + ' ms' : '—';
    var ch = Object.keys(chatter);
    $('kbChat').innerHTML = ch.length ? ch.map(function (c) { return '<b>' + esc(label(c)) + '</b> ' + chatter[c] + '回'; }).join('、') : 'なし';
    $('kbChatBox').classList.toggle('warn', ch.length > 0);
    $('kbLog').innerHTML = log.slice(-14).reverse().map(function (l) {
      return '<li class="' + l.cls + '"><span>' + esc(l.k) + '</span><span>' + l.type + '</span><span>' + (l.gap != null ? '+' + nf(l.gap, 1) + ' ms' : '') + '</span><span>' + (l.note || '') + '</span></li>';
    }).join('');
  }
  function onDown(e) {
    if (!active) return;
    e.preventDefault();
    if (e.repeat) return;
    var c = e.code || e.key, t = e.timeStamp, note = '', cls = '';
    if (lastUp[c] != null && t - lastUp[c] < CHAT_MS) { chatter[c] = (chatter[c] || 0) + 1; note = 'チャタリング?(離してから ' + nf(t - lastUp[c], 1) + 'ms)'; cls = 'bad'; }
    down[c] = t; seen[c] = 1;
    var n = Object.keys(down).length;
    if (n > maxN) { maxN = n; maxSet = Object.keys(down); }
    var el = keyEl(c); if (el) { el.classList.add('on', 'seen'); }
    log.push({ k: label(c), type: '押す', gap: lastEv ? t - lastEv : null, note: note, cls: cls }); lastEv = t;
    if (rapid.on) rapid.count++;
    updateStats();
  }
  function onUp(e) {
    if (!active) return;
    e.preventDefault();
    var c = e.code || e.key, t = e.timeStamp;
    if (down[c] != null) { var h = t - down[c]; holds.push(h); log.push({ k: label(c), type: '離す', gap: lastEv ? t - lastEv : null, note: '押していた時間 ' + nf(h) + 'ms' }); }
    delete down[c]; lastUp[c] = t; lastEv = t;
    var el = keyEl(c); if (el) el.classList.remove('on');
    updateStats();
  }
  // ウィンドウを離れたら押しっぱなし扱いを解除(Alt+Tab など)
  function releaseAll() { down = {}; document.querySelectorAll('.kb-k.on').forEach(function (x) { x.classList.remove('on'); }); updateStats(); }
  addEventListener('keydown', onDown, true);
  addEventListener('keyup', onUp, true);
  addEventListener('blur', releaseAll);

  function setActive(on) {
    active = on; $('kbArea').classList.toggle('active', on);
    $('kbStart').textContent = on ? 'テストを止める' : 'テストを始める';
    $('kbHint').textContent = on ? 'キーを押してください(この間、キー操作はページに取られます。ブラウザのショートカットも効きません)' : '「テストを始める」を押すと、キー入力を受け付けます。';
    if (!on) releaseAll();
  }
  $('kbStart').addEventListener('click', function () { setActive(!active); this.blur(); });
  $('kbReset').addEventListener('click', function () {
    down = {}; seen = {}; lastUp = {}; holds = []; chatter = {}; maxN = 0; maxSet = []; log = []; lastEv = 0;
    document.querySelectorAll('.kb-k').forEach(function (x) { x.classList.remove('on', 'seen'); });
    updateStats(); this.blur();
  });

  /* ---------- 連打テスト ---------- */
  var rapid = { on: false, count: 0 };
  $('kbRapid').addEventListener('click', function () {
    var btn = this; btn.blur();
    if (rapid.on) return;
    if (!active) setActive(true);
    rapid.count = 0; rapid.on = false;
    var n = 3;
    (function cd() {
      if (n > 0) { $('kbRapidOut').textContent = n + '…'; n--; setTimeout(cd, 700); return; }
      rapid.on = true; var t0 = performance.now();
      (function tick() {
        var el = (performance.now() - t0) / 1000;
        if (el < 5) { $('kbRapidOut').textContent = '連打! 残り ' + (5 - el).toFixed(1) + ' 秒 ・ ' + rapid.count + ' 回'; requestAnimationFrame(tick); }
        else { rapid.on = false; $('kbRapidOut').innerHTML = '<b>' + nf(rapid.count / 5, 1) + ' 回/秒</b>(5 秒で ' + rapid.count + ' 回)'; }
      })();
    })();
  });
  updateStats();
})();
