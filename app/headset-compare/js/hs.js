/*
 * ヘッドセット比較(/app/headset-compare/)
 * 仕様は data/headsets/*.json(build.py が js/data.js にする)。絵は draw.js。
 * 並べる点数はこのサイトが決めた目安で、音の良し悪しは入れていない。?m= と ?cmp= は共有リンクに使うので id を変えないこと。
 */
(function () {
  'use strict';
  var M = window.HeadsetData || [], A = window.HeadsetArt, $ = function (id) { return document.getElementById(id); }, KEY = 'uaim.hs.v1';
  var PL = ['pc', 'ps5', 'xbox', 'switch', 'mobile'], PN = { pc: 'PC', ps5: 'PS5', xbox: 'Xbox', switch: 'Switch', mobile: 'スマホ' };
  var CN = { '24g': '2.4GHz', bt: 'Bluetooth', usb: 'USB', '35': '3.5mm', xbw: 'Xbox無線' }, CC = ['24g', 'xbw', 'usb', '35', 'bt'];
  var MIC = { removable: '外せる', flip: '跳ね上げ', retract: '引き込み', fixed: '固定', builtin: '内蔵(アームなし)', none: 'なし' }, BACK = { closed: '密閉型', open: '開放型', semi: '半開放型' };
  var CELL = 24; // 単3電池1本のおよその重さ(g)
  var PI = {
    pc: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M9 20h6M12 16v4"/>', ps5: '<path d="M7 7h10c3 0 4 9 3.4 11-.6 1.8-2.8 1-4.4-3H8c-1.600 4-3.800 4.800-4.400 3C3 16 4 7 7 7z"/><path d="M8 9.500v3M6.500 11h3"/>',
    xbox: '<path d="M7.500 7h9c3 0 4.500 8 4 10.500-.5 2-2.700 1.300-4.500-2.500H8c-1.800 3.800-4 4.500-4.500 2.500C3 15 4.500 7 7.500 7z"/><circle cx="8.500" cy="11" r="1.400"/><circle cx="15.500" cy="11" r="1.400"/>',
    switch: '<rect x="2.500" y="6.500" width="19" height="11" rx="3"/><path d="M7 6.500v11M17 6.500v11"/>', mobile: '<rect x="7" y="2.500" width="10" height="19" rx="2"/><path d="M11 18.500h2"/>'
  };
  function pi(p) { return '<svg class="hs-pi" viewBox="0 0 24 24" aria-hidden="true">' + PI[p] + '</svg>'; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function nf(x) { return x == null ? '—' : Number(x).toLocaleString('ja-JP', { maximumFractionDigits: 1 }); }
  function has(a, x) { return !!a && a.indexOf(x) >= 0; }

  /* ---------- 下ごしらえ ---------- */
  var BY = {};
  M.forEach(function (m, i) {
    m.i = i; BY[m.id] = m; m.wl = m.connect.some(function (c) { return c === '24g' || c === 'bt' || c === 'xbw'; }); m.wire = has(m.connect, 'usb') || has(m.connect, '35');
    m.fam = m.id.replace(/-(playstation|xbox|ps|pc|hs|hx)$/, '').replace('cloudx', 'cloud').replace(/(nova-\d|quantum-\d{3})[px](?=-|$)/, '$1');
    m.key = (m.brand + ' ' + m.name + ' ' + (m.q || '')).toLowerCase();
  });
  function full(m) { return m.name.toLowerCase().indexOf(m.brand.toLowerCase() + ' ') === 0 ? m.name : m.brand === 'Logicool G' && /^G ?\d/.test(m.name) ? 'Logicool ' + m.name : m.brand + ' ' + m.name; }
  function buy(m) { return m.status !== 'ended' && (m.jp === 'official' || m.jp === 'retail'); }
  function launch(m) { return !!m.price && /発売時|発表/.test(m.price.src); }
  function yen(m) { return m.price && m.status !== 'ended' && !launch(m) ? m.price.yen : null; }
  // 機械 p につなぐ方法。k: y=公式に対応 m=3.5mm なので使える見込み(公式の記載なし) u=記載なし n=対応していない・対応表にない
  function way(m, p) {
    var v = m.plat[p]; if (v && v.length) return { k: 'y', l: CC.filter(function (c) { return has(v, c); }) };
    if (v) return { k: 'n', l: [] }; return has(m.connect, '35') ? { k: 'm', l: ['35'] } : { k: 'u', l: [] };
  }
  M.forEach(function (m) { m.w = {}; PL.forEach(function (p) { m.w[p] = way(m, p); }); });
  function wlOk(p, l) { return has(l, '24g') || has(l, 'xbw') || p === 'mobile' && has(l, 'bt'); }
  function wrOk(l) { return has(l, 'usb') || has(l, '35'); }
  function sim(m) { return (m.simul || []).some(function (s) { return /\+bt$/.test(s); }); }
  function simWl(m) { return has(m.simul, '24g+bt') || has(m.simul, 'xbw+bt'); }
  function days(m, h) { return m.battery_h ? m.battery_h / h : null; }

  /* ---------- お店・札 ---------- */
  var AFF = { amazon: 'aim01-22', rakuten: '1d37b754.97b26f56.1d37b755.887edd0a', vcSid: '3574134', vcPid: '887147799' };
  function shops(m) {
    if (m.status === 'ended' && !m.price) return '';
    var q = encodeURIComponent(m.q || full(m)), rs = 'https://search.rakuten.co.jp/search/mall/' + q + '/', ys = 'https://shopping.yahoo.co.jp/search?p=' + q, rel = ' rel="sponsored nofollow noopener" target="_blank"';
    return '<span class="shops"><span class="hs-pr">PR</span><a class="s-am" href="https://www.amazon.co.jp/s?k=' + q + '&tag=' + AFF.amazon + '"' + rel + '>Amazon</a>' +
      '<a class="s-rk" href="https://hb.afl.rakuten.co.jp/hgc/' + AFF.rakuten + '/?pc=' + encodeURIComponent(rs) + '&m=' + encodeURIComponent(rs) + '"' + rel + '>楽天</a>' +
      '<a class="s-yh" href="https://ck.jp.ap.valuecommerce.com/servlet/referral?sid=' + AFF.vcSid + '&pid=' + AFF.vcPid + '&vc_url=' + encodeURIComponent(ys) + '"' + rel + '>Yahoo!</a></span>';
  }
  function price(m, s) { return m.price ? '<b>' + nf(m.price.yen) + '円</b>' + (s ? '<small>' + esc(m.price.src) + '</small>' : launch(m) ? '<small>' + (/発表/.test(m.price.src) ? '発表時' : '発売時') + '</small>' : '') : '<small>円の価格は確認できず</small>'; }
  function sale(m) {
    return m.status === 'ended' ? '<span class="end">生産・販売終了</span>' : m.jp === 'import' ? '<span class="unk">海外通販</span>' : !m.jp ? '<span class="unk">国内の販売は未確認</span>' : m.status === 'unknown' ? '<span class="unk">在庫は要確認</span>' : '';
  }
  function wt(m) { return m.weight == null ? '<b class="s">非公表</b>' : '<b>' + nf(m.weight) + '</b><small>g' + (m.type === 'ear' && /片/.test(m.weight_ja || '') ? '(片耳)' : '') + '</small>'; }
  function bat(m) { return m.battery_h ? '<b>' + nf(m.battery_h) + '</b><small>時間</small>' : m.wl && !(m.wire && !has(m.connect, '24g') && !has(m.connect, 'xbw')) ? '<b class="s">非公表</b>' : '<b class="s">電池なし</b><small>有線</small>'; }
  var KT = { y: '公式に対応', m: '3.5mmなら使える見込み(公式の記載なし)', u: '公式の記載が見つからない', n: '対応していない' };
  function lamps(m) { return '<ul class="hs-lamps">' + PL.map(function (p) { var w = m.w[p]; return '<li class="k' + w.k + (S.p.indexOf(p) >= 0 ? ' on' : '') + '" title="' + PN[p] + ': ' + KT[w.k] + '">' + pi(p) + '<span>' + PN[p] + '</span><em>' + (w.l.length ? w.l.map(function (c) { return '<i>' + CN[c] + '</i>'; }).join('') : w.k === 'n' ? '×' : '記載なし') + '</em></li>'; }).join('') + '</ul>'; }
  function dots(m) { return '<span class="hs-dots">' + PL.map(function (p) { var w = m.w[p]; return '<i class="k' + w.k + '" title="' + PN[p] + ': ' + KT[w.k] + (w.l.length ? '(' + w.l.map(function (c) { return CN[c]; }).join('・') + ')' : '') + '">' + pi(p) + '<span class="hs-sr">' + PN[p] + ' ' + KT[w.k] + '</span></i>'; }).join('') + '</span>'; }

  /* ---------- 状態 ---------- */
  var S = { p: ['ps5'], con: 'any', sim: '', type: 'any', w: 'any', h: 3, wk: '', fold: '', open: 'any', anc: '', yen: 'any', jp: '1' }, C3 = ['', '', ''], HAVE = '', MINE = false, LN = 0;
  var ENUM = { con: ['any', 'wl', 'wr'], type: ['any', 'over', 'ear'], w: ['any', '320', '280', '250'], open: ['any', 'open', 'closed'], yen: ['any', '5000', '10000', '20000', '30000'], jp: ['', '1'], sim: ['', '1'], wk: ['', '1'], fold: ['', '1'], anc: ['', '1'] };
  function put(k, v) {
    if (k === 'p') { var l = String(v).split('.').filter(function (x) { return has(PL, x); }); if (l.length) S.p = PL.filter(function (x) { return has(l, x); }); }
    else if (k === 'h') { v = Math.round(+v); if (v >= 1 && v <= 12) S.h = v; } else if (ENUM[k] && has(ENUM[k], String(v))) S[k] = String(v);
  }
  function load() {
    var q = new URLSearchParams(location.search), any = false;
    ['p', 'con', 'sim', 'type', 'w', 'h', 'wk', 'fold', 'open', 'anc', 'yen', 'jp'].forEach(function (k) { if (q.has(k)) { put(k, q.get(k)); any = true; } });
    if (!any) try { var o = JSON.parse(localStorage.getItem(KEY) || 'null'); if (o) Object.keys(o).forEach(function (k) { put(k, Array.isArray(o[k]) ? o[k].join('.') : o[k]); }); } catch (e) {}
    if (BY[q.get('m')]) { HAVE = q.get('m'); MINE = true; }
    (q.get('cmp') || '').split('.').filter(function (x) { return BY[x]; }).slice(0, 3).forEach(function (x, i) { C3[i] = x; C3.fixed = true; });
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  /* ---------- しぼりこみ: 条件を1つずつの関数にして、「外すと何台増えるか」も出す ---------- */
  function conds() {
    var c = [];
    S.p.forEach(function (p) { c.push({ k: 'p', v: p, t: PN[p] + 'で使う', f: function (m) { return m.w[p].k === 'y' || m.w[p].k === 'm'; } }); });
    if (S.con !== 'any') c.push({ k: 'con', t: S.con === 'wl' ? '無線で使う' : '有線で使う', f: function (m) { return S.p.every(function (p) { return p === SKP || (S.con === 'wl' ? wlOk(p, m.w[p].l) : wrOk(m.w[p].l)); }); } });
    if (S.sim) c.push({ k: 'sim', t: 'スマホの音も同時に', f: function (m) { return S.con === 'wl' ? simWl(m) : sim(m); } });
    if (S.type !== 'any') c.push({ k: 'type', t: S.type === 'ear' ? 'イヤホン型' : 'ヘッドホン型', f: function (m) { return S.type === 'ear' ? m.type === 'ear' : m.type !== 'ear'; } });
    if (S.w !== 'any') c.push({ k: 'w', t: S.w + 'g以下', f: function (m) { return m.type === 'ear' || m.weight != null && m.weight <= +S.w; } });
    if (S.wk) c.push({ k: 'wk', t: '充電は週1回まで', f: function (m) { return !m.wl || m.battery_h != null && m.battery_h >= S.h * 7; } });
    if (S.fold) c.push({ k: 'fold', t: 'マイクを外せる・しまえる', f: function (m) { return m.mic === 'removable' || m.mic === 'retract' || m.mic === 'builtin'; } });
    if (S.open !== 'any') c.push({ k: 'open', t: S.open === 'open' ? '開放型' : '密閉型', f: function (m) { return m.back === S.open; } });
    if (S.anc) c.push({ k: 'anc', t: 'ノイズキャンセリング', f: function (m) { return m.anc === true; } });
    if (S.yen !== 'any') c.push({ k: 'yen', t: nf(+S.yen) + '円以下', f: function (m) { var y = yen(m); return y != null && y <= +S.yen; } });
    if (S.jp) c.push({ k: 'jp', t: '日本で買える', base: 1, f: buy });
    return c;
  }
  var SKP = '';
  function run(c, skip) { SKP = skip && skip.k === 'p' ? skip.v : ''; return M.filter(function (m) { return c.every(function (x) { return x === skip || x.f(m); }); }); }

  /* ---------- 棚 ---------- */
  var SH = [['250gより軽い', function (m) { return m.type !== 'ear' && m.weight && m.weight < 250; }], ['250〜299g', function (m) { return m.type !== 'ear' && m.weight >= 250 && m.weight < 300; }], ['300〜349g', function (m) { return m.type !== 'ear' && m.weight >= 300 && m.weight < 350; }], ['350g以上', function (m) { return m.type !== 'ear' && m.weight >= 350; }], ['重さ非公表', function (m) { return m.type !== 'ear' && !m.weight; }], ['イヤホン型', function (m) { return m.type === 'ear'; }]];
  var SEL = [], CO = [], shelfKey = '', PK = [];
  function kind(m) { return has(m.connect, '24g') || has(m.connect, 'xbw') ? 'w' : has(m.connect, 'bt') ? 'b' : 'l'; }
  function shelf() {
    var key = S.jp + '|' + (innerWidth < 700 ? 's' : 'l');
    if (key !== shelfKey) {
      shelfKey = key; var base = M.filter(function (m) { return !S.jp || buy(m); });
      $('hsShelf').innerHTML = SH.map(function (s) {
        var l = base.filter(s[1]).sort(function (a, b) { return (a.weight || 0) - (b.weight || 0) || a.i - b.i; }); if (!l.length) return '';
        return '<div class="hs-sh"><p>' + s[0] + '<b></b></p><div>' + l.map(function (m) { return '<button type="button" tabindex="-1" class="c' + kind(m) + '" data-open="' + m.id + '" aria-label="' + esc(full(m)) + '">' + A.svg(m) + '</button>'; }).join('') + '</div></div>';
      }).join('');
      $('hsShelf').querySelectorAll('button').forEach(function (b, i) { b.style.transitionDelay = (i % 23) * 9 + 'ms'; });
    }
    var on = {}; SEL.forEach(function (m) { on[m.id] = 1; }); var pk = PK.map(function (r) { return r.m.id; });
    $('hsShelf').querySelectorAll('.hs-sh').forEach(function (d) { var n = 0; d.querySelectorAll('button').forEach(function (b) { var o = !!on[b.dataset.open]; n += o; b.classList.toggle('off', !o); b.classList.toggle('pk', has(pk, b.dataset.open)); }); d.querySelector('b').textContent = n; d.classList.toggle('zero', !n); });
  }
  var shown = 0, raf = 0;
  function count(to) {
    cancelAnimationFrame(raf); var el = $('hsN'), a = shown, t0 = performance.now(); $('hsNm').textContent = to;
    if (matchMedia('(prefers-reduced-motion:reduce)').matches || document.hidden) { shown = to; el.textContent = to; return; }
    (function f(t) { var k = Math.min(1, (t - t0) / 420); shown = Math.round(a + (to - a) * (1 - Math.pow(1 - k, 3))); el.textContent = shown; if (k < 1) raf = requestAnimationFrame(f); })(t0);
  }

  /* ---------- 候補: 総合1台と、1つの数字だけで決まる3台 ---------- */
  function score(m) {
    var s = 0, ok = [], ng = [];
    S.p.forEach(function (p) {
      var w = m.w[p], bt = w.l.length === 1 && w.l[0] === 'bt'; if (w.k === 'y') s += 3; else { s += .5; ng.push(PN[p] + 'は公式の記載なし。3.5mmなので使える見込み'); }
      if (bt && p !== 'mobile') { s -= 5; ng.push(PN[p] + 'とは Bluetooth だけでつながる(音が遅れやすい' + (p === 'switch' ? '、マイクは使えない' : '') + ')'); }
    });
    var wd = m.wl && S.con === 'any' ? S.p.filter(function (p) { return !wlOk(p, m.w[p].l) && wrOk(m.w[p].l) && !(p === 'mobile' && has(m.w[p].l, 'bt')); }) : []; if (wd.length) { s -= 2.5; ng.push(wd.map(function (p) { return PN[p]; }).join('と') + 'では有線だけ。無線では使えない'); }
    if (S.con === 'wr' && m.wl) s -= 3;
    S.p.forEach(function (p) { var n = (m.plat_ja || {})[p] || '', l = m.w[p].l; if (/マイク(は|が|も)?(音声)?(は|が)?使えない|マイクが使えない/.test(n) && (S.con === 'wr' || !wlOk(p, l))) { s -= 4; ng.push(PN[p] + ': ' + n); } else if (/必要|要る|別売|不明|動作保証|書かれていない|説明がない/.test(n)) { s -= .5; ng.push(PN[p] + ': ' + n); } });
    if (m.note_ja) ng.push(m.note_ja);
    var ways = S.p.map(function (p) { return PN[p] + 'は' + m.w[p].l.filter(function (c) { return S.con === 'any' || (S.con === 'wl' ? c === '24g' || c === 'xbw' || p === 'mobile' && c === 'bt' : c === 'usb' || c === '35'); }).map(function (c) { return CN[c]; }).join('か'); }); ok.push(ways.join('、'));
    if (m.type === 'ear' && S.type !== 'ear') s -= 3; if (m.mic === 'builtin' && m.type !== 'ear') { s -= 2; ng.push('マイクは本体に内蔵。口元に伸びるアームはない'); } if (m.type !== 'ear') { if (m.weight == null) { s -= 4; ng.push('重さが公表されていない'); } else { s -= Math.max(0, m.weight - 250) / 24; if (m.weight <= 270) ok.push(nf(m.weight) + 'g。' + (MED ? 'ヘッドホン型の真ん中(' + MED + 'g)より ' + nf(MED - m.weight) + 'g 軽い' : '')); if (m.weight >= 350) ng.push(nf(m.weight) + 'g は重め'); } }
    if (m.wl && S.con !== 'wr' && wd.length < S.p.length) { var d = days(m, S.h); if (d) { s += Math.min(4, d / 5); (d >= 7 ? ok : ng).push('1日' + S.h + '時間なら ' + (d >= 14 ? '約' + Math.round(d / 7) + '週間' : Math.floor(d) + '日') + 'もつ' + (d < 7 ? '(充電は週に' + Math.ceil(7 / d) + '回ほど)' : '')); } else { s -= 2; if (has(m.connect, '24g')) ng.push('電池の時間が公表されていない'); } }
    if (S.sim || sim(m)) { if (simWl(m)) { s += 1; ok.push('ゲームの音とスマホの音を同時に聞ける'); } else if (sim(m)) ok.push('ケーブルでつないだときだけ、スマホの音を同時に聞ける'); }
    var y = yen(m); if (y) s -= Math.max(0, y - 8000) / 7000; else { s -= 3.5; if (launch(m)) ng.push('いまの価格は確認できず。下は' + (/発表/.test(m.price.src) ? '発表' : '発売') + '時の値'); }
    if (m.pro) { s += 5 * Math.sqrt(m.pro / 427); ok.push('プロ' + m.pro + '人が使用(ProSettings、2026年12月)'); }
    if (m.release >= 2024) s += 1.2; if (m.status === 'unknown') { s -= 2.5; ng.push('いま売られているかは確認できていない'); } if (!buy(m)) { s -= 3; if (m.jp === 'import') ng.push('国内の取り扱いは確認できず、海外通販になる'); }
    if (m.back === 'open' && !/開放型/.test(m.note_ja || '')) ng.push('開放型。音が外にもれ、周りの音も入る'); if (m.mic === 'none') { s -= 6; ng.push('マイクが付いていない'); }
    return { m: m, s: s, ok: ok, ng: ng };
  }
  function pick() {
    var R = SEL.map(score).sort(function (a, b) { return b.s - a.s || a.m.i - b.m.i; }), out = [], used = {};
    var add = function (r, k, d) { if (!r) return; if (used[r.m.fam]) { var o = out.filter(function (x) { return x.m.fam === r.m.fam; })[0]; if (o && o.m === r.m) o.k.push(k); return; } used[r.m.fam] = 1; r.k = [k]; r.d = d; out.push(r); };
    var best = function (f, s) { return R.filter(function (r) { return f(r.m); }).sort(function (a, b) { return s(a.m, b.m) || b.s - a.s; })[0]; };
    var cur = function (m) { return m.status === 'current'; }; add(R[0], '総合の1番');
    add(best(function (m) { return m.weight && (m.type !== 'ear' || S.type === 'ear') && cur(m); }, function (a, b) { return a.weight - b.weight; }), 'いちばん軽い');
    if (S.con !== 'wr') add(best(function (m) { return m.battery_h && S.p.every(function (p) { return wlOk(p, m.w[p].l); }); }, function (a, b) { return b.battery_h - a.battery_h; }), '電池がいちばん長い');
    add(best(function (m) { return yen(m) && cur(m) && (m.type !== 'ear' || S.type === 'ear'); }, function (a, b) { return yen(a) - yen(b); }), 'いちばん安い');
    for (var i = 1; i < R.length && out.length < 4; i++) if (!used[R[i].m.fam]) add(R[i], '総合の' + (out.filter(function (x) { return /総合/.test(x.k[0]); }).length + 1) + '番');
    return out;
  }
  function card(r) {
    var m = r.m, n = Math.max(0, Math.min(3, r.ok.length));
    return '<li class="hs-c"><p class="hs-role">' + r.k.map(esc).join('・') + '</p><button type="button" class="hs-c-a" data-open="' + m.id + '" aria-label="' + esc(full(m)) + ' の詳しい仕様">' + A.svg(m) + '</button><button type="button" class="hs-nm" data-open="' + m.id + '"><small>' + esc(m.brand) + '</small><b>' + esc(m.name) + '</b></button>' + (m.point_ja ? '<p class="hs-pj">' + esc(m.point_ja) + '</p>' : '') +
      '<dl class="hs-nums"><div><dt>重さ</dt><dd>' + wt(m) + '</dd></div><div><dt>電池</dt><dd>' + bat(m) + '</dd></div></dl><ul class="hs-why"><li>' + r.ok.slice(0, 4).map(esc).join('</li><li>') + '</li>' + r.ng.filter(function (x, i, a) { return a.indexOf(x) === i; }).slice(0, 4).map(function (x) { return '<li class="ng">' + esc(x) + '</li>'; }).join('') + '</ul>' +
      '<div class="hs-c-f"><span class="hs-yen">' + price(m, 1) + '</span><button type="button" class="hs-b" data-cmp="' + m.id + '">並べて比べる</button><button type="button" class="hs-b" data-open="' + m.id + '">くわしく</button>' + shops(m) + '</div></li>';
  }
  var MED = 0;
  (function () { var l = M.filter(function (m) { return buy(m) && m.type !== 'ear' && m.weight; }).map(function (m) { return m.weight; }).sort(function (a, b) { return a - b; }); MED = Math.round(l[l.length >> 1]); })();

  function update() {
    var c = conds(); SEL = run(c); PK = pick(); save();
    count(SEL.length); $('hsBase').textContent = '/ ' + M.filter(function (m) { return !S.jp || buy(m); }).length + '台';
    CO = c.map(function (x) { return { c: x, d: run(c, x).length - SEL.length }; });
    $('hsCut').innerHTML = CO.filter(function (x) { return !(x.c.k === 'p' && S.p.length < 2); }).map(function (x) { return '<li><button type="button" data-drop="' + x.c.k + '" data-v="' + (x.c.v || '') + '"><span>' + esc(x.c.t) + '</span><em>外すと +' + x.d + '台</em></button></li>'; }).join('');
    $('hsCutW').hidden = !$('hsCut').innerHTML;
    var un = M.filter(function (m) { return S.p.some(function (p) { return m.w[p].k === 'u'; }) && S.p.every(function (p) { return m.w[p].k !== 'n'; }) && c.every(function (x) { return x.k === 'p' || x.k === 'con' || x.f(m); }); }).length;
    $('hsUn').textContent = un ? 'ほかに、' + S.p.map(function (p) { return PN[p]; }).join('・') + 'で使えるか公式の記載が見つからない ' + un + '台を外しています。' : '';
    shelf(); $('hsPick').innerHTML = PK.length ? PK.map(card).join('') : none();
    $('hsPn').textContent = SEL.length ? 'つながる' + SEL.length + '台から' : ''; $('hsAll').hidden = !SEL.length; $('hsAll').textContent = '残った' + SEL.length + '台を一覧で見る';
    form(); LN = 0; list();
    if (!C3.fixed) { var l = (PK.filter(function (r) { return r.m.type !== 'ear'; }).length > 1 ? PK.filter(function (r) { return r.m.type !== 'ear'; }) : PK).slice(0, 3).map(function (r) { return r.m.id; }); C3 = [l[0] || '', l[1] || '', l[2] || '']; cmp(); } else cmp();
  }
  function none() {
    var b = CO.slice().sort(function (a, b) { return b.d - a.d; })[0];
    return '<li class="hs-none"><b>全部を満たす機種はありません。</b><span>' + (b && b.d ? '「' + esc(b.c.t) + '」を外すと ' + b.d + '台 残ります。' : '条件を2つ以上ゆるめてください。') + (S.sim ? 'スマホの通話だけなら、<a href="/app/mixamp-compare/?p=' + (has(S.p, 'switch') ? 'switch' : has(S.p, 'xbox') ? 'xbox' : 'ps5') + '&vc=ph">通話ミキサー</a>を足す方法もあります。' : '') + '</span></li>';
  }
  function form() {
    document.querySelectorAll('#hsForm input[type=checkbox][name=p]').forEach(function (i) { i.checked = has(S.p, i.value); });
    ['con', 'type', 'w'].forEach(function (k) { document.querySelectorAll('#hsForm input[name=' + k + ']').forEach(function (i) { i.checked = i.value === S[k]; }); });
    ['sim', 'wk', 'fold', 'anc', 'jp'].forEach(function (k) { $('f_' + k).checked = !!S[k]; }); $('f_open').value = S.open; $('f_yen').value = S.yen; $('hsH').value = S.h; $('hsHt').textContent = S.h + '時間'; $('hsH2').value = S.h; $('hsH2t').textContent = S.h + '時間';
    var n = [S.fold, S.anc, S.open !== 'any', S.yen !== 'any'].filter(Boolean).length; $('hsMoreN').textContent = n ? n + '個 選択中' : '';
  }

  /* ---------- 手持ちを調べる ---------- */
  function opts(sel, val, empty) {
    var g = {}; M.forEach(function (m) { (g[m.brand] = g[m.brand] || []).push(m); });
    sel.innerHTML = (empty ? '<option value="">' + empty + '</option>' : '') + Object.keys(g).sort(function (a, b) { return g[b].length - g[a].length; }).map(function (b) { return '<optgroup label="' + esc(b) + '">' + g[b].slice().sort(function (a, c) { return a.name.localeCompare(c.name, 'ja', { numeric: true }); }).map(function (m) { return '<option value="' + m.id + '">' + esc(m.name) + '</option>'; }).join('') + '</optgroup>'; }).join(''); sel.value = val || '';
  }
  function board(m) {
    return '<ul class="hs-bd">' + PL.map(function (p) {
      var w = m.w[p], n = (m.plat_ja || {})[p];
      return '<li class="k' + w.k + '"><span class="hs-bp">' + pi(p) + '<b>' + PN[p] + '</b></span><span class="hs-bw"><em>' + (w.k === 'y' ? '使える' : w.k === 'm' ? '使える見込み' : w.k === 'n' ? (has(m.connect, '35') ? '対応表にない' : '使えない') : '記載なし') + '</em>' + w.l.map(function (c) { return '<i>' + CN[c] + '</i>'; }).join('') + '</span><span class="hs-bn">' + (n ? esc(n) : w.k === 'm' ? '公式に機種名はないが、' + (p === 'ps5' || p === 'xbox' ? 'コントローラーの3.5mm端子' : p === 'switch' ? '本体の3.5mm端子' : '3.5mm端子') + 'につなぐ作り' : w.k === 'u' ? '公式の案内に書かれているのを見つけられなかった' : w.k === 'n' && has(m.connect, '35') ? '公式の対応機種に入っていない' : '') + '</span></li>';
    }).join('') + '</ul>';
  }
  function have() {
    var m = BY[HAVE], h = $('hsHave'); $('hsHaveS').value = HAVE; if (!m) { h.innerHTML = '<p class="hs-none">機種を選ぶと、つながる機械と、つなぎかたが出ます。</p>'; return; }
    var t = [];
    t.push(sim(m) ? ['y', '2つの音を同時に', m.simul_ja || 'ゲームの音と、スマホの音を一緒に聞ける'] : m.simul ? ['n', '2つの音を同時に', m.simul_ja || (m.wl ? 'つなぎかたは切り替え。同時には鳴らない' : '1台ずつつなぐ')] : ['u', '2つの音を同時に', '公式の記載が見つからない']);
    t.push(has(m.connect, '35') ? ['y', 'ミックスアンプ・DAC', '3.5mm でつなげる。<a href="/app/mixamp-compare/?hs=trrs">配線図を見る</a>'] : ['n', 'ミックスアンプ・DAC', '3.5mm がないので差せない。<a href="/app/mixamp-compare/?hs=usb">無線・USB のまま音を分ける方法</a>']);
    var no = PL.filter(function (p) { return m.w[p].k === 'n' && p !== 'mobile'; });
    h.innerHTML = '<div class="hs-hv"><div class="hs-hv-a">' + A.svg(m) + '<p><small>' + esc(m.brand) + '</small><b>' + esc(m.name) + '</b></p><button type="button" class="hs-b" data-open="' + m.id + '">仕様と出典</button><button type="button" class="hs-b" data-cmp="' + m.id + '">並べて比べる</button></div><div>' + board(m) +
      '<ul class="hs-ex">' + t.map(function (x) { return '<li class="k' + x[0] + '"><b>' + x[1] + '</b><span>' + x[2] + '</span></li>'; }).join('') + '</ul>' + (no.length ? '<p class="hs-no">' + no.map(function (p) { return '<button type="button" class="hs-b" data-go="' + p + '">' + PN[p] + 'でも使えるものを探す</button>'; }).join('') + '</p>' : '') + '</div></div>';
  }

  /* ---------- 3台を比べる ---------- */
  function sel() { return C3.map(function (x) { return BY[x]; }).filter(Boolean); }
  function scale(l) { // ばねばかり: 重いほど下がる
    var X = l.length * 150, mx = 620, y = function (g) { return 58 + g / mx * 190; }, k = Math.max.apply(null, l.map(function (m) { return m.weight || 0; }).concat(420)); mx = Math.max(420, Math.ceil(k / 100) * 100);
    var o = ''; for (var g = 0; g <= mx; g += 100) o += '<path class="g" d="M34 ' + y(g) + 'H' + (X + 34) + '"/><text x="28" y="' + (y(g) + 3.5) + '" text-anchor="end">' + g + '</text>';
    l.forEach(function (m, i) {
      var x = 34 + 75 + i * 150, w = m.type === 'ear' && /片/.test(m.weight_ja || '') ? m.weight * 2 : m.weight, Y = y(w || 0), n = 7, d = 'M' + x + ' 26'; for (var j = 0; j < n; j++) d += 'L' + (x + (j % 2 ? -8 : 8)) + ' ' + (30 + (Y - 38) * (j + .5) / n); d += 'L' + x + ' ' + (Y - 6);
      o += '<g class="s' + i + '"><path class="hk" d="M' + (x - 26) + ' 18h52M' + x + ' 18v8"/>' + (w ? '<path class="sp" d="' + d + '"/><path class="nd" d="M' + (x - 34) + ' ' + Y + 'h68"/><text class="v" x="' + x + '" y="12" text-anchor="middle">' + nf(w) + 'g</text>' : '<path class="sp un" d="M' + x + ' 26V' + (Y - 6) + '"/><text class="v" x="' + x + '" y="12" text-anchor="middle">非公表</text>') + '<g class="ic" transform="translate(' + (x - 34) + ' ' + (Y - 4) + ') scale(1.42)">' + A.g(m) + '</g></g>';
    });
    var H = Math.max(y(mx) + 8, Math.max.apply(null, l.map(function (m) { return y((m.type === 'ear' && /片/.test(m.weight_ja || '') ? 2 : 1) * (m.weight || 0)); })) + 68); return '<svg class="hs-scale" viewBox="0 0 ' + (X + 40) + ' ' + Math.round(H) + '" role="img" aria-label="重さの比較: ' + l.map(function (m) { return esc(m.name) + ' ' + (m.weight ? m.weight + 'g' : '非公表'); }).join('、') + '">' + o + '</svg>';
  }
  function cal(m) {
    var d = days(m, S.h), o = ''; if (!m.wl) return '<p class="hs-cl"><b>充電なし</b><span>有線なので、電池を気にしなくてよい</span></p>'; if (!d) return '<p class="hs-cl"><b>不明</b><span>電池の時間が公表されていない</span></p>';
    var next = Math.max(1, Math.floor(d)), t = next, left = 0; for (var i = 1; i <= 28; i++) { var ch = d < 1 ? true : i === t; if (ch && d >= 1) { t += next; left++; } o += '<i class="' + (ch ? 'c' : 'f') + '">' + (ch ? '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M7 .5L2 7h3.400L5 11.500 10 5H6.600z"/></svg>' : '') + '</i>'; }
    return '<p class="hs-cl"><b>' + (d < 1 ? '毎日' : d >= 28 ? '4週間に1回以下' : '4週間に' + left + '回') + '</b><span>' + nf(m.battery_h) + '時間 ÷ ' + S.h + '時間 = 約' + (d < 1 ? nf(d) : Math.floor(d)) + '日</span></p><div class="hs-cal" aria-hidden="true">' + o + '</div>';
  }
  var ROWS = [
    ['スマホの音も同時に', function (m) { return (m.simul == null ? '記載なし' : sim(m) ? '<b>できる</b>' : 'できない') + (m.simul_ja ? '<small>' + esc(m.simul_ja) + '</small>' : ''); }, function (m) { return m.simul == null ? 'u' : sim(m); }],
    ['重さ', function (m) { return m.weight ? '<b>' + nf(m.weight) + 'g</b>' + (m.weight_ja ? '<small>' + esc(m.weight_ja) + '</small>' : '') : '非公表'; }, function (m) { return m.weight; }],
    ['電池', function (m) { return m.battery_h ? '<b>' + nf(m.battery_h) + '時間</b>' + (m.battery_note ? '<small>' + esc(m.battery_note) + '</small>' : '') + (m.charge_ja ? '<small>' + (/充電|電池/.test(m.charge_ja) ? '' : '充電 ') + esc(m.charge_ja) + '</small>' : '') : m.wl ? '非公表' : 'なし(有線)'; }, function (m) { return m.battery_h; }],
    ['マイク', function (m) { return (m.mic ? MIC[m.mic] : '記載なし') + (m.mic_ja ? '<small>' + esc(m.mic_ja) + '</small>' : ''); }, function (m) { return m.mic; }],
    ['つくり', function (m) { return (m.type === 'ear' ? 'イヤホン型' : m.type === 'on' ? '耳に乗せる型' : '耳をおおう型') + '<small>' + (BACK[m.back] || '密閉か開放かの記載なし') + '</small>'; }, function (m) { return m.type + m.back; }],
    ['ノイズキャンセリング', function (m) { return m.anc ? '<b>あり</b>' : m.anc === false ? 'なし' : '記載なし'; }, function (m) { return m.anc; }],
    ['立体音響', function (m) { return esc(m.surround_ja || '記載なし'); }, function (m) { return m.surround_ja; }],
    ['設定アプリ', function (m) { return esc(m.soft_ja || '記載なし'); }, function (m) { return m.soft_ja; }],
    ['付属のアンプ', function (m) { return esc(m.dac_ja || 'なし・記載なし'); }, function (m) { return m.dac_ja; }],
    ['ケーブル・レシーバー', function (m) { return [m.dongle_ja, m.cable_ja].filter(Boolean).map(esc).join('<br>') || '記載なし'; }, function (m) { return (m.dongle_ja || '') + m.cable_ja; }],
    ['ドライバー', function (m) { return (m.driver_mm ? nf(m.driver_mm) + 'mm' : '記載なし') + (m.driver === 'planar' ? '(平面駆動)' : '') + (m.ohm ? '<small>' + nf(m.ohm) + 'Ω</small>' : ''); }, function (m) { return m.driver_mm + '|' + m.driver; }],
    ['イヤーパッド・メガネ', function (m) { return [m.pads_ja, m.glasses_ja && 'メガネ: ' + m.glasses_ja].filter(Boolean).map(esc).join('<br>') || '記載なし'; }, function (m) { return m.pads_ja; }],
    ['発売', function (m) { return m.release ? m.release + '年' : '—'; }, function (m) { return m.release; }],
    ['価格', function (m) { return price(m, 1); }, function (m) { return m.price && m.price.yen; }],
    ['販売', function (m) { return (m.status === 'ended' ? '終了' : m.jp === 'import' ? '海外' : m.jp ? '国内' : '国内は未確認') + '<small>' + esc(m.status_ja || '') + '</small>'; }],
    ['お店 <span class="prtag">PR</span>', function (m) { return shops(m) || '—'; }]
  ];
  function cmp(url) {
    var l = sel(); C3.forEach(function (x, i) { $('c' + i).value = x; });
    if (url) { C3.fixed = true; try { history.replaceState(null, '', location.pathname + '?cmp=' + C3.filter(Boolean).join('.') + location.hash); } catch (e) {} }
    if (!l.length) { $('hsCmp').innerHTML = '<p class="hs-none">比べたい機種を選んでください。</p>'; return; }
    var a = l[0], only = $('cOnly').checked && l.length > 1;
    var say = l.slice(1).map(function (m) { if (!a.weight || !m.weight || a.type === 'ear' || m.type === 'ear') return ''; var d = m.weight - a.weight, n = Math.round(Math.abs(d) / CELL * 2) / 2; return '<li>' + esc(m.name) + 'は、' + esc(a.name) + (Math.abs(d) < 6 ? 'とほぼ同じ重さです。' : 'より <b>' + nf(Math.abs(d)) + 'g</b> ' + (d < 0 ? '軽く' : '重く') + 'なります' + (n >= .5 ? '(単3電池 約' + nf(n) + '本ぶん)' : '') + '。') + '</li>'; }).join('');
    var nm = function (a) { return a.map(function (m) { return '<b>' + esc(m.name) + '</b>'; }).join('と'); }, df = [];
    if (l.length > 1) {
      PL.forEach(function (p) { var y = l.filter(function (m) { return m.w[p].k === 'y' || m.w[p].k === 'm'; }), x = l.filter(function (m) { return m.w[p].k === 'n'; }); if (y.length && x.length) df.push(PN[p] + 'で使えるのは、' + nm(y) + 'だけ' + (y.length + x.length < l.length ? '(記載のないものを除く)' : '') + '。'); else if (y.length === l.length && p !== 'mobile') { var w = y.filter(function (m) { return wlOk(p, m.w[p].l); }); if (w.length && w.length < y.length) df.push(PN[p] + 'で無線が使えるのは、' + nm(w) + '。'); } });
      var sy = l.filter(sim); if (sy.length && sy.length < l.length) df.push('スマホの音を同時に聞けると確かめられたのは、' + nm(sy) + '。');
      var by = l.filter(yen).sort(function (a, b) { return yen(a) - yen(b); }); if (by.length > 1 && yen(by[by.length - 1]) - yen(by[0]) >= 1000) df.push((by.length < l.length ? 'いまの価格が分かるなかで、' : '') + 'いちばん安いのは' + nm([by[0]]) + '。高いほうとの差は ' + nf(yen(by[by.length - 1]) - yen(by[0])) + '円。');
    }
    var th = '<tr><th></th>' + l.map(function (m, i) { return '<th scope="col" class="s' + i + '"><small>' + esc(m.brand) + '</small><b>' + esc(m.name) + '</b></th>'; }).join('') + '</tr>';
    $('hsCmp').innerHTML = (df.length ? '<ul class="hs-df3">' + df.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' : '') + '<div class="hs-vis"><figure><figcaption>重さ<small>ばねばかりに吊るすと</small></figcaption>' + scale(l) + (say ? '<ul class="hs-say">' + say + '</ul>' : '') + '</figure><figure><figcaption>充電の回数<small>1日' + S.h + '時間使うと、4週間で</small></figcaption><div class="hs-cals">' + l.map(function (m, i) { return '<div class="s' + i + '"><h4>' + esc(m.name) + '</h4>' + cal(m) + '</div>'; }).join('') + '</div></figure></div>' +
      '<div class="hs-tw"><table class="hs-t n' + l.length + '"><thead>' + th + '</thead><tbody>' + PL.map(function (p) {
        var v = l.map(function (m) { return m.w[p].k + m.w[p].l; }), df = v.some(function (x) { return x !== v[0]; }); if (only && !df) return '';
        return '<tr' + (df ? ' class="df"' : '') + '><th scope="row">' + pi(p) + PN[p] + '</th>' + l.map(function (m) { var w = m.w[p], n = (m.plat_ja || {})[p]; return '<td class="k' + w.k + '">' + (w.l.length ? w.l.map(function (c) { return '<i class="hs-cn">' + CN[c] + '</i>'; }).join('') : w.k === 'n' ? '<b class="x">×</b>' : '記載なし') + (w.k === 'm' ? '<small>公式の記載なし。3.5mmなので使える見込み</small>' : '') + (n ? '<small>' + esc(n) + '</small>' : '') + '</td>'; }).join('') + '</tr>';
      }).join('') + ROWS.map(function (r) { var v = r[2] ? l.map(r[2]) : [], df = r[2] && v.some(function (x) { return x !== v[0]; }); if (only && r[2] && !df) return ''; return '<tr' + (df ? ' class="df"' : '') + '><th scope="row">' + r[0] + '</th>' + l.map(function (m) { return '<td>' + r[1](m) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div>';
  }

  /* ---------- 機械ごとの決まり ---------- */
  var RULE = {
    '24g': { pc: ['y', 'USB-A か USB-C に挿す'], ps5: ['y', '「PS5対応」と書かれたレシーバー'], xbox: ['s', '「Xbox用」の版だけ'], switch: ['y', 'ドックか本体の USB-C に挿す'], mobile: ['s', 'USB-C のレシーバーなら使えるものがある'] },
    xbw: { pc: ['s', '対応アダプターが要る'], ps5: ['n', ''], xbox: ['y', 'レシーバーなしでつながる'], switch: ['n', ''], mobile: ['n', ''] },
    usb: { pc: ['y', '挿すだけ'], ps5: ['s', '対応と書かれたもの'], xbox: ['n', 'Xbox用と書かれた一部だけ'], switch: ['s', '対応と書かれたもの'], mobile: ['s', 'USB-C のもの'] },
    '35': { pc: ['y', '端子が2つなら分岐ケーブル'], ps5: ['y', 'コントローラーに挿す'], xbox: ['y', 'コントローラーに挿す'], switch: ['y', '本体に挿す'], mobile: ['s', '端子がある機種だけ'] },
    bt: { pc: ['s', '音が遅れやすい'], ps5: ['n', '本体が対応していない'], xbox: ['n', '本体が対応していない'], switch: ['s', '音だけ。マイクは使えない'], mobile: ['y', '音もマイクも使える'] }
  };
  function rule() {
    var B = M.filter(buy);
    $('hsRule').innerHTML = '<table class="hs-r"><thead><tr><th>つなぎかた</th>' + PL.map(function (p) { return '<th scope="col">' + pi(p) + PN[p] + '</th>'; }).join('') + '</tr></thead><tbody>' + ['24g', 'usb', '35', 'bt', 'xbw'].map(function (c) {
      return '<tr><th scope="row">' + { '24g': '2.4GHz<small>付属レシーバー</small>', usb: 'USB<small>ケーブル</small>', '35': '3.5mm<small>丸い端子</small>', bt: 'Bluetooth', xbw: 'Xbox無線<small>レシーバー不要</small>' }[c] + '</th>' + PL.map(function (p) { var r = RULE[c][p], n = B.filter(function (m) { return has(m.plat[p], c); }).length; return '<td class="r' + r[0] + '"><b>' + { y: '○', s: '△', n: '×' }[r[0]] + '</b>' + (r[1] ? '<small>' + r[1] + '</small>' : '') + (n ? '<em>' + n + '台</em>' : '') + '</td>'; }).join('') + '</tr>';
    }).join('') + '</tbody></table>';
  }

  /* ---------- 一覧 ---------- */
  function list() {
    var q = $('lQ').value.trim().toLowerCase().replace(/[  ]+/g, ' '), br = $('lB').value, mode = $('lM').value, so = $('lS').value, l = (mode === 'sel' ? SEL : M).filter(function (m) { return (mode !== 'jp' || buy(m)) && (!br || m.brand === br) && (!q || q.split(' ').every(function (w) { return m.key.indexOf(w) >= 0; })); });
    var N = 1e9, by = { pop: function (m) { return -(m.pro || 0) * 1e4 - (m.release || 2000); }, w: function (m) { return m.type === 'ear' ? 5e3 + (m.weight || 900) : m.weight || N; }, b: function (m) { return -(m.battery_h || 0); }, y: function (m) { return yen(m) || N; }, n: function (m) { return -(m.release || 0); } }[so]; l = l.slice().sort(function (a, b) { return by(a) - by(b) || a.i - b.i; });
    var n = LN || 24; $('lN').innerHTML = '<b>' + l.length + '</b>機種' + (mode === 'sel' ? '(上でしぼった結果)' : '');
    $('hsList').innerHTML = l.length ? '<li class="hs-l hs-lh" aria-hidden="true"><span></span><span>機種</span><span>つながる機械</span><span>重さ</span><span>電池</span><span>価格</span><span></span></li>' + l.slice(0, n).map(function (m) {
      return '<li class="hs-l"><button type="button" class="hs-l-a" data-open="' + m.id + '" tabindex="-1" aria-hidden="true">' + A.svg(m) + '</button><div class="hs-l-n"><button type="button" class="hs-nm" data-open="' + m.id + '"><small>' + esc(m.brand) + (m.release ? '・' + m.release + '年' : '') + '</small><b>' + esc(m.name) + '</b></button><span class="hs-tags">' + (m.back === 'open' ? '<span>開放型</span>' : '') + (m.anc ? '<span>ノイキャン</span>' : '') + (sim(m) ? '<span>スマホの音も同時</span>' : '') + (m.type === 'ear' ? '<span>イヤホン型</span>' : '') + (m.pro ? '<span class="pro">プロ' + m.pro + '人</span>' : '') + sale(m) + '</span></div>' + dots(m) + '<p class="hs-l-w">' + wt(m) + '</p><p class="hs-l-b">' + bat(m) + '</p><p class="hs-l-y">' + price(m) + '</p><button type="button" class="hs-b" data-cmp="' + m.id + '">比べる</button></li>';
    }).join('') : '<li class="hs-none">見つかりませんでした。言葉を短くするか、「終了・海外も含めて全部」にしてください。</li>';
    $('lMore').hidden = l.length <= n; $('lMore').textContent = 'あと' + (l.length - n) + '機種を見る';
  }

  /* ---------- 詳細 ---------- */
  var dlg;
  function host(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }
  function open(id) {
    var m = BY[id]; if (!m) return; if (!dlg) { dlg = document.createElement('dialog'); dlg.className = 'app hs-dlg google-anno-skip'; document.body.appendChild(dlg); dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); }); }
    var sib = M.filter(function (x) { return x !== m && x.fam === m.fam; }), suc = BY[m.successor], u = (m.src || []).slice(); if (m.url && u.indexOf(m.url) < 0) u.unshift(m.url);
    dlg.setAttribute('aria-label', full(m));
    dlg.innerHTML = '<button type="button" class="hs-x" data-x aria-label="閉じる">×</button><div><div class="hs-dh">' + A.svg(m) + '<div><small>' + esc(m.brand) + (m.release ? '・' + m.release + '年' : '') + '</small><h2>' + esc(m.name) + '</h2><span class="hs-tags">' + sale(m) + (m.pro ? '<span class="pro">プロ' + m.pro + '人が使用</span>' : '') + '</span></div></div>' +
      (m.point_ja ? '<p class="hs-pt">' + esc(m.point_ja) + '</p>' : '') + (m.note_ja ? '<p class="hs-nt">' + esc(m.note_ja) + '</p>' : '') + '<h3>つながる機械</h3>' + board(m) +
      '<h3>仕様</h3><dl>' + ROWS.slice(0, -1).map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1](m) + '</dd>'; }).join('') + '<dt>出どころ</dt><dd>' + { official: 'メーカー公式', dealer: '販売店の仕様欄', news: '発表記事に載った仕様' }[m.basis] + '<small>' + u.slice(0, 5).map(function (x) { return '<a href="' + esc(x) + '" target="_blank" rel="noopener nofollow">' + esc(host(x)) + '</a>'; }).join(' ') + '</small></dd></dl>' +
      (suc ? '<p class="hs-suc">後継: <button type="button" class="hs-ln" data-open="' + suc.id + '">' + esc(full(suc)) + '</button></p>' : '') + (sib.length ? '<p class="hs-suc">つながる機械が違う版: ' + sib.map(function (x) { return '<button type="button" class="hs-ln" data-open="' + x.id + '">' + esc(x.name) + '</button>'; }).join(' ') + '</p>' : '') +
      '<div class="hs-df"><button type="button" class="hs-b" data-cmp="' + m.id + '">並べて比べる</button><button type="button" class="hs-b" data-copy="' + location.origin + location.pathname + '?m=' + m.id + '#have">この機種のリンクをコピー</button>' + shops(m) + '</div></div>';
    if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0;
  }
  function copy(b, t) { var o = b.textContent, d = function (x) { b.textContent = x; setTimeout(function () { b.textContent = o; }, 1600); }; if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { d('コピーしました'); }, function () { d('コピーできませんでした'); }); else d('コピーできませんでした'); }
  function go(id) { $(id).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }

  /* ---------- 操作 ---------- */
  var PRE = { fps: { p: ['pc'], con: 'any', w: '320' }, two: { p: ['pc', 'ps5'], con: 'wl' }, xb: { p: ['xbox'], con: 'wl' }, sw: { p: ['switch', 'mobile'], sim: '1' } };
  function reset() { S.con = 'any'; S.sim = ''; S.type = 'any'; S.w = 'any'; S.wk = ''; S.fold = ''; S.open = 'any'; S.anc = ''; S.yen = 'any'; S.jp = '1'; }
  document.addEventListener('change', function (e) {
    var t = e.target; if (t.closest('#hsForm')) {
      if (t.name === 'p') { var l = PL.filter(function (p) { return document.querySelector('#hsForm input[name=p][value=' + p + ']').checked; }); if (!l.length) { t.checked = true; return; } S.p = l; }
      else if (t.name === 'con' || t.name === 'type' || t.name === 'w') S[t.name] = t.value; else if (/^f_/.test(t.id)) S[t.id.slice(2)] = t.type === 'checkbox' ? (t.checked ? '1' : '') : t.value; else return; update();
    } else if (/^c\d$/.test(t.id)) { C3[+t.id[1]] = t.value; cmp(true); } else if (t.id === 'cOnly') cmp(); else if (t.id === 'hsHaveS') { HAVE = t.value; MINE = !!HAVE; have(); } else if (/^l[BMS]$/.test(t.id)) { LN = 0; list(); }
  });
  document.addEventListener('input', function (e) { var t = e.target; if (t.id === 'lQ') { LN = 0; list(); } else if (t.id === 'hsH' || t.id === 'hsH2') { S.h = +t.value; update(); } });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return; var d = b.dataset;
    if (d.x != null && dlg) dlg.close(); else if (d.open) { tip(); open(d.open); }
    else if (d.cmp) { if (dlg && dlg.open) dlg.close(); if (!C3.fixed) { C3 = [d.cmp, '', '']; var o = PK.filter(function (r) { return r.m.id !== d.cmp; }); C3[1] = MINE && HAVE !== d.cmp ? HAVE : o[0] ? o[0].m.id : ''; C3[2] = o[1] && !(MINE && HAVE !== d.cmp) ? o[1].m.id : ''; } else if (C3.indexOf(d.cmp) < 0) { var k = C3.indexOf(''); C3[k < 0 ? 2 : k] = d.cmp; } cmp(true); go('vs'); }
    else if (d.drop) { if (d.drop === 'p') S.p = S.p.filter(function (p) { return p !== d.v; }); else S[d.drop] = ENUM[d.drop][0]; update(); }
    else if (d.pre) { reset(); var p = PRE[d.pre]; Object.keys(p).forEach(function (k) { S[k] = Array.isArray(p[k]) ? p[k].slice() : p[k]; }); update(); }
    else if (d.go) { reset(); var m = BY[HAVE], q = PL.filter(function (x) { return x !== 'mobile' && m.w[x].k === 'y'; }).slice(0, 1); S.p = PL.filter(function (x) { return x === d.go || has(q, x); }); update(); go('find'); }
    else if (d.copy) copy(b, d.copy); else if (b.id === 'hsReset') { reset(); update(); } else if (b.id === 'lMore') { LN = (LN || 24) + 48; list(); }
    else if (b.id === 'hsAll') { $('lM').value = 'sel'; LN = 0; list(); go('listSec'); }
    else if (b.id === 'hsShare') { var u = new URLSearchParams(); Object.keys(S).forEach(function (k) { var v = k === 'p' ? S.p.join('.') : S[k]; if (k === 'p' || String(v) !== (k === 'h' ? '3' : k === 'jp' ? '1' : ENUM[k][0])) u.set(k, v); }); copy(b, location.origin + location.pathname + '?' + u + '#find'); }
    else if (b.id === 'cmpShare') copy(b, location.origin + location.pathname + '?cmp=' + C3.filter(Boolean).join('.') + '#vs');
  });
  function tip(b) {
    var t = $('hsTip'); if (!b) { t.hidden = true; return; } var m = BY[b.dataset.open], r = b.getBoundingClientRect(), o = t.parentNode.getBoundingClientRect(); t.innerHTML = '<b>' + esc(full(m)) + '</b>' + (m.weight ? nf(m.weight) + 'g' : '重さ非公表') + (m.battery_h ? '・' + nf(m.battery_h) + '時間' : '') + (yen(m) ? '・' + nf(yen(m)) + '円' : ''); t.hidden = false;
    var x = r.left - o.left + r.width / 2, w = t.offsetWidth / 2; t.style.left = Math.max(w + 6, Math.min(o.width - w - 6, x)) + 'px'; t.style.top = r.top - o.top - 8 + 'px';
  }
  $('hsShelf').addEventListener('pointerover', function (e) { var b = e.target.closest('button'); if (e.pointerType === 'mouse') tip(b); }); $('hsShelf').addEventListener('pointerleave', function () { tip(); });

  /* ---------- はじめ ---------- */
  load(); [0, 1, 2].forEach(function (i) { opts($('c' + i), C3[i], i ? '(なし)' : '機種を選ぶ'); }); opts($('hsHaveS'), HAVE, 'ヘッドセットを選ぶ');
  $('lB').innerHTML = '<option value="">メーカーすべて</option>' + Array.from(new Set(M.map(function (m) { return m.brand; }))).sort(function (a, b) { return a.localeCompare(b, 'ja'); }).map(function (b) { return '<option>' + esc(b) + '</option>'; }).join('');
  if (!HAVE) HAVE = 'hyperx-cloud-ii'; rule(); have(); update();
  document.querySelectorAll('[data-med]').forEach(function (x) { x.textContent = MED; });
  if (location.hash && $(location.hash.slice(1))) setTimeout(function () { $(location.hash.slice(1)).scrollIntoView(); }, 60);
})();
