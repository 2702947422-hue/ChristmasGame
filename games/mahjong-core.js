// 街坊麻将的规则：牌、牌型、街坊、茶馆和目标分。不碰页面，node 里也能跑。
// 一局：手里 11 张牌，每次最多挑 8 张打出去，凑出的牌型给「底分 × 番数」，分数攒到目标就过。
// 要调难度，改 GOAL（每圈目标分）、TYPES（牌型）和 FOLKS（街坊）。
(() => {
  'use strict';
  // ---------- 牌 ----------
  // k：0-8 一到九万，9-17 筒，18-26 条，27 红中，28 发财，29 白板
  const NUM = '一二三四五六七八九', SUIT = ['万', '筒', '条'], HONOR = ['红中', '发财', '白板'];
  const suit = k => k < 27 ? Math.floor(k / 9) : 3, num = k => k % 9 + 1, honor = k => k > 26, edge = k => k > 26 || k % 9 === 0 || k % 9 === 8;
  const nameOf = k => honor(k) ? HONOR[k - 27] : NUM[k % 9] + SUIT[suit(k)], points = k => honor(k) ? 10 : num(k);
  const MARK = { gold: { n: '描金', d: '+30 底分' }, red: { n: '点红', d: '+4 番' }, jade: { n: '镶玉', d: '番数 ×1.5' }, coin: { n: '铜钱', d: '得分时 +2 铜板' } };

  // ---------- 牌型：底分、番数，喝一次茶涨多少 ----------
  const TYPES = {
    loose: { n: '散牌', b: 5, m: 1, ub: 10, um: 1, eg: '什么也没凑成' },
    pair: { n: '一对', b: 10, m: 2, ub: 15, um: 1, eg: '两张一样的' },
    seq: { n: '顺子', b: 20, m: 3, ub: 20, um: 2, eg: '同花色三张连着' },
    trip: { n: '刻子', b: 30, m: 3, ub: 20, um: 2, eg: '三张一样的' },
    pair2: { n: '两对', b: 20, m: 3, ub: 20, um: 2, eg: '两个对子' },
    pair3: { n: '三对', b: 40, m: 5, ub: 25, um: 2, eg: '三个对子' },
    half: { n: '半胡', b: 40, m: 4, ub: 25, um: 3, eg: '一副牌加对子' },
    two: { n: '两副', b: 50, m: 6, ub: 30, um: 3, eg: '两副顺子或刻子' },
    quad: { n: '开杠', b: 60, m: 7, ub: 30, um: 3, eg: '四张一样的' },
    pair4: { n: '四对', b: 70, m: 8, ub: 35, um: 3, eg: '四个对子' },
    win: { n: '胡牌', b: 100, m: 9, ub: 40, um: 4, eg: '两副牌加一对' },
  };
  const ORDER = Object.keys(TYPES);
  // 花样：在牌型上再加番，至少要凑到两组才算
  const STYLES = [
    { id: 'dragon', n: '字一色', x: 3, ok: g => g.tiles.every(t => honor(t.k)) },
    { id: 'pure', n: '清一色', x: 2, ok: g => !honor(g.tiles[0].k) && g.tiles.every(t => suit(t.k) === suit(g.tiles[0].k)) },
    { id: 'pong', n: '碰碰胡', m: 8, ok: g => g.melds >= 2 && !g.seqs },
    { id: 'edge', n: '全带幺', m: 6, ok: g => g.groups.every(q => q.ks.some(edge)) },
    { id: 'plain', n: '断幺', m: 3, ok: g => g.tiles.every(t => !edge(t.k)) },
    { id: 'twin', n: '一般高', m: 5, ok: g => { const s = g.groups.filter(q => q.t === 'seq').map(q => q.ks[0]); return new Set(s).size < s.length; } },
  ];

  // ---------- 街坊：最多 5 位，从左到右依次出力 ----------
  // tile 每张得分的牌，group 每组牌，hand 整手牌；返回 { b 底分, m 番, x 乘番, c 铜板 }
  // pass 是一直有效的：hands 出牌次数，swaps 换牌次数，size 手牌数
  const S = (skin, hair, hc, top, o) => ({ skin, hair, hc, top, ...o });
  const FOLKS = [
    { id: 'wang', n: '王大爷', p: 4, d: '每次出牌 +4 番', f: S('#eec09a', 'bald', '#ddd', '#4f6d8f', { beard: 'long', bc: '#f2f2f2' }), hand: () => ({ m: 4 }) },
    { id: 'li', n: '李婶', p: 5, d: '每张万子 +2 番', f: S('#f4c8a4', 'perm', '#5a2f2a', '#c4476a', { ear: '#ffd24a' }), tile: t => suit(t.k) === 0 && { m: 2 } },
    { id: 'zhao', n: '烧饼老赵', p: 5, d: '每张筒子 +2 番', f: S('#e0a878', 'short', '#2c2523', '#f0ead8', { hat: 'chef', beard: 'tache' }), tile: t => suit(t.k) === 1 && { m: 2 } },
    { id: 'zhou', n: '篾匠老周', p: 5, d: '每张条子 +2 番', f: S('#d99f70', 'short', '#4a4038', '#4c7a4a', { hat: 'straw', htc: '#d8b368', beard: 'stubble' }), tile: t => suit(t.k) === 2 && { m: 2 } },
    { id: 'teacher', n: '教书先生', p: 4, d: '每张一、九和字牌 +18 底分', f: S('#f6d2b2', 'comb', '#3a3434', '#3c4a63', { glass: 'round' }), tile: t => edge(t.k) && { b: 18 } },
    { id: 'pang', n: '小胖', p: 4, d: '每副顺子 +45 底分', f: S('#f9cfa8', 'tuft', '#2c2324', '#f08a3c', { kid: 1 }), group: q => q.t === 'seq' && { b: 45 } },
    { id: 'smith', n: '铁匠', p: 6, d: '每副刻子或杠 +7 番', f: S('#c98a5e', 'spiky', '#2a2223', '#6b4a3a', { beard: 'stubble', hat: 'band', htc: '#c8372f' }), group: q => (q.t === 'trip' || q.t === 'quad') && { m: 7 } },
    { id: 'twins', n: '双胞胎', p: 5, d: '每个对子 +4 番', f: S('#fbd3b0', 'tails', '#38262a', '#e86a8a', { kid: 1 }), group: q => q.t === 'pair' && { m: 4 } },
    { id: 'clerk', n: '账房先生', p: 6, d: '手里每个铜板 +3 底分', f: S('#f0c8a2', 'short', '#2b2628', '#5b3f78', { glass: 'read', hat: 'skull', htc: '#2b2a3a', beard: 'goatee' }), hand: g => ({ b: Math.min(120, g.run.money * 3) }), now: r => `+${Math.min(120, r.money * 3)} 底分` },
    { id: 'watch', n: '更夫', p: 6, d: '每局最后一次出牌，番数 ×3', f: S('#d8a47c', 'short', '#30292c', '#31415f', { hat: 'beanie', htc: '#50658c', beard: 'stubble' }), hand: g => g.run.hands === 0 && { x: 3 } },
    { id: 'milk', n: '送奶工', p: 6, d: '每局第一次出牌，番数 ×2', f: S('#f3c29a', 'short', '#4a332a', '#e9eef5', { hat: 'cap', htc: '#3f8fd0' }), hand: g => g.run.played === 0 && { x: 2 } },
    { id: 'granny', n: '拾荒阿婆', p: 5, d: '每换一次牌，她永远 +1 番', f: S('#e6b48c', 'bun', '#c9c4c0', '#6f7f5a', { glass: 'read' }), hand: (g, me) => ({ m: me.v || 0 }), swap: me => { me.v = (me.v || 0) + 1; }, now: (r, me) => `现在 +${me.v || 0} 番` },
    { id: 'story', n: '说书先生', p: 7, d: '每胡一次牌，他永远 +5 番', f: S('#f2cba6', 'comb', '#76706c', '#2f6a68', { beard: 'goatee', bc: '#8a8480' }), hand: (g, me) => { if (g.type === 'win' && g.real) me.v = (me.v || 0) + 5; return { m: (me.v || 0) + (g.type === 'win' && !g.real ? 5 : 0) }; }, now: (r, me) => `现在 +${me.v || 0} 番` },
    { id: 'tailor', n: '裁缝', p: 7, d: '清一色或字一色，番数再 ×2', f: S('#fad6ba', 'bob', '#26202a', '#8a4fa3', { ear: '#7fe0d0' }), hand: g => g.styles.some(s => s.id === 'pure' || s.id === 'dragon') && { x: 2 } },
    { id: 'tofu', n: '豆腐西施', p: 6, d: '每张白板，番数 ×1.4', f: S('#ffe2cc', 'long', '#2a1f24', '#e7f0ee', { ear: '#ff8fa0', mole: 1 }), tile: t => t.k === 29 && { x: 1.4 } },
    { id: 'cracker', n: '鞭炮阿强', p: 5, d: '每张红中 +8 番', f: S('#eebb90', 'spiky', '#9a3a22', '#d8322c'), tile: t => t.k === 27 && { m: 8 } },
    { id: 'rich', n: '发财叔', p: 5, d: '每张发财 +2 铜板，+20 底分', f: S('#f0c096', 'comb', '#2f2a28', '#1f8a5a', { glass: 'sun', beard: 'tache' }), tile: t => t.k === 28 && { c: 2, b: 20 } },
    { id: 'kid', n: '隔壁小孩', p: 7, d: '他说一筒是万能牌，当什么都行', f: S('#fbd0a6', 'spiky', '#3a2a22', '#38a0c8', { kid: 1 }), wild: true },
    { id: 'chess', n: '棋友老钱', p: 6, d: '每局多出 1 次牌', f: S('#e8b890', 'short', '#8d8782', '#8c5a3a', { glass: 'round' }), pass: { hands: 1 } },
    { id: 'porter', n: '搬运工', p: 6, d: '手牌多 2 张', f: S('#c78a60', 'short', '#251f20', '#e0a030', { hat: 'band', htc: '#ffffff', beard: 'stubble' }), pass: { size: 2 } },
    { id: 'pedlar', n: '货郎', p: 4, d: '每局多换 2 次牌', f: S('#dca67a', 'short', '#352b2a', '#a8483c', { hat: 'straw', htc: '#caa35a' }), pass: { swaps: 2 } },
    { id: 'pawn', n: '当铺掌柜', p: 5, d: '每局打完 +4 铜板', f: S('#f1c9a4', 'short', '#2c2729', '#7a2f3a', { hat: 'skull', htc: '#3a2030', beard: 'tache', glass: 'round' }), end: () => 4 },
    { id: 'match', n: '媒婆', p: 7, d: '半胡和胡牌，番数 ×1.8', f: S('#fbd2b2', 'bun', '#2d2024', '#e23c5a', { mole: 1, ear: '#ffd24a' }), hand: g => (g.type === 'half' || g.type === 'win') && { x: 1.8 } },
    { id: 'monk', n: '小和尚', p: 5, d: '一张字牌都没打，+9 番', f: S('#f7cda8', 'bald', '#ccc', '#e8963a', { kid: 1 }), hand: g => g.tiles.every(t => !honor(t.k)) && { m: 9 } },
    { id: 'actor', n: '戏班花旦', p: 5, d: '看她心情，+0 到 22 番', f: S('#fff0e6', 'bun', '#1f1a22', '#3fa7a0', { ear: '#ff5a6e' }), hand: g => ({ m: g.real ? Math.floor(g.rand() * 23) : 0 }), luck: 11 },
    { id: 'dog', n: '看门大黄', p: 4, d: '没用完的换牌，每次 +2 铜板', f: { dog: 1 }, end: r => r.swaps * 2 },
    { id: 'lady', n: '老太君', p: 8, d: '番数 ×2.5，但每局少出 1 次牌', f: S('#f0caa8', 'bun', '#e9e6e4', '#7a2546', { glass: 'read', ear: '#4fd0a0' }), hand: () => ({ x: 2.5 }), pass: { hands: -1 } },
    { id: 'owl', n: '夜猫子', p: 5, d: '每张没打出去的牌 +2 番', f: S('#eec4a0', 'long', '#3c3a58', '#413a66', { glass: 'round' }), hand: g => ({ m: g.rest * 2 }) },
    { id: 'apprentice', n: '小学徒', p: 8, d: '跟着左边那位街坊学，效果一样', f: S('#f6c8a0', 'tuft', '#3a2c28', '#6a8fbf', { kid: 1, hat: 'band', htc: '#3a5a8a' }), copy: true },
    { id: 'old', n: '老寿星', p: 6, d: '打出满 8 张牌，番数 ×1.7', f: S('#f4c4a0', 'bald', '#eee', '#d8a02c', { beard: 'long', bc: '#ffffff' }), hand: g => g.count === 8 && { x: 1.7 } },
  ];
  const folk = id => FOLKS.find(f => f.id === id), MAX_FOLK = 5;

  // ---------- 茶馆里的小物件：买了马上用 ----------
  // pick：从牌墙里翻 6 张，最多挑几张
  const GOODS = [
    { id: 'gold', n: '描金笔', p: 3, d: '挑 2 张牌描金，得分时 +30 底分', pick: 2, mark: 'gold' },
    { id: 'red', n: '朱砂', p: 3, d: '挑 2 张牌点红，得分时 +4 番', pick: 2, mark: 'red' },
    { id: 'jade', n: '玉片', p: 5, d: '挑 1 张牌镶玉，得分时番数 ×1.5', pick: 1, mark: 'jade' },
    { id: 'coin', n: '红绳铜钱', p: 3, d: '挑 2 张牌系上，得分时 +2 铜板', pick: 2, mark: 'coin' },
    { id: 'copy', n: '拓印纸', p: 4, d: '挑 2 张牌，各多印一张', pick: 2 },
    { id: 'drop', n: '灶膛', p: 3, d: '挑最多 4 张牌，烧掉', pick: 4 },
    ...SUIT.map((s, i) => ({ id: 'dye' + i, n: `染缸（${s}）`, p: 3, d: `挑最多 3 张牌，数字不变，都染成${s}子`, pick: 3, dye: i })),
  ];

  // ---------- 六圈，每圈三局；第三局是庄家坐镇 ----------
  const GOAL = [300, 850, 2200, 5200, 11500, 24000], STEP = [1, 1.5, 2], RINGS = GOAL.length;
  const BOSSES = [
    { id: 'stingy', n: '小气鬼', d: '少出 1 次牌', skin: S('#d9b48f', 'comb', '#39322f', '#5a5f3c', { beard: 'tache', glass: 'round' }) },
    { id: 'dry', n: '断水的', d: '只能换 1 次牌', skin: S('#cf9e78', 'short', '#2c2a2e', '#44606e', { beard: 'stubble', hat: 'cap', htc: '#3f6f80' }) },
    { id: 'narrow', n: '窄桌子', d: '手牌少 2 张', skin: S('#e8bd98', 'bob', '#4a2f2a', '#8a6a3a', { glass: 'read' }) },
    { id: 'wan', n: '不认字的', d: '万子不得分', skin: S('#d7a47c', 'spiky', '#3a2a22', '#6a3a3a'), dead: k => suit(k) === 0 },
    { id: 'tong', n: '嫌饼硬的', d: '筒子不得分', skin: S('#ecc09c', 'perm', '#6a4a3a', '#7a5a86'), dead: k => suit(k) === 1 },
    { id: 'tiao', n: '怕虫子的', d: '条子不得分', skin: S('#f3cda9', 'long', '#2a2430', '#3f7a62'), dead: k => suit(k) === 2 },
    { id: 'zi', n: '忌讳多的', d: '字牌不得分', skin: S('#f0c6a0', 'bun', '#8a8482', '#5a3a4a', { mole: 1 }), dead: k => honor(k) },
    { id: 'tax', n: '收摊位费的', d: '每次出牌扣 1 铜板', skin: S('#dba67e', 'short', '#262024', '#2f3a55', { hat: 'cap', htc: '#2f3a55', glass: 'sun' }) },
    { id: 'wall', n: '铁公鸡', d: '目标分更高', skin: S('#d29a70', 'bald', '#ccc', '#8a2f2a', { beard: 'tache', bc: '#2a2222' }), goal: 1.35 },
  ];
  const boss = id => BOSSES.find(b => b.id === id);

  // ---------- 开一盘 ----------
  const any = (a, r = Math.random) => a[Math.floor(r() * a.length)];
  const shuffle = (a, r = Math.random) => { for (let i = a.length; i-- > 1;) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function create() {
    let u = 0; const wall = []; for (let k = 0; k < 30; k++) for (let i = 0; i < (k > 26 ? 4 : 3); i++) wall.push({ u: ++u, k });
    return { u, wall, folks: [], lv: {}, money: 4, ring: 0, step: 0, order: shuffle(BOSSES.map(b => b.id)), phase: 'ready', best: 0, wins: 0, hu: 0 };
  }
  const pass = (r, key) => r.folks.reduce((n, _, i) => n + (((real(r, i) || {}).pass || {})[key] || 0), 0);
  // 小学徒看左边是谁；连着几个学徒就一路看过去
  function real(r, i) { let f = folk(r.folks[i].id); while (f && f.copy) { if (--i < 0) return null; f = folk(r.folks[i].id); } return f; }
  const bossNow = r => r.step === 2 ? boss(r.order[r.ring % r.order.length]) : null;
  function goal(r, ring = r.ring, step = r.step) {
    const base = ring < RINGS ? GOAL[ring] : GOAL[RINGS - 1] * Math.pow(2.6, ring - RINGS + 1), b = step === 2 && boss(r.order[ring % r.order.length]);
    const v = base * STEP[step] * (b && b.goal || 1), q = Math.pow(10, Math.max(1, Math.floor(Math.log10(v)) - 1)); return Math.round(v / q) * q;
  }
  function begin(r) { // 发牌
    const b = bossNow(r), id = b && b.id;
    Object.assign(r, { phase: 'play', score: 0, played: 0, goal: goal(r), pile: shuffle(r.wall.map(t => t.u)), hand: [], hands: Math.max(1, 4 + pass(r, 'hands') - (id === 'stingy')), swaps: id === 'dry' ? 1 : 4 + pass(r, 'swaps'), size: 11 + pass(r, 'size') - (id === 'narrow' ? 2 : 0) });
    fill(r);
  }
  const tile = (r, u) => r.wall.find(t => t.u === u), sortHand = r => r.hand.sort((a, b) => tile(r, a).k - tile(r, b).k || a - b);
  function fill(r) { const got = []; while (r.hand.length < r.size && r.pile.length) { const u = r.pile.pop(); r.hand.push(u); got.push(u); } sortHand(r); return got; }
  const isWild = (r, k) => k === 9 && r.folks.some(f => folk(f.id).wild);

  // ---------- 拆牌：把挑中的牌拆成一组一组，列出所有拆法 ----------
  function splits(r, tiles) {
    const bins = Array.from({ length: 30 }, () => []), wild = []; for (const t of tiles) isWild(r, t.k) ? wild.push(t) : bins[t.k].push(t);
    const out = [], cur = [];
    const rec = (k, w) => {
      while (k < 30 && !bins[k].length) k++;
      if (k === 30) { // 剩下的万能牌自己凑成一筒
        const add = w === 4 ? { t: 'quad', ks: [9], tiles: wild.slice(0, 4) } : w === 3 ? { t: 'trip', ks: [9], tiles: wild.slice(0, 3) } : w === 2 ? { t: 'pair', ks: [9], tiles: wild.slice(0, 2) } : null;
        out.push(add ? [...cur, add] : cur.slice()); return;
      }
      const b = bins[k], n = b.length;
      const same = (t, size) => { for (let own = Math.min(size, n); own >= 1 && size - own <= w; own--) { const took = b.splice(0, own), ws = wild.slice(w - (size - own), w); cur.push({ t, ks: [k], tiles: [...took, ...ws] }); rec(k, w - (size - own)); cur.pop(); b.unshift(...took); } };
      same('quad', 4); same('trip', 3); same('pair', 2);
      if (k < 27) for (const lo of [k - 2, k - 1, k]) { // 顺子；k 是现在最小的一张，前面缺的只能用万能牌补
        if (lo < 0 || suit(lo) !== suit(k) || suit(lo + 2) !== suit(k)) continue; const took = [], used = []; let need = 0;
        for (let q = lo; q < lo + 3; q++) if (q >= k && bins[q].length && !used.includes(q)) { used.push(q); took.push([q, bins[q].shift()]); } else need++;
        if (need <= w && took.length && took[0][0] === k) { cur.push({ t: 'seq', ks: [lo, lo + 1, lo + 2], tiles: [...took.map(x => x[1]), ...wild.slice(w - need, w)] }); rec(k, w - need); cur.pop(); }
        for (const [q, t] of took) bins[q].unshift(t);
      }
      const t = b.shift(); rec(k, w); b.unshift(t); // 这张不要
    };
    rec(0, wild.length); return out;
  }
  function typeOf(groups) {
    const c = { pair: 0, seq: 0, trip: 0, quad: 0 }; for (const g of groups) c[g.t]++; const m = c.seq + c.trip + c.quad;
    if (m >= 2) return c.pair ? 'win' : 'two'; if (m) return c.pair ? 'half' : c.quad ? 'quad' : c.trip ? 'trip' : 'seq';
    return ['loose', 'pair', 'pair2', 'pair3', 'pair4'][c.pair];
  }
  // 算分。real 为真时是真的打出去：街坊会成长、花旦会掷骰子；log 记下每一步，给动画用
  function score(r, tiles, groups, live = false, rand = Math.random) {
    const type = typeOf(groups), T = TYPES[type], lv = r.lv[type] || 0, dead = (bossNow(r) || {}).dead, log = [];
    if (!groups.length) groups = [{ t: 'one', ks: [], tiles: tiles.slice().sort((a, b) => points(b.k) - points(a.k)).slice(0, 1) }]; // 散牌只算最大的一张
    const used = groups.flatMap(g => g.tiles), g = { type, groups, tiles: used, melds: groups.filter(q => q.t === 'seq' || q.t === 'trip' || q.t === 'quad').length, seqs: groups.filter(q => q.t === 'seq').length, styles: [], run: r, count: tiles.length, rest: r.hand.length - tiles.length, real: live, rand };
    let b = T.b + T.ub * lv, m = T.m + T.um * lv, c = 0;
    const add = (e, who, u) => { if (!e || !(e.b || e.m || e.c || e.x && e.x !== 1)) return; if (e.b) b += e.b; if (e.m) m += e.m; if (e.x) m *= e.x; if (e.c) c += e.c; log.push({ ...e, who, u, B: b, M: m }); };
    log.push({ type, B: b, M: m });
    if (groups.length > 1) for (const s of STYLES) if (s.ok(g)) { g.styles.push(s); add({ m: s.m, x: s.x, style: s.n }); }
    const crew = r.folks.map((me, i) => ({ me, i, f: real(r, i) })).filter(x => x.f);
    for (const q of groups) {
      for (const t of q.tiles) {
        if (dead && dead(t.k)) { log.push({ u: t.u, dead: 1, B: b, M: m }); continue; }
        add({ b: points(t.k) }, null, t.u); if (t.m === 'gold') add({ b: 30 }, null, t.u); if (t.m === 'red') add({ m: 4 }, null, t.u); if (t.m === 'jade') add({ x: 1.5 }, null, t.u); if (t.m === 'coin') add({ c: 2 }, null, t.u);
        for (const x of crew) if (x.f.tile) add(x.f.tile(t), x.i, t.u);
      }
      if (q.t !== 'one') for (const x of crew) if (x.f.group) add(x.f.group(q), x.i, q.tiles[0].u);
    }
    for (const x of crew) if (x.f.hand) { const v = x.f.hand(g, x.me); add(!live && x.f.luck ? { m: x.f.luck } : v, x.i); }
    return { type, lv, groups: groups[0].t === 'one' ? [] : groups, used: used.map(t => t.u), styles: g.styles.map(s => s.n), b, m, c, total: Math.floor(b * m + 1e-6), log };
  }
  function best(r, us) { // 挑中的这几张，怎么拆分最高
    const tiles = us.map(u => tile(r, u)); let top = null;
    for (const g of splits(r, tiles)) { const s = score(r, tiles, g); if (!top || s.total > top.total || s.total === top.total && s.used.length > top.used.length) top = { ...s, split: g }; }
    return top;
  }
  function advise(r) { // 从整手牌里找分最高的 8 张
    const all = r.hand.map(u => tile(r, u)), seen = new Set(); let top = null;
    for (const g of splits(r, all)) {
      const n = g.length; for (let mask = 1; mask < 1 << n; mask++) {
        const pick = g.filter((_, i) => mask >> i & 1), ts = pick.flatMap(q => q.tiles); if (ts.length > 8) continue;
        const key = ts.map(t => t.u).sort((a, b) => a - b).join() + pick.map(q => q.t[0]).sort().join(''); if (seen.has(key)) continue; seen.add(key);
        const s = score(r, ts, pick); if (!top || s.total > top.total) top = { ...s, us: ts.map(t => t.u) };
      }
    }
    if (!top) { const t = all.slice().sort((a, b) => points(b.k) - points(a.k))[0]; top = { ...score(r, [t], []), us: [t.u] }; }
    if (top.us.length < 8) { // 顺手把没用的牌一起带出去，换新牌
      const keep = new Set(top.us), junk = all.filter(t => !keep.has(t.u)).sort((a, b) => use(r, a, all) - use(r, b, all));
      for (const t of junk) { if (top.us.length >= 8) break; if (use(r, t, all) > 1) break; const us = [...top.us, t.u], s = best(r, us); if (s && s.total >= top.total) top = { ...s, us }; }
    }
    return top;
  }
  // 一张牌和手里别的牌有多少牵连：对子 3，挨着 2，隔一个 1
  const use = (r, t, all) => isWild(r, t.k) ? 99 : (t.m ? 1 : 0) + all.reduce((n, o) => n + (o === t ? 0 : o.k === t.k ? 3 : t.k < 27 && o.k < 27 && suit(o.k) === suit(t.k) ? [0, 2, 1][Math.abs(o.k - t.k)] || 0 : 0), 0);
  function junk(r) { const all = r.hand.map(u => tile(r, u)); return all.map(t => [use(r, t, all), t.u]).sort((a, b) => a[0] - b[0]).filter(x => x[0] < 3).slice(0, 5).map(x => x[1]); } // 该换掉的

  // ---------- 动作 ----------
  function play(r, us, rand) {
    const pre = best(r, us); r.hands--; const s = score(r, us.map(u => tile(r, u)), pre.split, true, rand); r.played++;
    if (s.type === 'win') r.hu++;
    r.score += s.total; r.best = Math.max(r.best, s.total); r.money = Math.max(0, r.money + s.c - ((bossNow(r) || {}).id === 'tax' ? 1 : 0));
    r.hand = r.hand.filter(u => !us.includes(u)); const got = r.score < r.goal && r.hands > 0 ? fill(r) : [];
    if (r.score >= r.goal) settle(r); else if (r.hands <= 0 || !r.hand.length) r.phase = 'lost';
    return { ...s, got };
  }
  function swap(r, us) {
    r.swaps--; r.hand = r.hand.filter(u => !us.includes(u)); r.folks.forEach((me, i) => { const f = folk(me.id); if (f.swap) f.swap(me); });
    return fill(r);
  }
  function settle(r) { // 过了：发铜板
    const pay = [['过了这一局', [3, 4, 6][r.step]]]; if (r.hands) pay.push([`还剩 ${r.hands} 次出牌`, r.hands]);
    const tip = Math.min(5, Math.floor(r.money / 5)); if (tip) pay.push(['存着的铜板生利息', tip]);
    r.folks.forEach((me, i) => { const f = real(r, i), v = f && f.end ? f.end(r) : 0; if (v) pay.push([folk(me.id).n, v]); });
    r.pay = pay; r.money += pay.reduce((n, p) => n + p[1], 0); r.phase = 'won'; r.wins++; r.passed = bossNow(r) ? r.ring + 1 : 0;
  }
  function toShop(r) {
    if (++r.step > 2) { r.step = 0; r.ring++; } r.phase = 'shop'; r.roll = 3; stock(r);
  }
  function stock(r) {
    const have = new Set(r.folks.map(f => f.id)), pool = shuffle(FOLKS.filter(f => !have.has(f.id))).slice(0, 2);
    // 茶越常用的牌型越容易出现
    const tea = shuffle(ORDER.filter(t => t !== 'loose')).slice(0, 2), goods = shuffle(GOODS.slice()).slice(0, 2);
    r.shop = [...pool.map(f => ({ t: 'folk', id: f.id, p: f.p })), ...tea.map(id => ({ t: 'tea', id, p: 3 })), { t: 'good', id: goods[0].id, p: goods[0].p }, { t: 'good', id: goods[1].id, p: goods[1].p }];
  }
  const sell = f => Math.max(1, Math.floor(folk(f.id).p / 2));
  function buy(r, i) { // 返回 { ok } 或 { why }；小物件返回要挑的 6 张
    const it = r.shop[i]; if (!it || it.sold) return { why: '卖完了' }; if (r.money < it.p) return { why: '铜板不够' };
    if (it.t === 'folk') { if (r.folks.length >= MAX_FOLK) return { why: '桌边只坐得下 5 位，先请一位回家' }; r.folks.push({ id: it.id }); }
    else if (it.t === 'tea') r.lv[it.id] = (r.lv[it.id] || 0) + 1;
    r.money -= it.p; it.sold = true;
    return it.t === 'good' ? { ok: true, pick: shuffle(r.wall.slice()).slice(0, 6).map(t => t.u).sort((a, b) => tile(r, a).k - tile(r, b).k), good: GOODS.find(g => g.id === it.id) } : { ok: true };
  }
  function apply(r, id, us) {
    const g = GOODS.find(x => x.id === id);
    for (const u of us) { const t = tile(r, u); if (g.mark) t.m = g.mark; else if (g.dye != null) { if (!honor(t.k)) t.k = g.dye * 9 + t.k % 9; } else if (id === 'copy') r.wall.push({ ...t, u: ++r.u }); else if (id === 'drop') r.wall = r.wall.filter(x => x.u !== u); }
  }
  function reroll(r) { if (r.money < r.roll) return false; r.money -= r.roll; r.roll++; const keep = r.shop; stock(r); return !!keep; }

  const api = { NUM, SUIT, TYPES, ORDER, STYLES, FOLKS, GOODS, BOSSES, MARK, RINGS, MAX_FOLK, folk, boss, suit, num, honor, edge, nameOf, points, create, begin, goal, bossNow, tile, best, advise, junk, play, swap, toShop, buy, apply, reroll, sell, real, isWild, any, shuffle };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else window.MJ = api;
})();
