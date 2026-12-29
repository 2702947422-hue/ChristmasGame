// 本喵没有推的规则：物理、猫、主人和关卡。不碰页面，node 里也能跑。
// 长度单位大约是半米，y 往下为正，地面是 y = 0。要调难度，改 LEVELS（东西、任务、主人多久看一眼）和 FEEL（猫的手感）。
(() => {
  'use strict';
  const FEEL = { run: 4, jump: 12.6, g: 31, paw: .26, reach: 1.15 }, TIME = 90, LIVES = 3;
  // ---------- 能推的东西：w h 大小（r 是圆的），m 重量，f 撞多快会碎（没有就是摔不碎），e 弹性 ----------
  const KINDS = {
    cup: { n: '马克杯', w: .36, h: .38, m: .5, f: 3.200 }, glass: { n: '玻璃杯', w: .28, h: .44, m: .35, f: 2.600 }, vase: { n: '花瓶', w: .46, h: .92, m: 1.1, f: 3 }, big: { n: '大花瓶', w: .64, h: 1.25, m: 2.4, f: 3 },
    remote: { n: '遥控器', w: .6, h: .15, m: .3 }, book: { n: '书', w: .8, h: .19, m: .7 }, tome: { n: '精装书', w: .22, h: .92, m: .6 }, cactus: { n: '仙人掌', w: .42, h: .66, m: .8, f: 3 }, lamp: { n: '台灯', w: .54, h: 1, m: 1, f: 3 },
    pens: { n: '笔筒', w: .3, h: .46, m: .4, f: 3.400 }, frame: { n: '相框', w: .56, h: .66, m: .6, f: 3 }, egg: { n: '鸡蛋', r: .15, m: .2, f: 2 }, plate: { n: '盘子', w: .74, h: .1, m: .4, f: 2.800 }, bowl: { n: '碗', w: .52, h: .28, m: .5, f: 3 },
    jar: { n: '果酱罐', w: .38, h: .52, m: .8, f: 3.300 }, ball: { n: '篮球', r: .38, m: .7, e: .72 }, globe: { n: '地球仪', w: .62, h: .86, m: 1, f: 3.200 }, clock: { n: '闹钟', w: .44, h: .46, m: .6, f: 3 }, cake: { n: '蛋糕', w: .9, h: .5, m: 1, f: 2.400 },
    scent: { n: '香水', w: .26, h: .4, m: .3, f: 2.600 }, cream: { n: '面霜', w: .32, h: .22, m: .3, f: 3 }, block: { n: '积木', w: .4, h: .4, m: .3 }, bauble: { n: '圣诞球', r: .19, m: .2, f: 2.400 }, orange: { n: '橘子', r: .22, m: .4, e: .25 },
    candy: { n: '糖果盒', w: .8, h: .34, m: .9, f: 3 }, pot: { n: '茶壶', w: .62, h: .5, m: 1, f: 2.800 }, toy: { n: '手办', w: .34, h: .62, m: .3, f: 3 }, bottle: { n: '酱油瓶', w: .26, h: .8, m: .8, f: 2.800 }, phone: { n: '手机', w: .22, h: .42, m: .3, f: 2.800 }, plant: { n: '绿萝', w: .5, h: .8, m: 1, f: 3 },
  };

  // ---------- 关卡 ----------
  // plats：[样子, 左边 x, 台面高, 宽]，cat 能站的地方；things：[东西, 第几个台面（-1 是地上）, 离左边多远]，摆在同一处会自己摞起来
  // need 推下去几样过关；task 第二颗星；owner：坐在哪；look：隔几秒看一眼
  const LEVELS = [
    { n: '茶几', w: 13, wall: 0, seat: 9.600, look: [6, 9], need: 4, task: ['break', 'vase'], tip: '走到杯子旁边，伸爪子推。主人回头的时候别动，松开手就会装睡。',
      plats: [['table', 1.600, 1.300, 3.600], ['cabinet', 6, 2.400, 1.900]], things: [['cup', 0, .5], ['remote', 0, 1.500], ['book', 0, 2.700], ['glass', 0, 3.300], ['vase', 1, .6], ['frame', 1, 1.400]] },
    { n: '厨房重地', w: 14, wall: 1, seat: 11.600, look: [5, 8], need: 6, task: ['combo', 3], tip: '东西一碎，主人马上回头。推完就赶紧装睡。连着推下去几样，算连击。',
      plats: [['counter', .8, 1.800, 5], ['shelf', 1.400, 3.900, 3.600], ['table', 7, 1.400, 2.800]], things: [['egg', 0, .5], ['egg', 0, 1], ['egg', 0, 1.500], ['bottle', 0, 3.200], ['bowl', 0, 4.400], ['plate', 1, .6], ['plate', 1, .6], ['plate', 1, .6], ['jar', 1, 1.900], ['jar', 1, 2.900], ['cake', 2, 1.400]] },
    { n: '书房', w: 14, wall: 2, seat: 6.800, look: [5, 8], need: 7, task: ['chain', 3], tip: '推倒一排书的第一本，后面的会跟着倒。被别的东西砸下去的，也算你的本事。',
      plats: [['shelf', .8, 3.600, 4.200], ['desk', 9, 1.700, 3.800], ['cabinet', 3.400, 1.700, 1.900], ['shelf', 9.600, 3.900, 3]], things: [['tome', 0, .5], ['tome', 0, 1.050], ['tome', 0, 1.600], ['tome', 0, 2.150], ['tome', 0, 2.700], ['toy', 0, 3.700], ['pens', 1, .5], ['lamp', 1, 1.500], ['cup', 1, 2.700], ['globe', 2, .9], ['cactus', 3, .5], ['clock', 3, 1.600], ['book', 3, 2.400]] },
    { n: '扫地机器人', w: 15, wall: 0, seat: 11.800, look: [5, 7.500], need: 7, robot: 5, task: ['robot'], tip: '把东西砸到扫地机器人头上，它会发疯，满屋子乱撞，柜子上的东西也跟着晃。',
      plats: [['table', 1, 1.400, 3.400], ['cabinet', 5.600, 2.500, 2], ['shelf', 1.800, 3.700, 2.800], ['shelf', 8.600, 3.900, 2.600]], things: [['cup', 0, .6], ['book', 0, 1.700], ['cup', 0, 1.700], ['glass', 0, 2.900], ['vase', 1, .5], ['jar', 1, 1.500], ['plant', 2, .5], ['clock', 2, 1.500], ['toy', 2, 2.300], ['vase', 3, .6], ['cactus', 3, 1.800]] },
    { n: '起风了', w: 15, wall: 3, seat: 7.400, look: [4.500, 7], need: 8, fan: [0, .5, 1], task: ['fan', 3], tip: '拍一下电风扇，它会吹五秒，轻的东西都坐不住。',
      plats: [['desk', .8, 1.800, 4.800], ['shelf', 1.400, 3.900, 3.200], ['cabinet', 9.600, 2.300, 2], ['table', 12, 1.400, 2.200]], things: [['pens', 0, 1.700], ['toy', 0, 2.400], ['scent', 0, 3], ['glass', 0, 3.600], ['frame', 0, 4.300], ['cactus', 1, .5], ['jar', 1, 1.500], ['clock', 1, 2.500], ['vase', 2, .5], ['phone', 2, 1.400], ['bowl', 3, .6], ['cup', 3, 1.500]] },
    { n: '梳妆台', w: 13, wall: 4, seat: 9.800, look: [3.500, 5.500], need: 9, task: ['combo', 5], tip: '她今天要出门，隔一会儿就回头看一眼。小瓶子挨得近，一爪子能扫好几个。',
      plats: [['desk', 1, 1.700, 4.600], ['shelf', 1.300, 3.800, 2], ['shelf', 4.300, 3.800, 1.900], ['cabinet', 6.500, 2.300, 1.500]], things: [['scent', 0, .4], ['scent', 0, .75], ['cream', 0, 1.150], ['cream', 0, 1.550], ['scent', 0, 2], ['lamp', 0, 2.700], ['scent', 0, 3.400], ['cream', 0, 3.800], ['scent', 0, 4.200], ['plant', 1, .5], ['frame', 1, 1.400], ['toy', 2, .5], ['clock', 2, 1.300], ['vase', 3, .7]] },
    { n: '儿童房', w: 15, wall: 5, seat: 8.400, look: [4.500, 7], need: 10, task: ['ball', 3], tip: '架子顶上有个篮球。让它滚下来，看它能撞翻多少东西。',
      plats: [['shelf', .8, 4, 3.200], ['table', 4.200, 1.300, 3], ['cabinet', 10.600, 2, 2.200], ['shelf', 11.400, 4, 2.800], ['shelf', 4.700, 2.900, 2]], things: [['ball', 0, .6], ['toy', 0, 1.800], ['toy', 0, 2.400], ['block', 1, .5], ['block', 1, .5], ['block', 1, .5], ['cup', 1, 1.300], ['block', 1, 2.200], ['block', 1, 2.200], ['globe', 2, .6], ['toy', 2, 1.600], ['ball', 3, .6], ['clock', 3, 1.500], ['block', 3, 2.200], ['book', 4, .7], ['toy', 4, 1.500]] },
    { n: '圣诞树', w: 14, wall: 6, seat: 10.800, look: [4.500, 6.500], need: 11, tree: 4.400, task: ['kind', 'bauble', 6], tip: '圣诞树的树枝能爬。一树的球，这谁忍得住。',
      plats: [['branch', 2.700, 1.400, 3.400], ['branch', 3.050, 2.800, 2.700], ['branch', 3.500, 4.100, 1.800], ['cabinet', 7, 2.200, 2], ['table', .3, 1.200, 1.700]], things: [['bauble', 0, .3], ['bauble', 0, .9], ['bauble', 0, 2.500], ['bauble', 0, 3.100], ['bauble', 1, .3], ['bauble', 1, 1.900], ['bauble', 1, 2.400], ['bauble', 2, .3], ['bauble', 2, 1.500], ['candy', 3, .6], ['frame', 3, 1.500], ['cup', 4, .4], ['cake', 4, 1.100]] },
    { n: '办年货', w: 16, wall: 7, seat: 7.700, look: [4, 6], need: 12, robot: 4, task: ['robot'], tip: '年货摆了一屋子。橘子一滚，扫地机器人就该头疼了。',
      plats: [['table', .8, 1.400, 4.200], ['shelf', 1.300, 3.600, 3.200], ['cabinet', 9.800, 2.400, 2], ['desk', 12.300, 1.500, 3], ['shelf', 12.700, 3.800, 2.500]], things: [['orange', 0, .5], ['orange', 0, 1], ['orange', 0, 1.500], ['candy', 0, 2.300], ['pot', 0, 3.200], ['cup', 0, 3.850], ['big', 1, .6], ['jar', 1, 1.500], ['jar', 1, 2], ['candy', 1, 2.700], ['vase', 2, .5], ['orange', 2, 1.400], ['bottle', 3, .5], ['bottle', 3, 1], ['bowl', 3, 1.800], ['bowl', 3, 1.800], ['plate', 3, 2.600], ['plate', 3, 2.600], ['big', 4, .6], ['clock', 4, 1.700]] },
    { n: '全家福', w: 18, wall: 0, seat: 9.200, look: [3.500, 5.500], need: 16, robot: 6, fan: [3, .45, 1], task: ['combo', 7], tip: '最后一间屋子，什么都有。让这个家，再也没有完整的杯子。',
      plats: [['table', .8, 1.400, 3.400], ['shelf', 1.200, 3.600, 3.400], ['cabinet', 5.400, 2.500, 2], ['desk', 11.600, 1.700, 5], ['shelf', 12, 3.900, 4.200]], things: [['cup', 0, .5], ['cup', 0, 1], ['pot', 0, 1.800], ['plate', 0, 2.700], ['plate', 0, 2.700], ['plate', 0, 2.700], ['tome', 1, .5], ['tome', 1, 1.050], ['tome', 1, 1.600], ['ball', 1, 2.300], ['vase', 1, 3], ['big', 2, .5], ['frame', 2, 1.400], ['toy', 3, 1.500], ['scent', 3, 2], ['phone', 3, 2.450], ['glass', 3, 2.900], ['lamp', 3, 3.500], ['cake', 3, 4.350], ['cactus', 4, .5], ['globe', 4, 1.300], ['jar', 4, 2.100], ['egg', 4, 2.700], ['egg', 4, 3.100], ['bottle', 4, 3.700]] },
  ];

  // ---------- 物理：凸多边形和圆，逐个接触算冲量 ----------
  const G = 15, STEP = 1 / 120;
  function body(kind, x, y) {
    const K = KINDS[kind], b = { kind, x, y, a: 0, vx: 0, vy: 0, w: 0, m: K.m, im: 1 / K.m, fr: .5, e: K.e || .08, awake: 0, still: 0, on: true, fell: false, by: 0 };
    if (K.r) { b.r = K.r; b.R = K.r; b.ii = 1 / (.5 * K.m * K.r * K.r); b.fr = .45; b.hh = K.r; } else { const p = K.w / 2, q = K.h / 2; b.poly = [[-p, -q], [p, -q], [p, q], [-p, q]]; b.R = Math.hypot(p, q); b.ii = 1 / (K.m * (K.w * K.w + K.h * K.h) / 12); b.hh = q; }
    return b;
  }
  const slab = (x, y, w, h) => ({ x: x + w / 2, y: y + h / 2, a: 0, vx: 0, vy: 0, w: 0, im: 0, ii: 0, fr: .55, e: 0, fixed: true, poly: [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], R: Math.hypot(w, h) / 2 });
  const place = b => { const c = Math.cos(b.a), s = Math.sin(b.a); b.v = b.poly.map(([x, y]) => [b.x + c * x - s * y, b.y + s * x + c * y]); };
  function split(A, B) { // A 的哪条边离 B 最远
    let best = -1e9, at = 0; const n = A.v.length;
    for (let i = 0; i < n; i++) { const p = A.v[i], q = A.v[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (q[1] - p[1]) / l, ny = -(q[0] - p[0]) / l; let low = 1e9; for (const v of B.v) low = Math.min(low, (v[0] - p[0]) * nx + (v[1] - p[1]) * ny); if (low > best) { best = low; at = i; if (best > 0) break; } }
    return [best, at];
  }
  function touch(A, B, out) {
    if (A.r && B.r) { const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1e-6; if (d < A.r + B.r) out.push({ A, B, nx: dx / d, ny: dy / d, px: A.x + dx / d * A.r, py: A.y + dy / d * A.r, s: d - A.r - B.r, n: 0, t: 0 }); return; }
    if (A.r || B.r) {
      const c = A.r ? A : B, p = A.r ? B : A, n = p.v.length; let best = -1e9, at = 0;
      for (let i = 0; i < n; i++) { const u = p.v[i], q = p.v[(i + 1) % n], l = Math.hypot(q[0] - u[0], q[1] - u[1]), s = ((c.x - u[0]) * (q[1] - u[1]) - (c.y - u[1]) * (q[0] - u[0])) / l; if (s > best) { best = s; at = i; } }
      if (best > c.r) return; const u = p.v[at], q = p.v[(at + 1) % n], ex = q[0] - u[0], ey = q[1] - u[1], l2 = ex * ex + ey * ey, k = Math.max(0, Math.min(1, ((c.x - u[0]) * ex + (c.y - u[1]) * ey) / l2)), hx = u[0] + ex * k, hy = u[1] + ey * k; let nx, ny, s;
      if (best > 0) { const d = Math.hypot(c.x - hx, c.y - hy); if (d > c.r) return; nx = (c.x - hx) / (d || 1); ny = (c.y - hy) / (d || 1); s = d - c.r; } else { const l = Math.sqrt(l2); nx = ey / l; ny = -ex / l; s = best - c.r; }
      out.push(A === p ? { A, B, nx, ny, px: hx, py: hy, s, n: 0, t: 0 } : { A, B, nx: -nx, ny: -ny, px: hx, py: hy, s, n: 0, t: 0 }); return;
    }
    const [sa, ia] = split(A, B); if (sa > 0) return; const [sb, ib] = split(B, A); if (sb > 0) return;
    const flip = sb > sa + .002, P = flip ? B : A, Q = flip ? A : B, i = flip ? ib : ia, n = P.v.length, p1 = P.v[i], p2 = P.v[(i + 1) % n], l = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), tx = (p2[0] - p1[0]) / l, ty = (p2[1] - p1[1]) / l, nx = ty, ny = -tx;
    let low = 1e9, j = 0; for (let k = 0; k < Q.v.length; k++) { const u = Q.v[k], q = Q.v[(k + 1) % Q.v.length], d = (q[1] - u[1]) * nx - (q[0] - u[0]) * ny; const ln = d / Math.hypot(q[0] - u[0], q[1] - u[1]); if (ln < low) { low = ln; j = k; } }
    let seg = [Q.v[j], Q.v[(j + 1) % Q.v.length]];
    for (const [ox, oy, sx, sy] of [[p1[0], p1[1], tx, ty], [p2[0], p2[1], -tx, -ty]]) { const d0 = (seg[0][0] - ox) * sx + (seg[0][1] - oy) * sy, d1 = (seg[1][0] - ox) * sx + (seg[1][1] - oy) * sy, r = []; if (d0 >= 0) r.push(seg[0]); if (d1 >= 0) r.push(seg[1]); if (d0 * d1 < 0) { const k = d0 / (d0 - d1); r.push([seg[0][0] + (seg[1][0] - seg[0][0]) * k, seg[0][1] + (seg[1][1] - seg[0][1]) * k]); } if (r.length < 2) return; seg = r; }
    for (const u of seg) { const s = (u[0] - p1[0]) * nx + (u[1] - p1[1]) * ny; if (s <= 0) out.push({ A, B, nx: flip ? -nx : nx, ny: flip ? -ny : ny, px: u[0], py: u[1], s, n: 0, t: 0 }); }
  }
  const quiet = b => b.fixed || !b.awake;
  function wake(b) { if (!b.fixed) { b.awake = 1; b.still = 0; } }
  function wakeNear(g, x, y, r) { for (const b of g.things) if (b.on && Math.hypot(b.x - x, b.y - y) < r + b.R) wake(b); }

  function physics(g, h) {
    const list = g.things.filter(b => b.on), all = [...g.slabs, ...list], C = [];
    for (const b of list) if (b.awake) { b.vy += G * h; if (g.fanT > 0 && g.wind(b)) b.vx += g.wind(b) * h; b.vx *= 1 - .1 * h; b.w *= 1 - .6 * h; }
    for (const b of all) if (b.poly && (!b.v || !quiet(b) || b.moving)) place(b);
    for (let i = 0; i < all.length; i++) for (let j = Math.max(i + 1, g.slabs.length); j < all.length; j++) { const A = all[i], B = all[j]; if (quiet(A) && quiet(B) && !A.moving) continue; if (!(A.fixed && !A.r) && Math.hypot(A.x - B.x, A.y - B.y) > A.R + B.R + .02) continue; if (A.one && B.y > A.y - .02 && B.vy <= 0) continue; const n = C.length; touch(A, B, C); if (C.length > n) { const v = Math.hypot(A.vx - B.vx, A.vy - B.vy); if (v > .3) { if (quiet(B)) wake(B); if (quiet(A)) wake(A); } } }
    const IM = b => quiet(b) ? 0 : b.im, II = b => quiet(b) ? 0 : b.ii;
    for (const c of C) {
      const { A, B } = c; c.ax = c.px - A.x; c.ay = c.py - A.y; c.bx = c.px - B.x; c.by = c.py - B.y; const ra = c.ax * c.ny - c.ay * c.nx, rb = c.bx * c.ny - c.by * c.nx, ta = c.ax * c.nx + c.ay * c.ny, tb = c.bx * c.nx + c.by * c.ny;
      c.im = IM(A) + IM(B) + II(A) * ra * ra + II(B) * rb * rb; c.it = IM(A) + IM(B) + II(A) * ta * ta + II(B) * tb * tb; if (!c.im) continue; c.mu = Math.sqrt(A.fr * B.fr);
      const vx = B.vx - B.w * c.by - A.vx + A.w * c.ay, vy = B.vy + B.w * c.bx - A.vy - A.w * c.ax, vn = vx * c.nx + vy * c.ny; c.bias = Math.min(4, Math.max(0, -c.s - .006) * .18 / h) + (vn < -1.2 ? -vn * Math.max(A.e, B.e) : 0); if (vn < -1) hit(g, A, B, -vn, c);
    }
    for (let k = 0; k < 10; k++) for (const c of C) {
      if (!c.im) continue; const { A, B } = c, iA = IM(A), iB = IM(B), jA = II(A), jB = II(B); let vx = B.vx - B.w * c.by - A.vx + A.w * c.ay, vy = B.vy + B.w * c.bx - A.vy - A.w * c.ax;
      const push = (x, y) => { A.vx -= x * iA; A.vy -= y * iA; A.w -= (c.ax * y - c.ay * x) * jA; B.vx += x * iB; B.vy += y * iB; B.w += (c.bx * y - c.by * x) * jB; };
      let d = (c.bias - (vx * c.nx + vy * c.ny)) / c.im; const o = c.n; c.n = Math.max(0, o + d); d = c.n - o; push(c.nx * d, c.ny * d);
      vx = B.vx - B.w * c.by - A.vx + A.w * c.ay; vy = B.vy + B.w * c.bx - A.vy - A.w * c.ax; let f = -(vx * -c.ny + vy * c.nx) / c.it; const p = c.t, m = c.mu * c.n; c.t = Math.max(-m, Math.min(m, p + f)); f = c.t - p; push(-c.ny * f, c.nx * f);
    }
    for (const b of list) if (b.awake) { b.x += b.vx * h; b.y += b.vy * h; b.a += b.w * h; if (Math.abs(b.vx) + Math.abs(b.vy) < .09 && Math.abs(b.w) < .12) { if ((b.still += h) > .45) { b.awake = 0; b.vx = b.vy = b.w = 0; } } else b.still = 0; }
  }
  function hit(g, A, B, v, c) { // 撞上了：够快就碎；砸到扫地机器人它会发疯
    for (const [b, o] of [[A, B], [B, A]]) {
      if (b.fixed) { if (b.robot && v > 2.200 && !g.robot.mad) { g.robot.mad = 7; g.stat.robot++; g.ev.push({ t: 'mad', x: b.x, y: b.y }); } continue; }
      if (o.robot && v > .8 && g.robot.mad) b.by = 2; if (!o.fixed && o.awake && v > .9) { if (!b.fell) b.by = Math.max(b.by, o.kind === 'ball' ? 3 : 1); } // 被别的东西带倒的
      if (v > 1.600) g.ev.push({ t: 'thud', v, x: c.px, y: c.py, kind: b.kind }); const K = KINDS[b.kind]; if (K.f && v > K.f && b.on) b.dead = v;
    }
  }

  // ---------- 开一关 ----------
  function create(i) {
    const L = LEVELS[i], g = { i, L, t: 0, ev: [], over: '', left: TIME, lives: LIVES, combo: 0, comboT: 0, fanT: 0, stat: { n: 0, combo: 0, chain: 0, robot: 0, fan: 0, ball: 0, kind: {}, caught: 0 }, things: [], slabs: [slab(-2, 0, L.w + 4, 1), slab(-1, -14, 1, 15), slab(L.w, -14, 1, 15)] };
    g.plats = L.plats.map(([t, x, h, w], k) => { const s = slab(x, -h, w, t === 'branch' ? .1 : .16); if (t === 'branch') s.fr = .8; s.one = true; g.slabs.push(s); return { t, x, y: -h, w, k, shake: 0 }; });
    for (const [kind, p, dx] of L.things) {
      const P = p < 0 ? { x: 0, y: 0 } : g.plats[p], b = body(kind, P.x + dx, 0), hw = b.r || KINDS[kind].w / 2; let top = P.y;
      for (const o of g.things) if (o.home === p) { const ow = o.r || KINDS[o.kind].w / 2; if (Math.abs(o.x - b.x) < (hw + ow) * .8) top = Math.min(top, o.y - o.hh); } b.y = top - b.hh; b.home = p; b.id = g.things.length; g.things.push(b);
    }
    if (L.robot) { const s = slab(L.robot - .55, -.34, 1.1, .34); s.robot = s.moving = true; s.fr = .7; g.slabs.push(s); g.robot = { s, dir: 1, mad: 0, x: L.robot }; }
    if (L.fan) { const P = g.plats[L.fan[0]]; g.fan = { x: P.x + L.fan[1], y: P.y, dir: L.fan[2] }; }
    g.wind = b => { const F = g.fan; if (!F) return 0; const d = (b.x - F.x) * F.dir; return d > .2 && d < 5.200 && Math.abs(b.y - F.y + .45) < 1 ? F.dir * 11 * (1 - d / 7) / (.55 + b.m) : 0; };
    g.cat = { x: 1, y: 0, vx: 0, vy: 0, dir: 1, on: true, paw: 0, cool: 0, idle: 1, held: 0, walk: 0, land: 0 }; g.home = L.w > 14 ? .9 : .7; g.cat.x = g.home;
    g.owner = { s: 'busy', t: L.look[0], see: 0 }; for (let k = 0; k < 90; k++) physics(g, STEP); for (const b of g.things) { b.awake = 0; b.vx = b.vy = b.w = 0; } g.ev = []; return g;
  }

  // ---------- 每一步 ----------
  // input：{ x: -1..1, jump, paw }，jump 和 paw 是刚按下的那一下
  function step(g, input, dt) {
    if (g.over) return; g.t += dt; g.left -= dt; g.acc = (g.acc || 0) + dt; const c = g.cat, L = g.L;
    if (g.robot) robot(g, dt); if (g.fanT > 0) { g.fanT -= dt; wakeWind(g); }
    while (g.acc >= STEP) { g.acc -= STEP; physics(g, STEP); }
    // 猫
    c.cool -= dt; c.paw = Math.max(0, c.paw - dt); c.land = Math.max(0, c.land - dt);
    if (c.held > 0) { c.held -= dt; if (c.held <= 0) { c.x = g.home; c.y = 0; c.vx = c.vy = 0; c.on = true; c.idle = 1; } }
    else {
      const want = input.x * FEEL.run; c.vx += (want - c.vx) * Math.min(1, dt * (c.on ? 16 : 7)); if (Math.abs(input.x) > .1) c.dir = Math.sign(input.x); if (input.jump && (c.on || c.off < .1) && !c.up) { c.vy = -FEEL.jump; c.on = false; c.off = 9; c.up = true; g.ev.push({ t: 'jump' }); }
      if (!c.on) { c.vy += FEEL.g * dt; c.off = (c.off || 0) + dt; } const y0 = c.y; c.x = Math.max(.5, Math.min(L.w - .5, c.x + c.vx * dt)); c.y += c.vy * dt; const under = g.plats.filter(p => c.x > p.x - .1 && c.x < p.x + p.w + .1);
      if (c.on) { if (c.y < -.01 && !under.some(p => Math.abs(p.y - c.y) < .02)) { c.on = false; c.off = 0; c.vy = 0; } } else if (c.vy > 0) { const p = under.find(p => y0 <= p.y + .01 && c.y >= p.y), f = p ? p.y : c.y >= 0 ? 0 : null; if (f !== null) { c.y = f; c.vy = 0; c.on = true; c.up = false; c.land = .16; g.ev.push({ t: 'land' }); } }
      if (input.paw && c.cool <= 0) paw(g); const busy = Math.abs(input.x) > .1 || !c.on || c.paw > 0 || Math.abs(c.vx) > .5; c.idle = busy ? 0 : c.idle + dt; c.walk += Math.abs(c.vx) * dt;
    }
    // 东西：碎了、掉地上了
    for (const b of g.things) {
      if (!b.on) continue; if (g.robot && b.awake && g.robot.mad && Math.abs(b.x - g.robot.x) < .9 && b.y > -1) b.by = Math.max(b.by, 2);
      const low = b.y + b.hh > -.12 && b.home >= 0; if (b.dead) { b.on = false; count(g, b); g.ev.push({ t: 'crash', b, x: b.x, y: b.y, v: b.dead }); wakeNear(g, b.x, b.y, 1); noise(g); } else if (low && !b.fell && b.awake) { count(g, b); g.ev.push({ t: 'drop', b, x: b.x, y: b.y }); noise(g); }
    }
    if (g.comboT > 0 && (g.comboT -= dt) <= 0) g.combo = 0;
    owner(g, dt);
    const left = g.things.filter(b => b.on && !b.fell).length; if (!left && !g.endT) g.endT = 1.4; if (g.endT && (g.endT -= dt) <= 0) g.over = 'clear'; if (g.left <= 0) { g.left = 0; g.over = 'time'; } if (g.lives <= 0 && c.held <= .6) g.over = 'caught';
  }
  function count(g, b) {
    if (b.fell) return; b.fell = true; const s = g.stat; s.n++; s.kind[b.kind] = (s.kind[b.kind] || 0) + 1; if (b.by) s.chain++; if (b.by === 3) s.ball++; if (g.fanT > 0 || b.blown) s.fan++; g.combo = g.comboT > 0 ? g.combo + 1 : 1; g.comboT = 3; s.combo = Math.max(s.combo, g.combo);
  }
  function paw(g) {
    const c = g.cat; c.cool = FEEL.paw; c.paw = .2; let got = 0; const x0 = c.dir > 0 ? c.x - .1 : c.x - FEEL.reach, x1 = x0 + FEEL.reach + .1;
    if (g.fan && g.fan.x > x0 - .2 && g.fan.x < x1 + .2 && Math.abs(g.fan.y - c.y) < .3) { g.fanT = g.fanT > 0 ? 0 : 5; g.ev.push({ t: 'fan', on: g.fanT > 0 }); }
    for (const b of g.things) { if (!b.on) continue; const hw = b.r || KINDS[b.kind].w / 2; if (b.x + hw < x0 || b.x - hw > x1 || b.y - b.hh > c.y + .1 || b.y + b.hh < c.y - 1.1) continue; got++; wake(b); wakeNear(g, b.x, b.y, .7); const v = 2.700 / (.55 + b.m * .5); b.vx = b.vx * .5 + c.dir * v; b.vy -= .5; b.w += c.dir * (b.r ? v / b.r : 1.1) * .6; b.by = 0; }
    g.ev.push({ t: 'paw', got });
  }
  function wakeWind(g) { for (const b of g.things) if (b.on && g.wind(b)) { wake(b); b.blown = true; } }
  function robot(g, dt) {
    const R = g.robot, s = R.s, mad = R.mad > 0; if (mad) { R.mad -= dt; if (R.mad <= 0) g.ev.push({ t: 'calm' }); } const v = mad ? 6.500 : 1.1; s.vx = R.dir * v; const old = R.x; R.x += s.vx * dt; s.x = R.x;
    if (R.x < .7 || R.x > g.L.w - .7) { R.dir *= -1; R.x = Math.max(.7, Math.min(g.L.w - .7, R.x)); if (mad) { g.ev.push({ t: 'bang', x: R.x }); for (const p of g.plats) if (Math.abs(p.x + p.w / 2 - R.x) < 5) shake(g, p); } }
    else if (mad) for (const p of g.plats) if (p.t !== 'shelf') for (const leg of [p.x + .2, p.x + p.w - .2]) if ((old - leg) * (R.x - leg) < 0 && Math.random() < .5) shake(g, p); // 撞到桌腿
  }
  function shake(g, p) { p.shake = .35; for (const b of g.things) if (b.on && !b.fell && b.home === p.k) { wake(b); b.vy -= 1.2 + Math.random() * 1.4; b.vx += (Math.random() - .5) * 3.400; b.w += (Math.random() - .5) * 4; b.by = 2; } }

  // ---------- 主人：忙自己的 → 觉得不对 → 回头看 ----------
  const rnd = ([a, b]) => a + Math.random() * (b - a);
  function noise(g) { const o = g.owner; if (o.s === 'busy') { o.s = 'warn'; o.t = .7; o.loud = true; } else if (o.s === 'warn') o.loud = true; else if (o.s === 'look') o.t = Math.max(o.t, .8); }
  function owner(g, dt) {
    const o = g.owner, c = g.cat; if (c.held > 0) return; o.t -= dt;
    if (o.s === 'busy') { if (o.t <= 0) { o.s = 'warn'; o.t = 1; o.loud = false; g.ev.push({ t: 'warn' }); } }
    else if (o.s === 'warn') { if (o.t <= 0) { o.s = 'look'; o.t = o.loud ? 2 : 1.300; o.see = 0; g.ev.push({ t: 'look', loud: o.loud }); } }
    else { if (c.idle < .02) { if ((o.see += dt) > .16) return caught(g); } if (o.t <= 0) { g.ev.push({ t: 'fooled', loud: o.loud }); o.s = 'busy'; o.t = rnd(g.L.look); o.loud = false; } }
  }
  function caught(g) { g.lives--; g.stat.caught++; g.cat.held = 1.8; g.cat.paw = 0; g.owner.s = 'busy'; g.owner.t = rnd(g.L.look) + 1.8; g.ev.push({ t: 'caught' }); }

  // ---------- 星星 ----------
  const taskText = ([t, a, b]) => t === 'break' ? `打碎${KINDS[a].n}` : t === 'combo' ? `一口气推下去 ${a} 样` : t === 'chain' ? `让 ${a} 样东西被别的东西带下去` : t === 'robot' ? '用东西砸中扫地机器人' : t === 'fan' ? `用电风扇吹下去 ${a} 样` : t === 'ball' ? `让篮球撞翻 ${a} 样` : `弄掉 ${b} 个${KINDS[a].n}`;
  function taskNow(g) { const [t, a, b] = g.L.task, s = g.stat; return t === 'break' ? [s.kind[a] || 0, 1] : t === 'combo' ? [s.combo, a] : t === 'chain' ? [s.chain, a] : t === 'robot' ? [s.robot, 1] : t === 'fan' ? [s.fan, a] : t === 'ball' ? [s.ball, a] : [s.kind[a] || 0, b]; }
  const rate = g => { const ok = g.over !== 'caught' && g.stat.n >= g.L.need, [v, m] = taskNow(g); return [ok, ok && v >= m, ok && g.stat.caught === 0]; };
  const api = { KINDS, LEVELS, FEEL, TIME, LIVES, create, step, rate, taskText, taskNow };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else window.CatCore = api;
})();
