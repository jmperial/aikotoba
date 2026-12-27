/* fx.js — 気持ちよさ担当。しぶき・星・輪・擬音・カットイン・ゆれ。
   光の点滅に弱い人のため、画面全体のフラッシュは1秒に2回まで・薄めに制限している。 */
(function (root) {
  'use strict';
  const A = ART, { INK, PAPER, YEL, HOT, TAU } = A, rnd = (a, b) => a + Math.random() * (b - a);
  const ease = k => 1 - Math.pow(1 - k, 3), back = k => { const c = 2.2; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
  const FX = {
    p: [], ring: [], word: [], cut: [], shake: 0, flash: 0, flashAt: -9, calm: false, t: 0, dpr: 2, W: 400, H: 700,
    clear() { for (const k of ['p', 'ring', 'word', 'cut']) this[k].length = 0; this.shake = this.flash = 0; },
    splash(x, y, r, col, n) { // しぶき
      if (this.p.length > 260) n = Math.min(n, 4); if (this.calm) n = Math.ceil(n / 3); const v0 = 120 + r * 3.2;
      for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(.35, 1) * v0; this.p.push({ k: 0, x: x + Math.cos(a) * r * .7, y: y + Math.sin(a) * r * .7, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 130, r: rnd(2.6, 5 + r * .085), c: col[i % col.length], t: 0, l: rnd(.38, .85) }); }
      for (let i = 0; i < Math.min(9, 3 + r / 14); i++) { const a = rnd(0, TAU); this.p.push({ k: 3, x: x + Math.cos(a) * r * .8, y: y + Math.sin(a) * r * .8, vx: Math.cos(a) * v0 * 1.1, vy: Math.sin(a) * v0 * 1.1 - 160, r: rnd(.16, .3) * r + 3, c: col[0], t: 0, l: rnd(.4, .8), a: rnd(0, TAU), va: rnd(-14, 14) }); }
    },
    stars(x, y, n, col) { if (this.calm) n >>= 2; for (let i = 0; i < n; i++) { const a = rnd(0, TAU), v = rnd(180, 640); this.p.push({ k: 2, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, r: rnd(5, 13), c: col || (i % 2 ? YEL : PAPER), t: 0, l: rnd(.5, 1.1), a: rnd(0, TAU), va: rnd(-9, 9) }); } },
    circle(x, y, r, w, col, d) { if (this.ring.length < 26) this.ring.push({ x, y, r, w, col, t: 0, d: d || .38 }); },
    say(s, x, y, px, o) { // 擬音
      o = o || {}; const spr = A.sprite(s, Math.round(px / 4) * 4, o.f || 'r', o.fill || YEL, o.stroke || INK, o.out || PAPER, this.dpr), m = Math.min(1, (this.W - 16) / spr.w), w = spr.w * m, h = spr.h * m;
      x = Math.max(w / 2 + 6, Math.min(this.W - w / 2 - 6, x)); y = Math.max(h / 2, Math.min(this.H - h / 2, y)); if (this.word.length > 5) this.word.shift(); this.word.push({ spr, x, y, k: m, rot: o.rot == null ? rnd(-.16, .16) : o.rot, t: 0, l: o.l || .8, vy: o.vy || -16 });
    },
    cutin(big, small, o) { o = o || {}; this.cut.push({ big, small, bg: o.bg || INK, col: o.col || HOT, fill: o.fill || PAPER, t: -(this.cut.length ? this.cut.reduce((s, c) => s + Math.max(0, c.d - Math.max(0, c.t)), 0) * .72 : 0), d: o.d || 1.15, y: o.y }); },
    kick(v) { this.shake = Math.max(this.shake, Math.min(this.calm ? 2 : 17, v)); },
    white(v) { if (this.t - this.flashAt < .5) return; this.flashAt = this.t; this.flash = this.calm ? .08 : Math.min(.42, v); },
    step(dt) {
      this.t += dt; this.shake *= Math.pow(.0009, dt); if (this.shake < .2) this.shake = 0; this.flash = Math.max(0, this.flash - dt * 1.9);
      for (const q of this.p) { q.t += dt; q.vy += (q.k ? 1250 : 820) * dt; q.x += q.vx * dt; q.y += q.vy * dt; if (q.va) q.a += q.va * dt; } this.p = this.p.filter(q => q.t < q.l && q.y < this.H + 30);
      for (const k of ['ring', 'word', 'cut']) for (const q of this[k]) q.t += dt; this.ring = this.ring.filter(q => q.t < q.d); this.word = this.word.filter(q => q.t < q.l); this.cut = this.cut.filter(q => q.t < q.d);
    },
    drawRings(x) { for (const q of this.ring) { const k = ease(q.t / q.d); x.globalAlpha = 1 - q.t / q.d; x.lineWidth = q.w * (1 - k) + 1; x.strokeStyle = q.col; x.beginPath(); x.arc(q.x, q.y, q.r * (.45 + .55 * k), 0, TAU); x.stroke(); } x.globalAlpha = 1; },
    drawTop(x) {
      x.fillStyle = INK; x.beginPath(); for (const q of this.p) if (!q.k) { const r = q.r * (1 - q.t / q.l) + 1.7; x.moveTo(q.x + r, q.y); x.arc(q.x, q.y, r, 0, TAU); } x.fill(); for (const q of this.p) if (!q.k) { const r = q.r * (1 - q.t / q.l); if (r < .4) continue; x.fillStyle = q.c; x.beginPath(); x.arc(q.x, q.y, r, 0, TAU); x.fill(); }
      x.lineJoin = 'round'; for (const q of this.p) { if (!q.k) continue; const r = q.r * (1 - q.t / q.l * .6); x.save(); x.translate(q.x, q.y); x.rotate(q.a); x.fillStyle = q.c; x.strokeStyle = INK; x.lineWidth = 2.2; x.beginPath(); if (q.k === 2) for (let i = 0; i < 8; i++) { const a = i * TAU / 8, u = i % 2 ? r * .38 : r; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * u, Math.sin(a) * u); } else { x.moveTo(-r, 0); x.quadraticCurveTo(0, -r * 1.1, r, -r * .15); x.quadraticCurveTo(r * .2, r * .1, -r, 0); } x.closePath(); x.stroke(); x.fill(); x.restore(); }
      for (const q of this.word) { const a = Math.min(1, q.t / .13), k = q.k * (q.t < .13 ? .3 + .7 * back(a) : 1) * (q.t > q.l - .16 ? 1 + (q.t - q.l + .16) * 1.4 : 1); x.save(); x.globalAlpha = Math.max(0, Math.min(1, (q.l - q.t) / .16)); x.translate(q.x, q.y + q.vy * q.t); x.rotate(q.rot); x.scale(k, k); x.drawImage(q.spr, -q.spr.w / 2, -q.spr.h / 2, q.spr.w, q.spr.h); x.restore(); }
      for (const q of this.cut) if (q.t >= 0) this.drawCut(x, q); if (this.flash > 0) { x.globalAlpha = this.flash; x.fillStyle = PAPER; x.fillRect(0, 0, this.W, this.H); x.globalAlpha = 1; }
    },
    drawCut(x, q) { // 帯カットイン
      const W = this.W, y = q.y == null ? this.cutY : q.y, h = Math.min(130, W * .29, this.H * .22), inn = ease(Math.min(1, q.t / .16)), ex = Math.max(0, (q.t - q.d + .16) / .16), L = W * 1.3; x.save(); x.translate(W / 2, y); x.rotate(-.06);
      x.fillStyle = q.col; x.fillRect(-L / 2 + (1 - inn) * L - ex * L, -h / 2 - 9, L, h + 18); x.fillStyle = q.bg; x.fillRect(-L / 2 - (1 - inn) * L + ex * L, -h / 2, L, h); x.save(); x.beginPath(); x.rect(-L / 2, -h / 2, L, h); x.clip(); x.fillStyle = q.col; x.globalAlpha = .9 * inn * (1 - ex); for (let i = 0; i < 14; i++) { const yy = -h / 2 + (i * 37 % 100) / 100 * h, xx = ((i * 211 + this.t * -1500) % (L + 200) + L + 200) % (L + 200) - L / 2 - 100; x.fillRect(xx, yy, 60 + i * 9 % 80, 2.5); } x.restore();
      const b = A.sprite(q.big, Math.round(Math.min(70, h * .54, W / (q.big.length * .92 + 1.2))), 'd', q.fill, INK, q.col, this.dpr), sl = (1 - inn) * W * .8 - ex * W * .9 - (q.t - q.d / 2) * 16, k = Math.min(1, (W - 20) / b.w); x.drawImage(b, -b.w * k / 2 + sl, -b.h * k / 2 + (q.small ? h * .14 : 0), b.w * k, b.h * k);
      if (q.small) { const s = A.sprite(q.small, Math.round(Math.min(23, h * .20)), 'd', YEL, INK, null, this.dpr), m = Math.min(1, (W - 30) / s.w); x.drawImage(s, -s.w * m / 2 - sl * .6, -h / 2 - s.h * m * .10, s.w * m, s.h * m); } x.restore();
    }
  };
  root.FX = FX;
})(window);
