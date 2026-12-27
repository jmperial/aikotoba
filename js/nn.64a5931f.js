/* nn.js — 本物のトランスフォーマーを動かす部分（外部ライブラリなし）。
   材料の言葉は1つずつ別々に K/V を計算しておき、文のトークンがそれを見に行く（アテンション）。だから材料が増えても速い。 */
(function (root) {
  'use strict';
  function b64(s) { const a = atob(s), u = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) u[i] = a.charCodeAt(i); return u; }
  class LM {
    constructor(w) {
      const { c, h, b } = w, u = b64(b), t = {}; let o = 0; this.c = c;
      for (const [k, [r, n]] of h) { // int8 を実数に戻す
        const s = new Float32Array(u.buffer.slice(o, o + r * 4)); o += r * 4; const q = new Int8Array(u.buffer, o, r * n); o += r * n; const f = new Float32Array(r * n);
        for (let i = 0; i < r; i++) for (let j = 0; j < n; j++) f[i * n + j] = q[i * n + j] * s[i]; t[k] = f;
      }
      // 行列は「出力ごとに1行」に並べ替えておくと内積が速い
      const T = (a, r, n) => { const f = new Float32Array(r * n); for (let i = 0; i < r; i++) for (let j = 0; j < n; j++) f[j * r + i] = a[i * n + j]; return f; }, d = c.d, m = d * c.F;
      this.t = t; this.l = []; this.tl = new Map(); this.h = new Float32Array(d);
      for (let i = 0; i < c.L; i++) this.l.push({ H: c.Hs[i], g1: t[i + 'g1'], g2: t[i + 'g2'], q: T(t[i + 'q'], d, d), k: T(t[i + 'k'], d, d), v: T(t[i + 'v'], d, d), o: T(t[i + 'o'], d, d), w1: T(t[i + 'w1'], d, m), b1: t[i + 'b1'], w2: t[i + 'w2'] });
    }
    norm(x, g) { const d = g.length, h = this.h; let s = 0; for (let i = 0; i < d; i++) s += x[i] * x[i]; s = 1 / Math.sqrt(s / d + 1e-6); for (let i = 0; i < d; i++) h[i] = x[i] * g[i] * s; return h; }
    mul(M, x, n) { const d = x.length, y = new Float32Array(n); for (let i = 0, o = 0; i < n; i++, o += d) { let s = 0; for (let j = 0; j < d; j += 4) s += M[o + j] * x[j] + M[o + j + 1] * x[j + 1] + M[o + j + 2] * x[j + 2] + M[o + j + 3] * x[j + 3]; y[i] = s; } return y; }
    ffn(L, x) { const d = this.c.d, h = this.norm(x, L.g2), m = d * this.c.F, W = L.w2, M = L.w1; for (let i = 0, o = 0; i < m; i++, o += d) { let s = L.b1[i]; for (let j = 0; j < d; j += 4) s += M[o + j] * h[j] + M[o + j + 1] * h[j + 1] + M[o + j + 2] * h[j + 2] + M[o + j + 3] * h[j + 3]; if (s > 0) for (let j = 0; j < d; j++) x[j] += s * W[o + j]; } }
    kv(L, x) { const h = this.norm(x, L.g1), d = x.length; return { k: this.mul(L.k, h, d), v: this.mul(L.v, h, d) }; }
    // ks: [{k,v}] を見て x を更新。戻り: ヘッドごとの重み（合計1）
    att(L, x, ks) {
      const d = this.c.d, H = L.H, dh = d / H, q = this.mul(L.q, this.norm(x, L.g1), d), n = ks.length, y = new Float32Array(d), A = new Float32Array(n * H), sc = 1 / Math.sqrt(dh);
      for (let a = 0; a < H; a++) {
        const o = a * dh; let mx = -1e9, z = 0; for (let i = 0; i < n; i++) { const k = ks[i].k; let s = 0; for (let j = 0; j < dh; j++) s += q[o + j] * k[o + j]; s *= sc; A[a * n + i] = s; if (s > mx) mx = s; }
        for (let i = 0; i < n; i++) z += (A[a * n + i] = Math.exp(A[a * n + i] - mx)); for (let i = 0; i < n; i++) { const p = A[a * n + i] /= z, v = ks[i].v; if (p > 1e-5) for (let j = 0; j < dh; j++) y[o + j] += p * v[o + j]; }
      }
      const r = this.mul(L.o, y, d); for (let j = 0; j < d; j++) x[j] += r[j]; return A;
    }
    tile(w) { // 材料の言葉1つぶんの K/V（自分だけを見る）
      let t = this.tl.get(w); if (t) return t; const { d, L } = this.c, E = this.t.E, S = this.t.S, x = new Float32Array(d); for (let j = 0; j < d; j++) x[j] = E[w * d + j] + S[j]; t = [];
      for (let i = 0; i < L; i++) { const l = this.l[i], own = this.kv(l, x), r = this.mul(l.o, own.v, d); for (let j = 0; j < d; j++) x[j] += r[j]; this.ffn(l, x); t.push(own); } this.tl.set(w, t); return t;
    }
    open(words) { const t = words.map(w => this.tile(w)), tk = []; for (let i = 0; i < this.c.L; i++) tk.push(t.map(a => a[i])); return { tk, kv: this.l.map(() => []), n: words.length }; }
    // 文を1トークン進めて、次のトークンの点数（logits）を返す
    step(st, w, lim) {
      const { d, L } = this.c, E = this.t.E, P = this.t.P, pos = st.kv[0].length, x = new Float32Array(d); for (let j = 0; j < d; j++) x[j] = E[w * d + j] + P[pos * d + j]; st.at = [];
      for (let i = 0; i < L; i++) { const l = this.l[i]; st.kv[i].push(this.kv(l, x)); st.at.push(this.att(l, x, st.tk[i].concat(st.kv[i]))); this.ffn(l, x); }
      const V = lim || this.c.V, h = this.norm(x, this.t.g), b = this.t.b, y = new Float32Array(V); for (let i = 0, o = 0; i < V; i++, o += d) { let s = b[i]; for (let j = 0; j < d; j += 4) s += E[o + j] * h[j] + E[o + j + 1] * h[j + 1] + E[o + j + 2] * h[j + 2] + E[o + j + 3] * h[j + 3]; y[i] = s; } return y;
    }
    static soft(y, T, ok) { let mx = -1e9, z = 0; const n = y.length, p = new Float32Array(n); for (let i = 0; i < n; i++) if (!ok || ok(i)) mx = Math.max(mx, y[i]); for (let i = 0; i < n; i++) if (!ok || ok(i)) z += (p[i] = Math.exp((y[i] - mx) / T)); for (let i = 0; i < n; i++) p[i] /= z; return p; }
  }
  root.LM = LM; if (typeof module !== 'undefined') module.exports = LM;
})(typeof self !== 'undefined' ? self : globalThis);
