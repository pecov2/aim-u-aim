/*
 * ミックスアンプ比較: 配線の計算と図
 * 機種ごとのつなぎ方(plat.*.ways / call)から、「いまの条件で何がつながり、何が使えるか」を出し、配線図(SVG)にする。
 * ways[].k: U=USB1本 UO=USB+光 O=光だけ H=HDMIを通す HU=HDMI+USB A=テレビのHDMI ARC C=コントローラーの3.5mm D=本体のイヤホン端子 L=ライン入力 X=コントローラーに直付け OC=光+コントローラー
 * 使えるかどうかは 1=使える 0=使えない null=公式に書かれていない の3つで持つ。null を 1 に読みかえないこと。
 */
(function () {
  'use strict';
  var P = { ps5: 'PS5', ps4: 'PS4', xbox: 'Xbox', switch: 'Switch', switch2: 'Switch 2', pc: 'PC' };
  var FULL = { ps5: 'PS5', ps4: 'PS4', xbox: 'Xbox', switch: 'Nintendo Switch', switch2: 'Nintendo Switch 2', pc: 'PC(Windows)' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function tri(v) { return v === true || v === 1 ? 1 : v === false || v === 0 ? 0 : null; }
  function platName(c) { return c.p === 'xbox' ? (c.sub === 'one' ? 'Xbox One' : 'Xbox Series X|S') : c.p === 'ps4' ? (c.sub === 'slim' ? 'PS4(薄型)' : 'PS4 / PS4 Pro') : FULL[c.p]; }
  function hasOpt(c) { return (c.p === 'ps4' && c.sub !== 'slim') || (c.p === 'xbox' && c.sub === 'one') || c.p === 'pc'; }
  function short(m) { return m.short || m.name.replace(/\(.*?\)/g, '').trim(); }
  // 4極のヘッドセットを1本で差せるか。true / false / null(極数の記載なし)
  function four(m) { var t = (m.hp_out || []).join() + (m.mic_in || []).join(); return /4極/.test((m.hp_out || []).join()) ? true : /3極/.test(t) || /マイク専用/.test(t) || (m.mic_in || []).length && (m.mic_in || []).every(function (x) { return /XLR/.test(x); }) ? false : null; }

  /* 条件 c で使えるつなぎ方を、使えるものの一覧つきで返す */
  function ways(m, c) {
    var pl = m.plat[c.p]; if (!pl || !pl.ways) return [];
    var call = c.vc === 'ph' || c.vc === 'pc' ? ((m.call || {})[c.vc] || {})[c.p] : null;
    return pl.ways.filter(function (w) { return !w.sub || !c.sub || w.sub === c.sub; }).map(function (w) {
      var o = /O/.test(w.k), ad = o && !hasOpt(c), r = { m: m, w: w, k: w.k, ad: ad, snd: 1, eq: tri(pl.eq), sur: tri(pl.sur), extra: [] };
      // 光・HDMI・ARC・ライン入力だけでは、声をゲーム機へ返す道がない
      if (/^(O|H|A|L)$/.test(w.k)) { r.vc = w.k === 'H' || w.k === 'A' ? tri(pl.vc) : 0; r.mic = 0; r.bal = 0; }
      else { r.vc = tri(pl.vc); r.mic = tri(pl.mic); r.bal = w.bal === false ? 0 : tri(pl.bal); }
      if (pl.ways.length > 1 && w.k === 'U' && w.bal === false && pl.sur && /ドルビー|Dolby|DTS/.test(m.sur_ja || '')) r.sur = null;
      if (c.vc === 'ph' || c.vc === 'pc') {
        if (c.p === 'pc') { if (c.vc === 'ph') return null; }
        else {
          if (!call) return null;
          r.call = call; r.vc = 1; r.mic = call[0] === 'line' ? 0 : 1; r.balBy = call[1]; r.bal = call[1] === 'hw' || call[1] === 'app' ? 1 : call[1] === 'src' ? 0 : null;
        }
      }
      if (ad) r.extra.push(m.id.indexOf('astro-') === 0 && c.p === 'ps5' ? 'ASTRO HDMIアダプター(PS5用)' : 'HDMI→光デジタルの変換器(映像の4K/120HzやVRRに対応しているかも見る)');
      if (o) r.extra.push('光デジタルケーブル(付属していなければ)');
      if (c.hs === 'trrs' && four(m) === false && (m.hp_out || []).length) r.extra.push('4極→マイクとヘッドホンに分ける変換ケーブル');
      return r;
    }).filter(Boolean);
  }

  /* ---------- 配線(ケーブルの一覧) ---------- */
  // carry: g=ゲーム音 v=相手の声 m=自分の声 p=映像。末尾 ? は「公式に書かれていない」
  function cables(r, c) {
    var out = [], v = [], own = c.vc === 'own', con = P[c.p], k = r.k;
    function add(a, b, plug, carry, txt) { out.push({ a: a, b: b, plug: plug, carry: carry.filter(Boolean), txt: txt }); }
    if (own) { if (r.vc !== 0) v.push(r.vc === null ? 'v?' : 'v'); if (r.mic !== 0) v.push(r.mic === null ? 'm?' : 'm'); }
    var amp = short(r.m);
    if (c.p === 'pc') {
      var two = r.m.kind !== 'dac' && r.bal !== 0;
      add('con', 'amp', 'USB', ['g', c.vc !== 'none' ? 'v' : '', c.vc !== 'none' ? 'm' : ''], 'PCと' + amp + 'をUSBでつなぎます。' + (two && c.vc !== 'none' ? 'PCからは、ゲーム用と声用の2つの機器に見えます。' : ''));
    } else {
      if (k === 'U' || k === 'UO' || k === 'HU') {
        var usbC = k === 'U' ? ['g'].concat(v) : (v.length ? v : ['v?', 'm?']);
        add('con', 'amp', 'USB', usbC, con + (/^switch/.test(c.p) ? '(TVモードならドック)' : '') + 'のUSB端子と' + amp + 'をつなぎます。' + (k === 'U' ? '音はこの1本で届きます。' : 'こちらは声とマイクの通り道です。'));
      }
      if (/O/.test(k)) {
        if (r.ad) {
          add('con', 'ad', 'HDMI', ['p', 'g'], con + 'のHDMI出力を、変換器の入力につなぎます。' + con + 'には光デジタル端子がないためです。');
          add('ad', 'tv', 'HDMI', ['p'], '変換器のHDMI出力を、テレビやモニターへ。映像はここを通ります。');
          add('ad', 'amp', '光デジタル', ['g'], '変換器の光出力と、' + amp + 'の光入力をつなぎます。ゲーム音だけが通ります。');
        } else {
          add('con', 'tv', 'HDMI', ['p'], con + 'とテレビは、いつもどおりHDMIで。');
          add('con', 'amp', '光デジタル', ['g'], con + '背面の光デジタル出力と、' + amp + 'の光入力をつなぎます。ゲーム音だけが通ります。');
        }
        if (k === 'OC') add('con', 'amp', '3.5mm', v.length ? v : ['v', 'm'], 'コントローラーの3.5mm端子と' + amp + 'をつなぎます。声とマイクの通り道です。');
      }
      if (k === 'H' || k === 'HU') {
        add('con', 'amp', 'HDMI', ['p', 'g'], con + (/^switch/.test(c.p) ? 'のドック' : '') + 'のHDMI出力を、' + amp + 'のHDMI入力へ。');
        add('amp', 'tv', 'HDMI', ['p'], amp + 'のHDMI出力を、テレビやモニターへ。映像は通り抜けます。');
      }
      if (k === 'A') {
        add('con', 'tv', 'HDMI', ['p', 'g'], con + 'とテレビは、いつもどおりHDMIで。');
        add('tv', 'amp', 'HDMI(ARC)', ['g'], 'テレビの「ARC」と書かれたHDMI端子と、' + amp + 'のHDMI端子をつなぎます。');
      }
      if (k === 'C') add('con', 'amp', '3.5mm', ['g'].concat(v), 'コントローラーの3.5mm端子と' + amp + 'をつなぎます。');
      if (k === 'D') add('con', 'amp', '3.5mm', ['g'].concat(v), '本体のイヤホン端子と' + amp + 'をつなぎます。');
      if (k === 'L') add('con', 'amp', '3.5mm', ['g'], 'モニターやコントローラーの3.5mm端子から、' + amp + 'のライン入力へ。');
      if (k === 'X') add('con', 'amp', '直付け', ['g'].concat(v), 'コントローラーの端子に、' + amp + 'をそのまま差します。');
    }
    if (r.call) {
      var ty = r.call[0], who = c.vc === 'ph' ? 'スマホ' : 'PC';
      add('call', 'amp', { aux: '3.5mm 4極', usb: 'USB', bt: 'Bluetooth', line: '3.5mm' }[ty], ty === 'line' ? ['v'] : ['v', 'm'],
        { aux: who + 'のイヤホン端子と' + amp + 'を、4極の3.5mmケーブルで。' + (c.vc === 'ph' ? '端子のないスマホは変換アダプターを使います。' : ''), usb: who + 'と' + amp + 'をUSBで。' + (c.vc === 'pc' ? 'Discordの出力と入力を、この機器にします。' : ''),
          bt: who + 'と' + amp + 'をBluetoothでペアリング。通話アプリの音の行き先に、この機器を選びます。', line: who + 'の音を、ライン入力へ。聞くだけで、自分の声は送れません。' }[ty]);
    }
    var h = ['g']; if (c.vc !== 'none') { h.push(r.vc === null ? 'v?' : r.vc ? 'v' : ''); if (c.hs !== 'hp') h.push(r.mic === null ? 'm?' : r.mic ? 'm' : ''); }
    if (!(r.m.hp_out || []).length) return out;
    var single = four(r.m) !== false || c.hs === 'hp';
    add('amp', 'hs', single ? '3.5mm' : '3.5mm×2', h, single ? 'ヘッドセットを' + amp + 'に差します。ゲーム機やコントローラーには差しません。' : 'ヘッドセットを変換ケーブルで2本に分け、マイクとヘッドホンの端子に差します。');
    return out;
  }

  /* ---------- 本体側の設定 ---------- */
  function settings(r, c) {
    var o = [], k = r.k, n = short(r.m), talk = c.vc !== 'none';
    if (c.p === 'ps5') {
      if (k === 'U' || k === 'UO' || k === 'HU') { o.push('設定 → サウンド → 音声出力 → 出力機器 で「USBヘッドセット(' + n + ')」を選ぶ'); if (c.vc === 'own') o.push('設定 → サウンド → マイク → 入力機器 も同じ機器にする'); }
      if (k === 'U') o.push('「ヘッドホンへの出力」は、ゲーム音も含めた「すべて」のほうにする');
      if (k === 'UO' || k === 'HU') o.push('「ヘッドホンへの出力」は、チャットの音声だけにする(ゲーム音は' + (k === 'UO' ? '光' : 'HDMI') + 'から来るので、二重にしない)');
      if (k === 'UO') o.push('音声出力の「HDMI機器の種類」をAVアンプにする。「音声フォーマット(優先)」は機種の案内に合わせる');
      if (k === 'C') o.push('コントローラーの3.5mm端子に差すと、出力は自動で切り替わる');
      if (c.vc === 'own' && r.bal !== 1) o.push('声の割合は、PSボタン → コントロールセンター → ボイスチャットのカード → オーディオバランス で変える(通話中だけ出る)');
    }
    if (c.p === 'ps4') {
      if (k === 'U' || k === 'UO') o.push('設定 → 周辺機器 → オーディオ機器 で、入力機器と出力機器を' + n + 'にする');
      if (k === 'U' || k === 'C') o.push('同じ画面の「ヘッドホンへの出力」を「すべての音声」にする(初期設定のままだと声しか聞こえないことがある)');
      if (k === 'UO') o.push('同じ画面の「ヘッドホンへの出力」を「チャット音声」にする');
      if (/O/.test(k)) o.push('設定 → サウンドとスクリーン → 音声出力設定 → 主に使用する出力端子 を「' + (r.ad ? 'HDMI出力」のままにする' : '光デジタル出力」にする') + '。音声フォーマットは機種の案内に合わせる(Dolbyのサラウンドを使う機種は Bitstream (Dolby))');
    }
    if (c.p === 'xbox') {
      if (/O/.test(k)) o.push(r.m.id === 'avermedia-ax310' ? '音声出力の設定で、光デジタル(Optical audio)をステレオ(リニアPCM)にする' : '音声出力の設定で、光デジタル(Optical audio)を Bitstream の Dolby Digital にする');
      if (k === 'C' || k === 'X' || k === 'OC') o.push('Xboxボタン → 音声 のチャットミキサーは、真ん中に置く' + (k === 'OC' ? '(この機種ではチャットだけにする)' : ''));
      if (k === 'U') o.push('先にPCで' + n + 'のファームウェアを更新しておく');
    }
    if (c.p === 'switch' || c.p === 'switch2') {
      if (k === 'U') o.push('TVモードならドックのUSB端子に、ハブを使わず直接つなぐ。音量を変えたとき、画面に「USB」と出れば認識している');
      if (k === 'U' && c.p === 'switch2') o.push('音が出ないときは、機器側を48kHz(ゲーム機向けのモード)にする');
      if (c.vc === 'own' && c.p === 'switch2') o.push('ゲームチャットの声は、Cボタンのメニューで人ごとに音量を変えられる');
      if (c.vc === 'own' && c.p === 'switch') o.push('マイクが使えるかは、ゲームしだい。始める前に、そのゲームのボイスチャットの案内を見る');
    }
    if (c.p === 'pc') {
      if (r.m.kind === 'mixamp' && r.bal !== 0 || r.m.kind === 'stream') { o.push('Windowsの設定 → システム → サウンド → サウンドの詳細設定 の「再生」で、ゲーム側を「既定のデバイス」、声の側を「既定の通信デバイス」にする'); if (talk) o.push('Discordの 音声・ビデオ で、出力デバイスを声の側に、入力デバイスをこの機器にする。同じ側に入れると、つまみを回しても割合が変わらない'); }
      else o.push('Windowsの設定 → システム → サウンド で、出力' + (talk ? 'と入力' : '') + 'を' + n + 'にする');
      if (talk) o.push('通話が始まるとゲーム音が小さくなるなら、サウンドの「通信」タブを「何もしない」にする');
    }
    if (c.vc === 'ph' && r.call) o.push('スマホの通話アプリをつないだあと、' + (r.balBy === 'hw' ? '本体のつまみで割合を決める' : r.balBy === 'src' ? 'スマホ側の音量で声の大きさを決める' : '声とゲーム音の大きさを決める'));
    return o;
  }

  /* ---------- 図 ---------- */
  var COL = { g: '#FF6A33', v: '#62B0FF', m: '#5BD6A2', p: '#8C8F99' }, NM = { g: 'ゲーム音', v: '相手の声', m: '自分の声', p: '映像' };
  function box(x, y, w, h, t, s, ico, cls) {
    return '<g class="nd ' + (cls || '') + '" transform="translate(' + x + ' ' + y + ')"><rect width="' + w + '" height="' + h + '" rx="10"/>' + (ico ? '<g class="ic" transform="translate(' + 12 + ' ' + (h / 2 - 13) + ')">' + ico + '</g>' : '') +
      '<text x="' + (ico ? 48 : 12) + '" y="' + (s ? h / 2 - 3 : h / 2 + 5) + '" class="t">' + esc(t) + '</text>' + (s ? '<text x="' + (ico ? 48 : 12) + '" y="' + (h / 2 + 14) + '" class="s">' + esc(s) + '</text>' : '') + '</g>';
  }
  var IC = {
    con: '<rect x="1" y="6" width="24" height="14" rx="4"/><path d="M7 13h4M9 11v4"/><circle cx="18" cy="13" r="1.6"/>',
    pc: '<rect x="2" y="3" width="22" height="15" rx="2"/><path d="M8 23h10M13 18v5"/>', tv: '<rect x="1" y="4" width="24" height="15" rx="2"/><path d="M8 23h10"/>',
    ph: '<rect x="6" y="1" width="14" height="24" rx="3"/><path d="M11 21h4"/>', hs: '<path d="M4 15v-3a9 9 0 0 1 18 0v3"/><rect x="1.5" y="13" width="6" height="9" rx="2.5"/><rect x="18.5" y="13" width="6" height="9" rx="2.5"/><path d="M4.5 22c1 3 4 3 7 3"/>',
    ad: '<rect x="1" y="7" width="24" height="12" rx="2"/><path d="M6 13h9M12 10l3 3-3 3"/>'
  };
  function clip(s, n) { var w = 0, o = ''; for (var i = 0; i < s.length; i++) { w += s.charCodeAt(i) > 255 ? 2 : 1.15; if (w > n) return o + '…'; o += s[i]; } return o; }
  // 線: 太い外装の中に、通る音の数だけ色の線を入れる
  function cable(d, c, i, mid, up) {
    var n = c.carry.length || 1, W = 5 + n * 5, s = '<path class="jk" d="' + d.d + '" stroke-width="' + W + '"' + (c.plug === 'Bluetooth' ? ' stroke-dasharray="2 9"' : '') + '/>';
    c.carry.forEach(function (x, j) {
      var k = x[0], q = x[1] === '?', off = (j - (n - 1) / 2) * 4.6, rev = (k === 'm') !== (up || false);
      s += '<g transform="translate(' + (off * d.nx).toFixed(1) + ' ' + (off * d.ny).toFixed(1) + ')"><path class="ln' + (q ? ' q' : '') + (rev ? ' rev' : '') + '" d="' + d.d + '" stroke="' + COL[k] + '"/></g>';
    });
    return s;
  }
  function pill(x, y, i, t) { var w = 26; for (var k = 0; k < t.length; k++) w += t.charCodeAt(k) > 255 ? 12.5 : 7.4; return '<g class="pl" transform="translate(' + (x - w / 2).toFixed(1) + ' ' + (y - 11) + ')"><rect width="' + w.toFixed(1) + '" height="22" rx="11"/><circle cx="11" cy="11" r="8.5"/><text x="11" y="15" text-anchor="middle" class="n">' + i + '</text><text x="23" y="15.5" class="p">' + esc(t) + '</text></g>'; }
  function draw(r, c) {
    var cs = cables(r, c), H = 500, W = 460, A = { x: 60, y: 286, w: 340, h: 92 }, s = '', p = '', name = clip(short(r.m), 27);
    var hasTv = cs.some(function (x) { return x.a === 'tv' || x.b === 'tv'; }), hasCall = !!r.call, tops = [];
    var ctrl = /^(C|X|OC)$/.test(r.k);
    cs.forEach(function (x, i) { x.i = i + 1; });
    // 上から機器に入る線の位置を割り当てる
    var top = cs.filter(function (x) { return x.b === 'amp' && x.a !== 'call'; }), xs = { con: [], ad: 230, tv: 0 };
    var conTop = top.filter(function (x) { return x.a === 'con'; });
    conTop.forEach(function (x, i) { x.x1 = conTop.length > 1 ? [72, 138][i] : (hasTv || r.ad ? 92 : 110); });
    cs.forEach(function (x) {
      var d, mx, my;
      if (x.a === 'con' && x.b === 'amp') { var ex = conTop.length > 1 ? (x.x1 < 100 ? 96 : 168) : 120; if (r.k === 'H' || r.k === 'HU') ex = x.plug === 'USB' ? 100 : 190; d = 'M' + x.x1 + ' 84C' + x.x1 + ' 170 ' + ex + ' 200 ' + ex + ' 286'; mx = (x.x1 + ex) / 2; my = conTop.length > 1 ? (x.x1 < 100 ? 226 : 150) : 200; if (r.ad) my = 232; p += cable({ d: d, nx: 1, ny: 0 }, x); }
      else if (x.a === 'con' && x.b === 'tv') { d = 'M196 50H282'; mx = 239; my = 50; p += cable({ d: d, nx: 0, ny: 1 }, x); }
      else if (x.a === 'con' && x.b === 'ad') { d = 'M150 84C150 116 214 112 214 146'; mx = 176; my = 112; p += cable({ d: d, nx: 1, ny: 0 }, x); }
      else if (x.a === 'ad' && x.b === 'tv') { d = 'M322 172H362V84'; mx = 372; my = 132; p += cable({ d: d, nx: 1, ny: 1 }, x); }
      else if (x.a === 'ad' && x.b === 'amp') { d = 'M240 198V286'; mx = 246; my = 246; p += cable({ d: d, nx: 1, ny: 0 }, x); }
      else if (x.a === 'amp' && x.b === 'tv') { d = 'M350 286V84'; mx = 350; my = 190; p += cable({ d: d, nx: 1, ny: 0 }, x); }
      else if (x.a === 'tv' && x.b === 'amp') { d = 'M340 84V286'; mx = 340; my = 190; p += cable({ d: d, nx: 1, ny: 0 }, x); }
      else if (x.a === 'call') { d = 'M110 378V436'; mx = 110; my = 407; p += cable({ d: d, nx: 1, ny: 0 }, x, 0, 0, true); }
      else if (x.b === 'hs') { d = 'M346 378V436'; mx = 346; my = 407; p += cable({ d: d, nx: 1, ny: 0 }, x); }
      if (d) tops.push(pill(mx, my, x.i, x.plug));
    });
    if (c.p === 'pc' && r.bal === 1 && c.vc !== 'none') s += '<g class="tip" transform="translate(232 22)"><text class="h">Windowsからは2つの機器に見える</text><text y="24"><tspan fill="' + COL.g + '">●</tspan> ゲーム側 = 既定のデバイス</text><text y="46"><tspan fill="' + COL.v + '">●</tspan> 声の側 = 既定の通信デバイス</text></g>';
    if (!hasTv && c.p !== 'pc') s += box(282, 16, 162, 68, 'テレビ', 'いつもどおり', IC.tv, 'dim') + '<path class="jk dimw" d="M196 50H282" stroke-width="7"/>';
    s += p + box(16, 16, 180, 68, c.p === 'xbox' ? (c.sub === 'one' ? 'Xbox One' : 'Xbox Series') : P[c.p], ctrl ? 'コントローラー' : r.k === 'D' ? '本体のイヤホン端子' : /^switch/.test(c.p) && r.k !== 'D' ? 'ドック(TVモード)' : c.p === 'pc' ? 'ゲームとDiscord' : '本体', c.p === 'pc' ? IC.pc : IC.con);
    if (hasTv) s += box(282, 16, 162, 68, 'テレビ', 'モニターでも同じ', IC.tv);
    if (r.ad) s += box(158, 146, 164, 52, '変換器', 'HDMI→光', IC.ad, 'ad');
    if (hasCall) s += box(16, 436, 188, 54, c.vc === 'ph' ? 'スマホ' : 'PC', 'Discordなどの通話', c.vc === 'ph' ? IC.ph : IC.pc);
    if ((r.m.hp_out || []).length) s += box(256, 436, 188, 54, c.hs === 'hp' ? 'ヘッドホン' : 'ヘッドセット', c.hs === 'hp' ? 'マイクなし' : '3.5mm', IC.hs);
    var has = r.bal === 1 && c.vc !== 'none', ang = -30;
    s += '<g class="amp" transform="translate(' + A.x + ' ' + A.y + ')"><rect width="' + A.w + '" height="' + A.h + '" rx="16"/><g transform="translate(54 46)" class="kn' + (has ? ' on' : '') + '"><circle r="30"/>' + [-120, -80, -40, 0, 40, 80, 120].map(function (a) { return '<path d="M0 -36v-5" transform="rotate(' + a + ')"/>'; }).join('') + '<circle r="21" class="in"/><path class="pt" d="M0 -9V-19" transform="rotate(' + ang + ')"/></g>' +
      '<text x="104" y="32" class="b">' + esc(r.m.brand) + '</text><text x="104" y="53" class="nm">' + esc(name) + '</text><text x="104" y="73" class="b">' + (c.vc === 'none' ? '' : has ? (r.balBy === 'app' ? 'アプリで割合を変える' : '手元で ゲーム音 ↔ 声') : r.balBy === 'src' ? '声の大きさは通話側で変える' : r.bal === null ? '割合の調整は記載なし' : '割合のつまみは働かない') + '</text></g>';
    s += tops.join('');
    return { svg: '<svg viewBox="0 0 ' + W + ' ' + H + '" class="ma-wire" role="img" aria-label="' + esc(platName(c) + 'と' + short(r.m) + 'の配線図。' + cs.map(function (x) { return x.i + '番、' + x.plug; }).join('、')) + '">' + s + '</svg>', cables: cs };
  }
  window.MixWire = { P: P, FULL: FULL, COL: COL, NM: NM, IC: IC, ways: ways, draw: draw, cables: cables, settings: settings, platName: platName, hasOpt: hasOpt, short: short, four: four, esc: esc, tri: tri };
})();
