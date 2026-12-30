/* AIM UNIVERSITY: サイト全体の「探す・行き来する」動き。索引は build.py(uiparts.py)が assets/search.json に作る。
   記録はこのブラウザの localStorage(uaim.site.v1)だけに残る。 */
(function () {
  'use strict';
  var D = document, W = window, root = D.documentElement, KEY = 'uaim.site.v1';
  var $ = function (s, e) { return (e || D).querySelector(s); }, $$ = function (s, e) { return [].slice.call((e || D).querySelectorAll(s)); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var ic = function (d) { return '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; };
  var IC = { search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>', x: '<path d="M5 5l14 14M19 5L5 19"/>', save: '<path d="M6.5 4h11v16l-5.5-4-5.5 4z"/>', clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2"/>', chev: '<path d="M6 9l6 6 6-6"/>' };
  var small = matchMedia('(max-width:980px)'), mid = matchMedia('(max-width:1080px)'), calm = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- 記録 ---------- */
  function load() { try { var o = JSON.parse(localStorage.getItem(KEY)) || {}; return { r: o.r || {}, s: o.s || [], t: o.t || {}, q: o.q || [], v: o.v || {} }; } catch (e) { return { r: {}, s: [], t: {}, q: [], v: {} }; } }
  function save(fn) { var o = load(); fn(o); try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { } return o; }
  /* 前回来た日(6時間あいたら別の訪問とみなす)。それより新しい記事に「新着」を付ける */
  var ST = save(function (o) { var n = Date.now(); if (o.v.last && n - o.v.last > 216e5) o.v.prev = o.v.last; o.v.last = n; });
  var day = function (t) { return new Date(t + 324e5).toISOString().slice(0, 10); }, prev = ST.v.prev ? day(ST.v.prev) : '';
  var reads = function () { return Object.keys(ST.r).map(function (i) { return { i: +i, at: ST.r[i][0], p: ST.r[i][1] < 90 ? ST.r[i][3] || ST.r[i][1] : ST.r[i][1] }; }).sort(function (a, b) { return b.at - a.at; }); };

  var state = function (r) { return r[1] < 90 ? '読みかけ' : '読んだ'; }, more = function (x) { return x.p < 90 && ST.r[x.i][2] > 0; };

  /* スマホで開いた窓は、端末の「戻る」で閉じる。窓の中のリンクは、足した履歴を置きかえて進む(戻ると元のページに着く) */
  var LY = null, LYN = 0;
  function layer(el, close) { if (!small.matches || LY) return; if (LYN) { LYN = function () { layer(el, close); }; return; } try { history.scrollRestoration = 'manual'; history.pushState({ ly: 1 }, ''); } catch (e) { return; } LY = { el: el, close: close }; }
  function unlay(el, then) { if (!LY || LY.el !== el) { if (then) then(); return; } LY = null; LYN = then || 1; history.back(); }
  addEventListener('popstate', function (e) {
    if (LYN) { var f = LYN; LYN = 0; e.stopImmediatePropagation(); requestAnimationFrame(function () { history.scrollRestoration = 'auto'; if (f.call) f(); }); return; }
    if (LY) { var l = LY; LY = null; e.stopImmediatePropagation(); l.close(); requestAnimationFrame(function () { history.scrollRestoration = 'auto'; }); }
  });
  D.addEventListener('click', function (e) {
    var a = LY && !e.button && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.target.closest('a[href]'); if (!a || !LY.el.contains(a) || a.target || a.origin !== location.origin || a.closest('.ts')) return;
    e.preventDefault(); e.stopPropagation(); if (box && LY.el === box) keep(); var u = a.href, l = LY; LY = null; history.scrollRestoration = 'auto'; l.close(); location.replace(u);
  }, true);

  /* ---------- 言葉をそろえる ---------- */
  var tail = function (s) { return String(s).normalize('NFKC').replace(/([ァ-ヶ])ー(?![ァ-ヶ])|([ぁ-ん])ー(?![ぁ-ん])|(^|[^ぁ-んァ-ヶ])ー/g, '$1$2$3'); };
  function base(s) { return String(s).normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 96); }); }
  var flat = function (s) { return base(tail(s)).replace(/[^0-9a-zぁ-んー一-龥々]/g, ''); };   // 記号・空白と、語の終わりの長音を落とす
  var wide = function (s) { s = base(s); var w = function (t) { return ' ' + t.replace(/[^0-9a-z.ぁ-ん一-龥々]+/g, ' ') + ' '; }; return w(s) + (/[a-z0-9][-‐][a-z0-9]/.test(s) ? w(s.replace(/([a-z0-9])[-‐](?=[a-z0-9])/g, '$1')) : ''); };  // 英語の短い言葉は、語の頭でだけ当てる

  /* ---------- 索引 ---------- */
  var IX = null, PR = null, wait = null;
  function index() {
    if (wait) return wait;
    var get = function (u) { return fetch(u).then(function (r) { if (!r.ok) throw 0; return r.json(); }); };
    wait = get(W.UAIM.ix).then(function (x) {
      x.al = []; x.alias.forEach(function (g) { var f = g.map(flat); x.al.push(f); });
      x.by = {};
      x.posts.forEach(function (p) {
        x.by[p.i] = p; p.u0 = '/archives/' + p.i + '/';
        var tg = p.k.map(function (k) { return x.topic[k]; }).concat(p.g.map(function (k) { return x.game[k]; }), p.a, [x.sec[p.s]]).join(' ');
        /* 題名の「FPS」はゲームの種類、「fps」はフレームレート。種類のほうは弱く数える */
        p.f = [[p.t.replace(/FPS/g, ' '), 10], [p.t, 4], [tg, 6], [p.h.join(' '), 4], [p.x, 3], [p.w, 1.2]].map(field);
      });
      x.tools.forEach(function (t) { t.f = [[t.t, 14], [t.w, 8], [t.x, 5]].map(field); });
      x.pages.forEach(function (t) { t.f = [[t.t, 11], [t.w, 6], [t.x, 3]].map(field); });
      x.trouble.forEach(function (t) { t.f = [[t.t, 13], [t.w, 11]].map(field); });
      x.games.forEach(function (t) { t.f = [[t.t, 12], [t.w, 11], [t.x, 1]].map(field); });
      IX = x; return x;
    });
    wait.catch(function () { wait = null; });
    wait.then(function () { get(W.UAIM.pr).then(function (r) {
      PR = []; r.forEach(function (g) { g.p.forEach(function (m) { var n = m[1]; PR.push({ t: n, k: g.t, u: g.u + '?show=' + encodeURIComponent(m[0]), f: [field([n, 10])] }); }); });
      if (box && box.open) draw();
    }).catch(function () { }); });
    return wait;
  }
  function field(a) { return { a: flat(a[0]), b: wide(a[0]), w: a[1] }; }
  /* 1つの言葉を、同じ意味の言葉の組に広げる */
  function widen(t) {
    var out = [[t, 1]];
    IX.al.forEach(function (g) { if (g.some(function (a) { return a === t || (t.length >= 3 && a.indexOf(t) === 0); })) g.forEach(function (a) { if (a !== t && !/^[ぁ-ん]{1,2}$/.test(a)) out.push([a, .8]); }); });
    if (out.length > 1 && /^[ぁ-ん]{1,2}$/.test(t)) out.shift();
    return out;
  }
  function has(f, t) { return /^[0-9a-z]{1,4}$/.test(t) ? f.b.indexOf(' ' + t) >= 0 : f.a.indexOf(t) >= 0; }
  /* 言葉に分ける。空白で区切ってあればそのまま、続けて書いた文は、知っている言葉(別名の表)と文字の種類の切れ目で分ける */
  var STOP = /^(から|ので|とき|ときは|した|したい|できない|ている|ました|ません|する|です|ます|どう|なに|なる|なった|どれ|どっち|たい|ない|って|とか|まで|より|だけ|勝手|自分|急|突然|最近|方|時)$/;
  var SOFT = /^(おすすめ|方法|やり方|ほうほう|やりかた|使い方|使いかた|原因|直し方|対策|設定|とは|意味|違い|比較|選び方|最強|無料|高い|低い|悪い|調子|ゲーム|pc|下げる|下げたい|上げる|上げたい|直す|直したい|なおす|変える|変えたい|確認|調べる|調べたい|測る|測りたい|知りたい|一覧|まとめ)$/;
  function cut(q) {
    var s = String(q).normalize('NFKC'), out = [], known = [];
    IX.al.forEach(function (g) { g.forEach(function (a) { if (a.length > 2) known.push(a); }); });
    known.sort(function (a, b) { return b.length - a.length; });
    var f = flat(s), left = f; known.forEach(function (a) { var p = left.indexOf(a); if (p >= 0) { out.push([f.indexOf(a), a]); left = left.slice(0, p) + '\u0000'.repeat(a.length) + left.slice(p + a.length); } });
    var used = out.map(function (x) { return x[1]; }).join(' ');
    (s.match(/[A-Za-z0-9.+\-\/]+|[ァ-ヴー]+|[一-龥々]+[ぁ-ん]{0,3}|[ぁ-ん]{3,}/g) || []).forEach(function (w) { var t = flat(w).replace(/^([一-龥々]+)(が|を|に|は|の|で|と|も|から|まで|する|した|して|しない)$/, '$1'); if (t.length > 1 && !STOP.test(t) && used.indexOf(t) < 0 && !out.some(function (x) { return t.indexOf(x[1]) >= 0 && t.length - x[1].length < 3; }) && left.indexOf(t.slice(0, 2)) >= 0) out.push([f.indexOf(t), t]); });
    return out.sort(function (a, b) { return a[0] - b[0]; }).map(function (x) { return x[1]; });
  }
  function terms(q) {
    var one = flat(q); if (/[\s、,]/.test(q.trim()) && IX.al.some(function (g) { return g.indexOf(one) >= 0; })) { var w1 = [widen(one)]; w1.soft = []; return w1; }
    var a = [], sp = q.trim().split(/[\s、,]+/).filter(Boolean);
    sp.forEach(function (w) { var t = flat(w); if (!t) return; var known = IX.al.some(function (g) { return g.indexOf(t) >= 0; }), mixed = /[ぁ-ん]/.test(w) && t.length > 4 || /[A-Za-z0-9][ぁ-んァ-ヴ一-龥]|[ぁ-んァ-ヴ一-龥][A-Za-z0-9]/.test(w); mixed = mixed || t.length > 4 && !/^[0-9a-z]+$/.test(t) && IX.al.some(function (g) { return g.some(function (a) { return a.length > 2 && t.indexOf(a) >= 0; }); }); var c = !known && mixed ? cut(w) : []; if (c.length > 1 || c.length === 1 && c[0].length > 2 && c[0] !== t) c.forEach(function (x) { a.push(x); }); else a.push(t); });
    a = a.filter(function (t, i) { return a.indexOf(t) === i; });
    var hard = a.filter(function (t) { return !SOFT.test(t); }), out = (hard.length ? hard : a).map(function (t) { return widen(t); });
    out.soft = hard.length ? a.filter(function (t) { return SOFT.test(t); }).map(widen) : []; return out;
  }
  function hitOne(it, g) {
    var best = 0;
    for (var j = 0; j < it.f.length; j++) for (var k = 0; k < g.length; k++) if (has(it.f[j], g[k][0])) {
      var v = it.f[j].w * g[k][1]; if (j === 0 && it.f[0].a.indexOf(g[k][0]) === 0) v *= 1.35; if (j === 0 && it.f[0].a === g[k][0]) v *= 1.6; if (v > best) best = v;
    }
    return best;
  }
  /* 点と、含んでいた言葉の割合 */
  function score(it, ts) {
    var sum = 0, hit = 0; ts.forEach(function (g) { var v = hitOne(it, g); if (v) { sum += v; hit++; } });
    if (!hit) return [0, 0]; (ts.soft || []).forEach(function (g) { sum += it.o ? hitOne(it, g) : Math.min(3, hitOne(it, g) * .3); });
    return [sum * hit / ts.length, hit / ts.length];
  }
  function rank(list, ts) { return list.map(function (it, i) { var s = score(it, ts); return [s[0], i, it, s[1]]; }).filter(function (x) { return x[0] > 0; }).sort(function (a, b) { return (b[3] === 1) - (a[3] === 1) || b[0] - a[0] || a[1] - b[1]; }); }
  function grams(s) { var o = {}; for (var i = 0; i < s.length - 1; i++) o[s.substr(i, 2)] = 1; return o; }
  function near(q, list, n) {
    var a = grams(flat(q)), ka = Object.keys(a); if (!ka.length) return [];
    return list.map(function (it) { var b = grams(it.f[0].a), c = 0; ka.forEach(function (g) { if (b[g]) c++; }); return [c / ka.length, it]; }).filter(function (x) { return x[0] >= .34; }).sort(function (x, y) { return y[0] - x[0]; }).slice(0, n).map(function (x) { return x[1]; });
  }
  /* 探す。全部の言葉を含むものを先に。それが少ないときだけ、一部を含む近いものを足す */
  function find(q) {
    var ts = terms(q), pick = function (list, min) {
      var r = rank(list, ts), full = r.filter(function (x) { return x[3] === 1; }); if (full.length >= min) return full;
      var top = r.length ? Math.max.apply(null, r.map(function (x) { return x[0]; })) : 0;
      return full.concat(r.filter(function (x) { return x[3] < 1 && x[3] >= .5 && x[0] >= top * .45; }).slice(0, 10));
    };
    if (!ts.length) return { posts: [], tools: [], pages: [], trouble: [], games: [], prods: [], ts: [], mode: 'none' };
    var tl = pick(IX.tools, 1), pd = PR ? rank(PR, ts).filter(function (x) { return x[3] === 1; }) : [], sure = pd.length || tl.length && tl[0][3] === 1;
    var r = { posts: pick(IX.posts, sure ? 0 : 3), tools: tl, pages: rank(IX.pages, ts).filter(function (x) { return x[3] === 1; }), trouble: pick(IX.trouble, 1).slice(0, 2), games: rank(IX.games, ts).filter(function (x) { return x[0] >= 2 && x[3] === 1 || ts.length < 3 && x[0] >= 5; }), prods: pd, ts: ts, mode: '' };
    /* 本文に言葉が出てくるだけの記事は、ほかに合うものがあるときは少しだけ、下に出す */
    var strong = r.posts.filter(function (x) { return x[0] >= 2 * ts.length; }); r.weak = !strong.length && (tl.length || r.trouble.length || pd.length) ? 1 : 0; if (strong.length > 2) r.posts = strong;
    if (r.posts.length && r.posts[0][3] < 1) r.mode = 'any'; r.near = r.posts.filter(function (x) { return x[3] < 1; }).length;
    return r;
  }
  function mark(text, ts) {   /* 当たった言葉に印を付ける */
    var hits = [], b = base(text), map = [], f = '';
    for (var i = 0; i < b.length; i++) if (/[0-9a-zぁ-ん一-龥々]/.test(b[i]) || b[i] === 'ー' && /^(?:[ァ-ヶ][ァ-ヶ]|[ぁ-ん][ぁ-ん])$/.test((text[i - 1] || '') + (text[i + 1] || ''))) { map.push(i); f += b[i]; }
    if (b.length !== text.length) return esc(text);
    ts.forEach(function (g) { g.forEach(function (a) { var t = a[0], p = -1; if (t.length < 2) return; while ((p = f.indexOf(t, p + 1)) >= 0) { if (/^[0-9a-z]{1,4}$/.test(t) && p && /[a-z0-9]/.test(b[map[p] - 1] || '')) continue; hits.push([map[p], map[p + t.length - 1] + 1]); } }); });
    hits.sort(function (x, y) { return x[0] - y[0]; }); var o = '', at = 0;
    hits.forEach(function (h) { if (h[0] < at) return; o += esc(text.slice(at, h[0])) + '<mark>' + esc(text.slice(h[0], h[1])) + '</mark>'; at = h[1]; });
    return o + esc(text.slice(at));
  }

  /* ---------- 検索の窓 ---------- */
  var box, inp, out, foot, sel = -1, back = null, tmr = 0;
  function build() {
    box = D.createElement('dialog'); box.className = 'fb google-anno-skip'; box.setAttribute('aria-label', 'サイトの中を探す');
    box.innerHTML = '<div class="fb-in"><form class="fb-top" method="dialog"><label class="fb-q">' + ic(IC.search) + '<input type="search" role="combobox" aria-expanded="true" aria-controls="fb-out" aria-autocomplete="list" aria-label="記事・ツール・製品を探す" placeholder="記事・ツール・製品を探す" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" maxlength="60"></label><button type="button" class="fb-x">閉じる</button></form><p class="fb-st" role="status" aria-live="polite"></p><div class="fb-out" id="fb-out" role="listbox" aria-label="見つかったもの"></div><p class="fb-ft"><span><kbd>↑</kbd><kbd>↓</kbd>選ぶ</span><span><kbd>Enter</kbd>開く</span><span><kbd>Esc</kbd>閉じる</span></p></div>';
    D.body.appendChild(box); inp = $('input', box); out = $('.fb-out', box); foot = $('.fb-st', box);
    $('.fb-x', box).addEventListener('click', shut);
    box.addEventListener('click', function (e) { if (e.target === box) shut(); });
    box.addEventListener('close', function () { root.classList.remove('nav-lock'); unlay(box); if (back && back.isConnected) back.focus({ preventScroll: true }); });
    $('form', box).addEventListener('submit', function (e) { e.preventDefault(); go(); });
    inp.addEventListener('input', function (e) { clearTimeout(tmr); tmr = setTimeout(draw, e.isComposing ? 160 : 60); });
    inp.addEventListener('keydown', function (e) {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); move(e.key === 'ArrowDown' ? 1 : -1); }
      else if (e.key === 'Escape') { e.preventDefault(); shut(); }
    });
    out.addEventListener('click', function (e) {
      if (e.target.closest('[data-allp]')) { var y = out.scrollTop; allp = inp.value.trim(); draw(); out.scrollTop = y; inp.focus(); return; }
      var b = e.target.closest('[data-q]'); if (b) { inp.value = b.dataset.q; draw(); inp.focus(); return; }
      var a = e.target.closest('a'); if (a) { keep(); if (a.pathname === location.pathname && a.hash) setTimeout(shut, 0); }
    });
  }
  function keep() { var q = inp.value.trim(); if (q.length < 2) return; ST = save(function (o) { o.q = [q].concat(o.q.filter(function (x) { return x !== q; })).slice(0, 6); }); }
  function shut() { if (box && box.open) box.close(); }
  function open(from, q) {
    if (!box) build(); menu(false); shutPops();
    back = from || D.activeElement; root.classList.add('nav-lock'); if (q !== undefined) inp.value = q;
    if (!box.open) { box.showModal(); layer(box, shut); } inp.focus(); inp.select(); draw();
    index().then(function () { if (box.open) draw(); }).catch(function () { foot.textContent = '読み込めませんでした。通信を確かめて、もう一度開いてください。'; });
  }
  function opts() { return $$('[role="option"]', out); }
  function move(d) { var o = opts(); if (!o.length) return; if (sel >= 0 && o[sel]) o[sel].setAttribute('aria-selected', 'false'); sel = (sel + d + o.length + (sel < 0 && d < 0 ? 1 : 0)) % o.length; o[sel].setAttribute('aria-selected', 'true'); inp.setAttribute('aria-activedescendant', o[sel].id); o[sel].scrollIntoView({ block: 'nearest' }); }
  function go() { var o = opts(), a = o[sel >= 0 ? sel : 0]; if (!a || !inp.value.trim() && sel < 0) return; keep(); if (a.dataset.q) { inp.value = a.dataset.q; draw(); } else a.click(); }
  var nid = 0, allp = '';
  function row(u, t, sub, tag, cls) { return '<a role="option" aria-selected="false" id="fo' + (nid++) + '" class="fr' + (cls ? ' ' + cls : '') + '" href="' + esc(u) + '"><span class="fr-k">' + esc(tag) + '</span><span class="fr-t">' + t + (sub ? '<small>' + sub + '</small>' : '') + '</span></a>'; }
  function sect(name, h, more) { return h ? '<section role="group" aria-label="' + esc(name) + '"><h3>' + esc(name) + (more || '') + '</h3>' + h + '</section>' : ''; }
  /* 公開から1か月以上あとに直した記事は、更新日も出す */
  function dt(p) { return p.d.replace(/-/g, '.') + (new Date(p.u) - new Date(p.d) > 2592e6 ? '・更新 ' + p.u.replace(/-/g, '.') : ''); }
  function badge(p) { return (ST.r[p.i] ? '<i class="bd">' + state(ST.r[p.i]) + '</i>' : prev && p.d > prev ? '<i class="bd bd-n">新着</i>' : ''); }
  function draw() {
    sel = -1; nid = 0; inp.removeAttribute('aria-activedescendant'); var q = inp.value.trim();
    if (!IX) { foot.textContent = '読み込み中…'; out.innerHTML = ''; return; }
    if (!flat(q)) { foot.textContent = ''; out.innerHTML = start(); out.scrollTop = 0; return; }
    var r = find(q), ts = r.ts, h = '', N = r.posts.length, all = N + r.tools.length + r.pages.length + r.games.length + r.prods.length + r.trouble.length;
    var sure2 = !r.games.length;
    var tools = r.tools.slice(0, 4).map(function (x) { return row(x[2].u, mark(x[2].t, ts), mark(x[2].x, ts), 'ツール', 'fr-tool'); }).join('');
    var posts = r.posts.slice(0, r.weak ? 2 : 8).map(function (x) { var p = x[2]; return row(p.u0, mark(p.t, ts) + badge(p), dt(p) + why(p, ts), IX.sec[p.s]); }).join('');
    var games = r.games.slice(0, 3).map(function (x) { var g = x[2], n = g.k ? IX.posts.filter(function (p) { return p.g.indexOf(g.k) >= 0; }).length : 0; return row(n ? '/archives/?g=' + g.k : g.u, mark(g.t, ts), n ? 'このゲームの記事 ' + n + '本' : '図鑑で見る', 'ゲーム'); }).join('');
    var prods = r.prods.slice(0, allp === q ? 60 : 6).map(function (x) { return row(x[2].u, mark(x[2].t, ts), '大きさ・仕様・似た製品を見る', x[2].k); }).join('');
    var trb = r.trouble.map(function (x) { return row(x[2].u, mark(x[2].t, ts), esc(x[2].x), '困りごと'); }).join('');
    var pages = r.pages.slice(0, 2).map(function (x) { return row(x[2].u, mark(x[2].t, ts), esc(x[2].x), 'ページ'); }).join('');
    var gear = /^(ps ?[345]|playstation|プレステ|xbox|switch ?2?|スイッチ|pc)$/i.test(q), tS = r.tools.length ? r.tools[0][0] : 0, pS = N ? r.posts[0][0] : 0, rS = r.prods.length && r.prods.length < 60 ? r.prods[0][0] * 1.25 : 0;
    var parts = [[tS, sect('ツール', tools)], [r.weak ? .01 : pS + .1, sect(r.weak ? '本文に「' + q + '」が出てくる記事' : '記事', posts, N > (r.weak ? 2 : 8) ? '<a class="fb-all" href="/archives/?q=' + encodeURIComponent(q) + '">' + (sure2 ? N + '本すべて見る →' : '言葉が出てくる' + N + '本を見る →') + '</a>' : '')], [r.games.length ? r.games[0][0] * .9 : 0, sect('ゲーム', games)], [gear ? .02 : rS, sect('製品', prods, r.prods.length > 6 ? (allp === q ? '<span class="fb-n">' + r.prods.length + '件</span>' : '<button type="button" class="fb-all" data-allp>' + r.prods.length + '件すべて見る →</button>') : '')], [r.pages.length ? r.pages[0][0] * .7 : 0, sect('ページ', pages)], [r.trouble.length ? r.trouble[0][0] * .95 + (r.mode === 'any' ? 6 : 0) : 0, sect('困りごとから', trb)]];
    parts.sort(function (a, b) { return b[0] - a[0]; }); h = parts.map(function (p) { return p[1]; }).join('');
    foot.textContent = all ? (r.mode === 'any' ? (r.prods.length ? r.prods.length + '件の製品。' : '') + '記事は、全部の言葉を含むものがないので近いものを出しています' : [N ? N + '本の記事' : '', r.tools.length ? r.tools.length + '個のツール' : '', r.prods.length ? r.prods.length + '件の製品' : '', r.games.length ? r.games.length + '本のゲーム' : ''].filter(Boolean).join('、')) : '「' + q + '」は見つかりませんでした';
    if (!all) {
      var n = near(q, IX.posts, 4).map(function (p) { return row(p.u0, esc(p.t), '', '記事'); }).join('') + near(q, IX.tools, 2).map(function (p) { return row(p.u, esc(p.t), esc(p.x), 'ツール'); }).join('') + (PR ? near(q, PR, 3).map(function (p) { return row(p.u, esc(p.t), '', p.k); }).join('') : '');
      h = sect('もしかして', n) + '<p class="fb-tip">短い言葉にする、英語とカタカナを入れ替える、で見つかることがあります。</p>' + troubles();
    }
    out.innerHTML = h; out.scrollTop = 0;
  }
  /* 題名に無い言葉で当たったとき、どの見出しにあるかを添える */
  function why(p, ts) {
    if (ts.every(function (g) { return g.some(function (a) { return has(p.f[0], a[0]); }); })) return '';
    var hd = p.h.filter(function (x) { var f = field([x, 1]); return ts.some(function (g) { return !g.some(function (a) { return has(p.f[0], a[0]); }) && g.some(function (a) { return has(f, a[0]); }); }); })[0];
    return hd ? '・見出し「' + mark(hd, ts) + '」' : '';
  }
  function troubles() { return '<section class="fb-tr"><h3>困りごとから</h3><div class="fb-ch">' + [['ping', 'Pingが高い・ラグい'], ['fps', 'fpsが出ない・カクつく'], ['delay', '撃ち負ける・操作が遅れる'], ['aim', '感度を決めたい'], ['broken', 'マウスやキーボードの調子が悪い'], ['buy', 'デバイスを選びたい']].map(function (t) { return '<a href="/trouble/#' + t[0] + '">' + t[1] + '</a>'; }).join('') + '</div></section>'; }
  function start() {
    var h = '', rd = reads().filter(function (x) { return IX.by[x.i]; }).slice(0, 4), nw = prev ? IX.posts.filter(function (p) { return p.d > prev && !ST.r[p.i]; }) : [];
    if (ST.q.length) h += '<section><h3>最近探した言葉</h3><div class="fb-ch">' + ST.q.map(function (q) { return '<button type="button" data-q="' + esc(q) + '">' + esc(q) + '</button>'; }).join('') + '</div></section>';
    h += sect('最近読んだ記事', rd.map(function (x) { var p = IX.by[x.i]; return row(p.u0 + (more(x) ? '#tsuzuki' : ''), esc(p.t), x.p < 90 ? x.p + '%まで読んだ' : '読み終えた', '記事'); }).join(''), '<a class="fb-all" href="/saved/">あとで読む・履歴 →</a>');
    if (nw.length) h += sect('前回のあとに出た記事', nw.slice(0, 3).map(function (p) { return row(p.u0, esc(p.t) + badge(p), p.d.replace(/-/g, '.'), '記事'); }).join(''));
    if (!ST.q.length) h += '<section><h3>たとえば</h3><div class="fb-ch">' + ['Ping', 'カクつく', 'VALORANT', 'ポーリングレート', 'ラピッドトリガー', '237fps'].map(function (q) { return '<button type="button" data-q="' + q + '">' + q + '</button>'; }).join('') + '</div></section>';
    return h + troubles() + '<section class="fb-tr"><h3>まとめて見る</h3><div class="fb-ch"><a href="/app/">無料ツール一覧</a><a href="/topics/">話題・ゲームから</a><a href="/archives/">すべての記事</a><a href="/aim/">PC設定大全</a></div></section>';
  }
  D.addEventListener('click', function (e) { var b = e.target.closest('[data-find]'); if (b) { e.preventDefault(); open(b); } });
  $$('[data-find]').forEach(function (b) { b.addEventListener('pointerenter', function () { index(); }, { once: true, passive: true }); });
  D.addEventListener('keydown', function (e) {
    var t = e.target, typing = t.closest && t.closest('input,textarea,select,[contenteditable="true"]');
    if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey) { e.preventDefault(); open(); }
    else if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey && !D.querySelector('dialog[open]') && !D.pointerLockElement && !/^\/app\/(keyboard|aim-test|mouse)\//.test(location.pathname)) { e.preventDefault(); open(); }
  });
  if (/^\/app\/(keyboard|aim-test|mouse)\//.test(location.pathname)) $$('.find-btn kbd').forEach(function (k) { k.hidden = true; });

  /* ---------- メニュー ---------- */
  var hd = $('header.site'), mb = hd && $('.nav-btn', hd);
  function menu(o) { if (!hd || hd.classList.contains('open') === o) return; hd.classList.toggle('open', o); mb.setAttribute('aria-expanded', o); mb.setAttribute('aria-label', o ? 'メニューを閉じる' : 'メニューを開く'); root.classList.toggle('nav-lock', o); if (o) { root.classList.remove('hdr-up'); layer(hd, function () { menu(false); }); } else unlay(hd); }
  function shutPops(but) { $$('.nv-g>button[aria-expanded="true"]').forEach(function (b) { if (b !== but) b.setAttribute('aria-expanded', 'false'); }); }
  if (hd) {
    mb.addEventListener('click', function () { menu(!hd.classList.contains('open')); });
    $$('nav a', hd).forEach(function (a) { a.addEventListener('click', function () { menu(false); shutPops(); }); });
    small.addEventListener('change', function () { menu(false); shutPops(); });
    $$('.nv-g', hd).forEach(function (g) {
      var b = $('button', g), t = 0, hov = matchMedia('(hover:hover) and (pointer:fine)');
      var set = function (o) { b.setAttribute('aria-expanded', o); if (o) shutPops(b); };
      b.addEventListener('click', function (e) { var o = b.getAttribute('aria-expanded') === 'true'; if (o && e.detail && g.dataset.h) { delete g.dataset.h; return; } set(!o); });
      g.addEventListener('pointerenter', function (e) { if (small.matches || !hov.matches || e.pointerType !== 'mouse') return; clearTimeout(t); t = setTimeout(function () { if (b.getAttribute('aria-expanded') !== 'true') { set(true); g.dataset.h = 1; setTimeout(function () { delete g.dataset.h; }, 500); } }, 90); });
      g.addEventListener('pointerleave', function (e) { if (small.matches || e.pointerType !== 'mouse') return; clearTimeout(t); t = setTimeout(function () { set(false); }, 220); });
      g.addEventListener('focusout', function (e) { if (!small.matches && e.relatedTarget && !g.contains(e.relatedTarget)) set(false); });
    });
    D.addEventListener('click', function (e) { if (!e.target.closest('.nv-g')) shutPops(); });
    D.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return; var o = $('.nv-g>button[aria-expanded="true"]', hd);
      if (hd.classList.contains('open')) { menu(false); mb.focus(); } else if (o) { shutPops(); o.focus(); }
    });
  }

  /* ---------- 記事カードを作る(絞り込みの結果・しおり・トップ) ---------- */
  function cover(p) { return '<div class="thumb cov ' + p.c[0] + '" data-sec="' + p.s + '" style="' + p.c[1] + '" aria-hidden="true"><span class="cov-in"><svg class="cov-m" viewBox="0 0 100 100" aria-hidden="true">' + IX.motif[p.s][p.c[2]] + '</svg><span class="cov-k">' + IX.seck[p.s] + '</span><span class="cov-no">No.' + p.i + '</span><span class="cov-t" lang="ja">' + p.c[3] + '</span></span></div>'; }
  function card(p, ts, note) { return '<article class="card" data-sec="' + p.s + '" data-post="' + p.i + '"><a class="card-a" href="' + p.u0 + '">' + cover(p) + '<div class="card-b"><div class="card-meta"><span class="lbl" data-sec="' + p.s + '">' + IX.sec[p.s] + '</span><time datetime="' + p.d + '">' + (note || p.d.replace(/-/g, '.')) + '</time>' + (!note && new Date(p.u) - new Date(p.d) > 2592e6 ? '<span class="upd">更新 ' + p.u.replace(/-/g, '.') + '</span>' : '') + '</div><h3 class="card-t">' + (ts ? mark(p.t, ts) : esc(p.t)) + '</h3></div></a></article>'; }
  /* 読んだ・新着の印 */
  function marks(e) {
    $$('[data-post]', e).forEach(function (a) {
      if (a.dataset.mk || a.closest('.nx')) return; a.dataset.mk = 1; var i = +a.dataset.post, t = $('time', a), d = t && t.getAttribute('datetime'), r = ST.r[i], b = r ? state(r) : d && prev && d > prev ? '新着' : '';
      if (!b) return; var s = D.createElement('i'); s.className = 'bd' + (r ? '' : ' bd-n'); s.textContent = b; var m = $('.card-meta', a); if (m) m.appendChild(s); else (a.matches('a') ? a : $('a', a) || a).appendChild(s);
    });
  }

  /* ---------- 一覧の絞り込み ---------- */
  $$('.fd').forEach(function (f) {
    var scope = JSON.parse(f.dataset.scope || '{}'), res = $('.list-r'), orig = res && res.innerHTML, q = f.elements.q, s = f.elements.s, note = $('.fd-n', f), S = { q: '', t: '', g: '', s: '' }, shown = 48, t0 = 0, h1 = $('.lh h1'), h0 = h1 && h1.innerHTML, num = $('.lh-n .num'), n0 = num && num.textContent, ti = D.title, tg = $('.fd-t', f), o0 = s.options[0];
    f.hidden = false;
    var base = location.pathname.replace(/page\/\d+\/$/, ''), paged = base !== location.pathname;
    function url() { var u = new URLSearchParams(); ['q', 't', 'g', 's'].forEach(function (k) { if (S[k]) u.set(k, S[k]); }); return (String(u) ? base + '?' + u : paged ? location.pathname : base); }
    function inScope(p) { return (!scope.s || p.s === scope.s) && (!scope.a || p.a.indexOf(scope.a) >= 0) && (!scope.i || scope.i.indexOf(p.i) >= 0); }
    function paint() {
      $$('button[data-t]', f).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.t === S.t); }); $$('button[data-g]', f).forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.g === S.g); });
      $$('.fd-chips', f).forEach(function (c) { var b = $('[aria-pressed="true"]', c); if (b && c.scrollWidth > c.clientWidth) c.scrollLeft = Math.max(0, b.offsetLeft - c.offsetLeft - 20); });
      if (q.value !== S.q && D.activeElement !== q) q.value = S.q;
      /* 言葉で探している間の、もとの並びは「関係の深い順」 */
      var nw = $('option[value="n"]', s); if (S.q && !nw) { o0.textContent = '関係の深い順'; o0.insertAdjacentHTML('afterend', '<option value="n">新しい順</option>'); } else if (!S.q && nw) { nw.remove(); o0.textContent = '新しい順'; if (S.s === 'n') S.s = ''; }
      s.value = S.s; var nm = names(), c = nm.length - (S.q ? 1 : 0); $('span', tg).textContent = c ? nm.slice(0, c).join('・') : '話題・ゲーム'; tg.classList.toggle('on', !!c);
    }
    var total = $('.pn-go b', f).textContent;
    /* 効いている条件は、0本でも名前を出して、1つずつ外せるようにする */
    function active() { var w = $('.fd-on', f), x = $('.fd-n .fd-x', f), h = ''; ['t', 'g', 'q'].forEach(function (k) { if (S[k]) { var o = S; S = { q: '', t: '', g: '' }; S[k] = o[k]; var n = names()[0]; S = o; if (n) h += '<button type="button" data-off="' + k + '">' + esc(n) + '<i aria-hidden="true">×</i><span class="vh">を外す</span></button>'; } }); w.innerHTML = h; x.hidden = !(S.q || S.t || S.g || S.s); }
    function names() { var a = [], n = function (k) { var b = $('button[data-' + k + '="' + S[k] + '"]', f); return b ? b.firstChild.data : IX ? IX[k === 't' ? 'topic' : 'game'][S[k]] : ''; }; if (S.t) a.push(n('t')); if (S.g) a.push(n('g')); if (S.q) a.push('「' + S.q + '」'); return a.filter(Boolean); }
    var cr = $('.lh .crumb'), cr0 = cr && cr.innerHTML;
    function crumb(l) { if (!cr) return; cr.innerHTML = cr0; if (!l) return; var e = cr.lastElementChild; e.outerHTML = '<a href="' + base + '">' + esc(e.textContent) + '</a><span>›</span><span>' + esc(l) + '</span>'; }
    function headline(n) {
      if (!h1) return; var nm = names(), l = nm.join('・');
      if (n < 0 || !l) { crumb(''); h1.innerHTML = h0; num.textContent = n0; D.title = ti; if (S.s) $$('.lh-pg', h1).forEach(function (x) { x.remove(); }); return; }
      crumb(l); h1.innerHTML = (Object.keys(scope).length ? h0.replace(/<span class="lh-pg">.*/, '') + '<small>' + esc(l) + '</small>' : esc(l) + 'の記事'); num.textContent = n; D.title = l + 'の記事 ' + n + '本|AIM UNIVERSITY';
    }
    function run() {
      paint(); active(); if (!(S.q || S.t || S.g || S.s)) { if (res.dataset.f) { res.innerHTML = orig; delete res.dataset.f; marks(res); } headline(-1); tabsOf(null); if (paged && location.pathname === base) { location.href = base; return; } if (IX) counts(IX.posts.filter(inScope)); $('b', note).textContent = $('.pn-go b', f).textContent = total; $('b', note).append('本'); active(); return; }
      index().then(function () {
        var r = S.q && flat(S.q) ? find(S.q) : null, list = r ? r.posts.map(function (x) { return x[2]; }) : IX.posts.slice(), pool = list;
        tabsOf(list.filter(function (p) { return (!S.t || p.k.indexOf(S.t) >= 0) && (!S.g || p.g.indexOf(S.g) >= 0); })); list = list.filter(inScope); counts(list); var base_ = list; list = list.filter(function (p) { return (!S.t || p.k.indexOf(S.t) >= 0) && (!S.g || p.g.indexOf(S.g) >= 0); });
        if (S.s === 'n') list.sort(function (a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : b.i - a.i; }); else if (S.s === 'o') list.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : a.i - b.i; }); else if (S.s === 'u') list.sort(function (a, b) { return a.u < b.u ? 1 : a.u > b.u ? -1 : b.i - a.i; });
        var h = list.slice(0, shown).map(function (p) { return card(p, r && r.ts, S.s === 'u' && p.u !== p.d ? '更新 ' + p.u.replace(/-/g, '.') : ''); }).join('');
        var nm2 = names().join('・'), o = Object.keys(scope).length && (S.q || S.t || S.g) ? pool.filter(function (p) { return !inScope(p) && (!S.t || p.k.indexOf(S.t) >= 0) && (!S.g || p.g.indexOf(S.g) >= 0); }).length : 0, all = '/archives/?' + (url().split('?')[1] || '');
        res.innerHTML = list.length ? '<div class="grid">' + h + '</div>' + (list.length > shown ? '<p class="fd-more"><button type="button">さらに' + Math.min(48, list.length - shown) + '本を見る</button></p>' : '') : '<div class="fd-0"><p>この条件に合う記事はありません。</p>' + hint() + keeps(base_) + '<button type="button" data-site>サイト全体(ツール・製品も)で探す</button></div>';
        if (o) res.insertAdjacentHTML('beforeend', '<p class="fd-o">ほかの分野に、' + esc(nm2) + 'の記事が' + o + '本あります。<a href="' + esc(all) + '">すべての記事で見る →</a></p>');
        res.dataset.f = 1; marks(res); headline(list.length); $('.pn-go b', f).textContent = list.length; note.hidden = false; active(); $('b', note).textContent = list.length + '本';
      }).catch(function () { note.hidden = false; $('b', note).textContent = '読み込めませんでした。通信を確かめてください'; });
    }
    /* 分野のタブにも、いまの条件を引きつぐ */
    var tabs = $$('.lh-nav a').map(function (a) { return { a: a, h: a.getAttribute('href'), s: $('span', a), n: $('span', a).textContent }; });
    function tabsOf(l) { tabs.forEach(function (t) { var k = t.h.split('/')[1], qs = url().split('?')[1]; t.a.setAttribute('href', t.h + (l && qs ? '?' + qs : '')); t.s.textContent = l ? (k === 'archives' ? l : l.filter(function (p) { return p.s === k; })).length : t.n; }); }
    /* 話題とゲームの本数は、いまの条件と組み合わせたときの数にする */
    function counts(l) { [['t', 'g', 'k'], ['g', 't', 'g']].forEach(function (x) { var ok = function (p) { return !S[x[1]] || (x[1] === 't' ? p.k : p.g).indexOf(S[x[1]]) >= 0; }, c = {}; l.forEach(function (p) { if (ok(p)) p[x[2]].forEach(function (k) { c[k] = (c[k] || 0) + 1; }); }); $$('button[data-' + x[0] + ']', f).forEach(function (b) { var n = c[b.dataset[x[0]]] || 0; $('span', b).textContent = n; b.classList.toggle('z', !n && b.getAttribute('aria-pressed') !== 'true'); }); }); }
    /* 0本のとき: 打ち間違いなら近い題名を出す */
    function hint() { if (!S.q || find(S.q).posts.length) return ''; var n = near(S.q, IX.posts, 3); return n.length ? '<div class="fd-ny"><b>もしかして</b>' + n.map(function (p) { return '<a href="' + p.u0 + '">' + esc(p.t) + '</a>'; }).join('') + '</div>' : ''; }
    /* 0本のとき: 条件を1つだけ残した本数を出す */
    function keeps(l) { var o = ''; ['t', 'g'].forEach(function (k) { if (!S[k] || !(S.q || S[k === 't' ? 'g' : 't'])) return; var n = (S.q ? IX.posts.filter(inScope) : l).filter(function (p) { return (k === 't' ? p.k : p.g).indexOf(S[k]) >= 0; }).length; if (n) o += '<button type="button" data-only="' + k + '">「' + esc($('button[data-' + k + '="' + S[k] + '"]', f).firstChild.data) + '」だけ(' + n + '本)</button>'; }); if (S.q && (S.t || S.g) && l.length) o += '<button type="button" data-only="q">「' + esc(S.q) + '」だけ(' + l.length + '本)</button>'; return o; }
    function set(k, v) { S[k] = v; shown = 48; try { history[k === 'q' ? 'replaceState' : 'pushState'](null, '', url()); } catch (e) { } run(); }
    addEventListener('popstate', function () { var u = new URLSearchParams(location.search); S = { q: u.get('q') || '', t: u.get('t') || '', g: u.get('g') || '', s: u.get('s') || '' }; q.value = S.q; run(); });
    tg.addEventListener('click', function () { var o = f.classList.toggle('open'); tg.setAttribute('aria-expanded', o); });
    $('.pn-go', f).addEventListener('click', function () { f.classList.remove('open'); tg.setAttribute('aria-expanded', false); scrollTo({ top: res.getBoundingClientRect().top + scrollY - 84, behavior: 'instant' }); res.focus({ preventScroll: true }); });
    f.addEventListener('submit', function (e) { e.preventDefault(); q.blur(); });
    q.addEventListener('focus', function () { index(); }, { once: true });
    q.addEventListener('input', function () { clearTimeout(t0); t0 = setTimeout(function () { set('q', q.value.trim()); }, 140); });
    s.addEventListener('change', function () { set('s', s.value); });
    f.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; if (b.dataset.off) { if (b.dataset.off === 'q') q.value = ''; set(b.dataset.off, ''); } else if (b.dataset.t !== undefined) set('t', S.t === b.dataset.t ? '' : b.dataset.t); else if (b.dataset.g !== undefined) set('g', S.g === b.dataset.g ? '' : b.dataset.g); else if (b.classList.contains('fd-x')) { S = { q: '', t: '', g: '', s: '' }; q.value = ''; set('q', ''); } });
    res.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; if (b.closest('.fd-more')) { shown += 48; run(); } else if (b.dataset.only) { var v = S[b.dataset.only]; S = { q: '', t: '', g: '', s: '' }; if (b.dataset.only !== 'q') q.value = ''; set(b.dataset.only, v); } else if (b.dataset.site !== undefined) open(b, S.q || (S.g && IX.game[S.g]) || (S.t && IX.topic[S.t]) || ''); });
    var u = new URLSearchParams(location.search); ['q', 't', 'g', 's'].forEach(function (k) { S[k] = u.get(k) || ''; }); q.value = S.q; if (S.q || S.t || S.g || S.s) run();
    addEventListener('pageshow', function (e) { if (e.persisted) paint(); });
  });

  /* ---------- 図鑑の絞り込み(/aim/ と /games/) ---------- */
  $$('.xf').forEach(function (f) {
    var zk = f.dataset.list === 'zk', cards = $$(zk ? '.zk-card' : '.gm-card'), q = f.elements.q, tg = $('.xf-t', f), pn = $('.xf-p', f), S = {}, none = $('.xf-0');
    var names = cards.map(function (c) { return field([zk ? $('.zk-name', c).textContent + ' ' + $('.zk-one', c).textContent : c.dataset.name, 1]); });
    function test(c, i, ts) {
      var d = c.dataset; if (ts.length && !ts.every(function (g) { return g.some(function (a) { return has(names[i], a[0]); }); })) return false;
      if (zk) return (!S.ch || d.ch === S.ch) && (!S.f || (S.f === 'easy' && d.lvl === '1') || (S.f === 'big' && d.eff === '3') || (S.f === 'safe' && d.risk === '0'));
      var p = d.plat.split(' '), pl = !S.plat || (S.plat === 'console' ? p.some(function (x) { return /ps|xbox|switch/.test(x); }) : S.plat === 'mobile' ? p.indexOf('ios') >= 0 || p.indexOf('android') >= 0 : p.indexOf(S.plat) >= 0);
      return pl && (!S.genre || d.genre === S.genre) && (!S.has || d.has) && (!S.price || d.price === S.price) && (!S.view || d.view === S.view || d.view === 'both') && (S.ended || S.q || d.status !== 'ended');
    }
    function run() {
      var ts = !S.q ? [] : IX ? terms(S.q) : S.q.split(/\s+/).map(flat).filter(Boolean).map(function (t) { return [[t, 1]]; }), n = 0;
      cards.forEach(function (c, i) { var ok = test(c, i, ts); c.hidden = !ok; if (ok) n++; });
      cut_(n); if (zk) $$('.zk-ch').forEach(function (s) { s.hidden = !$('.zk-card:not([hidden])', s); });
      $('.xf-n b', f).textContent = n; $('.pn-go b', f).textContent = n; none.hidden = n > 0;
      $$('button[data-k]', f).forEach(function (b) { b.setAttribute('aria-pressed', (S[b.dataset.k] || '') === b.dataset.v); });
      var c = Object.keys(S).filter(function (k) { return k !== 'q' && S[k]; }).length, b = $('b', tg); b.hidden = !c; b.textContent = c; tg.classList.toggle('on', !!c); $('.xf-p .fd-x', f).hidden = !c && !S.q;
      var u = new URLSearchParams(); Object.keys(S).forEach(function (k) { if (S[k]) u.set(k, S[k]); }); try { history.replaceState(null, '', location.pathname + (String(u) ? '?' + u : '') + location.hash); } catch (e) { }
    }
    /* スマホで条件が無いときは、章ごとに4つ(ゲームは12本)まで出して、残りはボタンで開く。開いたことは、そのタブの間だけ覚える */
    var K = 'uaim.more.' + location.pathname, mb_ = null; function opened() { try { return sessionStorage.getItem(K); } catch (e) { return 1; } }
    function cut_(n) {
      $$('.xm').forEach(function (b) { b.remove(); }); if (!matchMedia('(max-width:640px)').matches || Object.keys(S).some(function (k) { return S[k]; }) || opened()) return;
      (zk ? $$('.zk-ch') : [$('.gm-grid')]).forEach(function (g) {
        var l = $$(zk ? '.zk-card' : '.gm-card', g).filter(function (c) { return !c.hidden; }), m = zk ? 4 : 12; if (l.length <= m + 1) return;
        l.slice(m).forEach(function (c) { c.hidden = true; }); var b = D.createElement('button'); b.type = 'button'; b.className = 'xm'; b.textContent = '残りの' + (l.length - m) + (zk ? '種類' : 'タイトル') + 'も見る';
        (zk ? g : g.parentNode).insertBefore(b, zk ? null : g.nextSibling);
        b.addEventListener('click', function () { l.forEach(function (c) { c.hidden = false; }); b.remove(); l[m].focus && l[m].matches('a') && l[m].focus({ preventScroll: true }); try { sessionStorage.setItem(K, 1); } catch (e) { } if (!zk || !$('.xm')) return; });
      });
    }
    function top() { var a = f.getBoundingClientRect().top; if (small.matches && scrollY > 0 && a <= 70) { var y = f.nextElementSibling.nextElementSibling.getBoundingClientRect().top + scrollY - 140; if (scrollY > y) scrollTo({ top: Math.max(0, y), behavior: 'instant' }); } }
    tg.addEventListener('click', function () { var o = f.classList.toggle('open'); tg.setAttribute('aria-expanded', o); });
    D.addEventListener('click', function (e) { var x = e.target.closest('.fd-x'); if (x && (f.contains(x) || none.contains(x))) { S = {}; q.value = ''; run(); return; } if (f.classList.contains('open') && !f.contains(e.target)) { f.classList.remove('open'); tg.setAttribute('aria-expanded', false); } });
    D.addEventListener('keydown', function (e) { if (e.key === 'Escape' && f.classList.contains('open')) { f.classList.remove('open'); tg.setAttribute('aria-expanded', false); tg.focus(); } });
    var shutP = function () { f.classList.remove('open'); tg.setAttribute('aria-expanded', false); };
    $('.pn-go', f).addEventListener('click', function () { shutP(); top(); });
    pn.addEventListener('click', function (e) { var b = e.target.closest('button[data-k]'); if (!b) return; var k = b.dataset.k; S[k] = S[k] === b.dataset.v ? '' : b.dataset.v; run(); top(); });
    q.addEventListener('focus', function () { index().then(function () { if (S.q) run(); }).catch(function () { }); }, { once: true });
    q.addEventListener('input', function () { S.q = q.value.trim(); run(); top(); });
    f.addEventListener('submit', function (e) { e.preventDefault(); q.blur(); });
    new URLSearchParams(location.search).forEach(function (v, k) { if (/^(ch|f|plat|genre|has|price|view|ended|q)$/.test(k)) S[k] = v; }); q.value = S.q || '';
    if (S.q) index().then(run).catch(function () { });
    if (Object.keys(S).length) run(); else cut_();
    function hash() { var c = location.hash && D.getElementById(decodeURIComponent(location.hash.slice(1))); if (!c || !c.matches('.gm-card')) return; if (c.hidden) { S = { ended: '1' }; q.value = ''; run(); } var d = $('details', c); if (d) d.open = true; c.classList.add('hit'); setTimeout(function () { c.scrollIntoView({ block: 'center', behavior: 'instant' }); }, 60); setTimeout(function () { c.classList.remove('hit'); }, 2600); }
    hash(); addEventListener('hashchange', hash);
  });

  /* ---------- 記事ページ ---------- */
  var art = $('article.post'), prose = art && $('.prose', art), sv = art && $('.sv-b', art), pid = sv && +sv.dataset.save;
  function toast(t) { var e = $('.toast') || D.body.appendChild(D.createElement('p')); e.className = 'toast'; e.setAttribute('role', 'status'); e.textContent = t; void e.offsetWidth; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(function () { e.classList.remove('on'); }, 2200); }
  function isSaved(i) { return ST.s.indexOf(i) >= 0; }
  function syncSave() { $$('[data-save]').forEach(function (b) { var o = isSaved(+b.dataset.save); b.setAttribute('aria-pressed', o); var s = $('span', b); if (s) s.textContent = o ? 'あとで読むに追加済み' : 'あとで読む'; }); }
  D.addEventListener('click', function (e) { var b = e.target.closest('[data-save]'); if (!b) return; e.preventDefault(); var i = +b.dataset.save, o = isSaved(i); ST = save(function (x) { x.s = x.s.filter(function (y) { return y !== i; }); if (!o) x.s.unshift(i); x.s = x.s.slice(0, 60); }); syncSave(); toast(o ? '「あとで読む」から外しました' : '「あとで読む」に入れました。メニューの記事から開けます'); });
  if (sv) { sv.hidden = false; syncSave(); }
  if (prose) {
    /* コードのコピー */
    $$('pre', prose).forEach(function (p) {
      var w = D.createElement('div'); w.className = 'cd'; p.parentNode.insertBefore(w, p); w.appendChild(p); var b = D.createElement('button'); b.type = 'button'; b.className = 'cd-c'; b.textContent = 'コピー'; w.appendChild(b); var wd = function () { var o = p.scrollWidth > p.clientWidth + 2; if (o) p.tabIndex = 0; w.classList.toggle('more', o && p.scrollLeft + p.clientWidth < p.scrollWidth - 4); }; wd(); p.addEventListener('scroll', wd, { passive: true }); if (D.fonts && D.fonts.ready) D.fonts.ready.then(wd);
      b.addEventListener('click', function () { var t = p.textContent.replace(/\n$/, ''), ok = function () { b.textContent = 'コピーしました'; b.classList.add('ok'); setTimeout(function () { b.textContent = 'コピー'; b.classList.remove('ok'); }, 1800); }, ng = function () { var r = D.createRange(); r.selectNodeContents(p); var s = getSelection(); s.removeAllRanges(); s.addRange(r); var d = false; try { d = D.execCommand('copy'); } catch (e) { } if (d) ok(); else b.textContent = '選択しました。Ctrl+C で写せます'; }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, ng); else ng(); });
    });
    $$('.tbl', prose).forEach(function (t) { if (t.scrollWidth > t.clientWidth + 2) { t.classList.add('wide'); t.tabIndex = 0; t.addEventListener('scroll', function () { t.classList.toggle('end', t.scrollLeft + t.clientWidth >= t.scrollWidth - 4); }, { passive: true }); } });
    /* スマホ: 上に「いまの見出し」の帯。押すと目次が開く。下へ読み進める間はヘッダーをしまう */
    var hs = $$('h2[id]', prose), links = $$('.toc a'), bar = null, sh = null, cur = -1, last = scrollY, tick = 0, jump = 0, lp = pid && ST.r[pid] ? ST.r[pid][3] || 0 : 0, far = pid && ST.r[pid] ? ST.r[pid][2] || 0 : 0, mx = pid && ST.r[pid] ? ST.r[pid][1] : 0, t1 = Date.now();
    var subs = function (h) { var o = '', e = h; while ((e = e.nextElementSibling) && e.tagName !== 'H2') if (e.tagName === 'H3' && e.id) o += '<li><a href="#' + e.id + '">' + esc(e.textContent) + '</a></li>'; return o ? '<ul>' + o + '</ul>' : ''; };
    if (hs.length >= 3) {
      bar = D.createElement('div'); bar.className = 'ab google-anno-skip'; bar.innerHTML = '<button type="button" class="ab-t" aria-haspopup="dialog"><b></b><span></span>' + ic(IC.chev) + '</button>' + (pid ? '<button type="button" class="ab-s" data-save="' + pid + '" aria-pressed="false" aria-label="あとで読む">' + ic(IC.save) + '</button>' : '') + '<i></i>';
      hd.parentNode.insertBefore(bar, hd.nextSibling); syncSave();
      $('.ab-t', bar).addEventListener('click', function () {
        if (!sh) {
          sh = D.createElement('dialog'); sh.className = 'ts google-anno-skip'; sh.setAttribute('aria-label', '目次');
          sh.innerHTML = '<div class="ts-in"><p class="ts-h">目次<button type="button">閉じる</button></p><ol>' + hs.map(function (h, i) { return '<li><a href="#' + h.id + '"><b>' + (i + 1) + '</b><span>' + esc(h.textContent) + '</span></a>' + subs(h) + '</li>'; }).join('') + '</ol><a class="ts-top" href="#main">記事の先頭へ</a></div>';
          D.body.appendChild(sh); sh.addEventListener('click', function (e) { if (e.target === sh || e.target.closest('button')) sh.close(); var a = e.target.closest('a'); if (a) { e.preventDefault(); var to = a.classList.contains('ts-top') ? 0 : D.getElementById(a.getAttribute('href').slice(1)).getBoundingClientRect().top + scrollY - 62; root.classList.add('hdr-up'); last = to - 1; jump = 1; sh.close(); jump = 0; unlay(sh, function () { try { history.pushState(null, '', a.getAttribute('href')); } catch (x) { } scrollTo({ top: to, behavior: 'instant' }); }); } });
          sh.addEventListener('close', function () { root.classList.remove('nav-lock'); if (!jump) unlay(sh); });
        }
        $$('a[aria-current]', sh).forEach(function (a) { a.removeAttribute('aria-current'); }); if (cur >= 0) $$('ol>li>a', sh)[cur].setAttribute('aria-current', 'true');
        root.classList.add('nav-lock'); sh.showModal(); layer(sh, function () { sh.close(); }); if (cur > 4) $$('ol>li>a', sh)[cur].scrollIntoView({ block: 'center' });
      });
    }
    /* 読みかけの記事: 前回いた見出しへ進む(トップや履歴の「読みかけ」から来たときは、開いた時点でそこへ) */
    var r0 = pid && ST.r[pid], back0 = r0 && r0[1] < 90 && hs[r0[2]];
    if (back0) {
      var to0 = function () { scrollTo({ top: back0.getBoundingClientRect().top + scrollY - (mid.matches ? 66 : 90), behavior: 'instant' }); };
      if (location.hash === '#tsuzuki') { var go0 = function () { to0(); toast('前回の続き「' + back0.textContent.slice(0, 18) + '」から表示しています'); }; if (D.readyState === 'complete') go0(); else addEventListener('load', function () { setTimeout(go0, 30); }); try { history.replaceState(null, '', location.pathname); } catch (e) { } }
      else if (!location.hash) { var rs = D.createElement('button'); rs.type = 'button'; rs.className = 'rs'; rs.innerHTML = '<small>前回は' + (r0[3] || r0[1]) + '%まで</small><b>「' + esc(back0.textContent) + '」から続きを読む ↓</b>'; prose.parentNode.insertBefore(rs, prose); rs.addEventListener('click', function () { to0(); }); }
    } else if (location.hash === '#tsuzuki') { try { history.replaceState(null, '', location.pathname); } catch (e) { } }
    var step = function () {
      tick = 0; var r = prose.getBoundingClientRect(), v = Math.min(1, Math.max(0, (innerHeight * .35 - r.top) / Math.max(1, r.height - innerHeight * .5))), y = scrollY; hd.style.setProperty('--p', v.toFixed(4)); mx = Math.max(mx, Math.min(100, Math.round((innerHeight - r.top) / r.height * 100)));
      var c = -1; hs.forEach(function (h, i) { if (h.getBoundingClientRect().top < 130) c = i; });
      if (bar) {
        var on = r.top < 110 && r.bottom > 120; bar.classList.toggle('on', on); bar.style.setProperty('--p', v.toFixed(4));
        if (c !== cur || !bar.dataset.i) { bar.dataset.i = 1; $('b', bar).textContent = Math.max(1, c + 1) + '/' + hs.length; $('.ab-t span', bar).textContent = c < 0 ? 'はじめに' : hs[c].textContent; }
        if (mid.matches && !hd.classList.contains('open')) { if (y > last + 6 && y > 200 && on) root.classList.add('hdr-up'); else if (y < last - 6 || !on) root.classList.remove('hdr-up'); }
      }
      cur = c; last = y; if (y > 300) { far = Math.max(c, 0); lp = Math.max(1, Math.min(100, Math.round((innerHeight - r.top) / r.height * 100))); }
    };
    addEventListener('scroll', function () { if (!tick) { tick = 1; requestAnimationFrame(step); } }, { passive: true }); step();
    /* 読んだ記録: 5秒以上いるか、4分の1まで読んだら残す */
    var note = function () { if (pid && (mx >= 25 || Date.now() - t1 > 5e3)) ST = save(function (o) { o.r[pid] = [Date.now(), Math.max(mx, 1), far, lp]; var k = Object.keys(o.r); if (k.length > 200) k.sort(function (a, b) { return o.r[a][0] - o.r[b][0]; }).slice(0, k.length - 200).forEach(function (i) { delete o.r[i]; }); }); };
    addEventListener('pagehide', note); D.addEventListener('visibilitychange', function () { if (D.hidden) note(); });
  }

  /* ---------- トップの「続きから」と、しおりのページ ---------- */
  function ago(t) { var d = Math.floor((Date.now() - t) / 864e5); return d < 1 ? '今日' : d < 2 ? '昨日' : d < 30 ? d + '日前' : Math.floor(d / 30) + 'か月前'; }
  var fy = $('#foryou');
  if (fy) {
    var half = reads().filter(function (x) { return x.p < 90; })[0], np = [];
    if (half || ST.s.length || prev) index().then(function () {
      np = prev ? IX.posts.filter(function (p) { return p.d > prev && !ST.r[p.i]; }) : []; half = half && IX.by[half.i] ? half : null;
      var sv_ = ST.s.map(function (i) { return IX.by[i]; }).filter(Boolean), h = '';
      var it = function (u, k, t) { h += '<a href="' + u + '"><b>' + k + '</b><span>' + esc(t) + '</span></a>'; };
      if (half) it(IX.by[half.i].u0 + (more(half) ? '#tsuzuki' : ''), '続き ' + half.p + '%', IX.by[half.i].t);
      if (np.length) it(np.length > 1 ? '/archives/' : np[0].u0, '新着 ' + np.length + '本', np[0].t);
      if (sv_.length && !(sv_.length === 1 && half && sv_[0].i === half.i)) it(sv_.length > 1 ? '/saved/' : sv_[0].u0, 'あとで読む ' + sv_.length + '本', sv_[0].t);
      if (!h) return; fy.innerHTML = h; fy.hidden = false;
    }).catch(function () { });
  }
  var lib = $('#saved');
  if (lib) index().then(function paint() {
    var s = ST.s.map(function (i) { return IX.by[i]; }).filter(Boolean), r = reads().filter(function (x) { return IX.by[x.i]; });
    var li = function (p, sub, i) { return '<li><a href="' + p.u0 + (i === 'r' && more({ i: p.i, p: ST.r[p.i][1] }) ? '#tsuzuki' : '') + '"><small>' + esc(IX.sec[p.s]) + '・' + sub + '</small><b>' + esc(p.t) + '</b></a>' + (i ? '<button type="button" data-rm="' + i + '" data-id="' + p.i + '" aria-label="「' + esc(p.t) + '」を一覧から外す">' + ic(IC.x) + '</button>' : '') + '</li>'; };
    lib.innerHTML = '<section><h2>あとで読む<span>' + s.length + '本</span></h2>' + (s.length ? '<ul>' + s.map(function (p) { return li(p, dt(p), 's'); }).join('') + '</ul>' : '<p class="sv-0">まだありません。記事の題名の下にある「あとで読む」を押すと、ここに並びます。</p>') + '</section><section><h2>最近読んだ記事<span>' + r.length + '本</span></h2>' + (r.length ? '<ul>' + r.slice(0, 40).map(function (x) { return li(IX.by[x.i], ago(x.at) + '・' + (x.p < 90 ? x.p + '%まで' : '読み終えた'), 'r'); }).join('') + '</ul><p class="sv-c"><button type="button" class="pill">読んだ記録をすべて消す</button></p>' : '<p class="sv-0">読んだ記事がここに並びます。<a href="/archives/">すべての記事</a>か<a href="/trouble/">困りごと</a>から始められます。</p>') + '</section>';
    lib.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.rm) { var i = +b.dataset.id; ST = save(function (o) { if (b.dataset.rm === 's') o.s = o.s.filter(function (y) { return y !== i; }); else delete o.r[i]; }); paint(); toast('外しました'); }
      else if (b.dataset.sure) { ST = save(function (o) { o.r = {}; }); paint(); toast('読んだ記録を消しました'); } else { b.dataset.sure = 1; b.textContent = 'もう一度押すと消えます'; }
    };
  }).catch(function () { lib.innerHTML = '<p>読み込めませんでした。通信を確かめて、開き直してください。</p>'; });

  if (small.matches) $$('.lag-series').forEach(function (a) { var o = $('.ls-list', a); if (!o || location.pathname === '/lag/') return; o.hidden = true; var b = D.createElement('button'); b.type = 'button'; b.className = 'pill ls-op'; b.textContent = '6本の一覧を見る'.replace('6', o.children.length); o.parentNode.insertBefore(b, o); b.addEventListener('click', function () { o.hidden = false; b.remove(); }); });
  /* スマホのフッター: 分類ごとに開く */
  if (matchMedia('(max-width:640px)').matches) $$('footer.site .f-grid>div>h2').forEach(function (h, i) {
    var u = h.nextElementSibling; if (!u || u.tagName !== 'UL') return; u.id = 'ft' + i; u.hidden = true;
    h.innerHTML = '<button type="button" aria-expanded="false" aria-controls="ft' + i + '">' + h.innerHTML + ic(IC.chev) + '</button>';
    h.firstChild.addEventListener('click', function () { u.hidden = !u.hidden; h.firstChild.setAttribute('aria-expanded', !u.hidden); });
  });

  /* ---------- 索引ページの「残りも見る」 ---------- */
  $$('.tx-more').forEach(function (b) { b.hidden = false; b.parentNode.classList.add('cut'); b.addEventListener('click', function () { b.parentNode.classList.remove('cut'); b.hidden = true; var a = $('.mo a', b.parentNode); if (a) a.focus({ preventScroll: true }); }); });
  /* 横に並んだページ内の見出し: いまの場所に印 */
  $$('.tr-nav').forEach(function (n) {
    var as = $$('a', n), ts = as.map(function (a) { return D.getElementById(a.getAttribute('href').slice(1)); }), k = 0, bx = $('.in', n), now = -2;
    var f = function () { k = 0; var c = -1; ts.forEach(function (t, i) { if (t && t.getBoundingClientRect().top < 240) c = i; }); if (c === now) return; now = c; as.forEach(function (a, i) { if (i === c) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }); if (c >= 0) bx.scrollTo({ left: as[c].offsetLeft - 40, behavior: 'instant' }); };
    addEventListener('scroll', function () { if (!k) { k = 1; requestAnimationFrame(f); } }, { passive: true }); f();
  });

  /* ---------- ツール ---------- */
  var m = location.pathname.match(/^\/app\/([\w-]+)\/$/);
  if (m) {
    ST = save(function (o) { o.t[m[1]] = Date.now(); });
    /* 検索から来た製品(?show=ID)の、くわしい窓を開く */
    var id = new URLSearchParams(location.search).get('show');
    if (id && /^[\w.-]+$/.test(id)) addEventListener('load', function () {
      var b = D.createElement('button'); b.type = 'button'; b.dataset[m[1] === 'mixamp-compare' ? 'd' : 'open'] = id; b.style.cssText = 'position:absolute;opacity:0;pointer-events:none'; ($('.app .lst,.app') || D.body).appendChild(b);
      setTimeout(function () { b.click(); b.remove(); try { var u = new URL(location.href); u.searchParams.delete('show'); history.replaceState(null, '', u.pathname + u.search + u.hash); } catch (e) { } }, 120);
    });
  }
  if (/^\/app\/keyboard\/$/.test(location.pathname) && matchMedia('(hover:none) and (pointer:coarse)').matches) (function () {
    var a = $('.app'), n = D.createElement('div'); if (!a) return; n.className = 'pcn'; n.innerHTML = '<p><b>検査には、キーボードをつないだパソコンが必要です。</b>スマホやタブレットにキーボードをつないでいる場合は、そのまま使えます。</p><button type="button">このページのリンクをPCに送る</button>'; a.insertBefore(n, a.firstChild);
    $('button', n).addEventListener('click', function () { var u = location.origin + location.pathname; if (navigator.share) navigator.share({ title: D.title, url: u }).catch(function () { }); else if (navigator.clipboard) navigator.clipboard.writeText(u).then(function () { toast('リンクを写しました'); }); });
  })();
  var rt = $('.recent-tools');
  if (rt) {
    var ks = Object.keys(ST.t).sort(function (a, b) { return ST.t[b] - ST.t[a]; }).map(function (k) { return $('.tl[href="/app/' + k + '/"]'); }).filter(Boolean).slice(0, 3);
    if (ks.length) { rt.innerHTML = '<p>最近使ったツール</p><div>' + ks.map(function (a) { return '<a href="' + a.getAttribute('href') + '">' + $('b', a).innerHTML + '</a>'; }).join('') + '</div>'; rt.hidden = false; }
  }
  marks(D);
  W.UAIMSite = { find: function (q) { return index().then(function () { return find(q); }); }, open: open, layer: layer, unlay: unlay };
  /* スマホの困りごと: 選んだものだけ開く */
  if (matchMedia('(max-width:640px)').matches && $('.tr-all')) (function () {
    var ss = $$('.tr'), op = function (s, o) { s.classList.toggle('cl', !o); $('.tr-op', s).setAttribute('aria-expanded', o); };
    ss.forEach(function (s) { var b = D.createElement('button'); b.type = 'button'; b.className = 'tr-op'; b.innerHTML = '<span>先に測るもの・読む順番</span>' + ic(IC.chev); $('.tr-h', s).appendChild(b); b.addEventListener('click', function () { op(s, s.classList.contains('cl')); }); });
    var go = function () { var h = location.hash.slice(1), t = h && D.getElementById(h); ss.forEach(function (s, i) { if (t ? s === t : !h && !i) op(s, true); else if (!s.dataset.k) op(s, false); s.dataset.k = 1; }); if (t && t.matches('.tr')) setTimeout(function () { t.scrollIntoView({ behavior: 'instant' }); }, 30); };
    go(); addEventListener('hashchange', go);
  })();
  /* いまの分野のタブを見える位置へ */
  $$('.lh-nav .in').forEach(function (n) { var a = $('[aria-current]', n); if (a) n.scrollLeft = Math.max(0, a.offsetLeft - 60); });
})();
