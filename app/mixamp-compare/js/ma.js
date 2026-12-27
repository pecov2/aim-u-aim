/*
 * ミックスアンプ比較(/app/mixamp-compare/)
 * 仕様は data/mixamp/*.json(build.py が js/data.js にする)。配線の計算と図は wire.js。
 * 候補の点数・「できること」の丸は、このサイトが決めた目安。?m= と ?cmp= は共有リンクに使うので id を変えないこと。
 */
(function () {
  'use strict';
  var M = window.MixData || [], W = window.MixWire, $ = function (id) { return document.getElementById(id); }, esc = W.esc, KEY = 'uaim.mixamp.v1';
  var BY = {}; M.forEach(function (m, i) { m.i = i; BY[m.id] = m; });
  var KIND = { mixamp: 'ミックスアンプ', inline: '通話ミキサー', stream: '配信ミキサー', dac: 'ゲーム用DAC' };
  var PL = ['ps5', 'ps4', 'xbox', 'switch', 'switch2', 'pc'];
  function nf(x) { return x == null ? '—' : Number(x).toLocaleString('ja-JP'); }
  function full(m) { return m.name.indexOf(m.brand + ' ') === 0 ? m.name : m.brand + ' ' + m.name; }
  function buy(m) { return m.status !== 'ended' && (m.jp === 'official' || m.jp === 'retail'); }
  function launch(m) { return /^(発売時|発表時|円は発売時)/.test((m.price || {}).src || ''); }
  function yen(m) { return m.price && m.price.yen || null; }

  /* ---------- お店・札 ---------- */
  var AFF = { amazon: 'aim01-22', rakuten: '1d37b754.97b26f56.1d37b755.887edd0a', vcSid: '3574134', vcPid: '887147799' };
  function shops(m) {
    if (m.status === 'ended' && !yen(m)) return '';
    var q = encodeURIComponent(m.q || full(m)), rs = 'https://search.rakuten.co.jp/search/mall/' + q + '/', ys = 'https://shopping.yahoo.co.jp/search?p=' + q, rel = ' rel="sponsored nofollow noopener" target="_blank"';
    return '<span class="shops"><span class="ma-pr">PR</span><a class="s-am" href="https://www.amazon.co.jp/s?k=' + q + '&tag=' + AFF.amazon + '"' + rel + '>Amazon</a>' +
      '<a class="s-rk" href="https://hb.afl.rakuten.co.jp/hgc/' + AFF.rakuten + '/?pc=' + encodeURIComponent(rs) + '&m=' + encodeURIComponent(rs) + '"' + rel + '>楽天</a>' +
      '<a class="s-yh" href="https://ck.jp.ap.valuecommerce.com/servlet/referral?sid=' + AFF.vcSid + '&pid=' + AFF.vcPid + '&vc_url=' + encodeURIComponent(ys) + '"' + rel + '>Yahoo!</a></span>';
  }
  function price(m, s) {
    var y = yen(m), u = m.price && m.price.usd;
    if (y) return '<b>' + nf(y) + '円</b>' + (s ? '<small>' + esc(m.price.src) + '</small>' : launch(m) ? '<small>発売時</small>' : '');
    if (u) return '<b>' + u + 'ドル</b><small>' + (s ? esc(m.price.src) : '海外') + '</small>'; return '<small>価格は確認できず</small>';
  }
  function tags(m) {
    return '<span class="ma-tags"><span class="k-' + m.kind + '">' + KIND[m.kind] + '</span>' + (m.status === 'ended' ? '<span class="end">販売終了</span>' : m.jp === 'import' ? '<span class="unk">海外通販</span>' : m.jp === 'none' ? '<span class="unk">新品は見つからず</span>' : m.status === 'last' ? '<span class="unk">在庫限り</span>' : m.status === 'unknown' ? '<span class="unk">在庫は要確認</span>' : '') + '</span>';
  }

  /* ---------- 機種ごとの「できること」(丸の印) ---------- */
  // 3=割合も手元で 2=音・声・マイク 1=音は出る 0=使えない null=記載なし
  var LV = { 3: '声との割合も手元で変えられる(スマホやPCの通話だけの機種を含む)', 2: '音・声・マイクが使える', 1: '音は出る(声やマイクは条件つきか、記載なし)', 0: '使えない', n: '公式に記載なし' };
  function level(m, p) {
    var pl = m.plat[p]; if (!pl) return null; if (pl.ok === 'no') return 0;
    if (!pl.ways || !pl.ways.length) return null;
    var c = m.call || {}, ph = (c.ph || {})[p], pc = (c.pc || {})[p];
    var hw = (ph && ph[1] === 'hw') || (pc && pc[1] === 'hw');
    if ((pl.bal === true) || hw) return 3;
    if ((pl.vc === true && pl.mic === true) || (ph && ph[0] !== 'line') || pc) return 2;
    return pl.game === true || pl.ok === 'full' ? 1 : null;
  }
  M.forEach(function (m) { m.lv = {}; m.sum = 0; PL.forEach(function (p) { var v = level(m, p); m.lv[p] = v; m.sum += v || 0; }); });
  function jack(v) { return '<i class="jk' + (v === null ? 'n' : v) + '"></i>'; }
  function jacks(m, on) { return '<ul class="ma-jacks">' + PL.map(function (p) { var v = m.lv[p]; return '<li' + (p === on ? ' class="on"' : '') + ' title="' + W.P[p] + ': ' + LV[v === null ? 'n' : v] + '">' + jack(v) + '<span>' + W.P[p] + '</span><em class="ma-sr">' + LV[v === null ? 'n' : v] + '</em></li>'; }).join('') + '</ul>'; }

  /* ---------- 状態 ---------- */
  var S = { p: 'ps5', sub: '', vc: 'own', hs: 'trrs', w: 'bal', y: 'any', jp: 'jp', also: '', m: '', way: '' }, C3 = ['', '', ''], LISTN = 0;
  var OPT = {
    p: PL.map(function (p) { return [p, W.P[p]]; }),
    sub: { ps4: [['fat', '初期型・Pro'], ['slim', '薄型(CUH-2000)']], xbox: [['series', 'Series X|S'], ['one', 'Xbox One']] },
    vc: { ps5: [['own', 'PS5のパーティー・Discord'], ['ph', 'スマホの通話'], ['pc', 'PCのDiscord'], ['none', '話さない']], ps4: [['own', 'PS4のパーティー・ゲーム内'], ['ph', 'スマホの通話'], ['pc', 'PCのDiscord'], ['none', '話さない']],
      xbox: [['own', 'Xboxのパーティー・Discord'], ['ph', 'スマホの通話'], ['pc', 'PCのDiscord'], ['none', '話さない']], switch: [['ph', 'スマホの通話(Discordなど)'], ['pc', 'PCのDiscord'], ['own', 'ゲーム内のボイスチャット'], ['none', '話さない']],
      switch2: [['own', 'ゲームチャット'], ['ph', 'スマホの通話(Discordなど)'], ['pc', 'PCのDiscord'], ['none', '話さない']], pc: [['own', 'Discord・ゲーム内'], ['none', '話さない']] },
    hs: [['trrs', '有線3.5mm', 'マイクつき'], ['hp', '有線3.5mm', 'マイクなし・イヤホン'], ['usb', '無線・USB', 'レシーバーやUSBで接続']],
    w: [['bal', '声との割合を手元で変える'], ['eq', 'EQで足音を強める'], ['sur', '機器のサラウンド'], ['pow', '音量に余裕がほしい'], ['xlr', 'XLRマイクも使う'], ['st', '配信もする']]
  };
  var YEN = ['any', '5000', '15000', '25000', '35000'], JP = ['jp', 'all', 'old'];
  function keys(a) { return a.map(function (x) { return x[0]; }); }
  function fix() {
    if (keys(OPT.p).indexOf(S.p) < 0) S.p = 'ps5';
    var s = OPT.sub[S.p]; S.sub = s ? (keys(s).indexOf(S.sub) >= 0 ? S.sub : s[0][0]) : '';
    if (keys(OPT.vc[S.p]).indexOf(S.vc) < 0) S.vc = OPT.vc[S.p][0][0]; if (keys(OPT.hs).indexOf(S.hs) < 0) S.hs = 'trrs';
    S.w = S.w.split('.').filter(function (x) { return keys(OPT.w).indexOf(x) >= 0; }).join('.'); if (YEN.indexOf(S.y) < 0) S.y = 'any'; if (JP.indexOf(S.jp) < 0) S.jp = 'jp';
    S.also = S.also.split('.').filter(function (x) { return PL.indexOf(x) >= 0 && x !== S.p; }).join('.'); if (S.m && !BY[S.m]) S.m = '';
  }
  function has(w) { return S.w.split('.').indexOf(w) >= 0; }
  function load() {
    var q = new URLSearchParams(location.search), any = false;
    ['p', 'sub', 'vc', 'hs', 'w', 'y', 'jp', 'also', 'm'].forEach(function (k) { if (q.has(k)) { S[k] = q.get(k); any = true; } });
    if (!any) try { var o = JSON.parse(localStorage.getItem(KEY) || '{}'); Object.keys(S).forEach(function (k) { if (typeof o[k] === 'string' && k !== 'm' && k !== 'way') S[k] = o[k]; }); } catch (e) { }
    var c = (q.get('cmp') || '').split('.').filter(function (x) { return BY[x]; }); if (c.length) { C3 = [c[0], c[1] || '', c[2] || '']; C3.fixed = true; }
    fix(); return c.length;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }

  /* ---------- 点数 ---------- */
  function maxOhm(m) { var a = String(m.hp_ohm || '').match(/\d+/g); return a ? Math.max.apply(null, a.map(Number)) : 0; }
  function score(m, r) {
    if (m.status === 'ended' && S.jp !== 'old') return null; if (S.jp === 'jp' && !buy(m)) return null;
    var y = yen(m), now = y && !launch(m); if (S.y !== 'any' && (!y || y > +S.y)) return null;
    var s = 0, plus = [], minus = [], ext = S.vc === 'ph' || S.vc === 'pc', talk = S.vc !== 'none', one = !has('st') && !has('xlr');
    if (!ext && m.kind === 'inline' && r.k !== 'X') return null; if (ext && m.kind === 'inline' && one) s += 6;
    if (S.vc === 'own') { if (r.vc === 0 || (r.mic === 0 && S.hs !== 'hp')) return null; s += r.vc ? 18 : 0; s += r.mic ? 16 : 0; if (r.vc === 1 && r.mic === 1) plus.push('相手の声も自分のマイクも、' + W.P[S.p] + 'で通る'); if (r.vc === null || r.mic === null) minus.push(r.vc === null && r.mic === null ? '本体の声とマイクが使えるかは、公式に書かれていない' : r.mic === null ? 'マイクが使えるかは、公式に書かれていない' : '相手の声が届くかは、公式に書かれていない'); }
    if (ext) { if (!r.mic) { s -= 22; minus.push('通話の声は聞けるが、自分の声は送れない'); } }
    if (has('bal') && talk) {
      if (r.bal === 1) { s += r.balBy === 'app' ? 16 : 28; plus.push(r.balBy === 'app' ? 'アプリでゲーム音と声の割合を変えられる' : '手元のつまみやボタンで、ゲーム音と声の割合を変えられる'); }
      else if (r.bal === null) minus.push('割合を手元で変えられるかは、公式に書かれていない'); else { s -= S.vc === 'own' ? 14 : 0; minus.push(r.balBy === 'src' ? '声の大きさは、通話しているスマホやPCの側で変える' : W.P[S.p] + 'では、割合のつまみは働かない'); }
    } else if (talk && r.bal === 1) s += 4;
    if (has('eq')) { if (r.eq === 1) { s += 14; plus.push(S.p === 'pc' ? 'EQで音を調整できる' : W.P[S.p] + 'でもEQが効く'); } else if (r.eq === null) minus.push('EQが' + W.P[S.p] + 'でも効くかは、公式に書かれていない'); else s -= 8; }
    if (has('sur')) { if (r.sur === 1) { s += 12; plus.push('機器のサラウンドが使える'); } else if (r.sur === 0) { s -= 8; minus.push('機器のサラウンドは、' + W.P[S.p] + 'では使えない'); } }
    if (has('pow')) { var o = maxOhm(m); if (o >= 300) { s += o >= 500 ? 16 : 12; plus.push('インピーダンスの高いヘッドホンまで想定(' + m.hp_ohm + ')'); } else if (/([5-9]\d\d|\d{4})mW/.test(m.hp_power || '')) { s += 12; plus.push('出力が大きい(' + m.hp_power.split(' / ')[0] + ')'); } else s -= 3; }
    if (has('xlr')) { if (!(m.mic_in || []).some(function (x) { return /XLR/.test(x); })) return null; s += 10; plus.push('XLRマイクをそのまま差せる'); }
    if (has('st')) { if (m.kind === 'stream') { s += 16; plus.push('聞く音とは別に、配信用の音を作れる'); } else if (m.stream_out_ja) { s += 10; plus.push('配信用の音を別に出せる'); } else s -= 6; }
    if (r.ad) { s -= has('bal') && r.bal === 1 ? 9 : 24; minus.push('HDMI→光デジタルの変換器を買い足す'); }
    if (S.hs === 'trrs' && W.four(m) === false) { s -= 3; minus.push('マイクつきヘッドセットは、2本に分ける変換ケーブルが要る'); }
    if (S.also) { var ok = 0, a = S.also.split('.'); a.forEach(function (p) { if (m.lv[p] >= 1) { ok++; s += 5 + m.lv[p]; } else s -= 14; }); plus.push(ok === a.length ? 'ほかに選んだ機種でも使える' : ''); if (ok < a.length) minus.push(a.filter(function (p) { return !(m.lv[p] >= 1); }).map(function (p) { return W.P[p]; }).join('・') + 'では使えないか、記載がない'); }
    if (m.jp === 'none' && m.status !== 'ended') { s -= 12; minus.push('新品を売る店が見つからない'); } else if (m.status === 'last') { s -= 2; minus.push('店の在庫がなくなれば終わり'); } else if (m.status === 'unknown') { s -= 4; minus.push('いまの在庫は要確認'); } if (m.status === 'ended') { s -= 12; minus.push('販売は終わっている'); } if (m.jp === 'import') { s -= 9; minus.push('日本の店では見つからなかった'); }
    if (one && m.kind === 'stream' && y >= 40000) { s -= 4; minus.push('配信者向けの機種で、値段が高い'); }
    if (y) s -= y / (has('st') || has('xlr') ? 6000 : 2600); else s -= 5; if (!now) s -= 1;
    if (S.p === 'pc' && S.vc === 'own' && has('bal') && m.kind === 'dac') s -= 10;
    if (S.vc !== 'ph' && S.vc !== 'pc' && !has('bal') && one && m.kind === 'stream') s -= 8;
    return { s: s, plus: plus.filter(Boolean), minus: minus };
  }
  function ctx() { return { p: S.p, sub: S.sub, vc: S.vc, hs: S.hs }; }
  function evalAll() {
    var c = ctx(), out = [];
    M.forEach(function (m) {
      var best = null; W.ways(m, c).forEach(function (r) { var z = score(m, r); if (z && (!best || z.s > best.s)) best = { m: m, r: r, s: z.s, plus: z.plus, minus: z.minus }; });
      if (best) out.push(best);
    });
    return out.sort(function (a, b) { return b.s - a.s; });
  }
  function pick3(a) { var o = [], br = {}; a.forEach(function (x) { if (o.length < 3 && !br[x.m.brand]) { br[x.m.brand] = 1; o.push(x); } }); a.forEach(function (x) { if (o.length < 3 && o.indexOf(x) < 0) o.push(x); }); return o; }

  /* ---------- 判定(要る・要らない) ---------- */
  function verdict() {
    var p = S.p, v = S.vc, b = has('bal'), snd = has('eq') || has('sur') || has('pow'), n = W.P[p], R = function (l, t, x, y) { return { l: l, t: t, x: x, y: y }; };
    if (S.hs === 'usb') return R(0, 'そのヘッドセットは、ミックスアンプに差せません', 'ヘッドセットを差す端子は3.5mmだけです。無線のレシーバーやUSBのままではつながりません。ただ、無線やUSBのヘッドセットは、本体のボタンや専用アプリで声との割合を変えられるものが多くあります。', 'まず、いまのヘッドセットの説明書で「ゲーム/チャットのバランス」を探してください。3.5mmケーブルでも使える機種なら、下の配線でつなげます。');
    if (v === 'none') return snd || has('st') || has('xlr') ? R(1, 'ミックスアンプは要りません。選ぶならDACです', '声を混ぜないなら、割合のつまみは出番がありません。EQや音量の余裕が目的なら、ゲーム用DACで足ります。', p === 'ps5' ? 'PS5は本体の3Dオーディオを、USBや3.5mmのヘッドホンでも使えます。' : '') : R(0, '買わなくて大丈夫です', '声を混ぜないなら、ミックスアンプの働きは使いません。ヘッドセットは、本体やコントローラーに直接差せば十分です。', '');
    if (p === 'ps5' && v === 'own') return snd ? R(1, '割合を変えるだけなら、PS5だけで足ります', 'PS5本体のEQが効くのは、純正のPULSEシリーズだけです。ほかのヘッドセットでEQを使いたいなら、EQを本体に持つ機器を足す意味があります。', 'PSボタン → コントロールセンター → ボイスチャットのカード → オーディオバランス(通話中だけ出ます)') : R(b ? 1 : 0, b ? 'なくても足ります。手元で変えたい人だけ' : '買わなくて大丈夫です', 'PS5は、通話中に本体だけで声との割合を変えられます。Discordの通話も本体でできます。買う意味があるのは、試合中にメニューを開かず変えたい人です。', 'PSボタン → コントロールセンター → ボイスチャットのカード → オーディオバランス(通話中だけ出ます)');
    if (p === 'ps5') return R(1, 'Discordなら、PS5だけでできます', 'PS5は、スマホやPCのDiscordの通話を本体に移せます。混ぜる機械が要るのは、LINEなどDiscord以外の通話や、PCで配信しながら遊ぶ人です。', 'コントロールセンター → ゲームベース → Discord');
    if (p === 'ps4' && v === 'own') return R(b || snd ? 2 : 1, b ? 'つまみで変えたいなら、買う意味があります' : 'なくても遊べます', 'PS4は、光デジタルでゲーム音、USBで声を送れます。ミックスアンプのつまみがそのまま働く、いちばん素直な組み合わせです。' + (S.sub === 'slim' ? 'ただし薄型には光端子がないので、変換器か、光出力のあるテレビが要ります。' : ''), '');
    if (p === 'ps4') return R(2, '混ぜる機械が要ります', 'PS4ではDiscordの通話ができません。スマホやPCの通話とゲーム音を1つのヘッドセットで聞くには、2つを混ぜる機械を使います。', '');
    if (p === 'xbox' && v === 'own') return R(b ? 1 : 0, 'なくても足ります。買うならXbox用を', '割合は、本体のチャットミキサーで変えられます。Discordの通話も本体でできます。XboxはUSBの音声機器を選ぶので、PS5・PC用のUSB DACは音が出ません。', 'Xboxボタン → 音声 → ヘッドセットのチャットミキサー');
    if (p === 'xbox') return R(1, 'Discordなら、Xboxだけでできます', 'Discordの通話は本体に移せます。ほかの通話アプリやPCの声を混ぜるなら、コントローラーの3.5mmかHDMI、光(Xbox Oneだけ)でつなげる機種を選びます。', 'Xboxボタン → パーティー → Discord');
    if (p === 'switch' && v === 'own') return R(0, '割合を変える機械は、ほとんど使えません', 'ゲーム内のボイスチャットは、ゲーム音と混ざった状態で出てきます。外の機械では分けられないので、割合はゲームの設定で変えます。EQが欲しいならUSBのDACが候補です。', 'ゲームのオプションで「ボイスチャットの音量」を探してください');
    if (p === 'switch') return R(2, '混ぜる機械が要ります', 'Switchにはゲーム機だけで通話する機能がありません。スマホやPCの通話とゲーム音を1つのヘッドセットで聞くには、2つを混ぜる機械を使います。スマホの通話だけなら、2千円台の通話ミキサーで足ります。', '');
    if (p === 'switch2' && v === 'own') return R(0, '買わなくて大丈夫です', 'ゲームチャットは、相手ごとに音量を変えられます。人が話すとゲーム音を自動で下げる設定もあります。声とゲーム音は混ざって出るので、外の機械では分けられません。', 'ゲームチャット中に Cボタン → 相手を選ぶ → 音量');
    if (p === 'switch2') return R(2, '混ぜる機械が要ります', 'スマホやPCの通話とゲーム音を1つのヘッドセットで聞くには、2つを混ぜる機械を使います。Switch 2で使えると公式に書いている機種は、まだ多くありません。', '相手もSwitch 2なら、ゲームチャットを使えば機械は要りません');
    return R(b ? 1 : 0, b ? 'なくても足ります。手元で変えたい人だけ' : snd ? 'ソフトのEQで足ります' : '買わなくて大丈夫です', 'Windowsは、アプリごとに音量を変えられます。Discordの中でも、相手ごとに変えられます。' + (b ? '買う意味があるのは、試合中にゲームから離れず変えたい人です。' : snd ? '音を変えたいだけなら、まず無料のEQやヘッドセットの専用ソフトを試してください。' : ''), '設定 → システム → サウンド → 音量ミキサー');
  }

  /* ---------- 描画: 診断 ---------- */
  function seg(id, k, list, multi) {
    var cur = multi ? S[k].split('.') : [S[k]];
    $(id).innerHTML = list.map(function (x) { return '<label><input type="' + (multi ? 'checkbox' : 'radio') + '" name="ma_' + k + '" data-k="' + k + '" value="' + x[0] + '"' + (cur.indexOf(x[0]) >= 0 ? ' checked' : '') + '><span>' + esc(x[1]) + (x[2] ? '<small>' + esc(x[2]) + '</small>' : '') + '</span></label>'; }).join('');
  }
  function form() {
    seg('fP', 'p', OPT.p); $('fSub').innerHTML = OPT.sub[S.p] ? '<div class="ma-seg s" id="fSubS"></div>' : ''; if (OPT.sub[S.p]) seg('fSubS', 'sub', OPT.sub[S.p]);
    seg('fV', 'vc', OPT.vc[S.p]); seg('fH', 'hs', OPT.hs); seg('fW', 'w', OPT.w.filter(function (x) { return x[0] !== 'bal' || S.vc !== 'none'; }), true); seg('fA', 'also', OPT.p.filter(function (x) { return x[0] !== S.p; }), true);
    $('fY').value = S.y; $('fJ').value = S.jp;
    var n = []; if (S.y !== 'any') n.push(nf(+S.y) + '円まで'); if (S.jp !== 'jp') n.push(S.jp === 'all' ? '海外も' : '終了も'); if (S.also) n.push('+' + S.also.split('.').map(function (p) { return W.P[p]; }).join('・')); $('fMoreN').textContent = n.join(' / ');
  }
  var CUR = [], ALL = [];
  function cap(v, t, s) { return '<li class="c' + (v === null ? 'n' : v) + '"><b>' + (v === null ? '?' : v ? '<i></i>' : '×') + '</b><span>' + t + (s ? '<small>' + s + '</small>' : '') + '</span></li>'; }
  function board() {
    var c = ctx(), v = verdict();
    $('maVer').className = 'ma-ver v' + v.l; $('maVer').innerHTML = '<p class="k">判定</p><h3>' + esc(v.t) + '</h3><p>' + esc(v.x) + '</p>' + (v.y ? '<p class="y">' + esc(v.y) + '</p>' : '');
    var tabs = CUR.slice(), sel = S.m && BY[S.m];
    if (sel && !tabs.some(function (x) { return x.m === sel; })) { var rs = W.ways(sel, c); if (rs.length) tabs.push({ m: sel, r: rs[0], x: true }); else { S.m = ''; sel = null; } }
    var cur = sel ? tabs.filter(function (x) { return x.m === sel; })[0] : tabs[0];
    if (!cur) { $('maTabs').innerHTML = ''; $('maWay').innerHTML = ''; $('maFig').innerHTML = '<p class="ma-none">この条件で「使える」と公式に書かれている機種が見つかりませんでした。したいことを減らすか、海外通販や終了した機種も含めてみてください。</p>'; $('maCaps').innerHTML = ''; $('maSteps').innerHTML = ''; return; }
    $('maTabs').innerHTML = tabs.map(function (x, i) { return '<button type="button" data-m="' + x.m.id + '" aria-pressed="' + (x === cur) + '"><span>' + (x.x ? '＋' : i + 1) + '</span><b>' + esc(W.short(x.m)) + '</b></button>'; }).join('');
    var rs2 = W.ways(cur.m, c), r = rs2.filter(function (x) { return x.k + (x.ad ? '*' : '') === S.way; })[0] || cur.r;
    $('maWay').innerHTML = rs2.length > 1 ? rs2.map(function (x) { var id = x.k + (x.ad ? '*' : ''); return '<button type="button" data-w="' + id + '" aria-pressed="' + (x.k === r.k) + '">' + ({ U: 'USB 1本で', UO: 'USB+光で(つまみを使う)', D: 'イヤホン端子で' }[x.k] || x.k) + '</button>'; }).join('') : '';
    var d = W.draw(r, c); $('maFig').innerHTML = d.svg; $('keyQ').hidden = !d.cables.some(function (x) { return x.carry.some(function (y) { return /\?/.test(y); }); });
    var talk = S.vc !== 'none', pn = W.P[S.p];
    $('maCaps').innerHTML = cap(1, 'ゲーム音') + (talk ? cap(r.vc, '相手の声') + cap(S.hs === 'hp' && r.mic ? 0 : r.mic, '自分の声', S.hs === 'hp' ? 'マイクを別に用意' : r.mic === 0 ? '送れない' : '') + cap(r.bal, '手元で割合', r.balBy === 'app' ? 'アプリで' : r.balBy === 'src' ? '通話側の音量で' : '') : '') + cap(r.eq, pn + 'でEQ') + cap(r.sur, 'サラウンド');
    var pl = cur.m.plat[S.p], st = W.settings(r, c), need = r.extra, cond = pl.need_ja && !(r.ad && /変換器|アダプター/.test(pl.need_ja)) && !(!/O/.test(r.k) && /光|変換器/.test(pl.need_ja)) ? pl.need_ja : '';
    $('maSteps').innerHTML = '<div><h3>' + esc(W.platName(c)) + ' と ' + esc(full(cur.m)) + ' のつなぎ方</h3><ol class="ma-ol">' + d.cables.map(function (x) { return '<li><span class="pg">' + esc(x.plug) + '</span>' + esc(x.txt) + '</li>'; }).join('') + '</ol></div>' +
      '<div><h3>設定</h3><ul class="ma-ul">' + st.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' +
      '<div><h3>買う前に</h3><ul class="ma-ul nb">' + (need.length ? '<li><b>別に要るもの</b>' + esc(need.join('、')) + '</li>' : '') + (cond ? '<li><b>機種の条件</b>' + esc(cond) + '</li>' : '') + (pl.note_ja ? '<li><b>公式の案内など</b>' + esc(pl.note_ja) + '</li>' : '') + '</ul><p class="ma-src">' + (pl.src ? '<a href="' + esc(pl.src) + '" rel="noopener" target="_blank">確かめたページ</a>' : '') + '<button type="button" class="ma-l" data-d="' + cur.m.id + '">この機種の仕様</button></p></div>';
  }
  function rank() {
    $('maN').textContent = ALL.length ? '条件に合う ' + ALL.length + '機種から' : ''; $('maRh').textContent = verdict().l ? 'この条件の候補' : 'それでも足すなら';
    var hint = ''; if (S.jp === 'jp') { S.jp = 'all'; var im = evalAll().filter(function (x) { return x.m.status === 'current' && (buy(x.m) || x.m.jp === 'import'); })[0]; S.jp = 'jp'; if (im && im.m.jp === 'import' && (!CUR[0] || im.s > CUR[0].s + 4)) hint = '<p>日本の店で見つかる機種にしぼっています。海外通販まで広げると、<b>' + esc(full(im.m)) + '</b> のほうが条件に合います。<button type="button" class="ma-l" data-jp="all">海外通販も含める</button></p>'; }
    var weak = CUR.length && CUR[0].s < 0;
    if (weak) hint = '<p>この条件にぴったりの機種は、' + (S.jp === 'jp' ? '日本の店では' : '') + '見つかりませんでした。下の3つは「使えなくはない」という並びです。</p>' + hint;
    $('maHint').innerHTML = hint;
    $('maRank').innerHTML = CUR.length ? CUR.map(function (x, i) {
      var m = x.m;
      return '<li class="ma-r"><span class="ma-k">' + (weak ? ['使えなくはない', '使えなくはない', '使えなくはない'] : ['いちばん合う', '2番め', '3番め'])[i] + '</span><button type="button" class="ma-name" data-d="' + m.id + '"><small>' + esc(m.brand) + '</small><b>' + esc(m.name) + '</b></button>' + tags(m) + jacks(m, S.p) +
        '<ul class="ma-why">' + x.plus.slice(0, 3).map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + x.minus.slice(0, 3).map(function (t) { return '<li class="no">' + esc(t) + '</li>'; }).join('') + '</ul>' +
        '<div class="ma-ft"><div class="ma-p">' + price(m) + '</div>' + shops(m) + '<div class="ma-fb"><button type="button" class="ma-l" data-w3="' + m.id + '">配線図に出す</button><button type="button" class="ma-l" data-c="' + m.id + '">比較に入れる</button></div></div></li>';
    }).join('') : '<li class="ma-none">条件に合う機種がありませんでした。したいことを減らすか、「海外通販も含める」を選んでください。</li>';
  }
  function run(keep) { if (!keep) { S.m = ''; S.way = ''; } fix(); ALL = evalAll(); CUR = pick3(ALL); form(); board(); rank(); save(); if (!C3.fixed) { C3[0] = CUR[0] ? CUR[0].m.id : 'creative-sound-blaster-gc7'; C3[1] = CUR[1] ? CUR[1].m.id : ''; C3[2] = CUR[2] && innerWidth > 640 ? CUR[2].m.id : ''; cmp(); } }

  /* ---------- 買わずに ---------- */
  var FREE = [
    ['PS5', 'PSボタン → コントロールセンター → ボイスチャットのカード → オーディオバランス', '通話中だけ出ます。本体のDiscord通話でも使えます。', 'https://www.playstation.com/ja-jp/support/games/ps5-party-voice-chat'],
    ['Xbox', 'Xboxボタン → 音声 → ヘッドセットのチャットミキサー', '端まで「ゲーム」に寄せると、声が消えます。', 'https://www.turtlebeach.com/blog/use-headset-on-xbox-setup-guide'],
    ['Switch 2', 'ゲームチャット中に Cボタン → 相手を選ぶ → 音量', '人が話すとゲーム音を自動で下げる設定もあります。', 'https://en-americas-support.nintendo.com/app/answers/detail/a_id/68393'],
    ['Windows', '設定 → システム → サウンド → 音量ミキサー', 'アプリごとに音量と出力先を変えられます。Discordでは相手ごとに変えられます。', 'https://support.microsoft.com/ja-jp/windows/hardware/audio/fix-app-audio-not-working-while-system-sounds-work-in-windows'],
    ['Windows(無料ソフト)', 'SteelSeries Sonar の ChatMix', 'ゲームとDiscordの出力を分けて、割合を画面のつまみで変えます。', 'https://support.steelseries.com/hc/en-us/articles/16956381998989-What-Is-ChatMix-and-How-Do-I-Set-It-Up'],
    ['無線ヘッドセット', '本体のGAME/CHATボタンやダイヤル', 'INZONE H5、PULSE、Xbox純正などは、ヘッドセットだけで割合を変えられます。', 'https://helpguide.sony.net/mdr/2976/v1/ja/print.pdf']
  ];
  function free() { $('maFree').innerHTML = FREE.map(function (f) { return '<li><b>' + f[0] + '</b><p class="w">' + f[1] + '</p><p>' + f[2] + '</p><a href="' + f[3] + '" rel="noopener" target="_blank">確かめたページ</a></li>'; }).join(''); }

  /* ---------- 音が出ないとき ---------- */
  var TR = [
    ['voice', '声しか聞こえない', [['PS4・PS5: ヘッドホンに声だけ送る設定', 'USB 1本でつないでいるのに「ヘッドホンへの出力」が「チャット音声」だと、ゲーム音が来ません。「すべての音声」にします。USB+光でつなぐときは、反対に「チャット音声」が正解です。', 'https://www.playstation.com/ja-jp/support/hardware/ps4-change-audio-output/'], ['PS4: 光から音が出ていない', '「主に使用する出力端子」を「光デジタル出力」にします。サラウンドを使う機種は、音声フォーマットも Bitstream (Dolby) に。', 'https://www.logitech.com/content/dam/astro/en/support/qsg/mixamp-tr-gen-4/astro-webqsg-mixamp-pro-tr-gen4-ps4-amr-rev004.pdf']]],
    ['game', 'ゲーム音しか聞こえない', [['光ケーブルだけでつないでいる', '光を通るのはゲーム音だけです。声とマイクには、USBかコントローラーの3.5mmがもう1本要ります。', 'https://support.steelseries.com/hc/en-us/articles/360002046772-Setup-Xbox-Arctis-Pro-GameDAC'], ['つまみがゲーム側に寄りきっている', '真ん中に戻します。Xboxのチャットミキサーも、端まで寄せると声が消えます。', 'https://www.turtlebeach.com/blog/headset-not-working-on-xbox'], ['PC: Discordの出力先が違う', 'Discordの「音声・ビデオ」で、出力デバイスを声の側(Voice、Chat など)にします。', '/archives/910/']]],
    ['none', '何も聞こえない', [['XboxにPS5・PC用のUSB機器をつないだ', 'Xboxでは、Xbox用のUSB音声機器しか動きません。コントローラーの3.5mm端子に替えます。', 'https://support.steelseries.com/hc/en-us/articles/360002046772-Setup-Xbox-Arctis-Pro-GameDAC'], ['機器の切り替えスイッチが違う', 'PC / PS / CONSOLE などのスイッチがある機種は、使う本体に合わせてから、USBを差し直します。', 'https://helpguide.sony.net/mdr/2976/v1/ja/print.pdf'], ['出力機器に選ばれていない', 'PS5は 設定 → サウンド → 音声出力 → 出力機器 で選びます。', 'https://www.playstation.com/ja-jp/support/hardware/ps5-change-audio-output/'], ['Switch 2: 48kHzに対応していない', 'ドックのUSBで音を出すには、48kHz対応の機器を、TVモードで、ハブを使わず直接つなぎます。', 'https://en-americas-support.nintendo.com/app/answers/detail/a_id/68276/']]],
    ['mic', '相手に声が届かない', [['入力機器が選ばれていない', 'PS5は 設定 → サウンド → マイク → 入力機器。PCは、Windowsの入力とDiscordの入力デバイスの両方を見ます。', 'https://www.playstation.com/ja-jp/support/games/ps4-voice-chat-issues/'], ['プラグの形が合っていない', 'マイクつきヘッドセットの4極プラグを、音だけの3極の端子に差すと、声が通りません。2本に分ける変換ケーブルを使います。', 'https://www.sanwa.co.jp/support/faq/kaito?qa_id=3268'], ['高音質モードになっている(DAC)', 'Fosi Audio K7 のように、UAC1.0のモードでないとマイクが使えない機種があります。', 'https://support.fosiaudio.com/products/k7'], ['Switch: ゲームがマイクに対応していない', 'Switchのマイクは、使えるゲームが限られます。スマホの通話を混ぜる方法に替えるのが確実です。', 'https://www.epicgames.com/help/en-US/c-Category_TechnicalSupport/c-Trending_0/is-bluetooth-microphone-input-supported-on-the-nintendo-switch-a000088734']]],
    ['dial', 'つまみを回しても割合が変わらない', [['PS5にUSB 1本でつないでいる', 'ゲーム音と声が混ざって届くので、分けられません。HDMI→光デジタルの変換器を足すか、PS5本体のオーディオバランスで変えます。', 'https://www.logitechg.com/en-us/shop/p/hdmi-adapter-for-playstation-5.943-000450'], ['PC: ゲームとDiscordが同じ側に出ている', 'ゲームは「ゲーム側」、Discordは「声の側」の機器に分けます。', '/archives/910/'], ['GameDAC Gen 2 をゲーム機で使っている', 'ChatMixが働くのは、専用ソフトを入れたPCだけです。', 'https://downloads.steelseriescdn.com/guides/HS_arctis_nova_pro_gamedac_pig_web.pdf']]],
    ['noise', '「ジー」「サー」と雑音が入る', [['電源をゲーム機のUSBから取っている', 'スマホ用の通話ミキサーは、電源をコンセントのUSBアダプターに替えると止まることがあります。アイ・オー・データが案内している直し方です。', 'https://www.iodata.jp/support/qanda/answer/s31729.htm'], ['サラウンドが二重にかかっている', '音がこもる、響くときは、本体側(3Dオーディオ、Windows Sonicなど)と機器側の、どちらかを切ります。', 'https://news.xbox.com/en-us/2017/11/13/xbox-one-x-windows-sonic-dolby-atmos-feature/']]],
    ['duck', '通話が始まるとゲーム音が小さくなる', [['Windowsの自動調整', 'コントロールパネルの サウンド →「通信」タブで「何もしない」を選びます。', 'https://learn.microsoft.com/ja-jp/answers/questions/2843699/question-2843699?forum=windows-all'], ['Switch 2の自動調整', 'ゲームチャットの設定に、人が話すとゲーム音を下げる項目があります。切れば止まります。', 'https://en-americas-support.nintendo.com/app/answers/detail/a_id/68393']]]
  ], TI = 0;
  function trouble() {
    $('tS').innerHTML = TR.map(function (t, i) { return '<label><input type="radio" name="ma_t" value="' + i + '"' + (i === TI ? ' checked' : '') + '><span>' + t[1] + '</span></label>'; }).join('');
    $('tR').innerHTML = TR[TI][2].map(function (x) { return '<div><h3>' + x[0] + '</h3><p>' + x[1] + '</p><a href="' + esc(x[2]) + '"' + (x[2][0] === '/' ? '' : ' rel="noopener" target="_blank"') + '>' + (x[2][0] === '/' ? '設定の手順を見る' : '確かめたページ') + '</a></div>'; }).join('');
  }

  /* ---------- 端子の絵 ---------- */
  var CN = { 'usb-c': 'USB-C', 'usb-mini': 'Mini USB', 'usb-micro': 'Micro USB', 'usb-b': 'USB-B', 'usb-a': 'USB-A', optical: '光', hdmi: 'HDMI', '3.5': '3.5mm', '6.3': '6.3mm', '4.4': '4.4mm', '2.5': '2.5mm', rca: 'RCA', xlr: 'XLR', combo: 'XLR/6.3mm', dc: 'DC', coax: '同軸' };
  function pic(c) {
    var s = { 'usb-c': '<rect x="5" y="12" width="22" height="9" rx="4.5"/><path d="M11 16.5h10"/>', 'usb-a': '<rect x="5" y="11" width="22" height="11" rx="1.5"/><path d="M8 18.5h16"/>', 'usb-b': '<path d="M8 25V12l4-4h8l4 4v13z"/><rect x="12" y="14" width="8" height="6"/>', 'usb-micro': '<path d="M7 13h18l-3 7H10z"/>', 'usb-mini': '<path d="M8 11h16v5l-3 5H11l-3-5z"/>', optical: '<path d="M8 24V12l4-4h8l4 4v12z"/><circle cx="16" cy="17" r="3"/>', hdmi: '<path d="M5 10h22v7l-4 5H9l-4-5z"/><path d="M10 14.5h12"/>', xlr: '<circle cx="16" cy="16" r="11"/><circle cx="12" cy="14" r="1.3"/><circle cx="20" cy="14" r="1.3"/><circle cx="16" cy="20" r="1.3"/>', combo: '<circle cx="16" cy="16" r="11"/><circle cx="16" cy="16" r="4"/><circle cx="10.5" cy="12" r="1.2"/><circle cx="21.5" cy="12" r="1.2"/>', rca: '<circle cx="16" cy="16" r="9"/><circle cx="16" cy="16" r="2.5"/>', dc: '<circle cx="16" cy="16" r="8"/><circle cx="16" cy="16" r="2"/>' }[c];
    if (!s) s = '<circle cx="16" cy="16" r="' + (c === '6.3' ? 11 : 9) + '"/><circle cx="16" cy="16" r="' + (c === '6.3' ? 5.5 : 3.6) + '" class="f"/>';
    return '<svg viewBox="0 0 32 32" aria-hidden="true">' + s.replace(/(\.\d)00/g, '$1') + '</svg>';
  }
  function ports(m) { return '<ul class="ma-ports">' + (m.ports || []).map(function (p) { return '<li>' + pic(p.conn) + '<span><b>' + (CN[p.conn] || esc(p.conn)) + '</b>' + esc(p.ja || p.label || '') + '</span></li>'; }).join('') + '</ul>'; }

  /* ---------- 比較 ---------- */
  function yn(v, t) { return v === true ? (t || '○') : v === false ? '×' : '記載なし'; }
  function platCell(m, p) {
    var pl = m.plat[p], v = m.lv[p]; if (v === null) return '<span class="ma-cx n">' + jack(null) + '記載なし</span>'; if (v === 0) return '<span class="ma-cx">' + jack(0) + '使えない</span>';
    var c = m.call || {}, x = []; if ((c.ph || {})[p]) x.push((c.ph[p][0] === 'line' ? 'スマホの音を聞ける' : 'スマホの通話')); if ((c.pc || {})[p]) x.push('PCの通話');
    return '<span class="ma-cx">' + jack(v) + (v === 3 && pl.bal !== true ? '外の通話との割合も' : { 3: '割合も手元で', 2: pl.vc === true && pl.mic === true ? '音・声・マイク' : '外の通話も', 1: '音は出る' }[v]) + '</span><small>' + ({ U: 'USB', UO: 'USB+光', O: '光', H: 'HDMI', HU: 'HDMI+USB', A: 'HDMI ARC', C: 'コントローラー3.5mm', D: 'イヤホン端子', L: 'ライン入力', X: 'コントローラー直付け', OC: '光+コントローラー' }[pl.ways[pl.ways.length - 1].k]) + (p === 'ps5' && pl.ways.some(function (w) { return w.ad; }) ? '(変換器が要る)' : '') + (x.length && p !== 'pc' ? '。混ぜられる通話: ' + x.join('、').replace(/の通話/g, '') : '') + (v === 3 && pl.bal === false ? '。本体のチャットは分けられない' : '') + '</small>';
  }
  var ROWS = [['種類', function (m) { return KIND[m.kind]; }], ['価格', function (m) { return price(m, 1); }], ['販売', function (m) { return (m.jp === 'none' && m.status !== 'ended' ? '新品は見つからず' : { current: '販売中', last: '在庫限り', ended: '販売終了', unknown: '在庫は要確認' }[m.status]) + '<small>' + esc(m.status_ja || '') + '</small>'; }]].concat(PL.map(function (p) { return [W.P[p], function (m) { return platCell(m, p); }]; })).concat([
    ['割合の変え方', function (m) { return esc(m.balance_ja || 'なし'); }], ['EQ', function (m) { return esc(m.eq_ja || '記載なし'); }], ['サラウンド', function (m) { return esc(m.sur_ja || 'なし・記載なし'); }],
    ['マイクの機能', function (m) { return (m.sidetone === true ? '自分の声を聞ける(サイドトーン)。' : '') + esc(m.mic_fx_ja || (m.sidetone === true ? '' : '記載なし')); }],
    ['ヘッドホン端子', function (m) { return esc((m.hp_out || []).join('、') || 'なし'); }], ['対応インピーダンス', function (m) { return esc(m.hp_ohm || '記載なし'); }], ['ヘッドホン出力', function (m) { return esc(m.hp_power || '記載なし'); }], ['マイク端子', function (m) { return esc((m.mic_in || []).join('、') || 'なし'); }],
    ['配信用の音', function (m) { return esc(m.stream_out_ja || '記載なし'); }], ['端子', function (m) { return ports(m); }], ['電源', function (m) { return esc(m.power_ja || '記載なし'); }], ['大きさ・重さ', function (m) { return (m.size_mm ? m.size_mm.join('×') + 'mm' : '記載なし') + (m.weight_g ? ' / ' + nf(m.weight_g) + 'g' : ''); }],
    ['メーカーの注意', function (m) { return (m.limits_ja || []).length ? '<ul class="ma-lm">' + m.limits_ja.slice(0, 4).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '—'; }], ['お店', shops]]);
  function selects() {
    var g = {}; M.forEach(function (m) { (g[m.kind] = g[m.kind] || []).push(m); });
    var h = ['mixamp', 'inline', 'stream', 'dac'].map(function (k) { return '<optgroup label="' + KIND[k] + '">' + g[k].slice().sort(function (a, b) { return full(a) < full(b) ? -1 : 1; }).map(function (m) { return '<option value="' + m.id + '">' + esc(full(m)) + (m.status === 'ended' ? '(終了)' : '') + '</option>'; }).join('') + '</optgroup>'; }).join('');
    ['m0', 'm1', 'm2'].forEach(function (id) { $(id).innerHTML = '<option value="">選ばない</option>' + h; });
  }
  function cmp() {
    ['m0', 'm1', 'm2'].forEach(function (id, i) { $(id).value = C3[i] || ''; });
    var a = C3.filter(function (x) { return BY[x]; }).map(function (x) { return BY[x]; }), only = $('cOnly').checked;
    if (!a.length) { $('maCmp').innerHTML = '<p class="ma-none">機種を選ぶと、ここに表が出ます。</p>'; return; }
    var h = '<table class="ma-cmp n' + a.length + '"><thead><tr><th></th>' + a.map(function (m) { return '<th><button type="button" class="ma-name" data-d="' + m.id + '"><small>' + esc(m.brand) + '</small><b>' + esc(m.name) + '</b></button></th>'; }).join('') + '</tr></thead><tbody>';
    ROWS.forEach(function (r) {
      var v = a.map(r[1]), df = a.length > 1 && v.some(function (x) { return x !== v[0]; }); if (r[0] === 'お店' || r[0] === '価格') df = false; if (only && a.length > 1 && !df && r[0] !== 'お店' && r[0] !== '価格') return;
      h += '<tr class="' + (df ? 'df' : '') + (PL.some(function (p) { return W.P[p] === r[0]; }) ? ' pl' : '') + '"><th>' + r[0] + '</th>' + v.map(function (x) { return '<td' + (/^(記載なし|—|なし|なし・記載なし)$/.test(x) ? ' class="nil"' : '') + '>' + x + '</td>'; }).join('') + '</tr>';
    });
    $('maCmp').innerHTML = h + '</tbody></table>';
  }

  /* ---------- 一覧 ---------- */
  var L = { q: '', k: '', p: '', b: '1', s: 'fit', c: [] }, CH = [['bal', '割合を手元で'], ['eq', 'ゲーム機でもEQ'], ['ph', 'スマホの通話を混ぜる'], ['noad', 'PS5で変換器なしの割合調整'], ['four', '4極を1本で差せる'], ['xlr', 'XLRマイク'], ['cheap', '1万円まで'], ['hi', '300Ω以上に対応']];
  function norm(s) { return String(s || '').normalize('NFKC').toLowerCase().replace(/[\s\-‐・]/g, ''); }
  var ALIAS = { ps: 'playstation', サウンドブラスター: 'soundblaster', アストロ: 'astro', ブリッジキャスト: 'bridgecast', ミックスアンプ: 'mixamp', ヤマハ: 'yamaha', ローランド: 'roland', スティールシリーズ: 'steelseries', クリエイティブ: 'creative' };
  function hit(m) {
    if (L.k && m.kind !== L.k) return false; if (L.p && !(m.lv[L.p] >= 1)) return false; if (L.b === '1' && !buy(m)) return false; if (L.b === '2' && m.status === 'ended') return false;
    if (L.q) { var h = norm(full(m) + ' ' + m.q + ' ' + KIND[m.kind]), ok = L.q.split(/\s+/).every(function (w) { var n = norm(w), a = ALIAS[w] || n; return h.indexOf(n) >= 0 || h.indexOf(a) >= 0; }); if (!ok) return false; }
    return L.c.every(function (c) {
      if (c === 'bal') return L.p ? m.lv[L.p] === 3 : PL.some(function (p) { return m.lv[p] === 3; }); if (c === 'eq') return PL.some(function (p) { return p !== 'pc' && (!L.p || p === L.p) && (m.plat[p] || {}).eq === true; }); if (c === 'ph') return m.call && m.call.ph && Object.keys(m.call.ph).some(function (p) { return (!L.p || p === L.p) && m.call.ph[p][0] !== 'line'; });
      if (c === 'noad') { var p5 = m.plat.ps5; return p5 && p5.bal === true && (p5.ways || []).some(function (w) { return !w.ad && w.bal !== false; }); } if (c === 'four') return W.four(m) === true; if (c === 'xlr') return (m.mic_in || []).some(function (x) { return /XLR/.test(x); }); if (c === 'cheap') return yen(m) && yen(m) <= 10000; if (c === 'hi') return maxOhm(m) >= 300;
    });
  }
  var KO = { mixamp: 0, inline: 1, stream: 2, dac: 3 };
  function list() {
    var a = M.filter(hit); a.sort(function (x, y) { return L.s === 'price' ? (yen(x) || 1e9) - (yen(y) || 1e9) : L.s === 'new' ? (y.release || 0) - (x.release || 0) : (L.k || L.p ? 0 : KO[x.kind] - KO[y.kind]) || (L.p ? (y.lv[L.p] || 0) - (x.lv[L.p] || 0) : 0) || y.sum - x.sum || (yen(x) || 1e9) - (yen(y) || 1e9); });
    var n = LISTN || 12; $('lN').innerHTML = '<b>' + a.length + '</b>機種<small>(全' + M.length + '機種)</small>';
    $('maList').innerHTML = a.length ? a.slice(0, n).map(function (m) {
      return '<article class="ma-row"><div class="ma-rn"><button type="button" class="ma-name" data-d="' + m.id + '"><small>' + esc(m.brand) + (m.release ? ' ' + m.release + '年' : '') + '</small><b>' + esc(m.name) + '</b></button>' + tags(m) + '<p class="ma-gd">' + esc(m.good_ja || '') + '</p></div>' + jacks(m, L.p) + '<div class="ma-re"><div class="ma-p">' + price(m) + '</div>' + shops(m) + '<button type="button" class="ma-l" data-c="' + m.id + '">比較に入れる</button></div></article>';
    }).join('') : '<p class="ma-none">見つかりませんでした。「終了した機種も含める」にすると出ることがあります。</p>';
    $('lMore').hidden = a.length <= n; $('lMore').textContent = '残り ' + (a.length - n) + '機種を出す';
    $('lC').innerHTML = CH.map(function (c) { return '<button type="button" data-v="' + c[0] + '" aria-pressed="' + (L.c.indexOf(c[0]) >= 0) + '">' + c[1] + '</button>'; }).join('');
  }

  /* ---------- 詳細 ---------- */
  var dlg = document.createElement('dialog'); dlg.className = 'app ma-dlg google-anno-skip'; document.body.appendChild(dlg);
  function detail(id) {
    var m = BY[id]; if (!m) return; var src = (m.sources || []).filter(function (x) { return /^https?:/.test(x); });
    dlg.innerHTML = '<button type="button" class="ma-x" aria-label="閉じる">×</button><div><header><small>' + esc(m.brand) + (m.release ? ' / ' + m.release + '年' : '') + '</small><h2>' + esc(m.name) + '</h2>' + tags(m) + '</header>' + jacks(m) + (m.good_ja ? '<blockquote>' + esc(m.good_ja) + '</blockquote>' : '') +
      '<h3>機種ごとの使い方</h3><div class="ma-dp">' + PL.concat(['mobile']).map(function (p) { var pl = m.plat[p]; if (!pl || (!pl.note_ja && !pl.need_ja && pl.ok === 'unknown')) return ''; var v = p === 'mobile' ? (pl.ok === 'full' ? 2 : pl.ok === 'part' ? 1 : pl.ok === 'no' ? 0 : null) : m.lv[p]; return '<details' + (p === S.p ? ' open' : '') + '><summary>' + jack(v) + '<b>' + (W.P[p] || 'スマホ') + '</b><span>' + (v === null ? '公式に記載なし' : p === 'mobile' ? (v === 2 ? 'つなげる' : v ? '条件つき' : '使えない') : v === 0 ? '使えない' : platCell(m, p).replace(/<i[^>]*>.*?<\/i>/, '').replace(/^<span[^>]*>/, '<strong>').replace('</span><small>', '</strong> ').replace('</small>', '')) + '</span></summary><div>' + (pl.need_ja ? '<p><b>要るもの</b>' + esc(pl.need_ja) + '</p>' : '') + (pl.note_ja ? '<p>' + esc(pl.note_ja) + '</p>' : '') + (pl.src ? '<a href="' + esc(pl.src) + '" rel="noopener" target="_blank">確かめたページ</a>' : '') + '</div></details>'; }).join('') + '</div>' +
      '<h3>端子</h3>' + ports(m) + '<h3>仕様</h3><dl>' + ROWS.filter(function (r) { return !PL.some(function (p) { return W.P[p] === r[0]; }) && ['お店', '端子', '種類'].indexOf(r[0]) < 0; }).map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1](m) + '</dd>'; }).join('') + (m.dac_ja ? '<dt>DAC</dt><dd>' + esc(m.dac_ja) + '</dd>' : '') + (m.rate_ja ? '<dt>音の形式</dt><dd>' + esc(m.rate_ja) + '</dd>' : '') + (m.app && m.app.name ? '<dt>アプリ</dt><dd>' + esc(m.app.name) + '(' + (m.app.os || []).map(function (o) { return { win: 'Windows', mac: 'Mac', ios: 'iOS', android: 'Android' }[o] || o; }).join('、') + ')</dd>' : '') + '</dl>' +
      ((m.unsure_ja || []).length ? '<h3>確かめられなかったこと</h3><ul class="ma-lm">' + m.unsure_ja.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
      '<details class="ma-so"><summary>調べたページ(' + src.length + ')</summary><ul>' + src.map(function (u) { return '<li><a href="' + esc(u) + '" rel="noopener nofollow" target="_blank">' + esc(u.replace(/^https?:\/\//, '').slice(0, 70)) + '</a></li>'; }).join('') + '</ul></details>' +
      '<div class="ma-df">' + shops(m) + (m.url ? '<a class="ma-b" href="' + esc(m.url) + '" rel="noopener" target="_blank">メーカー・販売元のページ</a>' : '') + '<button type="button" class="ma-b" data-c="' + m.id + '">比較に入れる</button></div></div>';
    if (dlg.showModal) dlg.showModal(); dlg.scrollTop = 0;
  }
  dlg.addEventListener('click', function (e) { if (e.target === dlg || e.target.closest('.ma-x')) dlg.close(); });

  /* ---------- 操作 ---------- */
  function copy(b, u) { var t = b.textContent, f = function (s) { b.textContent = s; setTimeout(function () { b.textContent = t; }, 1600); }; if (navigator.clipboard) navigator.clipboard.writeText(u).then(function () { f('コピーしました'); }, function () { prompt('このリンクをコピーしてください', u); }); else prompt('このリンクをコピーしてください', u); }
  function go(id) { var e = $(id); e.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
  $('maForm').addEventListener('change', function (e) {
    var t = e.target, k = t.dataset && t.dataset.k; if (t.id === 'fY') S.y = t.value; else if (t.id === 'fJ') S.jp = t.value; else if (!k) return;
    else if (t.type === 'checkbox') { var a = S[k] ? S[k].split('.') : []; a = a.filter(function (x) { return x && x !== t.value; }); if (t.checked) a.push(t.value); S[k] = a.join('.'); }
    else { S[k] = t.value; if (k === 'p') { S.vc = OPT.vc[S.p][0][0]; S.sub = ''; } }
    var n = t.name, v = t.value; run(); var f = n && document.querySelector('#maForm input[name="' + n + '"][value="' + v + '"]'); if (f) f.focus({ preventScroll: true });
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return; var d = b.dataset;
    if (d.d) detail(d.d); else if (d.m && b.closest('#maTabs')) { S.m = d.m; S.way = ''; board(); } else if (d.w && b.closest('#maWay')) { S.way = d.w; board(); } else if (d.jp) { S.jp = d.jp; run(); go('picks'); } else if (d.w3) { S.m = d.w3; S.way = ''; board(); go('diag'); }
    else if (d.c) { if (dlg.open) dlg.close(); C3.fixed = true; var i = C3.indexOf(d.c); if (i < 0) { i = C3.indexOf(''); if (i < 0) i = 2; C3[i] = d.c; } cmp(); go('compareTop'); }
    else if (b.closest('#lC')) { var x = L.c.indexOf(d.v); if (x >= 0) L.c.splice(x, 1); else L.c.push(d.v); LISTN = 0; list(); }
    else if (b.id === 'lMore') { LISTN = 999; list(); } else if (b.id === 'maShare') { var q = new URLSearchParams(); ['p', 'sub', 'vc', 'hs', 'w', 'y', 'jp', 'also', 'm'].forEach(function (k) { if (S[k] && !(k === 'y' && S.y === 'any') && !(k === 'jp' && S.jp === 'jp')) q.set(k, S[k]); }); copy(b, location.origin + location.pathname + '?' + q + '#diag'); }
    else if (b.id === 'cmpShare') copy(b, location.origin + location.pathname + '?cmp=' + C3.filter(Boolean).join('.') + '#compareTop');
  });
  ['m0', 'm1', 'm2'].forEach(function (id, i) { $(id).addEventListener('change', function () { C3.fixed = true; C3[i] = this.value; cmp(); }); });
  $('cOnly').addEventListener('change', cmp); $('tS').addEventListener('change', function (e) { TI = +e.target.value; trouble(); document.querySelector('#tS input[value="' + TI + '"]').focus({ preventScroll: true }); });
  [['lQ', 'q', 'input'], ['lK', 'k', 'change'], ['lP', 'p', 'change'], ['lB', 'b', 'change'], ['lS', 's', 'change']].forEach(function (x) { $(x[0]).addEventListener(x[2], function () { L[x[1]] = x[1] === 'q' ? this.value.trim() : this.value; LISTN = 0; list(); }); });
  $('lKey').innerHTML = [3, 2, 1, 0, null].map(function (v) { return '<li>' + jack(v) + LV[v === null ? 'n' : v] + '</li>'; }).join('');

  selects(); var hadCmp = load(); run(true); if (hadCmp) cmp(); free(); trouble(); list();
  window.MixApp = { state: S, run: run, evalAll: evalAll, verdict: verdict };
})();
