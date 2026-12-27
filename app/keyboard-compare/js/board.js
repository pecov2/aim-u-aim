/*
 * キーボードの配列図。一般的な配列(1u = 19.05mm)を、公表されている横幅・奥行きの中に置いた簡易モデル。
 * 製品の写真や輪郭はなぞっていない。
 */
(function () {
  'use strict';
  var U = 19.05, CACHE = {};
  function row(y, items, x) { // items: [ラベル, 幅, 種類] か 数値(すきま)
    var r = []; x = x || 0;
    items.forEach(function (i) { if (typeof i === 'number') { x += i; return; } var w = i[1] || 1; r.push({ l: i[0], x: x, y: y, w: w, h: i[3] || 1, t: i[2] || '' }); x += w; });
    return r;
  }
  function ch(s, t) { return s.split('').map(function (c) { return [c, 1, t || '']; }); }
  function frow(gap) { return [['Esc', 1, 'esc'], gap ? 1 : 0].concat([1, 2, 3, 4].map(function (n) { return ['F' + n, 1, 'f']; }), gap ? [.5] : [], [5, 6, 7, 8].map(function (n) { return ['F' + n, 1, 'f']; }), gap ? [.5] : [], [9, 10, 11, 12].map(function (n) { return ['F' + n, 1, 'f']; })).filter(function (x) { return x !== 0; }); }
  /* 文字キーの5段。jis=日本語配列。side=右端に1列つく小型(65・75) */
  function alpha(jis, y, side, f) {
    var k = [];
    if (jis) {
      k = k.concat(row(y, [f ? ['半/全', 1, 'jp'] : ['Esc', 1, 'esc']].concat(ch('1234567890-^'), [['¥', 1, 'jp'], ['BS', 1, 'mod']])));
      k = k.concat(row(y + 1, [['Tab', 1.5, 'mod']].concat(ch('QWERTYUIOP@['), [['Enter', 1.5, 'ent']])));
      k = k.concat(row(y + 2, [['Caps', 1.75, 'mod']].concat(ch('ASDFGHJKL;:]'), [['', 1.25, 'ent2']])));
      if (side) k = k.concat(row(y + 3, [['Shift', 2, 'mod']].concat(ch('ZXCVBNM,./'), [['ろ', 1, 'jp'], ['Shift', 1, 'mod']])), row(y + 4, [['Ctrl', 1.25, 'mod'], ['Win', 1.25, 'mod'], ['Alt', 1.25, 'mod'], ['無変換', 1, 'jp'], ['', 4.25, 'sp'], ['変換', 1, 'jp'], ['かな', 1, 'jp'], ['Alt', 1, 'mod'], ['Fn', 1, 'mod']]));
      else k = k.concat(row(y + 3, [['Shift', 2.25, 'mod']].concat(ch('ZXCVBNM,./'), [['ろ', 1, 'jp'], ['Shift', 1.75, 'mod']])), row(y + 4, [['Ctrl', 1.25, 'mod'], ['Win', 1.25, 'mod'], ['Alt', 1.25, 'mod'], ['無変換', 1.25, 'jp'], ['', 3.5, 'sp'], ['変換', 1.25, 'jp'], ['かな', 1.25, 'jp'], ['Alt', 1.25, 'mod'], ['Fn', 1.25, 'mod'], ['Ctrl', 1.5, 'mod']]));
    } else {
      k = k.concat(row(y, [f ? ['`', 1, ''] : ['Esc', 1, 'esc']].concat(ch('1234567890-='), [['BS', 2, 'mod']])));
      k = k.concat(row(y + 1, [['Tab', 1.5, 'mod']].concat(ch('QWERTYUIOP[]'), [['\\', 1.5, '']])));
      k = k.concat(row(y + 2, [['Caps', 1.75, 'mod']].concat(ch("ASDFGHJKL;'"), [['Enter', 2.25, 'ent']])));
      if (side) k = k.concat(row(y + 3, [['Shift', 2.25, 'mod']].concat(ch('ZXCVBNM,./'), [['Shift', 1.75, 'mod']])), row(y + 4, [['Ctrl', 1.25, 'mod'], ['Win', 1.25, 'mod'], ['Alt', 1.25, 'mod'], ['', 6.25, 'sp'], ['Alt', 1, 'mod'], ['Fn', 1, 'mod'], ['Ctrl', 1, 'mod']]));
      else k = k.concat(row(y + 3, [['Shift', 2.25, 'mod']].concat(ch('ZXCVBNM,./'), [['Shift', 2.75, 'mod']])), row(y + 4, [['Ctrl', 1.25, 'mod'], ['Win', 1.25, 'mod'], ['Alt', 1.25, 'mod'], ['', 6.25, 'sp'], ['Alt', 1.25, 'mod'], ['Fn', 1.25, 'mod'], ['Menu', 1.25, 'mod'], ['Ctrl', 1.25, 'mod']]));
    }
    return k;
  }
  function pad(x, y) { return [].concat(row(y, [['Num', 1, 'pad'], ['/', 1, 'pad'], ['*', 1, 'pad'], ['-', 1, 'pad']], x), row(y + 1, [['7', 1, 'pad'], ['8', 1, 'pad'], ['9', 1, 'pad'], ['+', 1, 'pad', 2]], x), row(y + 2, [['4', 1, 'pad'], ['5', 1, 'pad'], ['6', 1, 'pad']], x), row(y + 3, [['1', 1, 'pad'], ['2', 1, 'pad'], ['3', 1, 'pad'], ['Ent', 1, 'pad', 2]], x)); }
  function layout(size, jis, wide) {
    var id = size + (jis ? 'j' : 'a') + (wide ? 'w' : ''); if (CACHE[id]) return CACHE[id];
    var k = [], W, H;
    if (size === '60') { k = alpha(jis, 0, false, false); W = 15; H = 5; }
    else if (size === '65') { k = alpha(jis, 0, true, false).concat(row(0, [['Del', 1, 'nav']], 15), row(1, [['PgUp', 1, 'nav']], 15), row(2, [['PgDn', 1, 'nav']], 15), row(3, [['↑', 1, 'arw'], ['End', 1, 'nav']], 14), row(4, [['←', 1, 'arw'], ['↓', 1, 'arw'], ['→', 1, 'arw']], 13)); W = 16; H = 5; }
    else if (size === '75') { k = row(0, frow(false)).concat(row(0, [['Prt', 1, 'nav'], ['Ins', 1, 'nav'], ['Del', 1, 'nav']], 13), alpha(jis, 1.15, true, true), row(1.15, [['Home', 1, 'nav']], 15), row(2.15, [['PgUp', 1, 'nav']], 15), row(3.15, [['PgDn', 1, 'nav']], 15), row(4.15, [['↑', 1, 'arw'], ['End', 1, 'nav']], 14), row(5.15, [['←', 1, 'arw'], ['↓', 1, 'arw'], ['→', 1, 'arw']], 13)); W = 16; H = 6.15; }
    else if (size === 'pad') { k = [].concat(row(0, ch('12345')), row(1, [['Tab', 1, 'mod']].concat(ch('QWER'))), row(2, [['Caps', 1, 'mod']].concat(ch('ASDF'))), row(3, [['Shift', 1, 'mod']].concat(ch('ZXC')))); W = 5; H = 4; }
    else {
      if (size === 'full' && !wide) { // 96%: すきまをつめたテンキーつき
        k = row(0, frow(false)).concat(row(0, [['Del', 1, 'nav'], ['Home', 1, 'nav'], ['End', 1, 'nav'], ['PgUp', 1, 'nav'], ['PgDn', 1, 'nav'], ['Prt', 1, 'nav']], 13), alpha(jis, 1.15, true, true), row(4.15, [['↑', 1, 'arw']], 14), row(5.15, [['←', 1, 'arw'], ['↓', 1, 'arw'], ['→', 1, 'arw']], 13), pad(15, 1.15), row(5.15, [['0', 1, 'pad'], ['.', 1, 'pad']], 16)); W = 19; H = 6.15;
      } else {
        k = row(0, frow(true)).concat(row(0, [['Prt', 1, 'nav'], ['Scr', 1, 'nav'], ['Pau', 1, 'nav']], 15.25), alpha(jis, 1.25, false, true), row(1.25, [['Ins', 1, 'nav'], ['Home', 1, 'nav'], ['PgUp', 1, 'nav']], 15.25), row(2.25, [['Del', 1, 'nav'], ['End', 1, 'nav'], ['PgDn', 1, 'nav']], 15.25), row(4.25, [['↑', 1, 'arw']], 16.25), row(5.25, [['←', 1, 'arw'], ['↓', 1, 'arw'], ['→', 1, 'arw']], 15.25)); W = 18.25; H = 6.25;
        if (size === 'full') { k = k.concat(pad(18.5, 1.25), row(5.25, [['0', 2, 'pad'], ['.', 1, 'pad']], 18.5)); W = 22.5; }
      }
    }
    return (CACHE[id] = { k: k, W: W, H: H });
  }
  function useJis(m, pref) { var L = m.layouts || []; return L.indexOf('jis') >= 0 && (pref !== 'ansi' || L.indexOf('ansi') < 0); }
  function geo(m, pref) { // 板とキーの置き場所(mm)
    var jis = useJis(m, pref), W = m.width, D = m.depth || (m.size === '60' || m.size === '65' ? 112 : 140), L = layout(m.size, jis, W >= 418), p = Math.min(U, (W - 7) / L.W, (D - 7) / L.H);
    var extra = W - L.W * p, x = extra > 42 && m.size !== 'pad' ? extra - 9 : extra / 2; // 左にマクロ列などがある機種は右に寄せる
    return { W: W, D: D, p: p, L: L, x: x, y: Math.max(3.5, (D - L.H * p) / 2), jis: jis, wx: x + 2.5 * p + p / 2 };
  }
  function kpath(k, p, x, y) { // 1つのキー。JIS の Enter は上下をつなぐ
    var g = .9, X = x + k.x * p + g / 2, Y = y + k.y * p + g / 2, w = k.w * p - g, h = k.h * p - g, r = 1.6;
    if (k.t === 'ent' && k.w === 1.5) { var a = .25 * p; return 'M' + f(X) + ' ' + f(Y) + 'h' + f(w) + 'v' + f(2 * p - g) + 'h' + f(-(w - a)) + 'v' + f(-(p)) + 'h' + f(-a) + 'z'; }
    if (k.t === 'ent2') return '';
    return 'M' + f(X + r) + ' ' + f(Y) + 'h' + f(w - 2 * r) + 'q' + r + ' 0 ' + r + ' ' + r + 'v' + f(h - 2 * r) + 'q0 ' + r + ' ' + -r + ' ' + r + 'h' + f(-(w - 2 * r)) + 'q' + -r + ' 0 ' + -r + ' ' + -r + 'v' + f(-(h - 2 * r)) + 'q0 ' + -r + ' ' + r + ' ' + -r + 'z';
  }
  function f(n) { return Math.round(n * 100) / 100; }
  function wasd(k) { return k.t === '' && (k.l === 'W' || k.l === 'A' || k.l === 'S' || k.l === 'D'); }
  /* g の中身を返す。o: {color, body, keys, wasd, jis(配列の好み), labels} */
  function draw(m, o) {
    o = o || {}; var G = geo(m, o.pref), h = '', a = '', b = '';
    h += '<rect width="' + G.W + '" height="' + G.D + '" rx="6" fill="' + (o.body || '#25262C') + '"' + (o.stroke ? ' stroke="' + o.stroke + '" stroke-width="' + (o.sw || 1.4) + '"' : '') + '/>';
    if (o.keys !== 0) { G.L.k.forEach(function (k) { var d = kpath(k, G.p, G.x, G.y); if (o.wasd !== 0 && wasd(k)) b += d; else a += d; }); h += '<path d="' + a + '" fill="' + (o.key || '#F4F2EC') + '"/><path d="' + b + '" fill="' + (o.accent || '#FF5A1F') + '"/>'; }
    return h;
  }
  /* 文字つきの大きな図 */
  function labeled(size, jis, wide, cls) {
    var L = layout(size, jis, wide), p = 40, h = '';
    L.k.forEach(function (k) {
      var d = kpath(k, p, 8, 8); if (!d) return; var c = wasd(k) ? 'w' : k.t || 'c', cx = 8 + (k.x + k.w / 2) * p, cy = 8 + (k.y + (k.t === 'ent' && k.w === 1.5 ? 1 : k.h / 2)) * p;
      h += '<g class="k ' + c + (cls ? cls(k) : '') + '"><path d="' + d + '"/><text x="' + f(cx) + '" y="' + f(cy + 4.4) + '"' + (k.l.length > 3 ? ' class="s"' : k.l.length > 1 ? ' class="m"' : '') + '>' + String(k.l || (k.t === 'sp' ? 'Space' : '')).replace(/[&<>]/g, '') + '</text></g>';
    });
    return { w: L.W * p + 16, h: L.H * p + 16, s: h, n: L.k.filter(function (k) { return k.t !== 'ent2'; }).length };
  }
  window.KBoard = { draw: draw, geo: geo, layout: layout, labeled: labeled, useJis: useJis, U: U };
})();
