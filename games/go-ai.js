// 围棋的规则和电脑棋手。整个文件只有一个函数：页面里直接调用，也会原样放进后台线程里算棋（见 shared/board.js），
// 所以函数里面不能用到外面的东西。1 是黑，2 是白，0 是空；交叉点编号是 y * 路数 + x，-1 表示停一手。
// 规则按中国规则：数子（子和空都算），不能自杀，全局同形不能重复。
function GoEngine() {
  'use strict';
  const EDGE = 3;

  // ---------- 棋盘：每块棋用链表串起来，气用「个数、和、平方和」记，落子和提子都很快 ----------
  class Board {
    constructor(n) {
      this.n = n; const w = this.w = n + 2, L = w * w; this.nb = [1, -1, w, -w]; this.dg = [w + 1, w - 1, -w + 1, -w - 1];
      this.color = new Uint8Array(L).fill(EDGE); this.head = new Int16Array(L); this.next = new Int16Array(L); this.size = new Int16Array(L);
      this.lc = new Int32Array(L); this.ls = new Int32Array(L); this.lq = new Int32Array(L);
      this.emp = new Int16Array(n * n); this.ei = new Int16Array(L); this.ec = 0;
      this.ko = 0; this.last = 0; this.last2 = 0; this.cap = [0, 0, 0];
      this.pts = new Int16Array(n * n); // 编号换成内部位置
      for (let i = 0; i < n * n; i++) { const p = this.pts[i] = (Math.floor(i / n) + 1) * w + i % n + 1; this.color[p] = 0; this.ei[p] = this.ec; this.emp[this.ec++] = p; }
    }
    copy(b) {
      this.color.set(b.color); this.head.set(b.head); this.next.set(b.next); this.size.set(b.size); this.lc.set(b.lc); this.ls.set(b.ls); this.lq.set(b.lq);
      this.emp.set(b.emp); this.ei.set(b.ei); this.ec = b.ec; this.ko = b.ko; this.last = b.last; this.last2 = b.last2; this.cap[1] = b.cap[1]; this.cap[2] = b.cap[2]; return this;
    }
    idx(p) { return (Math.floor(p / this.w) - 1) * this.n + p % this.w - 1; }
    atari(h) { return this.lc[h] * this.lq[h] === this.ls[h] * this.ls[h]; } // 所有的气都是同一个点（h 是这块棋的头）
    lib(h) { return this.ls[h] / this.lc[h]; }
    legal(p, c) {
      if (this.color[p] !== 0 || p === this.ko) return false;
      for (let i = 0; i < 4; i++) { const q = p + this.nb[i], k = this.color[q]; if (k === 0) return true; if (k !== EDGE && (k === c) !== this.atari(this.head[q])) return true; }
      return false;
    }
    eye(p, c) { // 自己的眼，不该填
      for (let i = 0; i < 4; i++) { const k = this.color[p + this.nb[i]]; if (k !== c && k !== EDGE) return false; }
      let bad = 0, edge = 0;
      for (let i = 0; i < 4; i++) { const k = this.color[p + this.dg[i]]; if (k === EDGE) edge = 1; else if (k === 3 - c) bad++; }
      return bad + edge < 2;
    }
    play(p, c) { // 要先确认能下
      const { color, head, next, size, lc, ls, lq, nb } = this, o = 3 - c;
      color[p] = c; head[p] = p; next[p] = p; size[p] = 1; lc[p] = ls[p] = lq[p] = 0;
      const e = this.ei[p], t = this.emp[--this.ec]; this.emp[e] = t; this.ei[t] = e;
      for (let i = 0; i < 4; i++) {
        const q = p + nb[i], k = color[q];
        if (k === 0) { lc[p]++; ls[p] += q; lq[p] += q * q; } else if (k !== EDGE) { const h = head[q]; lc[h]--; ls[h] -= p; lq[h] -= p * p; }
      }
      let got = 0, one = 0;
      for (let i = 0; i < 4; i++) {
        const q = p + nb[i], k = color[q];
        if (k === c) {
          let a = head[q], b = head[p]; if (a === b) continue;
          if (size[a] < size[b]) { const x = a; a = b; b = x; }
          let s = b; do { head[s] = a; s = next[s]; } while (s !== b);
          const x = next[a]; next[a] = next[b]; next[b] = x; size[a] += size[b]; lc[a] += lc[b]; ls[a] += ls[b]; lq[a] += lq[b];
        } else if (k === o && lc[head[q]] === 0) {
          const h = head[q]; got += size[h]; one = h; let s = h;
          do {
            color[s] = 0; this.ei[s] = this.ec; this.emp[this.ec++] = s;
            for (let j = 0; j < 4; j++) { const r = s + nb[j]; if (color[r] === 1 || color[r] === 2) { const g = head[r]; lc[g]++; ls[g] += s; lq[g] += s * s; } }
            s = next[s];
          } while (s !== h);
        }
      }
      this.cap[c] += got;
      const h = head[p]; this.ko = got === 1 && size[h] === 1 && lc[h] === 1 ? one : 0;
      this.last2 = this.last; this.last = p; return got;
    }
    pass() { this.ko = 0; this.last2 = this.last; this.last = 0; }
    // 在 p 落 c 以后这块棋有几口气，数到 max 为止
    libsAfter(p, c, max) {
      const seen = ++stamp; mark[p] = seen; let n = 0;
      const add = q => { if (mark[q] !== seen) { mark[q] = seen; n++; } };
      for (let i = 0; i < 4; i++) {
        const q = p + this.nb[i], k = this.color[q];
        if (k === 0) add(q);
        else if (k === 3 - c) { const h = this.head[q]; if (this.atari(h)) { add(q); if (this.size[h] > 1) n++; } }
        else if (k === c) { const h = this.head[q]; let s = h; do { for (let j = 0; j < 4 && n < max; j++) { const r = s + this.nb[j]; if (this.color[r] === 0) add(r); } s = this.next[s]; } while (s !== h && n < max); }
        if (n >= max) return max;
      }
      return n;
    }
    libs(h) { const seen = ++stamp, out = []; let s = h; do { for (let j = 0; j < 4; j++) { const r = s + this.nb[j]; if (this.color[r] === 0 && mark[r] !== seen) { mark[r] = seen; out.push(r); } } s = this.next[s]; } while (s !== h); return out; }
    str() { let s = ''; for (const p of this.pts) s += this.color[p]; return s; }
    // 数子：黑的子和空减去白的。只在棋下到底以后准，用在随机对局里
    area(own) {
      let d = 0;
      for (const p of this.pts) {
        let k = this.color[p];
        if (k === 0) { let a = 0; for (let i = 0; i < 4; i++) { const q = this.color[p + this.nb[i]]; if (q !== EDGE) a |= q || 4; } k = a === 1 ? 1 : a === 2 ? 2 : 0; }
        const v = k === 1 ? 1 : k === 2 ? -1 : 0; d += v; if (own) own[p] += v;
      }
      return d;
    }
  }
  const mark = new Int32Array(21 * 21); let stamp = 0;

  // ---------- 3×3 棋形：扳、断、长这些常见的应手 ----------
  // X 自己（或对方，正反都算）、O 另一方、. 空、x 不是 X、o 不是 O、? 随便、空格 棋盘外
  const PAT = new Uint8Array(65536); // 第 1 位：黑下在中间合适；第 2 位：白合适
  {
    const src = ['XOX......', 'XO....?.?', 'XO?X..x.?', 'XO?O.o?o?', 'XO?O.X???', '?X?O.Oooo', 'OX?o.O???', 'X.?O.?   ', 'OX?X.O   ', '?X?x.O   ', '?XOx.x   ', '?OXX.O   '];
    const turn = s => [6, 3, 0, 7, 4, 1, 8, 5, 2].map(i => s[i]).join(''), flip = s => [2, 1, 0, 5, 4, 3, 8, 7, 6].map(i => s[i]).join('');
    const swap = s => s.replace(/[XOxo]/g, k => ({ X: 'O', O: 'X', x: 'o', o: 'x' })[k]), all = new Set();
    for (let s of src) for (let r = 0; r < 4; r++) { for (const t of [s, flip(s)]) { all.add(t); all.add(swap(t)); } s = turn(s); }
    const SET = { X: [1], O: [2], '.': [0], x: [0, 2, 3], o: [0, 1, 3], '?': [0, 1, 2, 3], ' ': [3] };
    for (const s of all) { // 黑白两边都适用，所以直接标成双方都合适
      let codes = [0]; [0, 1, 2, 3, 5, 6, 7, 8].forEach((k, i) => { codes = codes.flatMap(c => SET[s[k]].map(v => c | v << i * 2)); });
      for (const c of codes) PAT[c] = 1;
    }
  }
  function pattern(b, p) {
    const C = b.color, w = b.w;
    return PAT[C[p - w - 1] | C[p - w] << 2 | C[p - w + 1] << 4 | C[p - 1] << 6 | C[p + 1] << 8 | C[p + w - 1] << 10 | C[p + w] << 12 | C[p + w + 1] << 14];
  }

  // ---------- 随机对局：大致按常识下到底 ----------
  let seed = Math.random() * 4294967296 >>> 0 || 1;
  const rnd = n => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) % n; };
  const AROUND = new Int16Array(8), pick = new Int16Array(64);
  function escape(b, h, c, list, n) { // 自己的 h 这块被打吃：能跑就跑，能吃掉旁边的就吃
    const l = b.lib(h); if (b.legal(l, c) && b.libsAfter(l, c, 2) > 1) list[n++] = l;
    let s = h, k = 0;
    do { for (let i = 0; i < 4 && n < 40; i++) { const q = s + b.nb[i]; if (b.color[q] === 3 - c && b.atari(b.head[q])) { const m = b.lib(b.head[q]); if (b.legal(m, c)) list[n++] = m; } } s = b.next[s]; } while (s !== h && ++k < 30);
    return n;
  }
  function choose(b, c) {
    const L = b.last, w = b.w;
    if (L) {
      if (rnd(10) < 9) {
        let n = 0; const h = b.head[L];
        if (b.color[L] === 3 - c && b.atari(h)) { const m = b.lib(h); if (b.legal(m, c)) { pick[n++] = m; } }
        for (let i = 0; i < 4 && n < 30; i++) { const q = L + b.nb[i]; if (b.color[q] === c && b.atari(b.head[q])) n = escape(b, b.head[q], c, pick, n); }
        if (n) return pick[rnd(n)];
      }
      if (rnd(20) < 17) {
        AROUND[0] = -w - 1; AROUND[1] = -w; AROUND[2] = -w + 1; AROUND[3] = -1; AROUND[4] = 1; AROUND[5] = w - 1; AROUND[6] = w; AROUND[7] = w + 1;
        for (const o of [L, b.last2]) {
          if (!o) continue; const s = rnd(8);
          for (let i = 0; i < 8; i++) { const p = o + AROUND[s + i & 7]; if (b.color[p] === 0 && pattern(b, p) && b.legal(p, c) && b.libsAfter(p, c, 2) > 1) return p; }
        }
      }
    }
    const n = b.ec, s = n ? rnd(n) : 0;
    for (let i = 0; i < n; i++) {
      const p = b.emp[s + i < n ? s + i : s + i - n];
      if (b.eye(p, c) || !b.legal(p, c)) continue;
      if (rnd(10) < 8 && b.libsAfter(p, c, 2) < 2) continue; // 多半不往虎口里送
      return p;
    }
    return 0;
  }
  function playout(b, c, first) {
    let passes = 0;
    for (let k = b.n * b.n * 3; k > 0 && passes < 2; k--, c = 3 - c) {
      const p = choose(b, c); if (!p) { passes++; b.pass(); continue; }
      passes = 0; b.play(p, c); if (first && !first[p]) first[p] = c;
    }
  }

  // ---------- 征子：c 刚要跑的这块棋跑不跑得掉 ----------
  const pool = [];
  const temp = b => { const t = pool.pop(); return t && t.n === b.n ? t.copy(b) : new Board(b.n).copy(b); }, free = b => pool.push(b);
  function caught(b, p, depth) { // p 所在的棋只剩一口气、轮到它走；真 = 跑不掉
    const h = b.head[p], c = b.color[p]; if (depth > 60) return false;
    const list = new Int16Array(64), n = escape(b, h, c, list, 0);
    for (let i = 0; i < n; i++) {
      if (list.indexOf(list[i]) < i) continue;
      const t = temp(b); t.play(list[i], c); const L = t.libs(t.head[p]); let dead = L.length < 2;
      if (L.length === 2) for (const l of L) { // 对方从两边各试一次
        if (!t.legal(l, 3 - c) || t.libsAfter(l, 3 - c, 2) < 2 && t.size[t.head[p]] > 1) continue;
        const u = temp(t); u.play(l, 3 - c); dead = u.atari(u.head[p]) && caught(u, p, depth + 2); free(u); if (dead) break;
      }
      free(t); if (!dead) return false;
    }
    return true;
  }

  // ---------- 搜索树 ----------
  const node = (m, pv, pw) => ({ m, v: 0, w: 0, av: 0, aw: 0, pv, pw, kids: null });
  const line = (b, p) => { const x = p % b.w - 1, y = Math.floor(p / b.w) - 1; return Math.min(x, y, b.n - 1 - x, b.n - 1 - y); };
  function lonely(b, p, r) { // 周围 r 格以内没有子
    const x = p % b.w, y = Math.floor(p / b.w), n = b.n; for (let v = Math.max(1, y - r); v <= Math.min(n, y + r); v++) for (let u = Math.max(1, x - r); u <= Math.min(n, x + r); u++) if (b.color[v * b.w + u] !== 0) return false; return true; }
  function expand(b, c, nd, ban) { // 列出所有走法，并按常识先给一点偏好
    const kids = [], dist = new Uint8Array(b.w * b.w), bonus = new Map(), late = b.ec < b.n * b.n * .55;
    // 离上一步的距离：连在一起的棋算同一处
    if (b.last) { let q = [b.last]; dist[b.last] = 1; for (let d = 1; d < 4 && q.length; d++) { const nx = []; for (const p of q) { const todo = [p]; while (todo.length) { const s = todo.pop(); for (const k of b.nb) { const r = s + k, cr = b.color[r]; if (cr === EDGE || dist[r]) continue; if (cr && cr === b.color[s]) { dist[r] = dist[s]; todo.push(r); } else { dist[r] = d + 1; nx.push(r); } } } } q = nx; } }
    // 只剩一口气和两口气的棋
    const seen = new Set();
    for (const s of b.pts) {
      const k = b.color[s]; if (k === 0 || seen.has(b.head[s])) continue; const h = b.head[s]; seen.add(h);
      const add = (m, v) => bonus.set(m, (bonus.get(m) || 0) + v), v = Math.min(60, 14 + b.size[h] * 8);
      if (b.atari(h)) {
        const l = b.lib(h);
        if (k !== c) add(l, caught(b, s, 0) ? v * .5 : v); // 吃得掉：跑不掉的不用急着提
        else { const list = new Int16Array(64), n = escape(b, h, c, list, 0); if (n && !caught(b, s, 0)) for (let i = 0; i < n; i++) { if (list.indexOf(list[i]) === i) add(list[i], v); } else add(l, -v * .7); }
      } else if (b.lc[h] < 9 + b.size[h]) {
        const L = b.libs(h); if (L.length !== 2) continue;
        for (const l of L) if (b.legal(l, 3 - k) && b.libsAfter(l, 3 - k, 2) > 1) {
          const t = temp(b); t.play(l, 3 - k); const dead = t.atari(t.head[s]) && caught(t, s, 0); free(t);
          if (dead) { if (k !== c) add(l, v * .8); else { add(l, v * .6); const o = L[0] === l ? L[1] : L[0]; add(o, v * .6); } }
        }
      }
    }
    for (let i = 0; i < b.ec; i++) {
      const p = b.emp[i]; if (b.eye(p, c) || !b.legal(p, c) || ban && ban.has(p)) continue;
      let v = 10, w = 5;
      const near = dist[p]; if (near) { const g = [0, 0, 24, 20, 8][near]; v += g; w += g * .92; }
      if (pattern(b, p)) { v += 10; w += 10; }
      if (b.libsAfter(p, c, 2) < 2) v += 12;
      const e = line(b, p); if (!late && lonely(b, p, 3)) { if (e < 2) v += 14; else if (e < 4) { v += 16; w += 16; } else v += 5; } // 空旷的地方先下三线、四线
      else if (!late && b.n > 9 && lonely(b, p, 1)) { if (e < 2) v += 12; else if (e < 4) { v += 10; w += 10; } } // 挂角、拆边也在这两条线上
      else if (e === 0 && !late) v += 6;
      const x = bonus.get(p); if (x) { v += Math.abs(x); if (x > 0) w += x; }
      kids.push(node(p, v, w));
    }
    if (late || !kids.length) kids.push(node(0, 10, 4)); // 棋盘差不多满了，才考虑停一手
    nd.kids = kids;
  }
  function best(nd) {
    let m = null, bv = -1; const K = nd.kids.length > 200 ? 2500 : 3000;
    for (const k of nd.kids) {
      const n = k.v + k.pv; let e = (k.w + k.pw) / n;
      if (k.av) { const t = k.av / (k.av + n + n * k.av / K); e = t * k.aw / k.av + (1 - t) * e; }
      if (e > bv) { bv = e; m = k; }
    }
    return m;
  }
  function think(b0, c0, komi, sims, ms, ban) {
    const root = node(0, 0, 0), b = new Board(b0.n), own = new Float64Array(b.w * b.w), first = new Uint8Array(b.w * b.w), end = Date.now() + ms, NN = b.n * b.n;
    expand(b0, c0, root, ban); root.v = 1; let k = 0;
    if (root.kids.length > 1 || root.kids[0].m) for (; k < sims && ((k & 15) || Date.now() < end); k++) {
      b.copy(b0); first.fill(0); let c = c0, nd = root, passes = 0; const path = [root], turn = [c0];
      while (nd.kids && passes < 2) {
        nd = best(nd); if (nd.m) { if (!b.legal(nd.m, c)) { nd.pv += 1e6; break; } b.play(nd.m, c); if (!first[nd.m]) first[nd.m] = c; passes = 0; } else { b.pass(); passes++; }
        c = 3 - c; path.push(nd); turn.push(c);
        if (!nd.kids && nd.v >= 3 && passes < 2) expand(b, c, nd, null);
      }
      if (passes < 2) playout(b, c, first);
      const d = b.area(own) - komi, win = (d > 0 ? .96 : 0) + .04 * Math.max(0, Math.min(1, .5 + d / NN)); // 赢了也尽量多赢一点，不乱退让
      for (let i = 0; i < path.length; i++) {
        const x = path[i], who = 3 - turn[i]; x.v++; x.w += who === 1 ? win : 1 - win; // w 是下出这一步的那一方的胜数
        if (x.kids) { const t = turn[i], r = t === 1 ? win : 1 - win; for (const q of x.kids) if (q.m && first[q.m] === t) { q.av++; q.aw += r; } }
      }
    }
    for (const p of b0.pts) own[p] /= k || 1;
    let top = root.kids[0]; for (const q of root.kids) if (q.v > top.v || q.v === top.v && q.pw / q.pv > top.pw / top.pv) top = q;
    return { m: top.m, wr: top.v ? top.w / top.v : .5, own, sims: k, kids: root.kids };
  }

  // ---------- 摆谱 ----------
  const STARS = { 9: [2, 6, 4], 13: [3, 9, 6], 19: [3, 15, 9] };
  function handicap(n, k) { // 让子放在星位
    const [a, z, m] = STARS[n], P = [[z, a], [a, z], [z, z], [a, a], [a, m], [z, m], [m, a], [m, z]].map(([x, y]) => y * n + x), mid = m * n + m;
    return k < 2 ? [] : k === 5 || k === 7 || k === 9 ? P.slice(0, k - 1).concat(mid) : P.slice(0, k);
  }
  // 一盘棋：n 路数，give 让几子，moves 每一步（-1 停一手）。返回棋盘、轮到谁、出现过的局面
  function replay({ n, give = 0, moves }) {
    const b = new Board(n), hist = new Set(); let turn = 1;
    if (give > 1) { for (const m of handicap(n, give)) b.play(b.pts[m], 1); b.last = b.last2 = 0; turn = 2; }
    hist.add(b.str());
    for (const m of moves) { if (m < 0) b.pass(); else { b.play(b.pts[m], turn); hist.add(b.str()); } turn = 3 - turn; }
    return { b, turn, hist };
  }
  // 这步能不能下：空字符串是能下，不然是原因 full / suicide / ko
  function why(g, m) {
    const p = g.b.pts[m]; if (g.b.color[p]) return 'full'; if (p === g.b.ko) return 'ko'; if (!g.b.legal(p, g.turn)) return 'suicide';
    const t = temp(g.b); t.play(p, g.turn); const same = g.hist.has(t.str()); free(t); return same ? 'ko' : '';
  }
  // 让子局不贴子，差值正好为 0 时算白胜；分先黑贴 3.75 子（差 7.5）
  const komiOf = give => give > 1 ? .5 : 7.5;
  function owner(b, c, sims, ms) { const t = new Board(b.n), own = new Float64Array(b.w * b.w), end = Date.now() + ms; let k = 0; for (; k < sims && ((k & 15) || Date.now() < end); k++) { t.copy(b); playout(t, k & 1 ? c : 3 - c, null); t.area(own); } return Array.from(b.pts, p => own[p] / k); }

  return {
    STARS, replay, why, komiOf, handicap, think,
    colors: g => Array.from(g.b.pts, p => g.b.color[p]),
    chain(g, m) { const b = g.b, p = b.pts[m]; if (!b.color[p]) return []; const out = []; let s = b.head[p]; const h = s; do { out.push(b.idx(s)); s = b.next[s]; } while (s !== h); return out; },
    liberties(g, m) { const b = g.b; return b.libs(b.head[b.pts[m]]).map(p => b.idx(p)); },
    // 电脑走一步：sims 最多推演多少盘，ms 最多想多久。返回 { m, wr }，m 为 -1 停一手，-2 认输
    move({ n, give, moves, sims = 1e6, ms = 3000, quit = true }) {
      const g = replay({ n, give, moves }), { b, turn } = g;
      // 让子局开头白棋落后太多，怎么下都像要输，就会乱走；算棋时先假装黑棋多贴一些，越往后贴得越少
      const komi = komiOf(give) + (give > 1 ? give * (n === 9 ? 5 : 7) * Math.max(0, 1 - moves.length / (n * n * .45)) : 0);
      if (n > 9 && b.ec > n * n * .9) { // 开局：先占空着的角
        const e = 3, z = n - 4, far = n > 13 ? 6 : 5, free4 = [[z, e], [e, z], [z, z], [e, e]].filter(([x, y]) => { for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) if (Math.abs(u - x) <= far - 1 && Math.abs(v - y) <= far - 1 && b.color[b.pts[v * n + u]]) return false; return true; });
        if (free4.length) { const [x, y] = free4[moves.length ? rnd(free4.length) : 0], s = rnd(3), dx = x < n / 2 ? -1 : 1, dy = y < n / 2 ? -1 : 1; return { m: (y + (s === 1 ? dy : 0)) * n + x + (s === 2 ? dx : 0), wr: .5 }; }
      }
      const ban = new Set(); if (g.hist.size > 6) for (let i = 0; i < b.ec; i++) { const p = b.emp[i]; if (b.legal(p, turn) && b.libsAfter(p, turn, 3) < 3 && why(g, b.idx(p)) === 'ko') ban.add(p); }
      const r = think(b, turn, komi, sims, ms, ban);
      // 对方刚停一手：按现在的形势数一数，赢着就也停
      const settled = Array.from(b.pts).every(p => b.color[p] ? true : Math.abs(r.own[p]) > .8);
      if (moves.length && moves[moves.length - 1] < 0 && b.ec < n * n * .8 || settled && b.ec < n * n * .6) {
        const own = owner(b, turn, 400, 1500); let d = -komi; for (const v of own) d += v > .3 ? 1 : v < -.3 ? -1 : 0;
        if (settled || (turn === 1 ? d > 0 : d < 0)) return { m: -1, wr: r.wr };
      }
      if (quit && r.wr < .07 && moves.length > n * n * .3 && r.sims > 60) return { m: -2, wr: r.wr };
      return { m: r.m ? b.idx(r.m) : -1, wr: r.wr, sims: r.sims };
    },
    // 每个点大概归谁：1 黑、-1 白、中间是还没定
    owners({ n, give, moves, sims = 700, ms = 1500 }) { const g = replay({ n, give, moves }); return owner(g.b, g.turn, sims, ms); },
    // 终局数子：dead 是死子的编号。返回双方的子数（子 + 围住的空），own 里 1 黑 2 白 0 公共
    count({ n, give, moves, dead }) {
      const g = replay({ n, give, moves }), C = Array.from(g.b.pts, p => g.b.color[p]); for (const m of dead) C[m] = 0;
      const own = C.slice(), seen = new Uint8Array(n * n), area = [0, 0, 0];
      for (let i = 0; i < n * n; i++) {
        if (C[i] || seen[i]) continue; const zone = [i]; seen[i] = 1; let touch = 0;
        for (let k = 0; k < zone.length; k++) { const m = zone[k], x = m % n; for (const q of [x ? m - 1 : -1, x < n - 1 ? m + 1 : -1, m - n, m + n]) { if (q < 0 || q >= n * n) continue; if (C[q]) touch |= C[q]; else if (!seen[q]) { seen[q] = 1; zone.push(q); } } }
        if (touch === 1 || touch === 2) for (const m of zone) own[m] = touch;
      }
      for (const v of own) area[v]++;
      return { own, black: area[1] + area[0] / 2, white: area[2] + area[0] / 2 }; // 公共的空一人一半
    },
  };
}
if (typeof module !== 'undefined') module.exports = GoEngine;
