/*
 * 振り向き(cm/360)計算
 * yaw = マウス1カウント・感度1あたりの回転角(度)。Fortnite は「%」表記の数値1あたり 0.005555 度。
 *   cm/360 = 360 ÷ (DPI × 感度 × yaw) × 2.54
 *   換算   : 目標感度 = 360 × 2.54 ÷ (DPI × cm/360 × yaw)
 * yaw は、エンジンの初期値(Source の m_yaw など)か、複数の換算サイトで値が一致したものだけを入れる(2026-12 確認)。
 * 値が割れている・FOV で変わる・直線でないゲーム(PUBG、Battlefield、Rust、Halo Infinite など)は入れない。
 * 2026-12-19: Marvel Rivals を 0.022 → 0.0175 に修正(VALORANT の 4 倍の数字になる)。
 * 2026-12-27: Aimlabs(0.05)と KovaaK's(CS:GO スケール 0.022)を追加。
 */
(function (root) {
  'use strict';

  /* dec = ゲームで入力できる小数の桁数。grp = 'main'(よく使う)/'more' */
  var GAMES = [
    { id: 'valorant', name: 'VALORANT',              short: 'VALORANT',  yaw: 0.07,          dec: 3, grp: 'main', src: '換算サイト3つ以上で一致' },
    { id: 'cs2',      name: 'CS2 / CS:GO',           short: 'CS2',       yaw: 0.022,         dec: 3, grp: 'main', src: 'Source の初期値 m_yaw 0.022' },
    { id: 'apex',     name: 'Apex Legends',          short: 'Apex',      yaw: 0.022,         dec: 3, grp: 'main', src: 'Source 系の初期値 0.022' },
    { id: 'ow2',      name: 'Overwatch 2',           short: 'OW2',       yaw: 0.0066,        dec: 2, grp: 'main', src: '換算サイト3つ以上で一致' },
    { id: 'marvel',   name: 'Marvel Rivals',         short: 'Marvel Rivals', yaw: 0.0175,    dec: 2, grp: 'main', src: '換算サイト4つで一致(1つは 0.022)' },
    { id: 'fortnite', name: 'Fortnite (%の数値)',    short: 'Fortnite',  yaw: 0.005555,      dec: 1, grp: 'main', src: '換算サイト3つ以上で一致', hint: '%の数値。例: 6.5' },
    { id: 'cod',      name: 'Call of Duty (BO6・BO7・MW3・WZ)', short: 'CoD', yaw: 0.0066,    dec: 2, grp: 'main', src: '換算サイト3つ以上で一致' },
    { id: 'r6',       name: 'Rainbow Six Siege',     short: 'R6S',       yaw: 0.00572957795, dec: 0, grp: 'main', src: '換算サイト3つ以上で一致(倍率 0.02)', hint: '整数' },
    { id: 'deadlock', name: 'Deadlock',              short: 'Deadlock',  yaw: 0.044,         dec: 2, grp: 'more', src: '換算サイト3つで一致(2つは 0.022)' },
    { id: 'finals',   name: 'THE FINALS',            short: 'THE FINALS', yaw: 0.001,        dec: 1, grp: 'more', src: '換算サイト3つで一致(古い記事1つは別の値)' },
    { id: 'arc',      name: 'ARC Raiders',           short: 'ARC Raiders', yaw: 0.001361,    dec: 2, grp: 'more', src: '換算サイト2つで一致' },
    { id: 'destiny2', name: 'Destiny 2',             short: 'Destiny 2', yaw: 0.0066,        dec: 0, grp: 'more', src: '換算サイト4つで一致', hint: '整数' },
    { id: 'tarkov',   name: 'Escape from Tarkov',    short: 'Tarkov',    yaw: 0.125,         dec: 2, grp: 'more', src: '換算サイト3つで一致' },
    { id: 'tf2',      name: 'Team Fortress 2',       short: 'TF2',       yaw: 0.022,         dec: 3, grp: 'more', src: 'Source の初期値 m_yaw 0.022' },
    { id: 'quake',    name: 'Quake Champions',       short: 'Quake',     yaw: 0.022,         dec: 3, grp: 'more', src: 'Quake 系の初期値 m_yaw 0.022' },
    /* エイム練習ソフトは感度スケールを選べる。ここに入れたのはその練習ソフト自身のスケール */
    { id: 'aimlabs',  name: 'Aimlabs (Aimlabsスケール)', short: 'Aimlabs', yaw: 0.05,          dec: 3, grp: 'trainer', src: '換算サイト2つで一致', hint: '感度スケールが「Aimlabs」のとき' },
    { id: 'kovaaks',  name: "KovaaK's (CS:GOスケール)", short: "KovaaK's", yaw: 0.022,       dec: 3, grp: 'trainer', src: '換算サイト2つで一致', hint: '感度スケールが「CS:GO」のとき' }
  ];

  function byId(id) {
    for (var i = 0; i < GAMES.length; i++) if (GAMES[i].id === id) return GAMES[i];
    return null;
  }

  function cm360(game, dpi, sens) {
    return 360 / (dpi * sens * game.yaw) * 2.54;
  }

  function sensForCm(game, dpi, cm) {
    return 360 * 2.54 / (dpi * cm * game.yaw);
  }

  /* ゲームで入力できる桁に丸める(0 になる場合は最小単位) */
  function roundSens(game, s) {
    var step = Math.pow(10, -game.dec);
    var r = Math.round(s / step) * step;
    if (r < step) r = step;
    return +r.toFixed(game.dec);
  }

  /* 1ゲーム分の換算。丸めたあとの実際の cm/360 とズレも返す */
  function convert(g, cm, dpi) {
    var exact = sensForCm(g, dpi, cm);
    var rounded = roundSens(g, exact);
    var real = cm360(g, dpi, rounded);
    return { game: g, exact: exact, sens: rounded, realCm: real, diffPct: (real - cm) / cm * 100 };
  }

  function convertAll(cm, dpi) {
    return GAMES.map(function (g) { return convert(g, cm, dpi); });
  }

  var api = { GAMES: GAMES, byId: byId, cm360: cm360, sensForCm: sensForCm, roundSens: roundSens, convert: convert, convertAll: convertAll };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AimCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
