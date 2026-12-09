/*
 * 振り向き(cm/360)計算
 * yaw = マウス1カウント・感度1あたりの回転角(度)。Fortnite は「%」表記の数値1あたり 0.005555 度。
 *   cm/360 = 360 ÷ (DPI × 感度 × yaw) × 2.54
 *   換算   : 目標感度 = 360 × 2.54 ÷ (DPI × cm/360 × yaw)
 */
(function (root) {
  'use strict';

  var GAMES = [
    { id: 'valorant', name: 'VALORANT',              yaw: 0.07,          dec: 3 },
    { id: 'cs2',      name: 'CS2 / CS:GO',           yaw: 0.022,         dec: 3 },
    { id: 'apex',     name: 'Apex Legends',          yaw: 0.022,         dec: 3 },
    { id: 'ow2',      name: 'Overwatch 2',           yaw: 0.0066,        dec: 2 },
    { id: 'cod',      name: 'Call of Duty (MW/WZ/BO6)', yaw: 0.0066,     dec: 2 },
    { id: 'fortnite', name: 'Fortnite (%の数値)',    yaw: 0.005555,      dec: 1 },
    { id: 'r6',       name: 'Rainbow Six Siege',     yaw: 0.00572957795, dec: 0 },
    { id: 'marvel',   name: 'Marvel Rivals',         yaw: 0.022,         dec: 3 }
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

  /* 全ゲーム分の換算結果。丸めたあとの実際の cm/360 とズレも返す */
  function convertAll(cm, dpi) {
    return GAMES.map(function (g) {
      var exact = sensForCm(g, dpi, cm);
      var rounded = roundSens(g, exact);
      var real = cm360(g, dpi, rounded);
      return { game: g, exact: exact, sens: rounded, realCm: real, diffPct: (real - cm) / cm * 100 };
    });
  }

  var api = { GAMES: GAMES, byId: byId, cm360: cm360, sensForCm: sensForCm, roundSens: roundSens, convertAll: convertAll };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AimCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
