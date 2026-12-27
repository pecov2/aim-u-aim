/*
 * ヘッドセット比較の絵。仕様(形・マイク・つなぎかた・開放型・重さ)だけから描く印で、製品の形はなぞっていない。
 * 48×48 の枠。線は currentColor、塗りは CSS の --hf。
 */
window.HeadsetArt = (function () {
  'use strict';
  function n(v) { return Math.round(v * 10) / 10; }
  var MIC = { fixed: 1, removable: 1, flip: 1, retract: 1, builtin: 1 };
  function waves(x, y) { return '<path class="wv" d="M' + x + ' ' + (y - 3) + 'q3 3 0 6M' + (x + 3) + ' ' + (y - 5.5) + 'q5.5 5.5 0 11"/>'; }
  function mic(m, x, y) {
    if (!MIC[m.mic]) return '';
    if (m.mic === 'builtin') return '<circle class="mc" cx="' + x + '" cy="' + (y - 3.4) + '" r="1.5"/>';
    if (m.mic === 'retract') return '<path class="bm" d="M' + x + ' ' + y + 'q.6 3.4 4.4 4"/><circle class="mc" cx="' + n(x + 5.4) + '" cy="' + n(y + 4) + '" r="1.7"/>';
    if (m.mic === 'flip') return '<path class="bm" d="M' + n(x - 3) + ' ' + n(y - 8) + 'q-5 -7 -2.6 -15"/><circle class="mc" cx="' + n(x - 5.2) + '" cy="' + n(y - 24) + '" r="2"/>';
    return '<path class="bm' + (m.mic === 'removable' ? ' rm' : '') + '" d="M' + x + ' ' + y + 'q1.4 6.6 9.6 6.6"/><circle class="mc" cx="' + n(x + 11.4) + '" cy="' + n(y + 6.6) + '" r="2"/>';
  }
  function over(m) {
    var k = m.weight ? Math.max(0, Math.min(1, (m.weight - 170) / 330)) : .4, w = 7 + k * 3.6, h = (m.type === 'on' ? 11 : 15) + k * 4, cy = 28, lx = 11.5, rx = 36.5, bw = 2 + k * 2.4;
    var cup = function (x) {
      var o = '<rect class="cp" x="' + n(x - w / 2) + '" y="' + n(cy - h / 2) + '" width="' + n(w) + '" height="' + n(h) + '" rx="' + n(w * .42) + '"/>';
      if (m.back === 'open') o += '<path class="gr" d="' + [-3.4, 0, 3.4].map(function (d) { return 'M' + n(x - w * .27) + ' ' + (cy + d) + 'h' + n(w * .54); }).join('') + '"/>';
      return o;
    };
    return '<path class="bd" stroke-width="' + n(bw) + '" d="M' + lx + ' 21V20A12.5 13.5 0 0 1 ' + rx + ' 20V21"/>' + cup(lx) + cup(rx) + mic(m, lx, n(cy + h / 2)) +
      (m.wire ? '<path class="cb" d="M' + rx + ' ' + n(cy + h / 2) + 'q0 6.5 -4.6 7.6"/><rect class="pl" x="' + n(rx - 9.4) + '" y="' + n(cy + h / 2 + 6) + '" width="5" height="3.2" rx=".8"/>' : '') + (m.wl ? waves(n(rx + w / 2 + 1.6), cy - 6) : '');
  }
  function ear(m) {
    var b = function (x, s) { return '<g transform="translate(' + x + ' 20) scale(' + s + ' 1)"><circle class="cp" r="6"/><path class="bd" stroke-width="2.4" d="M5.4 -3.4l3.6 -2.2"/>' + (m.wire && !m.wl ? '' : '<rect class="cp" x="-6" y="2" width="4.6" height="12" rx="2.3"/>') + '</g>'; };
    return b(13, 1) + b(35, -1) + (m.wire && !m.wl ? '<path class="cb" d="M10 25q0 11 14 13q14 -2 14 -13M24 38v5"/><rect class="pl" x="21.7" y="42" width="4.6" height="4" rx=".8"/>' : waves(43.4, 15)) + (m.mic === 'removable' ? '<path class="bm rm" d="M9 25q1 9 9 9"/><circle class="mc" cx="19.6" cy="34" r="1.8"/>' : '');
  }
  function g(m) { return m.type === 'ear' ? ear(m) : over(m); }
  return { g: g, svg: function (m, c) { return '<svg class="hs-i ' + (c || '') + '" viewBox="0 0 48 48" aria-hidden="true">' + g(m) + '</svg>'; } };
})();
