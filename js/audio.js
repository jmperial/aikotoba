/* audio.js — 効果音とBGM。音源ファイルなし、全部その場で合成する。
   表紙のBGMは王道進行（F-G-Em-Am-F-G-C-C）。部屋のBGMは、考えごとのじゃまをしない静かな短調。 */
(function (root) {
  'use strict';
  let ac = null, out, sfx, mus, noise, on = true, mode = 'off', step = 0, next = 0, timer = 0;
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const PENTA = [0, 2, 4, 7, 9], MUS = .38;

  function init() {
    if (!ac) {
      const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return false;
      ac = new AC({ latencyHint: 'interactive' });
      const c = ac.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 5; c.attack.value = .003; c.release.value = .16;
      out = ac.createGain(); out.gain.value = on ? .9 : 0; sfx = ac.createGain(); sfx.gain.value = .95; mus = ac.createGain(); mus.gain.value = MUS;
      const up = ac.createGain(), lim = ac.createDynamicsCompressor(); up.gain.value = 1.25; lim.threshold.value = -5; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .001; lim.release.value = .08;
      const cut = ac.createGain(); cut.gain.value = .82; // スマホのスピーカーで割れないように余白を残す
      sfx.connect(out); mus.connect(out); out.connect(c); c.connect(up); up.connect(lim); lim.connect(cut); cut.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state !== 'running') ac.resume();
    return true;
  }
  function tone(f, t, d, v, o) {
    o = o || {}; const s = ac.createOscillator(), g = ac.createGain(); s.type = o.type || 'triangle';
    s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + d * (o.bend || 1));
    if (o.det) s.detune.value = o.det;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + (o.a || .004)); g.gain.exponentialRampToValueAtTime(0.0008, t + d);
    let n = s; if (o.lp) { const l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = o.lp; l.Q.value = o.q || 1; s.connect(l); n = l; }
    n.connect(g); g.connect(o.bus || sfx); s.start(t); s.stop(t + d + .03);
  }
  function hiss(t, d, v, o) {
    o = o || {}; const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(); s.buffer = noise; s.loop = true;
    f.type = o.type || 'lowpass'; f.frequency.setValueAtTime(o.f || 2000, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + d); f.Q.value = o.q || .8;
    g.gain.setValueAtTime(v, t); if (o.up) { g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(v, t + d * .9); } g.gain.exponentialRampToValueAtTime(.0008, t + d);
    s.connect(f); f.connect(g); g.connect(o.bus || sfx); s.start(t, Math.random() * .8); s.stop(t + d + .02);
  }
  const now = () => ac.currentTime + .004;
  const go = f => (...a) => { if (ac && on && ac.state === 'running') f(now(), ...a); };

  const FX = {
    link: go((t, n) => { const m = 72 + 12 * Math.floor(n / 5) + PENTA[n % 5]; tone(hz(Math.min(m, 100)), t, .09, .28, { type: 'square', lp: 3200 }); tone(hz(Math.min(m, 100) + 12), t + .02, .07, .12); }),
    back: go(t => tone(420, t, .07, .16, { to: 300, type: 'square', lp: 1600 })),
    boom: go((t, tier) => { tone(210, t, .5, .8, { to: 32, type: 'sine' }); hiss(t, .42 + tier * .16, .5, { f: 5200, to: 120 }); [0, 4, 7, 12].forEach((a, i) => tone(hz(60 + a), t + i * .02, .3, .14, { type: 'sawtooth', lp: 2600 })); }),
    chain: go((t, c) => { const b = 67 + Math.min(12, c * 2); [0, 4, 7].forEach((a, i) => tone(hz(b + a), t + i * .028, .16, .16, { type: 'square', lp: 4200 })); }),
    card: go((t, r) => { const n = [2, 3, 5, 8][r]; for (let i = 0; i < n; i++) tone(hz(76 + PENTA[i % 5] + 12 * Math.floor(i / 5)), t + i * .05, .24, .16, { type: r > 1 ? 'sawtooth' : 'triangle', lp: 6000 }); if (r > 1) hiss(t, .5, .14, { type: 'highpass', f: 6000 }); }),
    finale: go(t => { tone(90, t, .55, .4, { to: 900, type: 'sawtooth', lp: 3000 }); hiss(t, .55, .4, { type: 'bandpass', f: 300, to: 8000, up: 1 }); }),
    record: go(t => { [72, 72, 72, 76, 79, 76, 79, 84].forEach((m, i) => { const d = [0, .1, .2, .3, .45, .6, .7, .8][i]; tone(hz(m), t + d, .26, .24, { type: 'square', lp: 5000 }); tone(hz(m - 5), t + d, .26, .12, { type: 'sawtooth', lp: 3000 }); }); }),
    tap: go(t => tone(880, t, .05, .2, { type: 'square', lp: 3000 })),
    like: go(t => { tone(hz(88), t, .12, .2); tone(hz(93), t + .06, .16, .2); }),
    snap: go((t, k) => { const m = 64 + Math.min(16, k); tone(hz(m), t, .07, .24, { type: 'square', lp: 2600 }); tone(hz(m + 7), t + .03, .08, .18, { type: 'square', lp: 3000 }); }), // カードが枠に入った
    teach: go((t, k) => { tone(240, t, .16, .30, { to: 1300 + 9 * k, type: 'sawtooth', lp: 4200 }); [0, 4, 7, 12].forEach((a, i) => tone(hz(67 + a), t + .10 + i * .03, .24, .20, { type: 'sawtooth', lp: 3800 })); tone(150, t + .10, .24, .7, { to: 40, type: 'sine' }); hiss(t + .10, .16, .24, { f: 3200, to: 300 }); }), // 教えた
    stamp: go(t => { tone(170, t, .22, .85, { to: 46, type: 'sine' }); hiss(t, .09, .42, { f: 1500, to: 200 }); }), // 扉がしまる
    voice: go((t, i) => { const m = [64, 67, 69, 72, 71, 67, 74, 69][i % 8]; tone(hz(m), t, .055, .20, { type: 'square', lp: 1500, q: 4 }); }), // 文を書く声
    think: go((t, r) => { const b = 72 + r * 2; [0, 7, 3, 10, 5].forEach((a, i) => tone(hz(b + a), t + i * .085, .06, .13, { type: 'square', lp: 1700 })); }), // 読んで考えている
    say: go((t, n) => { const k = Math.min(6, n); for (let i = 0; i < k; i++) tone(hz([67, 71, 69, 74, 72, 76][i]), t + i * .042, .055, .24, { type: 'square', lp: 1700, q: 4 }); tone(hz(79), t + k * .042, .16, .22); tone(150, t, .12, .4, { to: 60, type: 'sine' }); }), // 答えを言う
    bonk: go(t => { tone(240, t, .1, .34, { to: 150, type: 'square', lp: 900 }); }),
    crack: go(t => { hiss(t, .05, .32, { type: 'highpass', f: 3600 }); tone(1900, t, .05, .16, { to: 900, type: 'square', lp: 5200 }); tone(1300, t + .055, .05, .13, { to: 640, type: 'square', lp: 4200 }); }), // ★にヒビ
    shatter: go(t => { hiss(t, .24, .34, { type: 'highpass', f: 3000 }); [96, 91, 99, 88, 94].forEach((m, i) => tone(hz(m), t + i * .032, .17, .13, { to: hz(m - 7) })); }) // ★が割れた
  };

  // ───────── BGM ─────────
  const ROOT = [41, 43, 40, 45, 41, 43, 36, 36];
  const CH = [[65, 69, 72, 76], [67, 71, 74, 79], [64, 67, 71, 76], [69, 72, 76, 79], [65, 69, 72, 77], [67, 71, 74, 79], [64, 67, 72, 76], [67, 72, 76, 79]];
  const ARP = [0, 1, 2, 3, 2, 1, 2, 3, 0, 2, 1, 3, 2, 3, 1, 2];
  const R2 = [45, 45, 41, 41, 38, 38, 40, 40], C2 = [[57, 60, 64, 71], [57, 60, 64, 69], [53, 57, 60, 67], [53, 57, 60, 64], [50, 53, 57, 64], [50, 53, 57, 60], [52, 56, 59, 62], [52, 56, 59, 64]], P2 = [0, -1, 2, -1, 1, -1, 3, -1, -1, 2, -1, 0, 3, -1, 1, -1];
  function hush(t, s) { // 部屋: ゆっくりしたつまびき
    const bar = (s >> 4) & 7, k = s & 15, b = 60 / bpm() / 4, c = P2[k]; if (k === 0 || k === 10) tone(hz(R2[bar]), t, b * (k ? 5 : 9), .62, { type: 'triangle', bus: mus }); if (c >= 0) { tone(hz(C2[bar][c] + 12), t, b * 5, .30, { type: 'triangle', bus: mus }); tone(hz(C2[bar][c] + 24), t, b * 2, .06, { type: 'sine', bus: mus }); } if (k === 8) hiss(t, .05, .10, { type: 'highpass', f: 6000, bus: mus }); if (k === 4 || k === 12) hiss(t, .03, .05, { type: 'highpass', f: 8000, bus: mus });
  }
  function title(t, s) { // 表紙
    const bar = (s >> 4) & 7, k = s & 15, b = 60 / bpm() / 4; if (k % 8 === 0) tone(hz(ROOT[bar] + 12), t, b * 7, .62, { type: 'triangle', bus: mus }); if (k % 2 === 0) tone(hz(CH[bar][ARP[k]] + 12), t, b * 1.5, .30, { type: 'square', lp: 2200, bus: mus });
  }
  const bpm = () => mode === 'room' ? 92 : 118;
  function tick() {
    if (!ac || mode === 'off' || ac.state !== 'running') return;
    if (next < ac.currentTime - .2) next = ac.currentTime + .05;
    while (next < ac.currentTime + .22) { if (on) (mode === 'room' ? hush : title)(next, step); step = (step + 1) & 127; next += 60 / bpm() / 4; }
  }
  root.SOUND = Object.assign(FX, {
    init,
    set(v) { on = v; if (out) out.gain.setTargetAtTime(v ? .9 : 0, ac.currentTime, .02); },
    music(m) { if (m === mode) return; mode = m; if (!timer) timer = setInterval(tick, 60); step = 0; if (ac) next = ac.currentTime + .06; },
    duck(v) { if (mus) mus.gain.setTargetAtTime(v ? MUS * .4 : MUS, ac.currentTime, .08); },
    sleep() { if (ac && ac.state === 'running') ac.suspend(); }, wake() { if (ac && ac.state !== 'running') ac.resume(); }
  });
  Object.defineProperty(root.SOUND, 'ready', { get: () => !!ac });
})(window);
