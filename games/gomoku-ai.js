// 五子棋的规则和电脑棋手。整个文件只有一个函数：页面里直接调用，也会原样放进后台线程里算棋（见 shared/board.js），
// 所以函数里面不能用到外面的东西。格子编号是 y * 15 + x；1 是先手，2 是后手，0 是空。
function GomokuEngine() {
  'use strict';
  const N = 15, W = N + 8, LEN = W * W, DIRS = [1, W, W + 1, W - 1];
  const at = i => (Math.floor(i / N) + 4) * W + i % N + 4, cell = p => (Math.floor(p / W) - 4) * N + p % W - 4;
  const CELLS = Array.from({ length: N * N }, (_, i) => at(i));

  // ---------- 棋形表：在一条线上落一子，左右各看 4 格，能成什么形 ----------
  // 每格 0 空、1 自己的、2 挡住了（对方的子或棋盘外），8 格合成一个三进制数
  const NONE = 0, ONE = 1, SLEEP2 = 2, OPEN2 = 3, SLEEP3 = 4, OPEN3 = 5, FOUR = 6, OPEN4 = 7, FIVE = 8;
  const P3 = [1, 3, 9, 27, 81, 243, 729, 2187], SHAPE = new Uint8Array(6561).fill(255);
  function shape(k) {
    if (SHAPE[k] !== 255) return SHAPE[k];
    const d = P3.map(p => Math.floor(k / p) % 3); let l = 0, r = 0;
    while (l < 4 && d[3 - l] === 1) l++;
    while (r < 4 && d[4 + r] === 1) r++;
    let v = NONE;
    if (l + r >= 4) v = FIVE;
    else {
      let five = 0, best = NONE;
      for (let i = 0; i < 8; i++) if (d[i] === 0) { const s = shape(k + P3[i]); if (s === FIVE) five++; else if (s > best) best = s; }
      v = five > 1 ? OPEN4 : five ? FOUR : best === OPEN4 ? OPEN3 : best === FOUR ? SLEEP3 : best === OPEN3 ? OPEN2 : best === SLEEP3 ? SLEEP2 : best >= SLEEP2 ? ONE : NONE;
    }
    return SHAPE[k] = v;
  }
  for (let k = 0; k < 6561; k++) shape(k);
  const VAL = [0, 2, 6, 22, 25, 95, 105, 320, 2000];

  // ---------- 局面 ----------
  // key[c][方向][格]：c 在这格落子时这条线的编号；kind[c][格]：落子后的威力；val：估分
  // kind：5 连五，4 活四或双四，3 冲四加活三，2 双活三，1 单个冲四
  const color = new Uint8Array(LEN), key = [0, 1, 2].map(() => DIRS.map(() => new Uint16Array(LEN)));
  const kind = [0, 1, 2].map(() => new Uint8Array(LEN)), val = [0, 1, 2].map(() => new Int32Array(LEN)), sum = [0, 0, 0];
  const top = [0, 1, 2].map(() => new Uint8Array(LEN)); // 这格四条线里最强的一个棋形
  let stones = 0, h1 = 0, h2 = 0;
  const Z1 = new Int32Array(LEN * 3), Z2 = new Int32Array(LEN * 3);
  { let s = 20240517; const r = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return s | 0; }; for (let i = 0; i < Z1.length; i++) { Z1[i] = r(); Z2[i] = r(); } }

  function grade(p, c) {
    let v = 0, three = 0, four = 0, best = 0; const K = key[c];
    for (let d = 0; d < 4; d++) { const s = SHAPE[K[d][p]]; v += VAL[s]; if (s === OPEN3) three++; else if (s === FOUR) four++; if (s > best) best = s; }
    const t = best === FIVE ? 5 : best === OPEN4 || four > 1 ? 4 : four && three ? 3 : three > 1 ? 2 : four ? 1 : 0;
    if (t === 4 && best !== OPEN4) v += 200; else if (t === 3) v += 180; else if (t === 2) v += 130;
    kind[c][p] = t; top[c][p] = best; val[c][p] = v;
  }
  function reset() {
    color.fill(3); for (const p of CELLS) color[p] = 0;
    stones = h1 = h2 = 0; sum[1] = sum[2] = 0;
    for (const c of [1, 2]) for (let d = 0; d < 4; d++) for (const p of CELLS) { let k = 0; for (let i = 0; i < 8; i++) if (color[p + DIRS[d] * (i < 4 ? i - 4 : i - 3)] === 3) k += 2 * P3[i]; key[c][d][p] = k; }
    for (const c of [1, 2]) for (const p of CELLS) { grade(p, c); sum[c] += val[c][p]; }
  }
  // 落子和拿掉：只更新这颗子周围的 32 格
  function change(p, c, sign) {
    const o = 3 - c;
    for (let d = 0; d < 4; d++) {
      const D = DIRS[d], K1 = key[c][d], K2 = key[o][d];
      for (let i = 0; i < 8; i++) {
        const q = p - D * (i < 4 ? i - 4 : i - 3); if (color[q] === 3) continue; // 从 q 看过来，p 在第 i 格
        K1[q] += sign * P3[i]; K2[q] += sign * 2 * P3[i];
        if (color[q] === 0) { sum[1] -= val[1][q]; sum[2] -= val[2][q]; grade(q, 1); grade(q, 2); sum[1] += val[1][q]; sum[2] += val[2][q]; }
      }
    }
    h1 ^= Z1[p * 3 + c]; h2 ^= Z2[p * 3 + c];
  }
  function put(p, c) { sum[1] -= val[1][p]; sum[2] -= val[2][p]; color[p] = c; stones++; change(p, c, 1); }
  function lift(p, c) { color[p] = 0; stones--; grade(p, 1); grade(p, 2); sum[1] += val[1][p]; sum[2] += val[2][p]; change(p, c, -1); }
  function setup(moves) { reset(); moves.forEach((m, i) => put(at(m), i % 2 + 1)); }

  // ---------- 搜索 ----------
  const WIN = 100000; let stopAt = 0, nodes = 0, stop = false;
  const late = () => { if ((++nodes & 511) === 0 && Date.now() > stopAt) stop = true; return stop; };
  const find = (c, t) => { const K = kind[c]; for (let i = 0; i < CELLS.length; i++) { const p = CELLS[i]; if (color[p] === 0 && K[p] === t) return p; } return 0; };

  // 连续冲四取胜：每一步都逼对方挡，算到底。返回第一步，没有就返回 0
  function chase(c, depth, budget) {
    const five = find(c, 5); if (five) return five;
    const must = find(3 - c, 5); if (!must) { const w = find(c, 4); if (w) return w; }
    if (depth <= 0 || --budget.n < 0 || late()) return 0;
    const list = [];
    if (must) { if (kind[c][must] >= 1) list.push(must); } // 对方也冲四了，只能顺势反冲
    else for (const p of CELLS) if (color[p] === 0 && kind[c][p] >= 1) list.push(p);
    list.sort((a, b) => kind[c][b] - kind[c][a] || val[c][b] - val[c][a]);
    for (const p of list) {
      put(p, c); let ok = false;
      const b = find(c, 5);
      if (b) { put(b, 3 - c); ok = !!chase(c, depth - 1, budget); lift(b, 3 - c); }
      lift(p, c);
      if (ok) return p;
      if (stop || budget.n < 0) return 0;
    }
    return 0;
  }

  // 局面缓存
  const TT = 1 << 18, tk = new Int32Array(TT), tv = new Int32Array(TT), td = new Int8Array(TT), tf = new Uint8Array(TT), tm = new Int16Array(TT);

  function moves(c, max) {
    const o = 3 - c, V = val[c], U = val[o], list = [];
    if (find(o, 4)) { // 对方下一步能成活四：只考虑挡，或者自己先冲四
      for (const p of CELLS) if (color[p] === 0 && (kind[c][p] >= 1 || top[o][p] >= FOUR)) list.push(p);
    } else for (const p of CELLS) if (color[p] === 0 && V[p] + U[p] > 14) list.push(p);
    if (!list.length) for (const p of CELLS) if (color[p] === 0) list.push(p);
    const s = p => V[p] * 1.15 + U[p]; list.sort((a, b) => s(b) - s(a));
    if (list.length > max) list.length = max;
    return list;
  }
  function search(c, depth, a, b, ply) {
    if (late()) return 0;
    if (stones >= N * N) return 0;
    const o = 3 - c;
    if (find(c, 5)) return WIN - ply;
    let must = find(o, 5);
    if (!must && find(c, 4)) return WIN - ply - 2;
    if (must) { if (ply > 30) return 0; put(must, c); const v = -search(o, depth - (ply > 14 ? 1 : 0), -b, -a, ply + 1); lift(must, c); return v; }
    if (depth <= 0) return Math.round(sum[c] * 1.25 - sum[o]);
    const slot = (h1 ^ c * 0x9E37) & TT - 1, sig = h2 ^ c; let first = 0;
    if (tk[slot] === sig && tm[slot]) {
      first = tm[slot];
      if (td[slot] >= depth && Math.abs(tv[slot]) < WIN - 100) { const v = tv[slot], f = tf[slot]; if (f === 0 || f === 1 && v >= b || f === 2 && v <= a) return v; }
    }
    const list = moves(c, depth > 3 ? 14 : 10); if (first && color[first] === 0) { const i = list.indexOf(first); if (i > 0) list.splice(i, 1); if (i) list.unshift(first); }
    let best = -Infinity, bm = 0; const a0 = a;
    for (const p of list) {
      put(p, c); const v = -search(o, depth - 1, -b, -a, ply + 1); lift(p, c);
      if (stop) return 0;
      if (v > best) { best = v; bm = p; if (v > a) a = v; if (a >= b) break; }
    }
    tk[slot] = sig; tv[slot] = best; td[slot] = depth; tf[slot] = best >= b ? 1 : best <= a0 ? 2 : 0; tm[slot] = bm;
    return best;
  }

  function deep(c, ms, maxDepth, sharp) {
    stopAt = Date.now() + ms; stop = false; nodes = 0; tk.fill(0); tm.fill(0);
    const o = 3 - c, now = find(c, 5) || find(o, 5) || find(c, 4); if (now) return now;
    if (sharp) { const v = chase(c, 14, { n: 20000 }); if (v) return v; stop = false; }
    let list = moves(c, 22).map(p => ({ p, v: 0 }));
    if (sharp && list.length > 1) { // 先去掉会让对方一路冲四赢掉的走法
      const safe = list.filter(({ p }) => { put(p, c); const bad = !find(c, 5) && chase(o, 10, { n: 1500 }); lift(p, c); return !bad; });
      if (!stop && safe.length) list = safe; stop = false;
    }
    if (list.length === 1) return list[0].p;
    let best = list[0].p;
    for (let depth = 2; depth <= maxDepth; depth++) {
      let a = -Infinity, bp = 0;
      for (const m of list) {
        put(m.p, c); let v;
        if (a === -Infinity) v = -search(o, depth - 1, -WIN * 2, WIN * 2, 1);
        else { v = -search(o, depth - 1, -a - 1, -a, 1); if (!stop && v > a) v = -search(o, depth - 1, -WIN * 2, -a, 1); }
        lift(m.p, c);
        if (stop) break;
        m.v = v; if (v > a) { a = v; bp = m.p; }
      }
      if (bp) best = bp; // 没算完也可以用：第一个试的就是上一层最好的
      if (stop || Math.abs(a) > WIN - 100) break;
      list.sort((x, y) => (y.p === bp) - (x.p === bp) || y.v - x.v);
    }
    return best;
  }
  // 轻松档：看得见眼前的棋，但不往后算，偶尔会走神
  function casual(c) {
    const o = 3 - c, r = Math.random;
    const five = find(c, 5); if (five) return five;
    const block = find(o, 5); if (block && r() < .94) return block;
    let best = 0, bs = -1;
    for (const p of CELLS) if (color[p] === 0) { const s = (val[c][p] + val[o][p] * .8 + 1) * (.45 + r() * .75); if (s > bs) { bs = s; best = p; } }
    return best;
  }
  function open(c) { // 头两手不用算
    const mid = at(112); if (stones === 0) return mid;
    if (stones === 1) {
      const p = CELLS.find(q => color[q]), x = p % W - 4, y = Math.floor(p / W) - 4;
      const dx = x > 7 ? -1 : x < 7 ? 1 : Math.random() < .5 ? 1 : -1, dy = y > 7 ? -1 : y < 7 ? 1 : Math.random() < .5 ? 1 : -1;
      return x > 3 && x < 11 && y > 3 && y < 11 ? Math.random() < .6 ? p + dy * W + dx : p + dy * W : mid;
    }
    return 0;
  }

  return {
    N,
    // moves 是到现在为止的每一步；level 0 轻松、1 认真、2 厉害。返回下一步
    move({ moves: list, level, ms = 1300 }) {
      setup(list); const c = list.length % 2 + 1;
      return cell(open(c) || (level === 0 ? casual(c) : level === 1 ? deep(c, 260, 4, false) : deep(c, ms, 14, true)));
    },
    // 刚下的这一步有没有赢；赢了返回连成线的那几格
    won(list) {
      const b = new Uint8Array(N * N); list.forEach((m, i) => { b[m] = i % 2 + 1; });
      const m = list[list.length - 1]; if (m == null) return null;
      const x = m % N, y = Math.floor(m / N), c = b[m];
      for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
        const line = [m];
        for (const s of [1, -1]) for (let k = 1; ; k++) { const u = x + dx * k * s, v = y + dy * k * s; if (u < 0 || v < 0 || u >= N || v >= N || b[v * N + u] !== c) break; s > 0 ? line.push(v * N + u) : line.unshift(v * N + u); }
        if (line.length >= 5) return line;
      }
      return null;
    },
    // 该谁走的一方眼前有什么：5 自己能连五，4 对方下一步就能连五，3 对方下一步能成活四，0 都没有
    alarm(list) { setup(list); const c = list.length % 2 + 1, o = 3 - c; return find(c, 5) ? 5 : find(o, 5) ? 4 : find(o, 4) ? 3 : 0; },
  };
}
if (typeof module !== 'undefined') module.exports = GomokuEngine;
