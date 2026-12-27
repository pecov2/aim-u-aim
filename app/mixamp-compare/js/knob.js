/* つまみの見本: 足音・銃声と話し声をブラウザで合成し、割合のつまみで混ぜる。録音や製品の音は使っていない */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); }, dial = $('kDial'); if (!dial) return;
  var v = 0, ctx = null, gG, gV, eq, on = false, timer = 0, next = 0, step = 0, aG, aV, raf = 0, eqOn = false;
  function gains(x) { var t = x / 100; return { g: t <= 0 ? 1 : Math.cos(t * Math.PI / 2), v: t >= 0 ? 1 : Math.cos(t * Math.PI / 2) }; }
  function paint() {
    var s = '', a = v * 1.35;
    for (var i = -100; i <= 100; i += 10) { var r = i * 1.35, act = v >= 0 ? i >= 0 && i <= v : i <= 0 && i >= v; s += '<path d="M0 -84v' + (i % 50 ? -7 : -12) + '" transform="rotate(' + r + ')" class="tk' + (act ? (v >= 0 ? ' v' : ' g') : '') + '"/>'; }
    $('kSvg').innerHTML = s + '<circle r="72" class="o"/><circle r="56" class="i"/><path d="M0 -34V-52" class="pt" transform="rotate(' + a + ')"/>';
    var g = gains(v), lab = v === 0 ? '同じ大きさ' : (v < 0 ? 'ゲーム音を優先' : '声を優先');
    $('kVal').textContent = lab; dial.setAttribute('aria-valuenow', v); dial.setAttribute('aria-valuetext', lab + ' ' + Math.abs(v));
    if (!on) { $('kG').style.width = (g.g * 72) + '%'; $('kV').style.width = (g.v * 72) + '%'; }
    $('kTxt').textContent = (v <= -90 ? '声がほとんど消えました。味方の報告も聞こえなくなります。' : v < -15 ? '声だけが小さくなりました。足音の大きさは変わっていません。' : v <= 15 ? 'どちらも元の大きさです。ここから、聞きたいほうへ回します。' : v < 90 ? 'ゲーム音だけが小さくなりました。作戦を話す場面向きです。' : 'ゲーム音がほとんど消えました。') + (eqOn ? ' 低音を下げたので、銃声の「ドン」が減り、足音が埋もれにくくなっています。これはEQの働きです。' : '');
    if (ctx) { var t = ctx.currentTime; gG.gain.setTargetAtTime(g.g, t, .03); gV.gain.setTargetAtTime(g.v, t, .03); eq.gain.setTargetAtTime(eqOn ? -16 : 0, t, .04); }
  }
  function set(x) { v = Math.max(-100, Math.min(100, Math.round(x))); paint(); }

  /* ---------- 音を作る ---------- */
  function build(c, out) {
    var o = {}, len = c.sampleRate * 2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0); for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; o.noise = b;
    o.master = c.createGain(); o.master.gain.value = .5; var cp = c.createDynamicsCompressor(); cp.threshold.value = -14; o.master.connect(cp); cp.connect(out);
    o.eq = c.createBiquadFilter(); o.eq.type = 'lowshelf'; o.eq.frequency.value = 260; o.eq.gain.value = 0;
    o.gG = c.createGain(); o.gV = c.createGain(); o.gG.connect(o.eq); o.eq.connect(o.master); o.gV.connect(o.master);
    var w = c.createBufferSource(); w.buffer = b; w.loop = true; var wf = c.createBiquadFilter(); wf.type = 'lowpass'; wf.frequency.value = 420; var wg = c.createGain(); wg.gain.value = .05; w.connect(wf); wf.connect(wg); wg.connect(o.gG); w.start(); o.wind = w; return o;
  }
  function burst(c, o, t, type, f, q, dur, amp, pan) { var s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : null; s.buffer = o.noise; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.setValueAtTime(0.01, t); g.gain.exponentialRampToValueAtTime(amp, t + .006); g.gain.exponentialRampToValueAtTime(0.01, t + dur); s.connect(fl); fl.connect(g); if (p) { p.pan.value = pan || 0; g.connect(p); p.connect(o.gG); } else g.connect(o.gG); s.start(t, Math.random()); s.stop(t + dur + .05); }
  function foot(c, o, t, i) { var a = .5 + .5 * Math.sin(i / 6), pan = Math.sin(i / 9) * .8; burst(c, o, t, 'lowpass', 190, 1, .11, 2.8 * a + .9, pan); burst(c, o, t + .012, 'bandpass', 2300, .9, .07, 1.5 * a + .5, pan); burst(c, o, t + .07, 'bandpass', 3600, 1.2, .05, .7 * a + .25, pan); }
  function shot(c, o, t, pan) { burst(c, o, t, 'lowpass', 120, .7, .5, 6, pan); burst(c, o, t, 'bandpass', 1300, .5, .12, 1.3, pan); }
  var VOW = [[720, 1240], [320, 2250], [340, 1300], [480, 1900], [500, 880]];
  function talk(c, o, t, n) { // 母音のかたまりをつないだ、言葉にならない話し声
    var os = c.createOscillator(), mix = c.createGain(), bp = c.createBiquadFilter(), f0 = 118 + Math.random() * 14; os.type = 'sawtooth'; mix.gain.value = 0; bp.type = 'highpass'; bp.frequency.value = 260;
    var fs = [0, 1].map(function (k) { var f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = k ? 11 : 8; os.connect(f); var g = c.createGain(); g.gain.value = k ? 1.2 : 1.7; f.connect(g); g.connect(mix); return f; }); mix.connect(bp); bp.connect(o.gV);
    for (var i = 0; i < n; i++) { var s = t + i * .155, vw = VOW[Math.floor(Math.random() * 5)]; fs[0].frequency.setTargetAtTime(vw[0], s, .018); fs[1].frequency.setTargetAtTime(vw[1], s, .018); os.frequency.setTargetAtTime(f0 * (1.14 - .24 * i / n + Math.random() * .06), s, .03); mix.gain.setTargetAtTime(.62, s + .012, .014); mix.gain.setTargetAtTime(.1, s + .1, .02); }
    mix.gain.setTargetAtTime(0, t + n * .155, .03); os.start(t); os.stop(t + n * .155 + .3);
  }
  function plan(c, o, i, t) { foot(c, o, t, i); if (i % 13 === 7) { shot(c, o, t + .1, .5); shot(c, o, t + .23, .5); } if (i % 6 === 1) talk(c, o, t + .05, 6 + Math.floor(Math.random() * 5)); }
  function tick() { while (next < ctx.currentTime + .4) { plan(ctx, ctx._o, step++, next); next += .36; } }
  function meter() { if (!on) return; [[aG, 'kG', 2.1], [aV, 'kV', 2.3]].forEach(function (m) { var a = new Float32Array(m[0].fftSize), s = 0; m[0].getFloatTimeDomainData(a); for (var i = 0; i < a.length; i++) s += a[i] * a[i]; var e = $(m[1]), x = Math.min(100, Math.sqrt(s / a.length) * 100 * m[2]), p = parseFloat(e.style.width) || 0; e.style.width = (x > p ? x : p * .9 + x * .1).toFixed(1) + '%'; }); raf = requestAnimationFrame(meter); }
  function play(y) {
    var A = window.AudioContext || window.webkitAudioContext; if (!A) { $('kTxt').textContent = 'このブラウザでは音を出せません。'; return; }
    on = y; $('kPlay').setAttribute('aria-pressed', y); $('kPlay').querySelector('span').textContent = y ? '止める' : '音を出す';
    if (y) { ctx = new A(); var o = ctx._o = build(ctx, ctx.destination); gG = o.gG; gV = o.gV; eq = o.eq; aG = ctx.createAnalyser(); aV = ctx.createAnalyser(); aG.fftSize = aV.fftSize = 1024; eq.connect(aG); gV.connect(aV); next = ctx.currentTime + .1; step = 0; paint(); timer = setInterval(tick, 120); tick(); meter(); }
    else { clearInterval(timer); cancelAnimationFrame(raf); ctx.close(); ctx = null; paint(); }
  }

  /* ---------- 操作 ---------- */
  var drag = null; function angle(e) { var r = dial.getBoundingClientRect(); return Math.atan2(e.clientX - r.left - r.width / 2, -(e.clientY - r.top - r.height / 2)) * 180 / Math.PI; }
  dial.addEventListener('pointerdown', function (e) { drag = { a: angle(e), v: v, m: 0 }; dial.setPointerCapture(e.pointerId); });
  dial.addEventListener('pointermove', function (e) { if (!drag) return; var d = angle(e) - drag.a; if (d > 180) d -= 360; if (d < -180) d += 360; drag.a += d; drag.v = Math.max(-100, Math.min(100, drag.v + d / 1.35)); drag.m += Math.abs(d); set(Math.abs(drag.v) < 5 ? 0 : drag.v); });
  dial.addEventListener('pointerup', function (e) { if (drag && drag.m < 2) set(angle(e) / 1.35); drag = null; }); dial.addEventListener('pointercancel', function () { drag = null; });
  dial.addEventListener('keydown', function (e) { var k = { ArrowLeft: -10, ArrowDown: -10, ArrowRight: 10, ArrowUp: 10, PageDown: -50, PageUp: 50 }[e.key]; if (k) set(v + k); else if (e.key === 'Home') set(-100); else if (e.key === 'End') set(100); else return; e.preventDefault(); });
  dial.addEventListener('dblclick', function () { set(0); });
  $('kPlay').addEventListener('click', function () { play(!on); }); $('kEq').addEventListener('change', function (e) { eqOn = e.target.value === '1'; paint(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden && on) play(false); });
  paint(); window.MixKnob = { build: build, plan: plan, gains: gains };
})();
