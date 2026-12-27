/* art.js — 絵。言葉の絵文字だけ Fluent Emoji（Microsoft, MIT License）を使い、ほかは全部ここで描く。 */
(function (root) {
  'use strict';
  const INK = '#1D0B1F', PAPER = '#FFFFFF', YEL = '#FFDD00', HOT = '#FF2E63', TAU = Math.PI * 2;
  // 話題ごとの色: b=地 s=影 l=光
  const PAL = [
    { b: '#FFB84D', s: '#EE8A1D', l: '#FFE3AE' }, // 食べもの
    { b: '#8FDB5C', s: '#4FAF2B', l: '#D4F7B4' }, // 生きもの
    { b: '#5CC4FF', s: '#1E8FE0', l: '#C2ECFF' }, // 海・空
    { b: '#C79BFF', s: '#8E58E0', l: '#EBDBFF' }, // ふしぎ
    { b: '#FF9DB8', s: '#EA5F86', l: '#FFDCE6' }, // 人・気もち・体
    { b: '#5FDCC6', s: '#1FAE98', l: '#C4F8EE' }, // 場所・乗りもの
    { b: '#FFE05C', s: '#DDAE12', l: '#FFF6C2' }  // もの・遊び・学校
  ];
  const TOPIC = { 食: 0, 動: 1, 植: 1, 海: 2, 空: 2, 幻: 3, 人: 4, 気: 4, 体: 4, 場: 5, 乗: 5, 物: 6, 遊: 6, 学: 6 };
  const FONT = { d: '"Dela Gothic One"', r: '"Reggae One"', m: '"M PLUS Rounded 1c"' };
  const font = (px, f) => `${f === 'm' ? '800 ' : ''}${px}px ${FONT[f || 'd']}, "Hiragino Maru Gothic ProN", "Yu Gothic UI", "Noto Sans CJK JP", sans-serif`;
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }

  // 縁取り文字
  function text(x, s, a, b, px, o) {
    o = o || {}; x.font = font(px, o.f); x.textAlign = o.align || 'left'; x.textBaseline = o.base || 'alphabetic'; x.lineJoin = 'round'; x.miterLimit = 2;
    if (o.out) { x.strokeStyle = o.out; x.lineWidth = o.ow || px * .34; x.strokeText(s, a, b); } if (o.stroke) { x.strokeStyle = o.stroke; x.lineWidth = o.sw || px * .2; x.strokeText(s, a, b); } x.fillStyle = o.fill || INK; x.fillText(s, a, b);
  }
  const cache = new Map();
  function sprite(s, px, f, fill, stroke, out, dpr) {
    const key = [s, px, f, fill, stroke, out, dpr].join('|'); let c = cache.get(key); if (c) { cache.delete(key); cache.set(key, c); return c; }
    const m = canvas(1, 1).getContext('2d'); m.font = font(px * dpr, f); const w = m.measureText(s).width, pad = px * dpr * .36; c = canvas(w + pad * 2, px * dpr * 1.3 + pad * 2);
    text(c.getContext('2d'), s, pad, pad + px * dpr * .98, px * dpr, { f, fill, stroke, sw: px * dpr * .17, out, ow: px * dpr * .33 }); c.w = c.width / dpr; c.h = c.height / dpr; cache.set(key, c); if (cache.size > 110) cache.delete(cache.keys().next().value); return c;
  }

  // ───── 言葉の絵: SVG を、画像のアドレスにする ─────
  const pics = []; const src = w => pics[w] || (pics[w] = 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" width="320" height="320">${DATA.svg[w]}</svg>`));

  let PAL_OF = []; function setup() { PAL_OF = DATA.topic.map(t => TOPIC[t]); }

  function hand(x, a, b, k) { x.save(); x.translate(a, b); x.rotate(-.35); x.scale(k, k); x.fillStyle = PAPER; x.strokeStyle = INK; x.lineWidth = 4; x.lineJoin = 'round'; x.beginPath(); x.moveTo(-8, 4); x.bezierCurveTo(-9, -10, 9, -10, 8, 4); x.lineTo(9, 26); x.bezierCurveTo(22, 22, 34, 28, 34, 40); x.lineTo(32, 62); x.lineTo(-6, 62); x.bezierCurveTo(-14, 54, -22, 44, -24, 34); x.bezierCurveTo(-22, 26, -14, 28, -8, 36); x.closePath(); x.stroke(); x.fill(); x.restore(); }

  root.ART = { INK, PAPER, YEL, HOT, PAL, TAU, font, sprite, src, hand, setup, pal: w => PAL_OF[w] };
})(window);
