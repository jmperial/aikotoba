/* quest.js — 謎解きのルールと、問題づくり。画面には触らない（自動テストでもそのまま動く）。
   面 ＝ 段のならび。1段 ＝「枠に入れた言葉をAIに読ませる → AIが次の言葉を言う」
     in   … 枠。 0 空き（カードを置く） / 正の数 はじめから入っている言葉 / -1, -2… その段のAIの答えが そのまま流れこむ（-1 ＝ 1段目）
     goal … 合言葉。この段のAIに言わせる言葉。ない段は、とちゅうのAI
     teach … 授業の段。「1つ目の次は 2つ目」をAIに教えこむ。ほかの段のAI全部に効く
   とちゅうのAIは、枠がうまると すぐ答える。扉の前のAI（合言葉のある段）は、「読ませる」をおした時だけ答える。
   合言葉が全部そろったら、扉が開く */
(function (root) {
  'use strict';
  const evalRows = (brain, rows, get, heard) => { // get(段, 枠) → カードの言葉（0 = まだ） / heard(段, 組の目印) → 扉の前のAIに、その組をもう読ませたか（なければ、いつも答える）
    let L = null, done = true, all = true, school = rows.filter(row => row.teach).length; const R = [], flow = a => rows[a].goal && !R[a].ok ? 0 : R[a].out; // 扉の前のAIの答えは、扉が開いた時だけ つぎへ流れる
    rows.forEach((row, r) => {
      const words = row.in.map((v, k) => v > 0 ? v : v < 0 ? flow(-v - 1) : get(r, k) || 0), have = words.filter(Boolean), full = have.length === words.length, o = { words, full, out: 0, think: 0, res: null, ok: false, key: '', ready: false };
      if (row.teach) { if (full) { L = brain.learn(L, words[0], words[1]); o.les = L[L.length - 1]; school--; } } else if (have.length) { o.res = brain.ask(have, L); o.think = o.res.w; if (full && (!row.goal || !heard)) o.out = o.res.w; else if (full && !school) { o.key = Brain.order(words).join() + (L ? '|' + L.map(l => l.a + '>' + l.b).join() : ''); if (heard(r, o.key)) o.out = o.res.w; else o.ready = true; } } // ready: あとは「読ませる」をおすだけ。授業の枠が空いている間は、まだ読ませられない
      if (row.goal) { o.ok = o.out === row.goal; if (!o.ok) done = false; } if (!full) all = false; R.push(o);
    }); return { rows: R, L, all, done: done && all };
  };
  class Quest {
    constructor(brain, st) { this.b = brain; this.st = st; this.sol = st.sol.slice(); this.told = new Set(); this.sil = new Set(); this.peek = 0; this.swap = false; this.seq = 0; this.heard = st.rows.map(() => ''); this.past = []; this.cards = st.cards.map((w, i) => ({ i, w, at: null, junk: false, lock: false })); this.sock = st.rows.map(r => r.in.map(v => v ? null : { card: -1 })); this.miss = 0; this.hints = 0; this.moves = 0; this.wrong = new Set(); this.right = new Set(); this.memo = []; this.now = this.run(); }
    run() { return evalRows(this.b, this.st.rows, (r, k) => { const s = this.sock[r][k]; return s && s.card >= 0 ? this.cards[s.card].w : 0; }, (r, key) => this.heard[r] === key); }
    open() { for (let r = 0; r < this.sock.length; r++) for (let k = 0; k < this.sock[r].length; k++) { const s = this.sock[r][k]; if (s && s.card < 0) return [r, k]; } return null; } // 最初の空き枠
    put(i, r, k) { // カード i を枠に置く。もう入っていたら入れかえる
      const s = this.sock[r] && this.sock[r][k], c = this.cards[i]; if (!s || !c || s.card === i || c.lock || c.junk || (s.card >= 0 && this.cards[s.card].lock)) return false; this.mark(); const old = s.card, was = c.at; if (was) this.sock[was[0]][was[1]].card = -1; if (old >= 0) { this.cards[old].at = was; if (was) this.sock[was[0]][was[1]].card = old; } s.card = i; c.at = [r, k]; c.t = ++this.seq; this.moves++; return true;
    }
    take(r, k) { const s = this.sock[r][k]; if (!s || s.card < 0 || this.cards[s.card].lock) return false; this.mark(); this.cards[s.card].at = null; s.card = -1; return true; }
    mark() { this.past.push(this.cards.map(c => [c.at, c.t])); if (this.past.length > 80) this.past.shift(); }
    get undo() { return this.past.length > 0 || this.cards.some(c => c.at && !c.lock); }
    back() { // ひとつ前の置き方にもどす。つづきから始めた時は、最後に置いた1枚を手札へ。返り値: 動いたカード
      const was = this.cards.map(c => c.at), p = this.past.pop(); if (p) this.cards.forEach((c, i) => { [c.at, c.t] = p[i]; }); else { let b = null; for (const c of this.cards) if (c.at && !c.lock && (!b || c.t > b.t)) b = c; if (!b) return []; b.at = null; }
      this.sock.forEach(l => l.forEach(s => { if (s) s.card = -1; })); this.cards.forEach(c => { if (c.at) this.sock[c.at[0]][c.at[1]].card = c.i; }); return this.cards.map((c, i) => ({ i, from: was[i], to: c.at })).filter(m => String(m.from) !== String(m.to));
    }
    step() { // 置いたあとに呼ぶ。答えを出し直して、発見メモをつける
      const q = this.now = this.run(), news = [], wait = this.st.rows.some((row, r) => row.teach && !q.rows[r].full); q.rows.forEach((o, r) => { if (this.heard[r] !== o.key || !o.out) this.heard[r] = ''; if (!o.res || !o.out) return; const a = Brain.order(o.words), key = a.join() + '=' + o.out, e = wait && !this.st.rows[r].in.includes(0) ? 1 : 0, m = this.memo.find(m => m.key === key); // e: 授業の枠が 空いている間に、自分で 置く枠の ないAIが かってに 答えた分。「一発」では 数えない
        if (m) { if (!e) m.e = 0; } else { this.memo.push({ key, a, w: o.out, p: o.res.p, e }); if (!q.L || this.b.ask(a).w === o.out) news.push([a, o.out]); } }); // 授業のせいで変わった答えは、発見ノートに書かない（ほかの扉では そう言わないから）
      return { q, news };
    }
    // ───── まちがい: 扉の前のAIに読ませて、合言葉とちがう言葉を言ったら1回。扉のないAIは、何度ためしても数えない ─────
    ask(r) { // 段rの扉をおした。返り値: { v:'ok' 開いた / 'bad' まちがい / 'again' 前にもまちがえた組（数えない）, news } まだ読ませられない時は null
      const o = this.now.rows[r]; if (!o || !o.ready) return null; const key = this.heard[r] = o.key, { news } = this.step(), id = r + ':' + key; if (this.now.rows[r].ok) { this.right.add(id); return { v: 'ok', news }; } if (this.wrong.has(id)) return { v: 'again', news }; this.wrong.add(id); this.miss++; return { v: 'bad', news };
    }
    get stars() { return Math.max(1, 3 - (this.hints > 2 ? 2 : this.hints ? 1 : 0) - (this.miss >> 1)); } // まちがい2回で1つ、ヒントの1回目と3回目で1つずつ減る
    get crack() { return this.stars > 1 && this.miss % 2 === 1; } // つぎのまちがいで割れる
    get sure() { return this.cards.filter(c => !c.junk && !c.lock).length < 2; } // 使えるカードが あと1枚なら、もう教えることがない
    get cost() { return this.stars > 1 && !this.sure && (this.hints === 0 || this.hints === 2) ? 1 : 0; } // つぎのヒントで減る★
    get clean() { return !this.miss && !this.hints; }
    get first() { return this.clean && this.memo.filter(m => !m.e).length <= this.st.rows.filter(row => !row.teach).length; } // どのAIにも、1回しか読ませていない

    // ───── ヒント: 少しずつ くわしくなる。（なぞなぞの扉は 答えのぼやけた絵 →） とちゅうの言葉の ぼやけた絵 → 言葉 → 使わないカード → 置き場所 ─────
    face() { // ①と②を入れかえても同じ形の扉では、いま作っている向きに ヒントを合わせる
      const R = this.st.rows, S = this.sol; if (R.length < 3 || R[2].in[0] !== -1 || R[2].in[1] !== -2 || R[0].goal || R[1].goal || R[0].in.concat(R[1].in).some(v => v) || [-1, -2].some(v => this.told.has(v) || this.sil.has(v)) || this.cards.some(c => c.lock && c.at && c.at[0] < 2)) return;
      const fit = (r, l) => this.cards.filter(c => c.at && c.at[0] === r && l.includes(c.w)).length + (this.now.rows[r].out === l.out ? 1 : 0); if (fit(0, S[1]) + fit(1, S[0]) > fit(0, S[0]) + fit(1, S[1])) this.turn();
    }
    turn() { [this.sol[0], this.sol[1]] = [this.sol[1], this.sol[0]]; this.swap = !this.swap; }
    clue() { const c = this.tell(); if (!['face', 'shade', 'mid'].includes(c.type)) this.past = []; return c; } // カードを動かすヒントのあとは、その前までは もどせない
    tell() { // {type:'face', r, w} なぞなぞ（影）の答えの ぼやけた絵 / {type:'shade'|'mid', r, w} 段rのAIに言わせたい言葉（ぼかした絵だけ | 名前） / {type:'junk', cards} 使わないカード / {type:'put', i, r, k} 正しい場所に置く / {type:'last', i, r, k} さいごの1枚は 教えるだけ。置くのも、扉をおすのも、自分で / {type:'all'} もう全部 合っている
      const sure = this.sure; this.face(); const st = this.st, S = this.sol, used = new Set(); st.rows.forEach((row, r) => row.in.forEach((v, k) => { if (!v) used.add(S[r][k]); }));
      if ((st.q || st.shade) && !this.peek) { const r = st.rows.length - 1; this.peek = 1; this.hints++; return { type: 'face', r, w: st.rows[r].goal }; }
      for (let r = st.rows.length - 1; r >= 0; r--) for (const v of st.rows[r].in) { const a = -v - 1; if (v >= 0 || st.rows[a].goal || this.told.has(v) || this.now.rows[a].out === S[a].out) continue; this.hints++; if (!this.sil.size && !this.told.size && !this.peek) { this.sil.add(v); return { type: 'shade', r: a, w: S[a].out }; } this.sil.delete(v); this.told.add(v); return { type: 'mid', r: a, w: S[a].out }; } // もう言えている言葉は とばす
      const aims = S.filter((_, r) => !st.rows[r].teach).map(l => l.out), pull = c => (c.at ? 9 : 0) + Math.max(...aims.map(w => this.b.ask([c.w]).prob(w))), junk = this.cards.filter(c => !used.has(c.w) && !c.junk).sort((a, b) => pull(b) - pull(a)).slice(0, 1); if (junk.length) { for (const c of junk) { if (c.at) this.take(...c.at); c.junk = true; } this.hints++; return { type: 'junk', cards: junk.map(c => c.i) }; } // いちばん まぎらわしい1枚から消す
      const want = [], good = []; st.rows.forEach((row, r) => { for (const w of S[r].filter((_, k) => !row.in[k])) { const c = this.cards.find(e => e.w === w); if (c.at && c.at[0] === r && (!row.teach || S[r][c.at[1]] === w)) { if (!c.lock) good.push(c.i); c.lock = true; } else want.push([c.i, r, w]); } }); // もう合っているカードは、まとめて「決まり」にする。段の中の順番は どちらでもよい（授業の段だけは順番どおり）
      if (want.length > 1 || !sure) this.hints++; if (!want.length) return { type: 'all', good };
      const [i, r, w] = want[0], k = st.rows[r].teach ? S[r].indexOf(w) : st.rows[r].in.findIndex((v, q) => { const e = this.sock[r][q]; return !v && (e.card < 0 || !this.cards[e.card].lock); }); if (this.sock[r][k].card >= 0) this.take(r, k); if (want.length < 2) return { type: 'last', i, r, k, good }; this.put(i, r, k); this.cards[i].lock = true; return { type: 'put', i, r, k, good };
    }
  }

  // ───── 解き方を全部さがす（問題を作る時に、答えが1つかどうかを確かめる） ─────
  function* solve(brain, st, max) {
    const rows = st.rows, use = new Set(), pick = rows.map(() => []), out = []; let n = 0; const C = st.cards;
    const outs = (r, fill) => evalRows(brain, rows.slice(0, r + 1), (a, k) => fill[a][k]);
    function* go(r, fill) {
      if (r === rows.length) { out.push(fill.map(f => f.slice())); return; } const row = rows[r], ks = row.in.map((v, k) => v ? -1 : k).filter(k => k >= 0), m = ks.length, sel = [];
      function* choose(from) { if (out.length >= max) return; if (sel.length === m) { const f = []; ks.forEach((k, i) => { f[k] = C[sel[i]]; }); const F = fill.concat([f]); const q = outs(r, F).rows[r]; n++; yield; if (row.goal && q.out !== row.goal) return; yield* go(r + 1, F); return; } for (let i = row.teach ? 0 : from; i < C.length; i++) { if (use.has(i)) continue; use.add(i); sel.push(i); yield* choose(i + 1); sel.pop(); use.delete(i); } }
      yield* choose(0);
    }
    yield* go(0, []); return { sols: out, tried: n };
  }
  const run = g => { let r; while (!(r = g.next()).done); return r.value; };

  // ───── 問題づくり: 合言葉から逆にたどる ─────
  // 形: '_' 空き / '=' はじめから入っている言葉 / '1' 1段目の答え。 '!' がついた段は合言葉の段
  const SHAPE = { S1: ['_!'], S2: ['__!'], F2: ['=_!'], S3: ['___!'], F3: ['=__!'], C1: ['_', '1_!'], C2: ['__', '1_!'], C3: ['__', '1_', '2_!'], T3: ['__', '__', '12!'], T4: ['__', '__', '12_!'], D2: ['__!', '__!'], E2: ['__!', '1_!'], E3: ['__!', '1_!', '2_!'], D3: ['__!', '__!', '__!'], X3: ['__', '1_!', '1_!'], X4: ['__', '1_!', '__', '3_!'], C4: ['__', '1_', '2_', '3_!'] };
  // o: { shape, junk:まぎらわしいカードの数, goals:[合言葉の指定], avoid:Set, p:1位の確率の下限, gap:2位との差の下限, near:何位までの連想なら「わかる」とみなすか, sols:答えの数の上限 }
  function* forge(brain, rng, o) {
    const N = brain.N, near = o.near || 8, minP = o.p || .28, gap = o.gap || 1.45, pre = brain.pre || (brain.pre = (() => { const P = []; for (let i = 0; i <= N; i++) P.push([]); for (let w = 1; w <= N; w++) brain.top(w).forEach((c, k) => P[c].push([w, k])); return P; })()), shape = SHAPE[o.shape], any = a => a[(rng() * a.length) | 0];
    for (let go = 0; go < (o.tries || 60); go++) {
      const need = [], rows = [], sol = []; let ok = true; const used = new Set(o.avoid || []), goals = [];
      for (let r = shape.length - 1; r >= 0 && ok; r--) {
        const s = shape[r], door = s.endsWith('!'), kin = s.replace('!', '').split(''); if (door && !need[r]) { need[r] = o.goals && o.goals[goals.length] || 1 + ((rng() * N) | 0); if (used.has(need[r])) { ok = false; break; } } const g = need[r]; used.add(g); if (door) goals.push(g); let A = pre[g].filter(([w, k]) => k < near && !used.has(w)).map(e => e[0]), hit = null; if (A.length < kin.length) { ok = false; break; }
        for (let t = 0; t < 40 && !hit; t++) { const ws = []; for (const c of kin) { const f = c >= '1' && c <= '9' ? need[+c - 1] : 0; let w = f; if (!w) { let q = 0; do w = any(A); while (ws.includes(w) && q++ < 9); } ws.push(w); } if (new Set(ws).size < ws.length) continue; const a = brain.ask(ws); if (t % 4 === 3) yield; if (a.w === g && a.p >= minP && a.gap >= gap) hit = ws; }
        if (!hit) { ok = false; break; } kin.forEach((c, k) => { used.add(hit[k]); if (c >= '1' && c <= '9') need[+c - 1] = hit[k]; }); rows[r] = { in: kin.map((c, k) => c === '_' ? 0 : c === '=' ? hit[k] : -c), goal: door ? g : 0 }; sol[r] = hit.slice(); sol[r].out = g; yield;
      }
      if (!ok) continue; const cards = []; rows.forEach((row, r) => row.in.forEach((v, k) => { if (!v) cards.push(sol[r][k]); })); if (new Set(cards).size < cards.length) continue;
      const st = { rows, cards, sol }; let q = yield* solve(brain, st, 9); if (!q.sols.length || q.sols.length > (o.sols || 1)) continue;
      const lure = [...new Set(rows.flatMap((row, r) => pre[need[r]].filter(e => e[1] < 12).map(e => e[0])))].filter(w => !used.has(w)); let left = o.junk || 0, t = 0; while (left && t++ < 40 && lure.length) { const w = rng() < .8 ? lure.splice((rng() * lure.length) | 0, 1)[0] : 1 + ((rng() * N) | 0); if (used.has(w) || cards.includes(w)) continue; const s2 = { rows, cards: cards.concat(w), sol }, z = yield* solve(brain, s2, 9); if (z.sols.length > (o.sols || 1)) continue; cards.push(w); q = z; left--; } if (left) continue;
      const order = cards.map(w => [rng(), w]).sort((a, b) => a[0] - b[0]).map(e => e[1]); return { rows, cards: order, sol, tried: q.tried, sols: q.sols.length };
    } return null;
  }
  // ───── 問題の書き方（stages.js） → 中の形 ─────
  // r: 段を / で区切る。 _ 空き枠 / =海 決まった言葉 / #1 1段目の答え / >花火 合言葉 / 先頭の T は授業の段。 c: 手札。 a: 答え（空き枠に入れる言葉を、段ごとに / で区切る）
  function parse(brain, words, s) {
    const id = w => { const i = words.indexOf(w); if (i < 1) throw new Error('ない言葉: ' + w); return i; }, cut = t => t.trim().split(/\s+/).filter(Boolean), a = s.a.split('/').map(t => cut(t).map(id));
    const rows = s.r.split('/').map(t => { const [l, g] = t.split('>'), p = cut(l), teach = p[0] === 'T'; if (teach) p.shift(); return { in: p.map(x => x === '_' ? 0 : x[0] === '#' ? -x.slice(1) : id(x.slice(1))), goal: g ? id(g.trim()) : 0, teach }; });
    const put = rows.map((row, r) => { let n = 0; return row.in.map(v => v ? 0 : a[r][n++]); }), q = evalRows(brain, rows, (r, k) => put[r][k]), sol = q.rows.map(o => { const l = o.words.slice(); l.out = o.out; return l; }); return { rows, cards: cut(s.c).map(id), sol, ok: q.done };
  }
  const STEPS = [['S2', 2], ['S2', 4], ['C1', 3], ['D2', 2], ['C2', 2], ['S3', 3], ['E2', 2], ['C2', 4], ['X3', 2], ['D2', 4], ['C3', 2], ['T3', 2], ['E3', 2]]; // 無限の扉: だんだん複雑に
  const LADDER = n => { const [shape, junk] = STEPS[n <= STEPS.length ? n - 1 : 4 + (n * 7) % (STEPS.length - 4)]; return { shape, junk }; };
  root.QUEST = { Quest, solve, forge, run, evalRows, parse, SHAPE, LADDER }; if (typeof module !== 'undefined') module.exports = root.QUEST;
})(typeof self !== 'undefined' ? self : globalThis);
