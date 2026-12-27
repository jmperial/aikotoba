/* brain.js — 小さな本物のトランスフォーマー（model.js の重み）を、謎解きから使いやすくする。
   ask(言葉…, 授業) … 言葉を読ませて、「次に言う言葉」の確率を高い順に返す。いちばん上が、AIの言う言葉
   learn(授業, a, b) … 「aの次は b」を本当に追加学習させる（最後の層の重みに、交差エントロピーの勾配を何回か当てる）
   draft(言葉…) … 言葉を材料に、文を1つずつ書く */
(function (root) {
  'use strict';
  // CLASH: 同じ文に 入れない 組み合わせ（こわい・失礼・まねすると あぶない もの）
  const CLASH = [['赤ちゃん 友だち じいちゃん ばあちゃん 先生 校長 学校 病院 駅 銀行 コンビニ 神社 遊園地 バス 電車 新幹線 飛行機 医者 ネコ イヌ', '爆弾 血 注射 剣 薬 墓 火'], ['赤ちゃん 先生 校長 学校 友だち', '恋 結婚 ラブレター'], ['神社', 'うんこ おなら トイレ'], ['ヒヨコ ニワトリ 赤ちゃん', 'からあげ はちみつ'], ['イヌ ネコ', 'チョコ 玉ねぎ ぶどう'], ['農家 料理人 探偵 姫 じいちゃん ばあちゃん', 'ブタ'], ['注射', '薬']].map(a => a.map(b => b.split(' ')));
  const STOP = /[。!?！？…]$/, EAT = /食|飲み|ゆで|いただ|あたため|うめ|かけて|まぜる|おかわり|だいて/, SEA = 'サメ クジラ イルカ 人魚 海賊 先生 校長'.split(' '); // SEA: 話題の分け方では 海・学校に入っている 生きもの
  const DOING = '釣り 実験 計算 居眠り 占い 仲直り 結婚 恋 キャンプ マラソン 水泳 スキー テニス サッカー バスケ 野球 ボウリング ボクシング ダンス カラオケ くしゃみ おなら ゲーム パズル 宿題 電話 スケボー'.split(' '); // 「○○をする」と言える言葉
  const LIMP = /^(〇の〇に〇|(〇、)+〇|〇より〇|〇に〇)。$|ではふつうらしい。$|^(でも|だから|それより|なお|ちなみに|それから|しかも|こうして|そうして|以上|結局|さいごは|そしたら|そこへ|そして|それを見て|そのころ|いっぽう|さらに|ところで|しょうがないから|つまり|なのに|よって|ここで|なぜなら|くわしくは|ただし|これは|答えは|つづきは|よくある|犯人|原因は)/; // 1文だけ 見せると、言葉を ならべただけや、話の とちゅうに 見える型
  const TIME = '夜 誕生日 クリスマス ハロウィン 正月 ひな祭り 七夕 夏休み 卒業 結婚 仲直り'.split(' '), MAN = '先生 校長 姫 王子 人魚'.split(' '), DEAL = /あげたら|買いました|買った|ぬすんだ|ひろった|売って|売り切れ|すりかえ|かくして|なくした|もってにげた|かりに|しまった|うえたら|ふると|つる。/; // TIME: 時を 表す言葉 / DEAL: 人を 物のように あつかう 言い回し
  const LR = 2.4, GAP = 1.6, MAX = 90; // 追加学習: 1回に直す大きさ / 2位をどれだけ引きはなしたら「おぼえた」か / 勾配の回数の上限
  const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }, un = (s, T) => { const a = atob(s), u = new Uint8Array(a.length); for (let i = 0; i < u.length; i++) u[i] = a.charCodeAt(i); return T ? new T(u.buffer) : u; };
  class Brain {
    constructor(w, words) {
      this.m = new LM(w); this.N = this.m.c.N; this.words = words; this.G = w.G; this.rules = w.R; this.memo = new Map(); this.asks = new Map(); this.size = w.h.reduce((n, [, [a, b]]) => n + a * b, 0); this.mean = w.H ? un(w.H, Float32Array) : null; // mean: どの言葉にも共通の成分。引いておくと、授業が関係ない言葉にひびきにくい
      this.tops = w.T ? [[]].concat(w.T.split(',').map(s => s.split(' ').map(t => parseInt(t, 36)))) : null; this.NEXT = this.N + 1; this.STORY = this.N + 2; this.END = this.N + 3;
    }
    state(ctx) { // 同じ書き出しは計算し直さない
      const key = ctx.join(); let s = this.memo.get(key); if (s) { this.memo.delete(key); this.memo.set(key, s); return s; } const m = this.m; let st; if (!ctx.length) st = m.open([]); else { const p = this.state(ctx.slice(0, -1)).st; st = { tk: p.tk, kv: p.kv.map(a => a.slice()) }; }
      const y = m.step(st, ctx.length ? ctx[ctx.length - 1] : this.NEXT, this.N + 1); s = { st, y, at: st.at, h: m.h.slice() }; this.memo.set(key, s); if (this.memo.size > 700) this.memo.delete(this.memo.keys().next().value); return s;
    }
    deep(ctx) { const h = this.state(ctx).h; return this.mean ? h.map((v, i) => v - this.mean[i]) : h; }
    logits(ctx, L) { const y = this.state(ctx).y.slice(); if (L && L.length) { const v = this.deep(ctx); for (const l of L) { const c = dot(v, l.v) / l.n; for (let j = 0; j < y.length; j++) y[j] += c * l.G[j]; } } return y; }
    static order(ws) { return [...new Set(ws)].sort((a, b) => a - b); } // 答えが順番で変わらないように、いつも同じ並びで読ませる
    ask(ws, L) { // 戻り: { list:[[言葉, 確率]…] 上位12, w:1位, p, at:{言葉:見ている強さ}, rank(言葉) }
      const ctx = Brain.order(ws), key = ctx.join() + (L && L.length ? '|' + L.map(l => l.a + '>' + l.b).join() : ''); let r = this.asks.get(key); if (r) return r; const y = this.logits(ctx, L), N = this.N; let m = -1e9, z = 0; for (let i = 1; i <= N; i++) if (!ctx.includes(i) && y[i] > m) m = y[i]; const pr = new Float64Array(N + 1), id = []; for (let i = 1; i <= N; i++) if (!ctx.includes(i)) { z += pr[i] = Math.exp(y[i] - m); id.push(i); } for (const i of id) pr[i] /= z; id.sort((a, b) => pr[b] - pr[a]);
      const st = this.state(ctx), at = {}, H = st.at.length; let s = 0; ctx.forEach((w, i) => { at[w] = 0; st.at.forEach((A, l) => { const h = this.m.c.Hs[l], n = A.length / h; for (let k = 0; k < h; k++) at[w] += A[k * n + i + 1] / h / H; }); s += at[w]; }); for (const w of ctx) at[w] /= s; // アテンション: 次の言葉を決める時に、どの言葉をどれだけ見たか（全部の層・ヘッドの平均）
      const rk = new Uint16Array(N + 1); id.forEach((w, i) => { rk[w] = i + 1; }); r = { list: id.slice(0, 12).map(w => [w, pr[w]]), w: id[0], p: pr[id[0]], gap: pr[id[0]] / pr[id[1]], at, rank: w => rk[w] || 0, prob: w => pr[w] || 0 }; this.asks.set(key, r); if (this.asks.size > 1500) this.asks.delete(this.asks.keys().next().value); return r;
    }
    learn(L, a, b) { // 「a の次は b」。b が1位になるまで、勾配を当てる。戻り: これまでの授業 L に1つ足したもの
      const ctx = [a], y = this.logits(ctx, L), n = y.length, G = new Float32Array(n), v = this.deep(ctx), q = new Float32Array(n); let k = 0, p0 = 0, p1 = 0; for (; k <= MAX; k++) { let m = -1e9, z = 0, s = -1e9; for (let j = 1; j < n; j++) if (j !== a && y[j] > m) m = y[j]; for (let j = 1; j < n; j++) z += q[j] = j === a ? 0 : Math.exp(y[j] - m); for (let j = 1; j < n; j++) { q[j] /= z; if (j !== a && j !== b && y[j] > s) s = y[j]; } if (!k) p0 = q[b]; p1 = q[b]; if (y[b] >= s + GAP) break; for (let j = 1; j < n; j++) { const g = LR * ((j === b ? 1 : 0) - q[j]); y[j] += g; G[j] += g; } }
      return (L || []).concat({ a, b, k, p0, p1, G, v, n: dot(v, v) });
    }
    top(w) { return this.tops ? this.tops[w] : this.ask([w]).list.map(e => e[0]); } // 1語だけ読ませた時の上位

    // ───── 文を書く ─────
    tidy(use) { const has = l => use.some(w => l.includes(this.words[w])); for (const [a, b] of CLASH) if (has(a)) use = use.filter(w => !b.includes(this.words[w])); if (use.some(w => DATA.topic[w] === '食')) use = use.filter(w => this.words[w] !== 'うんこ'); return use; }
    fits(o) { // となりあう4つの並びが、練習で見た並びにあるか（新しい組み合わせは通し、途中でくずれた文だけ外す）
      const ends = t => t && STOP.test(this.G[t - 1]), four = (a, f) => { const b = ['^', ...a, '$']; if (b.length < 4) return f(b.join(' ')); for (let i = 0; i + 4 <= b.length; i++) if (!f(b.slice(i, i + 4).join(' '))) return false; return true; };
      if (!this.quad) { const S = this.quad = new Set(), F = this.whole = new Set(), add = a => four(a, k => S.add(k)); for (const q of (this.rules || '').split(',')) { const a = q.split(' ').map(t => parseInt(t, 36)); add(a); let one = [], n = 0; for (const t of a) { one.push(t); if (ends(t)) { add(one); one = []; n++; } } if (n < 2) F.add(a.join(' ')); } this.ids = new Map(this.G.map((g, i) => [g, i + 1])); }
      if (this.quad.size < 9) return true; let one = [], open = 0; for (const t of o) { for (const c of t.s) open += c === '「' ? 1 : c === '」' ? -1 : 0; one.push(t.w ? 0 : this.ids.get(t.s)); if (!t.w && STOP.test(t.s)) { if (open || !four(one, k => this.quad.has(k))) return false; one = []; } } return !one.length;
    }
    entire(o) { return !this.whole || !this.whole.size || this.whole.has(o.map(t => t.w ? 0 : this.ids.get(t.s)).join(' ')); } // 1つの文で おわる 型と、はじめから おわりまで 同じか（2つの型が つながった文・とちゅうで 切れた文は ちがう）
    safe(o) { // できた文の中身を読み直す。生きものを食べる・ゆでる文、読む人をこわがらせる文、日本語にならない「○○をする」は捨てる
      const liv = t => t.w && ('動幻人'.includes(DATA.topic[t.w]) || SEA.includes(t.s)), m = o.map(t => liv(t) ? 'L' : t.w ? 'W' : t.s).join(''), s = o.map(t => t.s).join(''), bad = t => t.w && /うんこ|おなら|血|薬|注射|爆弾|トイレ/.test(t.s); if (/L食う|L(と[LW])?がおいし|[LW]とLがおいし/.test(m) || (/ぶつかりました/.test(s) && o.some(liv))) return false; if (/いただきました|召し上が|朝食/.test(s) && o.some(t => liv(t) || bad(t))) return false; if (/みたいな顔/.test(s) && o.some(t => t.w && ('人' === DATA.topic[t.w] || /^(先生|校長|姫|王子|人魚|妖精|魔女)$/.test(t.s)))) return false; if (/食うう/.test(s)) return false; if (/見た人は|読んだ人は|聞いた人は/.test(s) && /墓|血|爆弾|注射|剣|火|薬|骨|ゾンビ|悪魔|病院/.test(s)) return false;
      const man = t => t && t.w && ('人' === DATA.topic[t.w] || MAN.includes(t.s)), deal = DEAL.test(s);
      for (let i = 0; i < o.length - 1; i++) { const t = o[i], a = o[i + 1].s, c = o[i + 2] || t; if (t.w && !TIME.includes(t.s) && ((a === 'まで' && (c.w || c.s === 'に')) || (a === 'に' && (c.s === '見た人' || (c.w && (o[i + 3] || t).s === 'から' && /もらった/.test(s)))))) return false; if (man(t) && ((deal && (/^[をとで]$/.test(a) || (a === 'が' && /売り切れ/.test(s)) || (i && o[i - 1].s === 'なくした'))) || (a === 'は' && c.s === 'いらない。'))) return false; if (t.w && a === 'を' && /^(し|す)(て|る|た|ま)/.test((o[i + 2] || t).s) && !DOING.includes(t.s)) return false; if (!liv(t)) continue; if (/^(の)?味/.test(a) || (a === 'の' && o[i + 2] && /^味/.test(o[i + 2].s)) || (a === 'は' && /の味が/.test(s)) || (a === 'に' && /かけて食/.test(s))) return false; if (a === 'を' || (a === 'と' && o[i + 3] && o[i + 3].s === 'を')) for (let j = i + 1; j < o.length && !STOP.test(o[j - 1].s); j++) if (EAT.test(o[j].s)) return false; } return true;
    }
    writer(use, rng, T, maxS) { // T: 温度。材料の言葉は1回ずつしか使えない
      use = this.tidy(use); const m = this.m, st = m.open(use), N = this.N, left = new Set(use), out = []; let y = m.step(st, this.STORY), sen = 0, done = false;
      return { out, use, next: () => {
        if (done || out.length > 36) return null; const n = out.length, startS = n === 0 || STOP.test(out[n - 1].s); if (startS && sen >= maxS) { done = true; return null; }
        const p = LM.soft(y, T, i => i > 0 && i !== this.NEXT && i !== this.STORY && (i > N || left.has(i)) && (i !== this.END || (startS && sen > 0))); let u = rng(), t = 0; for (let i = 0; i < p.length; i++) if (p[i] > 0 && (u -= p[i]) <= 0) { t = i; break; } if (!t || t === this.END) { done = true; return null; }
        const word = t <= N; if (word) left.delete(t); const s = word ? this.words[t] : this.G[t - N - 1], tok = { s, w: word ? t : 0, p: p[t] }; out.push(tok); if (STOP.test(s)) sen++; if (st.kv[0].length < m.c.P - 1) y = m.step(st, t); else done = true; return tok;
      } };
    }
    static form(o) { return o.map(t => t.w ? '〇' : t.s).join(''); } // 文の型（言葉のところを〇にしたもの）
    draft(use, rng, n, maxS, want, stale) { // n本書かせて、いちばん自然で、言葉をたくさん使えたものを選ぶ。step(ミリ秒) で少しずつ進める。want: 使ってほしい言葉（3つまで。そろった文が 出るまで、n本の 5倍まで 書き直す）。stale: さいきん使った文の型（なるべく さける。直前の 10本は とくに）。1文だけの時は、LIMP の型と、型まるごとに なっていない文も さける
      let k = 0, w = null, m = [], mv = -1e9, good = false; const kept = this.tidy(use), wish = (want || []).filter(q => kept.includes(q)), full = o => wish.filter(q => o.some(t => t.w === q)).length >= Math.min(3, wish.length); const score = o => { let v = 0, low = 0; for (const t of o) { const q = Math.log(t.p + 1e-4); v += q; if (q < low) low = q; } return v / o.length + low * .25 + o.filter(t => t.w).length * .28 + (want || []).filter(q => o.some(t => t.w === q)).length * .9; };
      const first = o => { const i = o.findIndex(t => !t.w && STOP.test(t.s)); return i < 0 || i === o.length - 1 ? [] : o.slice(0, i + 1); }, judge = o => { if (!o.length) return; if (!this.safe(o) || !this.fits(o)) return judge(first(o)); const kind = Brain.form(o), old = Math.min(5, (stale || []).filter(f => f === kind).length + ((stale || []).slice(-10).includes(kind) ? 3 : 0)), limp = maxS < 2 && (LIMP.test(kind) || !this.entire(o)), all = full(o), v = score(o) - old * 3 - (limp ? 30 : 0) + (all ? 20 : 0); if (v > mv) { mv = v; m = o; good = all && !old && !limp; } };
      return { get out() { return m; }, step: ms => { const t0 = Date.now(); while (k < n || (!good && k < n * 5)) { if (!w) w = this.writer(use, rng, .7, maxS); if (!w.next()) { judge(w.out); w = null; k++; } if (ms && Date.now() - t0 >= ms) return false; } return true; } };
    }
  }
  root.Brain = Brain; if (typeof module !== 'undefined') module.exports = Brain;
})(typeof self !== 'undefined' ? self : globalThis);
