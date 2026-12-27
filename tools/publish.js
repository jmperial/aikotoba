// 公開用の 一式を 作る: node tools/publish.js 出す場所（gh-pages ブランチを 取り出した フォルダー）
// GitHub Pages は、同じ場所の ファイルを 10分くらい おぼえている（?v=… は 見ない）。そのままの 名前で 入れかえると、
// 更新の 直後に 新しい index.html と 古い main.js が まざって、動かないことが ある。だから css・js・fonts は、
// 名前に 中身の番号を 入れて出す（js/main.js → js/main.1a2b3c4d.js）。前の index.html を まだ 持っている人の ために、
// 公開した 3つ前までの 版の ファイルは 消さずに のこす。
'use strict';
const fs = require('fs'), path = require('path'), { createHash } = require('crypto'), { execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..'), OUT = process.argv[2] && path.resolve(process.argv[2]), OLD = 3;
if (!OUT || OUT === ROOT || !fs.existsSync(path.join(OUT, '.git'))) { console.error('使い方: node tools/publish.js 出す場所（gh-pages ブランチを 取り出した フォルダー）'); process.exit(1); }
const git = (...a) => { try { return execFileSync('git', ['-C', OUT, ...a], { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { return ''; } }; // まだ 1回も 公開していない時は、前の版が ない
if (git('branch', '--show-current').trim() !== 'gh-pages') { console.error('gh-pages ブランチの フォルダーでは ない: ' + OUT); process.exit(1); } // ほかの フォルダーの ファイルを 上書きしたり 消したり しないように

const read = f => fs.readFileSync(path.join(ROOT, f)), files = d => fs.readdirSync(path.join(ROOT, d)).filter(f => !f.startsWith('.')).map(f => `${d}/${f}`);
const put = (f, body) => { fs.mkdirSync(path.dirname(path.join(OUT, f)), { recursive: true }); fs.writeFileSync(path.join(OUT, f), body); };
const now = new Map(); // もとの名前 → 番号入りの名前
const add = (f, body) => { const to = f.replace(/(\.\w+)$/, '.' + createHash('sha256').update(body).digest('hex').slice(0, 8) + '$1'); now.set(f, to); put(to, body); };
const swap = (text, re, name) => text.replace(re, (all, a, f, b) => { const to = now.get(name(f)); if (!to) throw new Error('ファイルが ない: ' + f); return a + f.replace(/[^/]+$/, path.basename(to)) + b; });

for (const f of files('fonts')) add(f, read(f));
for (const f of files('css')) add(f, swap(read(f).toString(), /(url\()(\.\.\/fonts\/[^)]+)(\))/g, u => u.slice(3)));
for (const f of files('js')) add(f, read(f));
put('index.html', swap(read('index.html').toString(), /((?:src|href)=")((?:css|js|fonts)\/[^"]+)(")/g, u => u));
for (const f of [...files('img'), ...files('licenses')]) put(f, read(f));
put('.nojekyll', '');
put('README.md', '# AIことば（公開用）\n\nhttps://jmperial.github.io/aikotoba/ に 出ている 一式です。`main` ブランチの `tools/publish.js` で 作っているので、ここは 直接 直しません。\n');

// 前の版の ファイルを のこして、それより 古いものを 消す
const keep = new Set(now.values()), names = t => t.match(/(?:css|js|fonts)\/[\w-]+\.[0-9a-f]{8}\.\w+/g) || [];
for (const c of git('log', `-${OLD}`, '--format=%H', '--', 'index.html').split('\n').filter(Boolean)) for (const f of names(git('show', `${c}:index.html`))) { keep.add(f); if (f.startsWith('css/')) names(git('show', `${c}:${f}`)).forEach(g => keep.add(g)); }
let gone = 0;
for (const d of ['css', 'js', 'fonts']) for (const f of fs.readdirSync(path.join(OUT, d))) if (/\.[0-9a-f]{8}\.\w+$/.test(f) && !keep.has(`${d}/${f}`)) { fs.unlinkSync(path.join(OUT, d, f)); gone++; }
console.log(`いまの版 ${now.size}ファイル、のこした 前の版 ${keep.size - now.size}、消した 古い版 ${gone}`);
