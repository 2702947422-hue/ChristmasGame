// 盐原烽火：画。地面、建筑、兵、晶盐都用代码画，先画到小画布上存着，打仗时直接贴。
// 单位是「格」，画之前把画布缩放好。兵和战车都朝右画，用的时候再转。
const SaltArt = (() => {
  'use strict';
  const C = SaltCore, { N, UNITS, BLDS } = C, TAU = Math.PI * 2, INK = '#2b2836', hyp = Math.hypot;
  const TEAM = [{ m: '#2a6fd0', d: '#17427f', l: '#7db2f5', n: '蓝' }, { m: '#e0602b', d: '#8c3412', l: '#ffab7a', n: '橙' }, { m: '#8f8a86', d: '#5d5955', l: '#c9c4bd', n: '' }];
  const STEEL = '#59606e', STEEL_D = '#383d49', STEEL_L = '#8e97a6', SALT = '#f4f0e6', SALT_D = '#cfc7b6', CANVAS = '#e6cf9f', CANVAS_D = '#b99a63', ORE = '#27b7bd', ORE_L = '#9af2ea', ORE_D = '#12707f';
  const cvs = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); };
  const P = (g, pts, f, s = INK, lw = .045) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = lw; g.lineJoin = 'round'; g.stroke(); } };
  const R = (g, x, y, w, h, r, f, s = INK, lw = .045) => { rr(g, x, y, w, h, r); if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = lw; g.stroke(); } };
  const O = (g, x, y, r, f, s = INK, lw = .045, ry = r) => { g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, TAU); if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = lw; g.stroke(); } };
  const L = (g, pts, s, lw) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.strokeStyle = s; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); };

  // ---------- 存好的小图 ----------
  const store = new Map(), Q = 72; // 一格画多少像素
  function pic(key, w, h, ox, oy, draw) { // ox oy 是原点在图里的位置
    let p = store.get(key); if (!p) { const c = cvs(w * Q, h * Q), g = c.getContext('2d'); g.scale(Q, Q); g.translate(ox, oy); draw(g); p = { c, w, h, ox, oy }; store.set(key, p); } return p;
  }
  const put = (g, p) => g.drawImage(p.c, -p.ox, -p.oy, p.w, p.h);

  // ---------- 兵和战车 ----------
  const HULL = {
    harv(g, T) { for (const y of [-.44, .3]) for (const x of [-.5, -.08, .38]) R(g, x - .13, y, .3, .15, .05, STEEL_D); R(g, -.72, -.34, .98, .68, .07, CANVAS_D); R(g, -.63, -.25, .8, .5, .04, '#6b5636'); P(g, [[.3, -.32], [.58, -.32], [.76, -.18], [.76, .18], [.58, .32], [.3, .32]], T.m); P(g, [[.52, -.22], [.66, -.13], [.66, .13], [.52, .22]], '#cfeaf2', INK, .03); R(g, -.72, -.05, .1, .1, .02, T.l, null); },
    buggy(g, T) { for (const y of [-.42, .2]) { R(g, -.52, y, .34, .22, .07, STEEL_D); R(g, .2, y + .02, .3, .18, .07, STEEL_D); } L(g, [[-.35, -.2], [-.35, .2]], INK, .06); L(g, [[.35, -.2], [.35, .2]], INK, .06); P(g, [[-.55, -.15], [-.15, -.24], [.34, -.13], [.62, -.05], [.62, .05], [.34, .13], [-.15, .24], [-.55, .15]], T.m); P(g, [[.12, -.12], [.36, -.07], [.36, .07], [.12, .12]], '#cfeaf2', INK, .03); L(g, [[-.5, -.1], [-.9, -.24]], INK, .035); L(g, [[-.5, .1], [-.9, .24]], INK, .035); O(g, -.9, -.24, .045, T.l, null); O(g, -.9, .24, .045, T.l, null); },
    tank(g, T) { for (const y of [-.56, .32]) { R(g, -.62, y, 1.2, .24, .09, STEEL_D); for (let x = -.52; x < .52; x += .16) L(g, [[x, y + .04], [x, y + .2]], STEEL, .035); } P(g, [[-.6, -.34], [.36, -.36], [.62, -.17], [.62, .17], [.36, .36], [-.6, .34]], T.m); P(g, [[.5, -.13], [.9, 0], [.5, .13]], SALT); P(g, [[-.6, -.34], [.36, -.36], [.42, -.31], [-.56, -.26]], T.l, null); for (const y of [-.14, 0, .14]) L(g, [[-.52, y], [-.36, y]], T.d, .05); },
    arty(g, T) { for (const y of [-.46, .28]) for (const x of [-.45, 0, .34]) O(g, x, y + .09, .13, STEEL_D); L(g, [[-.5, -.2], [-.86, -.42]], STEEL_D, .09); L(g, [[-.5, .2], [-.86, .42]], STEEL_D, .09); R(g, -.62, -.28, 1.2, .56, .08, T.m); R(g, .32, -.22, .24, .44, .05, T.d); for (const y of [-.18, .18]) L(g, [[-.5, y], [.2, y]], T.l, .035); },
    kite(g, T) { P(g, [[.62, 0], [.05, -.74], [-.34, -.2], [-.34, .2], [.05, .74]], CANVAS); P(g, [[.62, 0], [.05, -.74], [.02, 0]], T.m); P(g, [[.62, 0], [.05, .74], [.02, 0]], T.d); L(g, [[.05, -.72], [.05, .72]], INK, .04); L(g, [[.6, 0], [-.4, 0]], INK, .05); R(g, -.2, -.11, .5, .22, .1, STEEL_L); O(g, .18, 0, .07, '#cfeaf2', INK, .03); },
  };
  const TOP = {
    buggy(g) { L(g, [[0, -.05], [.42, -.05]], INK, .075); L(g, [[0, .05], [.42, .05]], INK, .075); O(g, -.06, 0, .14, STEEL_L); },
    tank(g, T) { R(g, .15, -.075, .66, .15, .03, STEEL); R(g, .7, -.1, .16, .2, .04, STEEL_D); P(g, [[-.32, -.2], [-.1, -.29], [.18, -.22], [.27, 0], [.18, .22], [-.1, .29], [-.32, .2]], T.m); O(g, -.08, -.05, .11, T.l); },
    arty(g, T) { R(g, -.35, -.2, .5, .4, .06, T.d); R(g, .02, -.065, 1.22, .13, .03, STEEL_L); R(g, .36, -.1, .22, .2, .03, STEEL); R(g, 1.14, -.1, .13, .2, .04, STEEL_D); },
    gun(g, T) { L(g, [[0, -.08], [.5, -.08]], INK, .1); L(g, [[0, .08], [.5, .08]], INK, .1); R(g, -.24, -.2, .4, .4, .09, T.m); O(g, -.06, 0, .08, T.l, INK, .03); },
    cannon(g, T) { R(g, .06, -.09, .74, .18, .04, STEEL); R(g, .68, -.13, .16, .26, .04, STEEL_D); P(g, [[-.34, -.2], [-.14, -.32], [.2, -.24], [.26, 0], [.2, .24], [-.14, .32], [-.34, .2]], T.m); O(g, -.08, 0, .1, T.l); },
    hq(g, T) { R(g, 0, -.15, .62, .1, .03, STEEL); R(g, 0, .05, .62, .1, .03, STEEL); O(g, 0, 0, .28, T.m); O(g, -.04, -.04, .11, T.l, null); },
  };
  const MAN = { // 盐原上太阳毒，人人戴宽檐帽
    rifle(g, T) { L(g, [[-.02, .13], [.36, .1]], INK, .07); O(g, .02, 0, .2, T.d, INK, .04, .17); O(g, 0, 0, .165, T.m, INK, .04); O(g, -.02, -.02, .08, T.l, null); },
    rocket(g, T) { O(g, .02, 0, .21, T.d, INK, .04, .18); O(g, 0, -.02, .165, T.m, INK, .04); R(g, -.32, .07, .74, .14, .04, STEEL_L, INK, .04); P(g, [[.42, .04], [.54, .14], [.42, .24]], '#e8c23c', INK, .035); },
    fixer(g, T) { R(g, -.28, -.13, .17, .26, .04, T.m, INK, .04); O(g, .02, 0, .2, '#d9d2c2', INK, .04, .17); O(g, .01, 0, .165, '#f1c53a', INK, .04); O(g, .01, 0, .07, T.m, null); L(g, [[.12, .15], [.34, .13]], STEEL_L, .07); O(g, .36, .13, .055, null, STEEL_L, .05); },
  };
  const isMan = k => UNITS[k].arm === 'inf';
  function unit(g, u, x, y, t, o = {}) {
    const T = TEAM[u.side], k = u.k, K = UNITS[k], fall = u.fall > 0 ? u.fall : 0; g.save(); g.translate(x, y);
    const lift = K.fly ? .95 + Math.sin(t * 2.2 + u.id) * .06 : fall * 6; g.fillStyle = 'rgba(52,44,66,.28)'; g.beginPath(); g.ellipse(.08 + lift * .45, .1 + lift * .35, K.r * (isMan(k) ? 1 : 1.2), K.r * .85, 0, 0, TAU); g.fill();
    if (lift) g.translate(0, -lift * (K.fly ? .5 : 1));
    if (fall) { O(g, 0, -.55, .42, T.l, INK, .04, .28); L(g, [[-.36, -.45], [0, 0], [.36, -.45]], INK, .025); }
    if (isMan(k)) { const w = u.mv > .2 ? Math.sin(t * 13 + u.id) : 0, f = t - o.fired; g.rotate(w0(u.a, u.tgt && !u.ord ? u.ta : u.a)); g.scale(1.18, 1.18); for (const s of [-1, 1]) O(g, w * s * .13, s * .08, .06, INK, null); if (f < .1) g.translate(-.05, 0); put(g, pic(k + u.side, 1.2, .8, .5, .4, q => MAN[k](q, T))); g.restore(); return; }
    g.save(); g.rotate(u.a); put(g, pic(k + u.side, 2.1, 1.8, 1.05, .9, q => HULL[k](q, T)));
    if (k === 'harv' && u.load > 3) { const p = Math.min(1, u.load / K.cap); g.save(); g.translate(-.23, 0); g.scale(.4 + .6 * p, .4 + .6 * p); put(g, pic('load', .9, .6, .45, .3, q => { P(q, [[-.36, .16], [-.28, -.12], [-.06, -.2], [.2, -.16], [.36, .1], [.2, .2], [-.2, .21]], ORE, ORE_D, .04); P(q, [[-.28, -.12], [-.06, -.2], [-.02, .02], [-.2, .06]], ORE_L, null); P(q, [[.2, -.16], [.36, .1], [.12, .06]], '#5cd9d6', null); })); g.restore(); }
    if (K.fly) for (const s of [-1, 1]) { O(g, -.05, s * .36, .17, 'rgba(43,40,54,.18)', INK, .035); const a = t * 34 * s; L(g, [[-.05 + Math.cos(a) * .15, s * .36 + Math.sin(a) * .15], [-.05 - Math.cos(a) * .15, s * .36 - Math.sin(a) * .15]], INK, .045); }
    if (K.fly) { g.beginPath(); g.moveTo(-.36, 0); for (let i = 1; i < 7; i++) g.lineTo(-.36 - i * .1, Math.sin(t * 9 - i * .9) * .035 * i); g.strokeStyle = T.l; g.lineWidth = .05; g.stroke(); }
    g.restore();
    if (TOP[k]) { g.save(); if (k === 'arty') g.translate(Math.cos(u.a) * -.12, Math.sin(u.a) * -.12); g.rotate(u.ta); const f = t - o.fired, kick = f >= 0 && f < .25 ? (1 - f / .25) * (k === 'arty' ? .22 : .1) : 0; g.translate(-kick, 0); put(g, pic(k + 'T' + u.side, 1.9, .9, .55, .45, q => TOP[k](q, T))); g.restore(); }
    g.restore();
  }
  const w0 = (a, b) => b ?? a;

  // ---------- 建筑：盐砖墙、帆布顶。图的原点是占地的左上角，往上多留一点给高出来的部分 ----------
  const wall = (g, x, y, w, h, f = SALT, d = SALT_D) => { R(g, x, y, w, h, .03, f); g.save(); rr(g, x, y, w, h, .03); g.clip(); g.fillStyle = d; g.fillRect(x, y + h - .09, w, .09); g.strokeStyle = 'rgba(120,108,90,.4)'; g.lineWidth = .022; g.beginPath(); for (let j = 0, q = y + .17; q < y + h; q += .17, j++) { g.moveTo(x, q); g.lineTo(x + w, q); for (let i = x + (j % 2 ? .17 : .34); i < x + w; i += .34) { g.moveTo(i, q - .17); g.lineTo(i, q); } } g.stroke(); g.restore(); };
  const cloth = (g, pts, T) => P(g, pts, T);
  const door = (g, x, y, w, h) => { R(g, x, y, w, h, .03, '#4b4152'); g.fillStyle = '#2f2937'; g.fillRect(x + .04, y + .04, w - .08, h * .35); };
  const HOUSE = {
    hq(g, T) { // 八角盐砖堡，中间一个炮座，边上一根旗杆
      P(g, [[.55, .1], [2.45, .1], [2.9, .6], [2.9, 1.9], [2.45, 2.4], [.55, 2.4], [.1, 1.9], [.1, .6]], '#e2dccd'); P(g, [[.1, 1.9], [.55, 2.4], [.55, 2.9], [.1, 2.4]], '#bdb3a0'); P(g, [[2.9, 1.9], [2.45, 2.4], [2.45, 2.9], [2.9, 2.4]], '#a89d89'); wall(g, .55, 2.4, 1.9, .5);
      P(g, [[.72, .3], [2.28, .3], [2.68, .72], [2.68, 1.78], [2.28, 2.2], [.72, 2.2], [.32, 1.78], [.32, .72]], T.m); P(g, [[.72, .3], [2.28, .3], [1.5, 1.25]], T.l, null); P(g, [[2.68, .72], [2.68, 1.78], [1.5, 1.25]], T.d, null); P(g, [[.32, .72], [.32, 1.78], [1.5, 1.25]], T.l, null); g.globalAlpha = .35; for (const [x, y] of [[.72, .3], [2.28, .3], [2.68, .72], [2.68, 1.78], [2.28, 2.2], [.72, 2.2], [.32, 1.78], [.32, .72]]) L(g, [[x, y], [1.5, 1.25]], INK, .03); g.globalAlpha = 1;
      O(g, 1.5, 1.25, .5, STEEL_L); O(g, 1.5, 1.25, .38, STEEL); door(g, 1.24, 2.46, .52, .44); R(g, .72, 2.52, .3, .16, .02, '#ffd873'); R(g, 1.98, 2.52, .3, .16, .02, '#ffd873');
    },
    mill(g, T) { // 一边是带烟囱的厂房，一边是盐堆和传送带
      wall(g, .1, 1.05, 1.6, .85); P(g, [[.02, 1.1], [.3, .25], [1.55, .25], [1.78, 1.1]], T.m); P(g, [[.02, 1.1], [.3, .25], [.72, .25], [.5, 1.1]], T.l, null); for (const x of [.62, 1.0, 1.36]) L(g, [[x + .02, .28], [x, 1.07]], T.d, .035); R(g, 1.14, -.28, .26, .72, .05, SALT_D); R(g, 1.1, -.34, .34, .13, .03, STEEL); door(g, .3, 1.3, .42, .58); R(g, 1.02, 1.34, .4, .22, .02, '#ffd873');
      P(g, [[1.72, 1.86], [2.3, .72], [2.92, 1.86]], '#fffdf6'); P(g, [[2.3, .72], [2.92, 1.86], [2.4, 1.86]], '#d9d6da', null); P(g, [[1.5, .62], [1.62, .5], [2.36, .74], [2.28, .92]], STEEL); L(g, [[1.6, .62], [2.26, .82]], ORE, .07); R(g, 1.95, 1.62, .9, .28, .05, CANVAS_D);
    },
    camp(g, T) { // 两顶帐篷，一堆木箱
      const tent = (x, y, f, l, d) => { P(g, [[x, y + .72], [x + .22, y], [x + 1.02, y], [x + 1.24, y + .72]], f); P(g, [[x, y + .72], [x + .22, y], [x + .62, y], [x + .62, y + .72]], l, null); P(g, [[x + .42, y + .72], [x + .62, y + .2], [x + .82, y + .72]], '#40364a'); L(g, [[x + .22, y], [x + 1.02, y]], INK, .06); P(g, [[x, y + .72], [x + .22, y], [x + 1.02, y], [x + 1.24, y + .72]], null); };
      tent(.62, .18, CANVAS_D, CANVAS, 0); tent(.08, .98, T.m, T.l, 0); R(g, 1.42, 1.28, .38, .36, .03, '#a9834f'); R(g, 1.5, 1.52, .4, .34, .03, '#c39a60'); L(g, [[1.5, 1.52], [1.9, 1.86]], INK, .03); L(g, [[.3, .9], [.3, .06]], INK, .05); P(g, [[.3, .06], [.02, .15], [.3, .3]], T.m);
    },
    shop(g, T) { // 半圆顶的车棚
      wall(g, .08, 1.6, 2.84, 1.28); R(g, .04, .2, 2.92, 1.72, .5, '#b9bfc9'); g.save(); rr(g, .04, .2, 2.92, 1.72, .5); g.clip(); g.fillStyle = '#dfe4ea'; g.fillRect(0, .2, 3, .5); g.fillStyle = '#8c94a2'; g.fillRect(0, 1.5, 3, .45); g.fillStyle = T.m; g.fillRect(1.05, .1, .9, 1.9); g.fillStyle = T.l; g.fillRect(1.05, .1, .9, .6); g.fillStyle = T.d; g.fillRect(1.05, 1.5, .9, .5); g.strokeStyle = 'rgba(43,40,54,.35)'; g.lineWidth = .03; g.beginPath(); for (let x = .28; x < 3; x += .26) { g.moveTo(x, .1); g.lineTo(x, 2); } g.stroke(); g.restore(); R(g, .04, .2, 2.92, 1.72, .5, null);
      R(g, .62, 2.06, 1.76, .82, .05, '#3a3342'); for (let y = 2.2; y < 2.5; y += .13) L(g, [[.68, y], [2.32, y]], STEEL, .05); for (let x = .66; x < 2.3; x += .3) P(g, [[x, 2.82], [x + .14, 2.82], [x + .22, 2.9], [x + .08, 2.9]], '#f1c53a', null); R(g, .2, 2.2, .26, .2, .02, '#ffd873'); R(g, 2.54, 2.2, .26, .2, .02, '#ffd873');
    },
    lab(g, T) { // 圆塔，顶上开着缝的天文圆顶
      wall(g, .3, .95, 1.4, .95); P(g, [[.3, 1.05], [.3, .95], [1.7, .95], [1.7, 1.05]], T.d, null); O(g, 1, .78, .8, T.m, INK, .045, .68); O(g, .78, .55, .42, T.l, null, 0, .3); P(g, [[.9, .1], [1.24, .14], [1.36, .74], [.98, .74]], '#2f2937'); L(g, [[1.12, .62], [1.62, -.18]], INK, .24); L(g, [[1.12, .62], [1.62, -.18]], STEEL_L, .16); O(g, 1.64, -.21, .1, '#cfeaf2', INK, .035); door(g, .82, 1.36, .36, .52); O(g, .52, 1.4, .1, '#ffd873'); O(g, 1.48, 1.4, .1, '#ffd873');
    },
    gun(g, T) { O(g, .5, .58, .46, SALT_D, INK, .045, .4); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .3; O(g, .5 + Math.cos(a) * .37, .54 + Math.sin(a) * .32, .13, i % 2 ? CANVAS : '#d6bb86', INK, .035, .1); } O(g, .5, .5, .24, STEEL, INK, .04); },
    cannon(g, T) { P(g, [[.06, .45], [.06, .72], [.3, .97], [.7, .97], [.94, .72], [.94, .45]], '#a89d89'); P(g, [[.3, .04], [.7, .04], [.94, .28], [.94, .5], [.7, .76], [.3, .76], [.06, .5], [.06, .28]], SALT); O(g, .5, .4, .3, STEEL, INK, .04); R(g, .38, .8, .24, .1, .02, T.m, INK, .03); },
  };
  const TIP = { hq: [1.5, 1.25], gun: [.5, .45], cannon: [.5, .36] };
  const house = (k, s) => { const K = BLDS[k]; return pic('b' + k + s, K.w + .3, K.h + .9, .15, .75, g => HOUSE[k](g, TEAM[s])); };
  function building(g, b, t, o = {}) {
    const p = house(b.k, b.side); g.save(); g.translate(b.x, b.y); g.fillStyle = 'rgba(52,44,66,.26)'; P(g, [[.15, b.h], [b.w, b.h], [b.w + .5, b.h - .3], [b.w + .5, .55], [b.w, .2], [.2, .4]], 'rgba(52,44,66,.24)', null);
    if (b.up < 1) { // 盖到一半：从下往上长出来，外面搭着架子
      const top = -.75 + (b.h + .75) * (1 - b.up); R(g, .06, .1, b.w - .12, b.h - .15, .06, 'rgba(120,108,90,.35)', 'rgba(43,40,54,.4)', .04); g.save(); g.beginPath(); g.rect(-.2, top, b.w + .4, b.h + .2 - top); g.clip(); put(g, p); g.restore();
      for (let x = .08; x <= b.w; x += (b.w - .16) / Math.max(1, b.w)) L(g, [[x, b.h - .05], [x, Math.max(-.3, top - .25)]], '#a9834f', .06); L(g, [[.02, Math.max(-.2, top)], [b.w - .02, Math.max(-.2, top)]], '#c39a60', .08); g.restore(); return;
    }
    put(g, p);
    if (b.k === 'hq') { const x = 2.62, f = i => Math.sin(t * 3.4 - i * 1.3) * .045 * i; L(g, [[x, .62], [x, -.62]], INK, .06); g.beginPath(); g.moveTo(x, -.62); for (let i = 1; i < 5; i++) g.lineTo(x + i * .17, -.62 + f(i)); for (let i = 4; i >= 0; i--) g.lineTo(x + i * .17, -.24 + f(i)); g.closePath(); g.fillStyle = TEAM[b.side].l; g.fill(); g.strokeStyle = INK; g.lineWidth = .04; g.stroke(); }
    if (b.k === 'mill') for (let i = 0; i < 3; i++) { const q = (t * .35 + i / 3) % 1; g.globalAlpha = .5 * (1 - q); O(g, 1.27 + q * .5, -.4 - q * 1.1, .12 + q * .22, '#fff', null); g.globalAlpha = 1; }
    if (TIP[b.k]) { const f = t - o.fired; g.save(); g.translate(...TIP[b.k]); g.rotate(b.ta); if (f >= 0 && f < .2) g.translate(-(1 - f / .2) * .1, 0); if (b.k === 'hq') g.scale(1.25, 1.25); put(g, pic(b.k + 'T' + b.side, 1.7, .9, .55, .45, q => TOP[b.k](q, TEAM[b.side]))); g.restore(); }
    const h = b.hp / b.max; if (h < .5) for (let i = 0; i < (h < .25 ? 3 : 1); i++) { const q = (t * .6 + i * .37) % 1, x = b.w * (.3 + .25 * i), y = b.h * .35; g.globalAlpha = .55 * (1 - q); O(g, x + q * .4, y - q * 1.3, .14 + q * .3, '#4a4450', null); g.globalAlpha = .9; P(g, [[x - .14, y + .05], [x + Math.sin(t * 11 + i) * .07, y - .32], [x + .14, y + .05]], '#ff9a2e', null); g.globalAlpha = 1; }
    g.restore();
  }

  // ---------- 占点 ----------
  function point(g, p, t) {
    const T = TEAM[p.side < 0 ? 2 : p.side]; g.save(); g.translate(p.cx, p.cy); O(g, .25, .2, 1, 'rgba(52,44,66,.2)', null, 0, .7);
    if (p.k === 'tower') { for (const x of [-.62, .62]) L(g, [[x, .8], [x * .55, -1.1]], '#7d6240', .13); L(g, [[-.55, .35], [.5, -.3]], '#a9834f', .07); L(g, [[.55, .35], [-.5, -.3]], '#a9834f', .07); R(g, -.62, -1.4, 1.24, .5, .05, '#c39a60'); P(g, [[-.78, -1.38], [0, -1.98], [.78, -1.38]], T.m); P(g, [[-.78, -1.38], [0, -1.98], [0, -1.38]], T.l, null); const a = Math.sin(t * .7) * .4; O(g, a, -1.13, .13, '#ffd873', INK, .035); }
    else { const s = p.k === 'big' ? 1.12 : .92, w = p.side >= 0 ? t * 2.2 : 0; g.scale(s, s); O(g, 0, .3, .92, '#d9d2c2', INK, .045, .62); O(g, 0, .27, .7, SALT, INK, .035, .46); O(g, 0, .27, .5, p.side >= 0 ? ORE : '#c9677f', INK, .035, .32); O(g, -.14, .2, .12, '#fff', null, 0, .06); for (const x of [-.72, .72]) L(g, [[x, .5], [x * .3, -1]], '#7d6240', .11); L(g, [[0, -.95], [0, .2]], INK, .035); L(g, [[-.24, -.95], [.24, -.95]], '#7d6240', .12); g.translate(0, -1.02); for (let i = 0; i < 6; i++) { const a = w + i * TAU / 6; P(g, [[0, 0], [Math.cos(a - .2) * .62, Math.sin(a - .2) * .62], [Math.cos(a + .2) * .62, Math.sin(a + .2) * .62]], i % 2 ? T.l : T.m, INK, .035); } O(g, 0, 0, .1, STEEL_L, INK, .035); }
    g.restore();
  }

  // ---------- 晶盐：一丛斜着长的晶柱，挖掉一点矮一点 ----------
  const SHARD = [[[-.2, .12, .5, -.25], [.08, .2, .72, .1], [.26, .1, .4, .4]], [[-.24, .2, .42, -.45], [-.02, .08, .74, -.08], [.2, .22, .52, .3]], [[-.12, .22, .62, -.2], [.18, .12, .58, .25], [-.3, .06, .34, -.5]]];
  function ore(g, i, k) { const x = i % N + .5, y = Math.floor(i / N) + .5, v = (i * 7 + (i >> 3)) % 3, z = Math.max(1, Math.ceil(k * 3)); const p = pic('ore' + v + z, 1.3, 1.4, .65, .95, q => { const s = .45 + z * .19; O(q, .06, .2, .42 * s, 'rgba(52,44,66,.22)', null, 0, .2 * s); for (const [a, b, h, l] of SHARD[v]) { const H = h * s * 1.2, W = .13 * s + .03, tx = a * s + l * H * .7, ty = b * s - H; P(q, [[a * s - W, b * s], [tx - W * .8, ty + W], [tx, ty - W * .6], [tx + W * .8, ty + W * 1.2], [a * s + W, b * s + .04]], ORE, ORE_D, .04); P(q, [[a * s - W * .7, b * s], [tx - W * .6, ty + W], [tx, ty - W * .3], [a * s, b * s]], ORE_L, null); } }); g.drawImage(p.c, x - p.ox, y - p.oy, p.w, p.h); }

  // ---------- 地面：白盐壳裂成一块一块，粉色的盐水，黑石头。每局画一次 ----------
  function ground(G) {
    const S = 22, W = N * S, Z = 30, lo = cvs(W, W), g = lo.getContext('2d'), im = g.createImageData(W, W), d = im.data, rnd = Kit.rng(G.seed + 5);
    const nz = Float32Array.from({ length: 4096 }, rnd), noise = (x, y) => { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, h = (i, j) => nz[(i & 63) * 64 + (j & 63)], s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v); return (h(a, b) * (1 - s) + h(a + 1, b) * s) * (1 - t) + (h(a, b + 1) * (1 - s) + h(a + 1, b + 1) * s) * t; };
    const mask = t => Float32Array.from(G.ter, v => v === t ? 1 : 0), wet = mask(C.BRINE), rock = mask(C.ROCK), at = (m, x, y) => m[Math.min(N - 1, Math.max(0, y)) * N + Math.min(N - 1, Math.max(0, x))];
    const smp = (m, x, y) => { x -= .5; y -= .5; const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b; return (at(m, a, b) * (1 - u) + at(m, a + 1, b) * u) * (1 - v) + (at(m, a, b + 1) * (1 - u) + at(m, a + 1, b + 1) * u) * v; };
    const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    for (let j = 0, o = 0; j < W; j++) for (let i = 0; i < W; i++, o += 4) {
      const x = (i + .5) / S, y = (j + .5) / S, n = noise(x * 1.7, y * 1.7), f = noise(x * 6, y * 6), big = noise(x * .22 + 9, y * .22), wob = (n - .5) * .34 + (f - .5) * .14, r = smp(rock, x, y) + wob * .8, w = smp(wet, x, y) + wob;
      let c = mix([226, 219, 204], [241, 236, 224], big * .75 + f * .25); c = mix(c, [214, 190, 170], Math.max(0, big - .62) * 1.1);
      if (w > .3) c = mix(c, [255, 252, 246], Math.min(1, (w - .3) * 7)); // 水边一圈白盐
      if (w > .47) c = mix([243, 176, 180], [203, 104, 132], Math.min(1, (w - .47) * 1.9 + (n - .5) * .2)); if (w > .47 && w < .53) c = mix(c, [255, 240, 236], .7);
      const sh = smp(rock, x - .42, y - .42) + wob * .8; if (sh > .47 && r < .47) c = mix(c, [96, 80, 112], .36);
      if (r > .47) { const e = smp(rock, x + .16, y + .16) - smp(rock, x - .16, y - .16), l = .5 + e * 1.1 + (n - .5) * .5 + (f - .5) * .3; c = mix([58, 52, 68], [142, 130, 142], Math.max(0, Math.min(1, l))); if (Math.sin((y + n * 1.4) * 9) > .72) c = mix(c, [36, 32, 46], .3); if (r < .56) c = mix(c, [40, 35, 50], .5); if (r > .8) c = mix(c, [214, 206, 208], Math.max(0, big + f * .3 - .75) * .9); }
      d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    const hi = cvs(N * Z, N * Z), h = hi.getContext('2d'); h.imageSmoothingQuality = 'high'; h.drawImage(lo, 0, 0, N * Z, N * Z); h.scale(Z, Z);
    // 六边形的盐壳：顶点随便挪一挪，看起来像自己裂的
    const A = 1.15, HH = A * Math.sqrt(3), jit = (x, y) => { const a = Math.round(x * 20), b = Math.round(y * 20), q = nz[(a * 31 + b * 17) & 4095], e = nz[(a * 13 + b * 47 + 99) & 4095]; return [x + (q - .5) * .62, y + (e - .5) * .62]; }, dry = (x, y) => C.free(G, x, y) || G.occ[C.cell(x, y)];
    const seg = []; for (let q = -1; q * A * 1.5 < N + 2; q++) for (let r = -1; r * HH < N + 2; r++) { const cx = q * A * 1.5, cy = r * HH + (q & 1 ? HH / 2 : 0), v = [0, 1, 2, 3].map(k => jit(cx + A * Math.cos(k * TAU / 6), cy + A * Math.sin(k * TAU / 6))); for (let k = 0; k < 3; k++) { const [a, b] = [v[k], v[k + 1]]; if (dry((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) && dry(...a) && dry(...b)) seg.push([a, b]); } }
    for (const [c, lw, o] of [['rgba(150,134,120,.34)', .1, .05], ['rgba(255,254,250,.95)', .085, 0]]) { h.strokeStyle = c; h.lineWidth = lw; h.lineCap = 'round'; h.beginPath(); for (const [a, b] of seg) { h.moveTo(a[0] + o, a[1] + o); h.lineTo(b[0] + o, b[1] + o); } h.stroke(); }
    return hi;
  }

  // 按钮上的小图
  const icons = {};
  function icon(k, s = 0) {
    const key = k + s; if (icons[key]) return icons[key]; const c = cvs(112, 84), g = c.getContext('2d');
    if (BLDS[k]) { const K = BLDS[k], z = Math.min(100 / (K.w + .3), 78 / (K.h + .8)); g.translate(56 - K.w * z / 2, 80 - K.h * z); g.scale(z, z); building(g, { k, side: s, x: 0, y: 0, w: K.w, h: K.h, up: 1, hp: 1, max: 1, ta: -.6, a: 0 }, 1, { fired: -9 }); }
    else { const z = isMan(k) ? 118 : k === 'arty' ? 46 : 56; g.translate(k === 'arty' ? 46 : 54, UNITS[k].fly ? 58 : 44); g.scale(z, z); unit(g, { k, side: s, id: 1, a: -.35, ta: -.35, mv: 0, load: k === 'harv' ? 100 : 0 }, 0, 0, 1, { fired: -9 }); }
    return icons[key] = c.toDataURL();
  }
  return { TEAM, INK, ORE, ORE_L, unit, building, point, ore, ground, icon, cvs, house, put, O, R, P, L, rr };
})();
