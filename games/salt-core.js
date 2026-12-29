// 盐原烽火：规则。地图、采盐、造东西、打仗、占点、升级、盐暴都在这里，不碰画面，node 里也能跑。
// 要调数值改前面几张表：UNITS 兵，BLDS 建筑，HURT 相克，PERKS 三选一，SKILLS 指挥技能，LEVELS 对手，MAPS 地图。
(root => {
  'use strict';
  const DT = .05, INF = 1e9, clamp = (v, a, b) => v < a ? a : v > b ? b : v, hyp = Math.hypot, TAU = Math.PI * 2;
  const FLAT = 0, BRINE = 1, ROCK = 2;

  // c 价钱，t 造多久（秒），hp 血，v 每秒走几格，r 身子多大，see 看多远，arm 护甲，from 在哪儿造
  // w 武器：k 弹种，d 伤害，cd 几秒一发，rng 射程，min 太近打不到，sp 炸多大，air 能不能打天上的
  const UNITS = {
    harv: { n: '盐车', c: 500, t: 10, hp: 420, v: 1.8, r: .5, see: 5, arm: 'heavy', from: 'mill', turn: 3.2, cap: 100, d: '自动采盐，不用管它' },
    rifle: { n: '盐哨', c: 100, t: 4, hp: 72, v: 1.9, r: .24, see: 7, arm: 'inf', from: 'camp', w: { k: 'bullet', d: 8, cd: .5, rng: 4.2, air: 1 }, d: '便宜，打步兵；打不动铁甲' },
    rocket: { n: '扛筒手', c: 200, t: 6, hp: 62, v: 1.65, r: .26, see: 7, arm: 'inf', from: 'camp', w: { k: 'rocket', d: 34, cd: 1.9, rng: 5.5, air: 1 }, d: '克铁甲和飞机，怕步枪和跳鼠' },
    fixer: { n: '匠人', c: 250, t: 7, hp: 66, v: 1.95, r: .25, see: 6, arm: 'inf', from: 'camp', heal: 13, d: '跟着队伍，人和车都会修' },
    buggy: { n: '跳鼠', c: 350, t: 7, hp: 180, v: 3.7, r: .42, see: 9, arm: 'light', from: 'shop', turn: 6, w: { k: 'bullet', d: 13, cd: .35, rng: 4.5, air: 1 }, d: '跑得飞快，扫步兵、抢盐井' },
    tank: { n: '犀甲', c: 700, t: 12, hp: 490, v: 1.95, r: .55, see: 7, arm: 'heavy', from: 'shop', turn: 2.8, w: { k: 'shell', d: 48, cd: 1.7, rng: 5 }, d: '主力战车，皮厚，打车打楼都行' },
    arty: { n: '长臂', c: 900, t: 15, hp: 200, v: 1.45, r: .52, see: 6, arm: 'light', from: 'shop', need: 'lab', turn: 2.2, w: { k: 'boom', d: 88, cd: 4.2, rng: 10, min: 3.2, sp: 1.6 }, d: '打得最远，拆塔拆楼；近身就完' },
    kite: { n: '鹞子', c: 800, t: 13, hp: 210, v: 3.4, r: .45, see: 8, arm: 'air', from: 'shop', need: 'lab', fly: 1, turn: 4.5, w: { k: 'bomb', d: 36, cd: 1.5, rng: 3.4 }, d: '飞过盐水和岩石，专炸车；怕扛筒手和机枪哨' },
  };
  // w h 占几格，need 先要有什么
  const BLDS = {
    hq: { n: '指挥所', w: 3, h: 3, c: 0, t: 1, hp: 7000, see: 9, w1: { k: 'rocket', d: 46, cd: .8, rng: 7, air: 1 }, d: '自带一门炮；被拆掉就输了' },
    mill: { n: '炼盐厂', w: 3, h: 2, c: 700, t: 11, hp: 1200, see: 6, d: '盐车送盐的地方，造好送一辆盐车' },
    camp: { n: '兵营', w: 2, h: 2, c: 400, t: 8, hp: 1000, see: 6, d: '出步兵' },
    shop: { n: '车厂', w: 3, h: 3, c: 800, t: 14, hp: 1400, see: 6, need: 'camp', d: '出战车，也能修东西' },
    lab: { n: '观象台', w: 2, h: 2, c: 900, t: 16, hp: 900, see: 11, need: 'shop', d: '能造长臂和鹞子，开炮击和空投' },
    gun: { n: '机枪哨', w: 1, h: 1, c: 350, t: 8, hp: 620, see: 7, need: 'camp', w1: { k: 'bullet', d: 13, cd: .3, rng: 5.6, air: 1 }, d: '打步兵和飞机' },
    cannon: { n: '炮台', w: 1, h: 1, c: 600, t: 12, hp: 850, see: 8, need: 'shop', w1: { k: 'shell', d: 62, cd: 1.6, rng: 7 }, d: '打战车，打不到天上' },
  };
  // 相克：弹种打在哪种护甲上，伤害乘几
  const HURT = {
    bullet: { inf: 1, light: .6, heavy: .24, bld: .18, air: .55 },
    rocket: { inf: .35, light: 1.1, heavy: 1.5, bld: .5, air: 1.4 },
    shell: { inf: .5, light: 1.2, heavy: 1, bld: .6, air: 0 },
    boom: { inf: 1.1, light: .9, heavy: .65, bld: 1.7, air: 0 },
    bomb: { inf: .55, light: 1.2, heavy: 1.15, bld: .45, air: 0 },
  };
  const SPEED = { rocket: 9, shell: 15, boom: 7.5, bomb: 8 }; // 炮弹飞多快；子弹是立刻打中
  // 攒够战功三选一。more 为真可以重复拿
  const PERKS = [
    { id: 'plate', n: '加厚钢板', d: '战车和盐车的血多 25%', w: 3 },
    { id: 'drill', n: '早操', d: '步兵的血多 30%，走得快 15%', w: 2 },
    { id: 'quick', n: '快装手', d: '所有兵开火快 15%', w: 3, more: 1 },
    { id: 'salt', n: '大车斗', d: '盐车一趟多拉 40%', w: 3 },
    { id: 'deep', n: '深井', d: '占下的盐井多出 60%', w: 2 },
    { id: 'line', n: '流水线', d: '造兵快 30%', w: 3, more: 1 },
    { id: 'cheap', n: '老主顾', d: '造兵便宜 12%', w: 3 },
    { id: 'long', n: '长炮管', d: '犀甲、长臂和炮台多打 1 格远', w: 2 },
    { id: 'nap', n: '随身工具箱', d: '不挨打的时候，自己慢慢修好', w: 2 },
    { id: 'vet', n: '老兵带队', d: '新出来的兵自带一级', w: 2 },
    { id: 'scrap', n: '拆零件', d: '打掉敌人，拿回它两成的价钱', w: 2 },
    { id: 'wall', n: '盐砖', d: '建筑的血多 35%，哨塔打得疼 25%', w: 1 },
    { id: 'more', n: '多搭帐篷', d: '兵力上限加 10', w: 2, more: 1 },
    { id: 'radio', n: '好电台', d: '指挥技能快 35% 准备好', w: 1 },
    { id: 'storm', n: '风镜', d: '盐暴里照样看得远、打得远，鹞子不掉血', w: 1 },
    { id: 'gift', n: '援军', d: '马上来两辆犀甲', w: 2, more: 1 },
  ];
  const XP = i => 500 + i * 550 + i * i * 90; // 第 i 次升级要攒多少战功

  // cd 隔多久用一次，need 要有什么建筑，r 管多大一片
  const SKILLS = {
    flare: { n: '照明弹', cd: 35, r: 8, d: '照亮一片地方 12 秒' },
    fix: { n: '抢修', cd: 60, r: 4, need: 'camp', d: '一片里的兵回四成血，建筑回一成半' },
    drop: { n: '空投', cd: 110, r: 2, need: 'lab', d: '往看得见的地方空投 4 个盐哨、2 个扛筒手' },
    rain: { n: '炮击', cd: 120, r: 3.4, need: 'lab', d: '十发炮弹砸一片，拆建筑特别疼' },
  };
  // think 多久想一次，pay 收入乘几，wave 第一波攒多少钱的兵，first 最早几秒来打
  const LEVELS = [
    { n: '新来的', d: '手慢，收入少三成', think: 2.4, pay: .7, wave: 1200, first: 330, grow: 1.18, harv: 3, squads: 1, skill: .3 },
    { n: '老把式', d: '和你一样的规则', think: 1.2, pay: 1, wave: 2200, first: 230, grow: 1.25, harv: 6, squads: 2, skill: .7 },
    { n: '盐霸', d: '反应快，收入多三成', think: .6, pay: 1.3, wave: 2500, first: 160, grow: 1.3, harv: 8, squads: 2, skill: 1 },
  ];
  const STYLES = [
    { n: '急性子', plan: ['camp', 'shop', 'camp', 'mill', 'gun', 'lab', 'shop', 'mill', 'cannon'], love: { rifle: 1.4, buggy: 1.8, tank: 1.2 }, need: .75 },
    { n: '守财奴', plan: ['camp', 'mill', 'shop', 'gun', 'mill', 'cannon', 'lab', 'shop', 'gun', 'cannon'], love: { tank: 1.6, arty: 1.6 }, need: 1.25 },
    { n: '玩鹰的', plan: ['camp', 'shop', 'mill', 'lab', 'gun', 'shop', 'mill', 'cannon'], love: { kite: 2.6, rocket: 1.3 }, need: 1 },
  ];
  const MAPS = [
    { id: 'lake', n: '粉盐湖', d: '中间一大片湖，一条盐堤穿过去' },
    { id: 'gorge', n: '黑石峡', d: '一道石梁隔开两家，只有三个口子' },
    { id: 'dike', n: '百盐塘', d: '到处是小水塘，处处能绕后' },
    { id: 'open', n: '大白地', d: '没遮没挡，跑得快的占便宜' },
  ];
  const N = 56, START = 1400, CAP = 26, CAP_WELL = 3, GRAB = 2.8, GRAB_T = 4;
  const POINTS = { well: { n: '盐井', pay: 2.5 }, big: { n: '老井', pay: 4 }, tower: { n: '瞭望塔', pay: 0 } };

  const rng = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // ---------- 地图：只画一半，另一半转 180 度，两家一样公平 ----------
  function makeMap(G, id) {
    const R = G.rnd, ter = G.ter, cry = G.cry, at = (x, y) => y * N + x, mir = (x, y) => (N - 1 - y) * N + N - 1 - x;
    const put = (a, x, y, v) => { if (x >= 0 && y >= 0 && x < N && y < N) { a[at(x, y)] = v; a[mir(x, y)] = v; } };
    const blob = (cx, cy, rx, ry, v, a = ter, rough = .3) => { // 边上毛糙的一团
      const p = [R() * 6, R() * 6, R() * 6];
      for (let y = Math.floor(cy - ry * 1.5); y <= cy + ry * 1.5; y++) for (let x = Math.floor(cx - rx * 1.5); x <= cx + rx * 1.5; x++) {
        const dx = (x - cx) / rx, dy = (y - cy) / ry, an = Math.atan2(dy, dx), e = 1 + rough * (Math.sin(an * 2 + p[0]) * .5 + Math.sin(an * 3 + p[1]) * .35 + Math.sin(an * 5 + p[2]) * .25);
        if (hyp(dx, dy) < e) put(a, x, y, typeof v === 'function' ? v(hyp(dx, dy) / e) : v);
      }
    };
    const road = (x0, y0, x1, y1, w) => { const n = Math.ceil(hyp(x1 - x0, y1 - y0) * 2); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; for (let a = -w; a <= w; a++) for (let b = -w; b <= w; b++) if (a * a + b * b <= w * w + .5) put(ter, Math.round(x + a), Math.round(y + b), FLAT); } };
    const hx = 9, hy = N - 10, c = N / 2 - .5; // 我家左下角，对家右上角
    if (id === 'lake') { blob(c, c, 14, 9, BRINE); blob(8 + R() * 4, 20, 3.4, 2.4, ROCK); blob(33, N - 9 + R() * 3, 2.6, 3.4, ROCK); }
    if (id === 'gorge') { for (let t = -30; t <= 30; t += 2.2) blob(c + t, c + t * .92 + Math.sin(t * .35) * 1.2, 3, 3, ROCK, ter, .3); blob(20, 28, 2.6, 2, BRINE); }
    if (id === 'dike') for (let i = 0, k = 0; i < 90 && k < 13; i++) { const x = 4 + R() * (N - 8), y = 4 + R() * (N - 8); if (hyp(x - hx, y - hy) < 12 || hyp(x - N + hx, y - N + hy) < 12) continue; blob(x, y, 1.8 + R() * 2.2, 1.6 + R() * 1.6, R() < .8 ? BRINE : ROCK); k++; }
    if (id === 'open') for (let i = 0, k = 0; i < 60 && k < 6; i++) { const x = 6 + R() * (N - 12), y = 6 + R() * (N - 12); if (hyp(x - hx, y - hy) < 13 || hyp(x - N + hx, y - N + hy) < 13) continue; blob(x, y, 1.4 + R(), 1.2 + R(), ROCK); k++; }
    for (let i = 0; i < 26; i++) { const x = R() * N, y = R() * N; if (hyp(x - hx, y - hy) > 11 && hyp(x - N + hx, y - N + hy) > 11) blob(x, y, .8 + R() * .5, .8 + R() * .4, ROCK); } // 零星的石头
    // 占点：家旁边一口井、角落一口井、路上一座塔，正中一口老井
    const P = [['well', 10, 27], ['well', 6, 6], ['tower', 21, 38]]; if (id === 'gorge') { P[0] = ['well', 25, 47]; P[2] = ['tower', 18, 35]; } if (id === 'open') P[2] = ['tower', 30, 44];
    const big = N / 2 - 1; road(hx, hy, c, c, 1.6);
    for (const [, x, y] of P) { road(hx, hy, x + 1, y + 1, 1.6); if (id !== 'gorge' || x > 6) road(x + 1, y + 1, c, c, 1.6); blob(x + 1, y + 1, 3, 3, FLAT, ter, 0); }
    blob(c, c, 3.4, 3.4, FLAT, ter, 0); blob(hx, hy, 10, 10, FLAT, ter, .1);
    // 晶盐
    const ore = k => v => v < .55 ? k : k * .6; // 中间的厚
    const field = (x, y, rx, ry, k) => { blob(x, y, rx + 1, ry + 1, FLAT, ter, .1); blob(x, y, rx, ry, ore(k), cry, .2); };
    field(hx + 8, hy + 4, 2.9, 2.5, 380); field(hx + (id === 'gorge' ? 15 : 1), hy - (id === 'gorge' ? 4 : 11.500), 2.5, 2.1, 380); road(hx, hy, hx + 8, hy + 4, 1.6);
    field(12, 11, 3.1, 2.7, 520); road(6, 6, 12, 11, 1.6); field(33, 34, 1.9, 1.6, 520); road(33, 34, c, c, 1.6);
    if (R() < .5 && id !== 'gorge') { blob(43, 47, 2.8, 2.2, FLAT, ter, .1); blob(43, 47, 1.8, 1.5, ore(300), cry, .2); road(43, 47, hx + 8, hy + 4, 1.2); }
    for (let i = 0; i < N * N; i++) if (ter[i]) cry[i] = 0;
    // 和家不连着的小空地填成石头
    const seen = flood(G, at(hx, hy)); for (let i = 0; i < N * N; i++) if (!ter[i] && !seen[i]) { ter[i] = ROCK; cry[i] = 0; }
    const pts = [['big', big, big]]; for (const [k, x, y] of P) pts.push([k, x, y], [k, N - 2 - x, N - 2 - y]);
    for (const [k, x, y] of pts) { const p = { id: G.uid++, pt: 1, k, x, y, cx: x + 1, cy: y + 1, side: -1, who: -1, prog: 0 }; G.points.push(p); for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { G.occ[at(x + a, y + b)] = -1; cry[at(x + a, y + b)] = 0; } }
    for (let i = 0; i < N * N; i++) G.cryMax[i] = cry[i];
    return [[hx - 1, hy - 1], [N - 2 - hx, N - 2 - hy]];
  }
  function flood(G, from) {
    const seen = new Uint8Array(N * N), q = [from]; seen[from] = 1; let n = 1;
    while (q.length) { const i = q.pop(), x = i % N; for (const j of [x ? i - 1 : -1, x < N - 1 ? i + 1 : -1, i - N, i + N]) if (j >= 0 && j < N * N && !seen[j] && !G.ter[j] && !G.occ[j]) { seen[j] = 1; n++; q.push(j); } }
    seen.count = n; return seen;
  }

  // ---------- 找路：每个目的地算一张距离表，去同一个地方的兵共用 ----------
  const cell = (x, y) => clamp(Math.floor(y), 0, N - 1) * N + clamp(Math.floor(x), 0, N - 1);
  const free = (G, x, y) => x >= 0 && y >= 0 && x < N && y < N && !G.ter[Math.floor(y) * N + Math.floor(x)] && !G.occ[Math.floor(y) * N + Math.floor(x)];
  const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1];
  function field(G, x, y) {
    const key = cell(x, y); let f = G.fields.get(key); if (f) { G.fields.delete(key); G.fields.set(key, f); return f; }
    f = new Int32Array(N * N).fill(INF); const ok = i => !G.ter[i] && !G.occ[i]; let seeds = [key];
    if (!ok(key)) { // 目的地是建筑：从它四周的空地开始算；是石头或水：从最近的空地开始算
      const id = G.occ[key], seen = new Set(seeds); let ring = seeds; seeds = [];
      for (let d = 0; ring.length && d < 40 && !(seeds.length && !(id > 0 && ring.some(i => G.occ[i] === id))); d++) {
        const nx = []; for (const i of ring) for (let k = 0; k < 4; k++) { const a = i % N + DX[k], b = Math.floor(i / N) + DY[k], j = b * N + a; if (a < 0 || b < 0 || a >= N || b >= N || seen.has(j)) continue; seen.add(j); if (ok(j)) seeds.push(j); else if (!(id > 0) || G.occ[j] === id || !seeds.length) nx.push(j); }
        ring = nx;
      }
    }
    const B = [seeds]; for (const i of seeds) f[i] = 0; // 按距离分桶，直走 10、斜走 14
    for (let d = 0, idle = 0; idle < 16; d++) {
      const b = B[d]; if (!b) { idle++; continue; } idle = 0;
      for (let q = 0; q < b.length; q++) {
        const i = b[q]; if (f[i] !== d) continue; const a = i % N, c = (i - a) / N;
        for (let k = 0; k < 8; k++) { const u = a + DX[k], v = c + DY[k]; if (u < 0 || v < 0 || u >= N || v >= N) continue; const j = v * N + u; if (!ok(j) || k > 3 && (!ok(c * N + u) || !ok(v * N + a))) continue; const e = d + (k > 3 ? 14 : 10); if (e < f[j]) { f[j] = e; (B[e] || (B[e] = [])).push(j); } }
      }
      B[d] = null;
    }
    G.fields.set(key, f); if (G.fields.size > 70) G.fields.delete(G.fields.keys().next().value); return f;
  }
  function clear(G, x0, y0, x1, y1, w = .3) { // 直着走过去有没有挡路的
    const d = hyp(x1 - x0, y1 - y0), n = Math.ceil(d * 3) || 1, nx = d ? -(y1 - y0) / d * w : 0, ny = d ? (x1 - x0) / d * w : 0;
    for (let i = 1; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (!free(G, x + nx, y + ny) || !free(G, x - nx, y - ny)) return false; } return true;
  }

  // ---------- 开局 ----------
  function create(o = {}) {
    const seed = o.seed ?? Math.floor(Math.random() * 1e9), A = N * N;
    const G = { seed, map: o.map || 'lake', rnd: rng(seed), t: 0, uid: 1, ter: new Uint8Array(A), occ: new Int32Array(A), cry: new Float32Array(A), cryMax: new Float32Array(A), units: [], blds: [], points: [], shots: [], by: new Map(), fields: new Map(), ev: [], flares: [], rains: [], over: null, storm: null, stormN: 0, stormAt: 150, sides: [], visT: 0 };
    const ais = o.ai || [null, 1];
    for (let s = 0; s < 2; s++) {
      const L = ais[s] == null ? null : LEVELS[ais[s]];
      G.sides.push({ s, money: START, pay: L ? L.pay : 1, ai: L, brain: L && { t: 1, style: STYLES[o.style ?? Math.floor(G.rnd() * STYLES.length)], mem: new Map(), need: 0, mode: 'gather', squads: [] }, perks: {}, xp: 0, lv: 0, offer: null, q: { mill: [], camp: [], shop: [] }, rep: {}, rally: null, cd: { flare: 0, fix: 30, drop: 45, rain: 60 }, vis: new Uint8Array(A), autofix: true, alert: null, st: { mined: 0, wells: 0, made: 0, lost: 0, kills: 0, razed: 0, grabs: 0, dealt: 0 } });
    }
    const home = makeMap(G, G.map);
    home.forEach(([x, y], s) => {
      const S = G.sides[s], d = s ? -1 : 1, hq = addBld(G, s, 'hq', x, y, true); S.hq = hq.id; S.rally = { x: hq.cx + d * 4.500, y: hq.cy - d * 4 };
      const f = nearOre(G, hq.cx, hq.cy), spot = findSpot(G, s, 'mill', f ? { x: f.x, y: f.y } : hq, 12); if (spot) addBld(G, s, 'mill', spot.x, spot.y, true);
      const m = G.blds[G.blds.length - 1]; for (let i = 0; i < 2; i++) addUnit(G, s, 'harv', m.cx + (i - .5) * 1.6, m.cy + d * 2);
      for (let i = 0; i < 3; i++) addUnit(G, s, 'rifle', S.rally.x + (i - 1) * .8, S.rally.y);
    });
    sight(G); return G;
  }
  const perk = (G, s, id) => s >= 0 && G.sides[s].perks[id] || 0;
  const count = (G, s, k) => { let n = 0; for (const b of G.blds) if (b.side === s && b.k === k && b.up >= 1) n++; return n; };
  const wells = (G, s) => { let n = 0; for (const p of G.points) if (p.side === s) n++; return n; };
  const cap = (G, s) => CAP + wells(G, s) * CAP_WELL + perk(G, s, 'more') * 10;
  const pop = (G, s) => { let n = 0; for (const u of G.units) if (u.side === s && u.k !== 'harv') n++; return n; };
  const price = (G, s, k) => UNITS[k] ? Math.round(UNITS[k].c * (perk(G, s, 'cheap') ? .88 : 1) / 5) * 5 : BLDS[k].c;
  const has = (G, s, need) => !need || count(G, s, need) > 0;

  function maxHp(G, s, k) { const K = UNITS[k]; let v = K.hp; if (K.arm !== 'inf' && perk(G, s, 'plate') && !K.fly) v *= 1.25; if (K.arm === 'inf' && perk(G, s, 'drill')) v *= 1.3; return v; }
  function addUnit(G, side, k, x, y, a) {
    const hp = maxHp(G, side, k), u = { id: G.uid++, side, k, x, y, px: x, py: y, a: a ?? (side ? 2.4 : -.8), ta: side ? 2.4 : -.8, hp, max: hp, cd: G.rnd() * .5, tgt: 0, ord: null, hx: x, hy: y, rank: perk(G, side, 'vet') && k !== 'harv' ? 1 : 0, worth: 0, kills: 0, think: G.rnd() * .3, wt: 0, wx: x, wy: y, mv: 0, stuck: 0, hit: -99, show: 0, load: 0, hs: 'seek', ore: -1, seen: 0 };
    G.units.push(u); G.by.set(u.id, u); return u;
  }
  function addBld(G, side, k, x, y, done) {
    const K = BLDS[k], hp = K.hp * (perk(G, side, 'wall') ? 1.35 : 1), b = { id: G.uid++, b: 1, side, k, x, y, w: K.w, h: K.h, cx: x + K.w / 2, cy: y + K.h / 2, hp: done ? hp : hp * .15, max: hp, up: done ? 1 : 0, cd: 0, ta: side ? 2.4 : -.8, tgt: 0, think: 0, hit: -99, seen: [side === 0, side === 1] };
    G.blds.push(b); G.by.set(b.id, b); for (let i = 0; i < K.w; i++) for (let j = 0; j < K.h; j++) { const c = (y + j) * N + x + i; G.occ[c] = b.id; G.cry[c] = G.cryMax[c] = 0; } G.fields.clear(); G.walk = 0;
    return b;
  }

  // ---------- 造建筑 ----------
  const NEAR = 7.5;
  function canPlace(G, s, k, x, y, quick) { // 能放返回空字符串，不能放返回原因
    const K = BLDS[k];
    if (x < 1 || y < 1 || x + K.w > N - 1 || y + K.h > N - 1) return '太靠边了';
    for (let j = -1; j <= K.h; j++) for (let i = -1; i <= K.w; i++) { const c = (y + j) * N + x + i, inside = i >= 0 && j >= 0 && i < K.w && j < K.h; if (G.occ[c]) return inside ? '这里有东西了' : '建筑之间要留一格过道'; if (inside && G.ter[c]) return '要放在平地上'; if (inside && G.cry[c] > 0) return '别压着晶盐'; if (inside && !G.sides[s].vis[c]) return '还没探过这里'; }
    const cx = x + K.w / 2, cy = y + K.h / 2;
    if (!G.blds.some(b => b.side === s && b.up >= 1 && hyp(b.cx - cx, b.cy - cy) < NEAR + (b.k === 'hq' ? 2.5 : 0)) && !G.points.some(p => p.side === s && hyp(p.cx - cx, p.cy - cy) < 5.5)) return '离自家建筑或盐井太远';
    if (G.units.some(u => u.side !== s && !UNITS[u.k].fly && u.x > x - .3 && u.y > y - .3 && u.x < x + K.w + .3 && u.y < y + K.h + .3)) return '有敌人站在这儿';
    if (quick) return '';
    // 不能把路堵死
    const hq = G.by.get(G.sides[s].hq), from = around(G, hq)[0]; if (from == null) return ''; if (!G.walk) G.walk = flood(G, from).count;
    const cs = []; for (let i = 0; i < K.w; i++) for (let j = 0; j < K.h; j++) { const c = (y + j) * N + x + i; cs.push(c); G.occ[c] = -9; }
    const st = around(G, hq)[0], n = st == null ? -1 : flood(G, st).count; for (const c of cs) G.occ[c] = 0;
    return n < G.walk - cs.length ? '这样会把路堵死' : '';
  }
  function around(G, b) { const out = []; for (let j = -1; j <= b.h; j++) for (let i = -1; i <= b.w; i++) if ((i < 0 || j < 0 || i === b.w || j === b.h) && free(G, b.x + i, b.y + j)) out.push((b.y + j) * N + b.x + i); return out; }
  const busy = (G, s) => G.blds.filter(b => b.side === s && b.up < 1).length;
  function build(G, s, k, x, y) {
    const S = G.sides[s], K = BLDS[k]; if (!has(G, s, K.need)) return `先要有${BLDS[K.need].n}`; if (S.money < K.c) return '盐不够'; if (busy(G, s) >= 2) return '同时只能盖两处'; const no = canPlace(G, s, k, x, y); if (no) return no;
    S.money -= K.c; addBld(G, s, k, x, y); G.ev.push({ t: 'place', side: s, x: x + K.w / 2, y: y + K.h / 2 });
    for (const u of G.units) if (!UNITS[u.k].fly) unstick(G, u); return '';
  }
  function sell(G, s, id) { const b = G.by.get(id); if (!b || !b.b || b.side !== s || b.k === 'hq') return false; G.sides[s].money += Math.round(BLDS[b.k].c * (b.up < 1 ? .9 : .5 * b.hp / b.max)); raze(G, b); G.ev.push({ t: 'sell', side: s, x: b.cx, y: b.cy }); return true; }
  function raze(G, b) { for (let i = 0; i < b.w; i++) for (let j = 0; j < b.h; j++) G.occ[(b.y + j) * N + b.x + i] = 0; b.dead = 1; G.blds.splice(G.blds.indexOf(b), 1); G.by.delete(b.id); G.fields.clear(); G.walk = 0; }
  function unstick(G, u) { if (free(G, u.x, u.y)) return; let best = null, bd = 1e9; const x0 = Math.floor(u.x), y0 = Math.floor(u.y); for (let r = 1; r < 8 && !best; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (free(G, x0 + i, y0 + j)) { const d = hyp(x0 + i + .5 - u.x, y0 + j + .5 - u.y); if (d < bd) { bd = d; best = [x0 + i + .5, y0 + j + .5]; } } if (best) [u.x, u.y] = best; }
  function findSpot(G, s, k, to, rad = 9) { // 给电脑和开局用：离 to 最近、放得下的地方
    const K = BLDS[k], c = [], hq = G.by.get(G.sides[s].hq), vis = G.sides[s].vis; if (G.t === 0) vis.fill(1);
    for (let y = 1; y < N - K.h; y++) for (let x = 1; x < N - K.w; x++) { const cx = x + K.w / 2, cy = y + K.h / 2, d = hyp(cx - to.x, cy - (to.y)); if (d > rad + 4) continue; c.push([d + (hyp(cx - hq.cx, cy - hq.cy) < 3.6 ? 2 : 0), x, y]); }
    c.sort((a, b) => a[0] - b[0]); let r = null, tries = 0; for (const [, x, y] of c) if (!canPlace(G, s, k, x, y, true)) { if (!canPlace(G, s, k, x, y)) { r = { x, y }; break; } if (++tries > 12) break; } if (G.t === 0) vis.fill(0); return r;
  }

  // ---------- 造兵 ----------
  function train(G, s, k) { const K = UNITS[k], S = G.sides[s], q = S.q[K.from]; if (!has(G, s, K.from)) return `先要有${BLDS[K.from].n}`; if (!has(G, s, K.need)) return `先要有${BLDS[K.need].n}`; if (q.length >= 12) return '排满了'; q.push({ k, p: 0, paid: 0 }); return ''; }
  function untrain(G, s, k) { const S = G.sides[s], q = S.q[UNITS[k].from]; if (S.rep[k]) { delete S.rep[k]; } for (let i = q.length - 1; i >= 0; i--) if (q[i].k === k) { S.money += q[i].paid; q.splice(i, 1); return true; } return false; }
  function toggleRep(G, s, k) { const S = G.sides[s]; if (S.rep[k]) delete S.rep[k]; else { const e = train(G, s, k); if (e && e !== '排满了') return e; S.rep[k] = 1; } return ''; } // 连着造
  function produce(G, s, dt) {
    const S = G.sides[s];
    for (const from in S.q) {
      const q = S.q[from], n = count(G, s, from); if (!q.length) { const r = Object.keys(S.rep).filter(k => UNITS[k].from === from); if (r.length && n) { const k = r[(S.repI = (S.repI || 0) + 1) % r.length]; if (has(G, s, UNITS[k].need)) q.push({ k, p: 0, paid: 0 }); } continue; } if (!n) continue;
      const it = q[0], K = UNITS[it.k]; if (!has(G, s, K.need)) continue;
      if (!it.paid) { const c = price(G, s, it.k); if (it.k !== 'harv' && pop(G, s) >= cap(G, s)) { it.wait = 'cap'; continue; } if (S.money < c) { it.wait = 'money'; continue; } S.money -= c; it.paid = c; it.wait = ''; }
      it.p += dt / K.t * (1 + .6 * (n - 1)) * (1 + .3 * perk(G, s, 'line'));
      if (it.p < 1) continue;
      q.shift(); const bs = G.blds.filter(b => b.side === s && b.k === from && b.up >= 1), b = bs[G.uid % bs.length]; spawn(G, b, it.k); S.st.made++;
    }
  }
  function spawn(G, b, k) {
    const S = G.sides[b.side], K = UNITS[k], to = k === 'harv' ? nearOre(G, b.cx, b.cy) || S.rally : S.rally, c = around(G, b); let x = b.cx, y = b.cy;
    if (!K.fly && c.length) { const i = c.reduce((a, i) => { const d = hyp(i % N + .5 - to.x, Math.floor(i / N) + .5 - to.y); return d < a[0] ? [d, i] : a; }, [1e9, 0])[1]; x = i % N + .5; y = Math.floor(i / N) + .5; }
    const u = addUnit(G, b.side, k, x, y, Math.atan2(y - b.cy, x - b.cx)); u.ta = u.a; if (k !== 'harv') order(G, b.side, [u.id], { t: 'go', x: S.rally.x + (G.rnd() - .5) * 2.500, y: S.rally.y + (G.rnd() - .5) * 2.500 }); G.ev.push({ t: 'made', side: b.side, k, x, y }); return u;
  }

  // ---------- 下命令 ----------
  // go 边走边打，run 只管跑，atk 打某个目标，stop 停下，fix 回去修
  function order(G, s, ids, o) {
    const us = ids.map(i => G.by.get(i)).filter(u => u && !u.b && u.side === s && !u.dead); if (!us.length) return;
    if (o.t === 'stop') { for (const u of us) { u.ord = null; u.tgt = 0; u.hx = u.x; u.hy = u.y; if (u.k === 'harv') u.hs = 'wait'; } return; }
    if (o.t === 'fix') { for (const u of us) if (u.k !== 'harv') goFix(G, u, false); return; }
    if (o.t === 'atk') { for (const u of us) { const e = G.by.get(o.id); if (u.k === 'harv' || !e) continue; if (UNITS[u.k].w && canHit(UNITS[u.k].w, e)) { u.ord = { t: 'atk', id: o.id }; u.tgt = o.id; u.wt = 0; } else u.ord = { t: 'go', x: e.b ? e.cx : e.x, y: e.b ? e.cy : e.y }; } return; }
    const hv = us.filter(u => u.k === 'harv'), ar = us.filter(u => u.k !== 'harv');
    for (const u of hv) { const c = cell(o.x, o.y), n = nearOre(G, o.x, o.y); if (n && hyp(n.x - o.x, n.y - o.y) < 2.5 && G.cry[c] + 1) { u.ore = n.i; u.hs = 'seek'; u.pin = n.i; u.ord = null; } else { u.ord = { t: 'run', x: o.x, y: o.y }; } u.wt = 0; }
    if (!ar.length) return;
    const gap = ar.reduce((m, u) => Math.max(m, UNITS[u.k].r), 0) > .3 ? 1.25 : .8, f = field(G, o.x, o.y), slots = []; // 每个兵站自己的位置，不挤在一个点上
    for (let i = 0; slots.length < ar.length && i < 400; i++) { const r = gap * .62 * Math.sqrt(i), a = i * 2.39996, x = o.x + Math.cos(a) * r, y = o.y + Math.sin(a) * r; if (x < .5 || y < .5 || x > N - .5 || y > N - .5) continue; if (free(G, x, y) && f[cell(x, y)] < r * 16 + 40 || i > 340) slots.push([x, y]); }
    const left = ar.slice().sort((a, b) => hyp(b.x - o.x, b.y - o.y) - hyp(a.x - o.x, a.y - o.y));
    for (const u of left) { let bi = 0, bd = 1e9; slots.forEach(([x, y], i) => { const d = hyp(x - u.x, y - u.y); if (d < bd) { bd = d; bi = i; } }); const p = slots.length ? slots.splice(bi, 1)[0] : [o.x, o.y]; u.ord = { t: o.t, x: p[0], y: p[1], cx: o.x, cy: o.y }; u.tgt = 0; u.wt = 0; u.stuck = 0; }
  }
  function goFix(G, u, auto) { let b = null, bd = 1e9; for (const x of G.blds) if (x.side === u.side && x.up >= 1 && (x.k === 'hq' || x.k === 'shop')) { const d = hyp(x.cx - u.x, x.cy - u.y); if (d < bd) { bd = d; b = x; } } if (b) { const back = auto ? u.ord && u.ord.t === 'go' ? { x: u.ord.x, y: u.ord.y } : { x: u.hx, y: u.hy } : null; u.ord = { t: 'fix', x: b.cx, y: b.cy, id: b.id, back }; u.tgt = 0; u.wt = 0; } }

  // ---------- 打 ----------
  const canHit = (w, e) => !(e.k in UNITS && UNITS[e.k].fly) || w.air;
  const gapTo = (u, e) => e.b ? hyp(Math.max(e.x - u.x, 0, u.x - e.x - e.w), Math.max(e.y - u.y, 0, u.y - e.y - e.h)) : hyp(e.x - u.x, e.y - u.y) - UNITS[e.k].r * .6;
  function sees(G, s, e) {
    if (e.side === s || e.show > G.t) return true; const v = G.sides[s].vis; if (!e.b) return v[cell(e.x, e.y)] === 2;
    for (let j = 0; j < e.h; j++) for (let i = 0; i < e.w; i++) if (v[(e.y + j) * N + e.x + i] === 2) return true; return false;
  }
  const inStorm = (G, x, y) => { const s = G.storm; if (!s || s.warn > 0) return false; const d = x * s.dx + y * s.dy; return d > s.p - s.w && d < s.p; };
  function range(G, u, w) { let r = w.rng; if (perk(G, u.side, 'long') && (u.k === 'tank' || u.k === 'arty' || u.k === 'cannon')) r += 1; const x = u.b ? u.cx : u.x, y = u.b ? u.cy : u.y; if (!perk(G, u.side, 'storm') && inStorm(G, x, y)) r *= .7; return r; }
  function pick1(G, u, w, reach) { // 挑个打起来最划算的
    let best = null, bs = 0; const s = u.side, p = u.b ? { x: u.cx, y: u.cy } : u;
    const look = e => { const k = HURT[w.k][e.b ? 'bld' : UNITS[e.k].arm]; if (!k || !canHit(w, e)) return; const d = gapTo(p, e); if (d > reach || w.min && d < w.min || !sees(G, s, e)) return; const armed = e.b ? BLDS[e.k].w1 : UNITS[e.k].w; const v = (k + .15) * (armed ? 1.6 : e.b ? w.k === 'boom' ? .8 : .35 : 1) * (1.25 - .35 * e.hp / e.max) / (1.6 + d); if (v > bs) { bs = v; best = e; } };
    for (const e of G.units) if (e.side !== s) look(e); for (const e of G.blds) if (e.side !== s) look(e); return best;
  }
  function fire(G, u, w, e) {
    const x = u.b ? u.cx : u.x, y = u.b ? u.cy : u.y, tx = e.b ? e.cx : e.x, ty = e.b ? e.cy : e.y, d = hyp(tx - x, ty - y);
    let dmg = w.d * (1 + .15 * (u.rank || 0)); if (u.b && perk(G, u.side, 'wall')) dmg *= 1.25;
    u.cd = w.cd / (1 + .15 * perk(G, u.side, 'quick') * (u.b ? 0 : 1)) * (.94 + G.rnd() * .12); u.fired = G.t; if (w.k === 'boom') u.show = G.t + 2.5;
    const a = Math.atan2(ty - y, tx - x); G.ev.push({ t: 'fire', k: w.k, x, y, a, tx, ty, from: u.k, side: u.side });
    if (w.k === 'bullet') return hurt(G, e, dmg, w.k, u);
    const far = w.k === 'boom' ? .25 + d * .03 : 0; G.shots.push({ k: w.k, side: u.side, x, y, x0: x, y0: y, px: x, py: y, tx: tx + (G.rnd() - .5) * far * 2, ty: ty + (G.rnd() - .5) * far * 2, id: w.k === 'boom' ? 0 : e.id, by: u.id, d: dmg, sp: w.sp || 0, t: 0, T: Math.max(.05, d / SPEED[w.k]), a });
  }
  function hurt(G, e, d, k, u, side = u ? u.side : -1) {
    if (e.dead) return; const m = HURT[k][e.b ? 'bld' : UNITS[e.k].arm]; d *= m; if (!(d > 0)) return; e.hp -= d; e.hit = G.t; if (side >= 0) G.sides[side].st.dealt += d;
    const S = G.sides[e.side], x = e.b ? e.cx : e.x, y = e.b ? e.cy : e.y; if (e.b || e.k === 'harv' || !S.alert || G.t - S.alert.t > 3) { if (!S.alert || G.t - S.alert.t > 12) G.ev.push({ t: 'alert', side: e.side, x, y, b: e.b, k: e.k }); S.alert = { x, y, t: G.t, b: e.b || e.k === 'harv' }; }
    if (!e.b && !e.ord && !e.tgt && u && !u.dead && u.side !== e.side && UNITS[e.k].w && canHit(UNITS[e.k].w, u)) { e.tgt = u.id; } // 挨打了还手
    if (e.hp > 0) return; e.dead = 1; e.hp = 0;
    const cost = e.b ? BLDS[e.k].c || 1500 : UNITS[e.k].c; S.st.lost += e.b ? 0 : 1;
    if (side >= 0 && side !== e.side) { const A = G.sides[side]; gain(G, side, cost); A.st[e.b ? 'razed' : 'kills']++; if (perk(G, side, 'scrap')) A.money += Math.round(cost * .2); if (u && !u.b && !u.dead) { u.kills++; u.worth += cost; const c = UNITS[u.k].c, r = u.worth > c * 5 + 500 ? 3 : u.worth > c * 2.5 + 200 ? 2 : u.worth > c + 50 ? 1 : 0; if (r > u.rank) { u.rank = r; u.hp = Math.min(u.max, u.hp + u.max * .35); G.ev.push({ t: 'rank', side, x: u.x, y: u.y }); } } }
    G.ev.push({ t: 'die', b: e.b, k: e.k, side: e.side, x, y, a: e.a, w: e.w || 0, seen: [sees(G, 0, e), sees(G, 1, e)] });
    if (e.b) { raze(G, e); if (e.k === 'hq' && !G.over) { G.over = { win: 1 - e.side, t: G.t }; } } else { G.by.delete(e.id); }
  }
  function splash(G, x, y, r, d, k, side, u) { for (const e of G.units.slice()) if (e.side !== side && !UNITS[e.k].fly) { const g = hyp(e.x - x, e.y - y); if (g < r + .2) hurt(G, e, d * (1 - .55 * g / r), k, u, side); } for (const e of G.blds.slice()) if (e.side !== side) { const g = gapTo({ x, y }, e); if (g < r * .7) hurt(G, e, d * (1 - .4 * g / r), k, u, side); } }

  // ---------- 战功和三选一 ----------
  function gain(G, s, v) {
    const S = G.sides[s]; S.xp += v; if (S.offer || S.xp < XP(S.lv)) return;
    S.xp -= XP(S.lv); S.lv++; const pool = PERKS.filter(p => p.more ? (S.perks[p.id] || 0) < 3 : !S.perks[p.id]), out = [];
    while (out.length < 3 && pool.length) { let r = G.rnd() * pool.reduce((n, p) => n + p.w, 0), i = 0; while ((r -= pool[i].w) > 0 && i < pool.length - 1) i++; out.push(pool.splice(i, 1)[0].id); }
    S.offer = out; G.ev.push({ t: 'offer', side: s });
  }
  function choose(G, s, id) {
    const S = G.sides[s]; if (!S.offer || !S.offer.includes(id)) return false; S.offer = null; S.perks[id] = (S.perks[id] || 0) + 1;
    if (id === 'plate' || id === 'drill') for (const u of G.units) if (u.side === s) { const m = maxHp(G, s, u.k); u.hp *= m / u.max; u.max = m; }
    if (id === 'wall') for (const b of G.blds) if (b.side === s) { b.hp *= 1.35; b.max *= 1.35; }
    if (id === 'gift') { const hq = G.by.get(S.hq); if (hq) for (let i = 0; i < 2; i++) spawn(G, hq, 'tank'); }
    gain(G, s, 0); return true;
  }

  // ---------- 指挥技能 ----------
  function skill(G, s, k, x, y) {
    const S = G.sides[s], K = SKILLS[k]; if (!has(G, s, K.need)) return `先要有${BLDS[K.need].n}`; if (S.cd[k] > 0) return `还要 ${Math.ceil(S.cd[k])} 秒`;
    if (k !== 'flare' && S.vis[cell(x, y)] !== 2) return '要选看得见的地方'; if (k === 'drop' && !free(G, x, y)) return '要落在平地上';
    if (k === 'flare') { G.flares.push({ side: s, x, y, r: K.r, t: 12 }); G.visT = 0; }
    if (k === 'fix') { for (const u of G.units) if (u.side === s && hyp(u.x - x, u.y - y) < K.r) u.hp = Math.min(u.max, u.hp + u.max * .4); for (const b of G.blds) if (b.side === s && gapTo({ x, y }, b) < K.r) b.hp = Math.min(b.max, b.hp + b.max * .15); }
    if (k === 'drop') ['rifle', 'rifle', 'rifle', 'rifle', 'rocket', 'rocket'].forEach((k2, i) => { const u = addUnit(G, s, k2, x + Math.cos(i * 1.05) * .9, y + Math.sin(i * 1.05) * .9); u.fall = 1; unstick(G, u); u.hx = u.px = u.x; u.hy = u.py = u.y; });
    if (k === 'rain') for (let i = 0; i < 10; i++) { const a = G.rnd() * TAU, r = Math.sqrt(G.rnd()) * K.r; G.rains.push({ side: s, x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, t: 1.6 + i * .28 }); }
    S.cd[k] = K.cd * (perk(G, s, 'radio') ? .65 : 1); G.ev.push({ t: 'skill', side: s, k, x, y, r: K.r }); return '';
  }

  // ---------- 看得见多远 ----------
  function sight(G) {
    for (const S of G.sides) {
      const v = S.vis; for (let i = 0; i < v.length; i++) if (v[i] === 2) v[i] = 1; const keen = S.perks.storm;
      const eye = (x, y, r) => { if (!keen && inStorm(G, x, y)) r *= .5; const x0 = Math.max(0, Math.floor(x - r)), x1 = Math.min(N - 1, Math.floor(x + r)), y0 = Math.max(0, Math.floor(y - r)), y1 = Math.min(N - 1, Math.floor(y + r)); for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) if ((i + .5 - x) ** 2 + (j + .5 - y) ** 2 < r * r) v[j * N + i] = 2; };
      for (const u of G.units) if (u.side === S.s) eye(u.x, u.y, UNITS[u.k].see); for (const b of G.blds) if (b.side === S.s) eye(b.cx, b.cy, b.up < 1 ? 3 : BLDS[b.k].see);
      for (const p of G.points) if (p.side === S.s) eye(p.cx, p.cy, p.k === 'tower' ? 13 : 5.5); for (const f of G.flares) if (f.side === S.s) eye(f.x, f.y, f.r);
    }
    for (const b of G.blds) for (let s = 0; s < 2; s++) if (!b.seen[s] && sees(G, s, b)) b.seen[s] = true;
  }

  // ---------- 采盐 ----------
  function nearOre(G, x, y, me) { // 离得近、又没太多车占着的
    let b = null, bs = 1e9; const took = {}; for (const u of G.units) if (u !== me && u.k === 'harv' && u.ore >= 0) took[u.ore] = 1;
    for (let i = 0; i < N * N; i++) if (G.cry[i] > 0) { const cx = i % N + .5, cy = Math.floor(i / N) + .5, d = hyp(cx - x, cy - y) + (took[i] ? 3 : 0); if (d < bs) { bs = d; b = { i, x: cx, y: cy }; } } return b;
  }
  function harvest(G, u, dt) {
    const S = G.sides[u.side], cp = UNITS.harv.cap * (perk(G, u.side, 'salt') ? 1.4 : 1);
    if (u.ord) { if (move(G, u, u.ord.x, u.ord.y, dt)) { u.ord = null; u.hs = 'wait'; u.idle = 0; } return; }
    if (u.hs === 'wait') { u.idle = (u.idle || 0) + dt; if (u.idle > 6) { u.idle = 0; u.hs = u.load ? 'back' : 'seek'; } return; }
    if (u.hs === 'seek') {
      if (u.ore < 0 || !(G.cry[u.ore] > 0)) { const m = nearMill(G, u), p = u.pin >= 0 ? { cx: u.pin % N, cy: Math.floor(u.pin / N) } : m || u, n = nearOre(G, p.cx ?? u.x, p.cy ?? u.y, u); if (!n) { u.hs = u.load ? 'back' : 'wait'; return; } u.ore = n.i; u.wt = 0; }
      if (move(G, u, u.ore % N + .5, Math.floor(u.ore / N) + .5, dt, .5)) u.hs = 'dig';
    } else if (u.hs === 'dig') {
      const g = Math.min(16 * dt, G.cry[u.ore] || 0, cp - u.load); if (g > 0) { G.cry[u.ore] -= g; u.load += g; u.dig = G.t; } if (u.load >= cp - .01) { u.hs = 'back'; u.wt = 0; } else if (!(G.cry[u.ore] > 0)) { u.ore = -1; u.hs = 'seek'; }
    } else if (u.hs === 'back') { const m = nearMill(G, u); if (!m) { u.hs = 'wait'; return; } if (gapTo(u, m) < .95 || move(G, u, m.cx, m.cy, dt)) { if (gapTo(u, m) < 1.6) { u.hs = 'pour'; u.pt = 1.6; u.mill = m.id; } } }
    else if (u.hs === 'pour') { u.pt -= dt; if (u.pt <= 0) { const v = u.load * S.pay; S.money += v; S.st.mined += v; G.ev.push({ t: 'pay', side: u.side, x: u.x, y: u.y, n: Math.round(v) }); u.load = 0; u.hs = 'seek'; u.wt = 0; } }
  }
  function nearMill(G, u) { let b = null, bd = 1e9; for (const m of G.blds) if (m.side === u.side && m.k === 'mill' && m.up >= 1) { const d = hyp(m.cx - u.x, m.cy - u.y); if (d < bd) { bd = d; b = m; } } return b; }

  // ---------- 走路：到了返回真 ----------
  function move(G, u, gx, gy, dt, near = .25) {
    const K = UNITS[u.k], d = hyp(gx - u.x, gy - u.y); if (d < near) { u.mv = 0; return true; }
    u.wt -= dt;
    if (K.fly) { u.wx = gx; u.wy = gy; } else if (u.wt <= 0) {
      u.wt = .16 + G.rnd() * .08;
      if (d < 14 && clear(G, u.x, u.y, gx, gy)) { u.wx = gx; u.wy = gy; } else {
        const f = field(G, gx, gy); let c = cell(u.x, u.y); if (f[c] === 0) { u.mv = 0; return true; }
        u.wx = u.x; u.wy = u.y; let ok = false;
        for (let s = 0; s < 9; s++) { let b = -1, bv = f[c]; const x = c % N, y = (c - x) / N; for (let k = 0; k < 8; k++) { const a = x + DX[k], e = y + DY[k]; if (a < 0 || e < 0 || a >= N || e >= N) continue; const j = e * N + a; if (f[j] < bv && (k < 4 || free(G, x, e) && free(G, a, y))) { bv = f[j]; b = j; } } if (b < 0) break; c = b; const X = c % N + .5, Y = Math.floor(c / N) + .5; if (ok && !clear(G, u.x, u.y, X, Y)) break; u.wx = X; u.wy = Y; ok = true; }
        if (!ok) { u.mv = 0; return true; } // 去不了，就到这儿
      }
    }
    let sp = K.v; if (K.arm === 'inf' && perk(G, u.side, 'drill')) sp *= 1.15; const a = Math.atan2(u.wy - u.y, u.wx - u.x);
    if (K.turn) { let q = a - u.a; q = Math.atan2(Math.sin(q), Math.cos(q)); u.a += clamp(q, -K.turn * dt, K.turn * dt); sp *= clamp(Math.cos(q) * 1.2, K.fly ? .35 : .08, 1); } else u.a = a;
    const st = Math.min(sp * dt, d), ox = u.x, oy = u.y; walk(G, u, Math.cos(u.a) * st, Math.sin(u.a) * st); u.mv = hyp(u.x - ox, u.y - oy) / dt; return false;
  }
  function walk(G, u, dx, dy) { if (UNITS[u.k].fly) { u.x = clamp(u.x + dx, .5, N - .5); u.y = clamp(u.y + dy, .5, N - .5); return; } const p = .2, sx = Math.sign(dx) * p, sy = Math.sign(dy) * p; if (free(G, u.x + dx + sx, u.y) || !free(G, u.x, u.y)) u.x = clamp(u.x + dx, .3, N - .3); if (free(G, u.x, u.y + dy + sy) || !free(G, u.x, u.y)) u.y = clamp(u.y + dy, .3, N - .3); }
  function shove(G) { // 别叠在一起
    const g = new Map(), us = G.units; for (const u of us) { const c = cell(u.x, u.y); (g.get(c) || g.set(c, []).get(c)).push(u); }
    for (const u of us) { const K = UNITS[u.k], cx = Math.floor(u.x), cy = Math.floor(u.y); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const l = g.get((cy + j) * N + cx + i); if (l) for (const v of l) { if (v.id <= u.id) continue; const Q = UNITS[v.k]; if (!K.fly !== !Q.fly) continue; const r = K.r + Q.r, dx = v.x - u.x, dy = v.y - u.y, d2 = dx * dx + dy * dy; if (d2 >= r * r) continue; if (u.k === 'harv' && v.k === 'harv' && u.side === v.side) continue; const d = Math.sqrt(d2) || .01, m = (r - d) * .35, mu = Q.r * Q.r / (K.r * K.r + Q.r * Q.r), nx = d2 ? dx / d : 1, ny = d2 ? dy / d : 0; walk(G, u, -nx * m * mu, -ny * m * mu); walk(G, v, nx * m * (1 - mu), ny * m * (1 - mu)); } } }
  }

  // ---------- 每个兵怎么动 ----------
  const aim = (u, a, v, dt) => { let q = a - u.ta; q = Math.atan2(Math.sin(q), Math.cos(q)); u.ta += clamp(q, -v * dt, v * dt); return Math.abs(q) < .35; };
  function act(G, u, dt) {
    const K = UNITS[u.k], w = K.w; u.cd -= dt; u.mv *= .6;
    if (G.t - u.hit > 5 && perk(G, u.side, 'nap')) u.hp = Math.min(u.max, u.hp + u.max * .015 * dt);
    if (K.fly && inStorm(G, u.x, u.y) && !perk(G, u.side, 'storm')) { u.hp -= 7 * dt; if (u.hp <= 0) { u.hp = .1; hurt(G, u, 9, 'bullet', null); return; } }
    if (u.fall > 0) { u.fall -= dt * .8; return; }
    if (u.k === 'harv') return harvest(G, u, dt);
    const o = u.ord;
    if (!o || o.t !== 'fix') { if (G.sides[u.side].autofix && u.hp < u.max * .3 && G.t - u.hit < 3 && (!o || o.t === 'go')) { goFix(G, u, true); return; } }
    else { const b = G.by.get(o.id); if (!b) { u.ord = null; return; } if (gapTo(u, b) > 2 && !o.in) { if (move(G, u, o.x, o.y, dt)) o.in = 1; } else o.in = 1; if (u.hp >= u.max * .98) { if (o.back) order(G, u.side, [u.id], { t: 'go', ...o.back }); else { u.ord = null; u.hx = u.x; u.hy = u.y; } } if (!w) return; }
    if (K.heal) return mend(G, u, dt);
    // 找目标
    const rng = range(G, u, w); u.think -= dt; let e = u.tgt && G.by.get(u.tgt); if (e && (e.dead || !sees(G, u.side, e))) { e = null; u.tgt = 0; } if (o && o.t === 'atk' && !G.by.get(o.id)) { u.ord = null; u.hx = u.x; u.hy = u.y; }
    if (u.think <= 0 && !(o && o.t === 'atk' && e)) { u.think = .3 + G.rnd() * .1; const reach = o ? o.t === 'go' ? rng + 1.5 : rng : rng + 3, n = pick1(G, u, w, reach); if (n && (!e || n !== e && gapTo(u, e) > rng)) { e = n; u.tgt = n.id; } else if (!n && e && gapTo(u, e) > reach + 1.5) { e = null; u.tgt = 0; } }
    const O = u.ord; let hold = false;
    if (e) {
      const d = gapTo(u, e), a = Math.atan2((e.b ? e.cy : e.y) - u.y, (e.b ? e.cx : e.x) - u.x), chase = !O || O.t === 'go' || O.t === 'atk', close = w.min && d < w.min;
      if (d <= rng && !close) { hold = chase; if (aim(u, a, K.turn ? 7 : 20, dt) && u.cd <= 0) fire(G, u, w, e); if (chase && !K.turn) u.a = a; if (hold && K.fly) { u.a += clamp(Math.atan2(Math.sin(a - u.a), Math.cos(a - u.a)), -K.turn * dt, K.turn * dt); } }
      else if (chase) { hold = true; aim(u, a, 6, dt); if (close) { u.tgt = 0; const bx = clamp(u.x - Math.cos(a) * 2, 1, N - 1), by = clamp(u.y - Math.sin(a) * 2, 1, N - 1); if (free(G, bx, by)) move(G, u, bx, by, dt); } else if (!O && hyp(u.x - u.hx, u.y - u.hy) > 6) { u.tgt = 0; u.ord = { t: 'run', x: u.hx, y: u.hy }; u.wt = 0; } else move(G, u, e.b ? e.cx : e.x, e.b ? e.cy : e.y, dt); }
    } else aim(u, u.a, 4, dt);
    if (hold || !O || O.t === 'fix' || O.t === 'atk') return;
    const was = u.x + u.y * 99; if (move(G, u, O.x, O.y, dt)) return arrive(u);
    if (u.mv < K.v * .25 || Math.abs(u.x + u.y * 99 - was) < 1e-4) { u.stuck += dt; if (u.stuck > 1.2 && hyp(O.x - u.x, O.y - u.y) < 3 || u.stuck > 6) arrive(u); } else u.stuck = Math.max(0, u.stuck - dt * .5);
  }
  function arrive(u) { u.ord = null; u.hx = u.x; u.hy = u.y; u.mv = 0; u.stuck = 0; }
  function mend(G, u, dt) { // 匠人：找附近受伤的，没有就跟着队伍
    u.think -= dt; let e = u.tgt && G.by.get(u.tgt); if (e && (e.hp >= e.max || e.dead)) { e = null; u.tgt = 0; }
    if (u.think <= 0) { u.think = .5; let bs = 6; e = null; for (const v of G.units) if (v !== u && v.side === u.side && v.hp < v.max * .97) { const d = hyp(v.x - u.x, v.y - u.y) + v.hp / v.max * 2; if (d < bs) { bs = d; e = v; } } if (!e) for (const b of G.blds) if (b.side === u.side && b.up >= 1 && b.hp < b.max * .97 && gapTo(u, b) < 3) e = b; u.tgt = e ? e.id : 0; }
    if (e && !(u.ord && u.ord.t === 'run')) { if (gapTo(u, e) < 1.5) { e.hp = Math.min(e.max, e.hp + UNITS.fixer.heal * (1 + .25 * u.rank) * dt * (e.b ? 1.5 : UNITS[e.k].arm === 'inf' ? .7 : 1.3)); u.fix = G.t; u.a = Math.atan2((e.b ? e.cy : e.y) - u.y, (e.b ? e.cx : e.x) - u.x); } else move(G, u, e.b ? e.cx : e.x, e.b ? e.cy : e.y, dt); return; }
    if (u.ord) { if (move(G, u, u.ord.x, u.ord.y, dt)) arrive(u); }
  }

  // ---------- 一步 ----------
  function step(G, dt = DT) {
    if (G.over) return; G.t += dt;
    for (const u of G.units) { u.px = u.x; u.py = u.y; } for (const s of G.shots) { s.px = s.x; s.py = s.y; }
    // 盐暴：一道白墙从一边刮到另一边，刮过的晶盐会长回来一些
    if (!G.storm && G.t > G.stormAt) { const a = [0, Math.PI / 2, Math.PI, -Math.PI / 2, .785, -2.356][Math.floor(G.rnd() * 6)], dx = Math.cos(a), dy = Math.sin(a), lo = Math.min(0, dx * N) + Math.min(0, dy * N), hi = Math.max(0, dx * N) + Math.max(0, dy * N); G.storm = { a, dx, dy, p: lo, end: hi, w: 15, warn: 10 }; G.stormN++; G.ev.push({ t: 'storm' }); }
    if (G.storm) { const s = G.storm; if (s.warn > 0) s.warn -= dt; else { s.p += 1.9 * dt; for (let k = 0; k < 40; k++) { const i = Math.floor(G.rnd() * N * N), m = G.cryMax[i]; if (m > 0 && inStorm(G, i % N, i / N | 0)) G.cry[i] = Math.min(m, G.cry[i] + m * .06); } if (s.p - s.w > s.end) { G.storm = null; G.stormAt = G.t + 120 + G.rnd() * 50; } } }
    if ((G.visT -= dt) <= 0) { G.visT = .25; sight(G); }
    for (const S of G.flip ? G.sides : [G.sides[1], G.sides[0]]) {
      let inc = 1.5; for (const p of G.points) if (p.side === S.s) inc += POINTS[p.k].pay * (S.perks.deep ? 1.6 : 1); S.inc = inc * S.pay; S.money += S.inc * dt; S.st.wells += (S.inc - 1.5 * S.pay) * dt;
      for (const k in S.cd) if (S.cd[k] > 0) S.cd[k] -= dt; produce(G, S.s, dt); if (S.ai) { S.brain.t -= dt; if (S.brain.t <= 0) { S.brain.t = S.ai.think * (.85 + G.rnd() * .3); think(G, S.s); } }
    }
    for (const b of G.blds.slice()) {
      const K = BLDS[b.k]; if (b.up < 1) { const q = dt / K.t; b.up += q; b.hp = Math.min(b.max, b.hp + b.max * .85 * q); if (b.up >= 1) { b.up = 1; G.ev.push({ t: 'built', side: b.side, k: b.k, x: b.cx, y: b.cy }); if (b.k === 'mill') spawn(G, b, 'harv'); } continue; }
      if (G.t - b.hit > 8 && b.hp < b.max) b.hp = Math.min(b.max, b.hp + b.max * .008 * dt);
      if (b.k === 'hq' || b.k === 'shop') for (const u of G.units) if (u.side === b.side && u.hp < u.max && gapTo(u, b) < 3) u.hp = Math.min(u.max, u.hp + u.max * .055 * dt);
      if (!K.w1) continue; b.cd -= dt; b.think -= dt; let e = b.tgt && G.by.get(b.tgt); const r = range(G, b, K.w1), P = { x: b.cx, y: b.cy }; if (e && (e.dead || gapTo(P, e) > r || !sees(G, b.side, e))) { e = null; b.tgt = 0; } if (!e && b.think <= 0) { b.think = .25; e = pick1(G, b, K.w1, r); b.tgt = e ? e.id : 0; }
      if (e && aim(b, Math.atan2((e.b ? e.cy : e.y) - b.cy, (e.b ? e.cx : e.x) - b.cx), 6, dt) && b.cd <= 0) fire(G, b, K.w1, e);
    }
    G.flip = !G.flip; const us = G.flip ? G.units.slice() : G.units.slice().reverse(); // 轮流先动，谁都不占便宜
    for (const u of us) if (!u.dead) act(G, u, dt);
    shove(G);
    for (const s of G.shots) {
      s.t += dt; const e = s.id && G.by.get(s.id); if (e && !e.b) { s.tx = e.x; s.ty = e.y; } const k = Math.min(1, dt / Math.max(dt, s.T - s.t + dt)); s.x += (s.tx - s.x) * k; s.y += (s.ty - s.y) * k; s.a = Math.atan2(s.ty - s.y, s.tx - s.x) || s.a;
      if (s.t < s.T) continue; s.gone = 1; const by = G.by.get(s.by); if (s.sp) splash(G, s.tx, s.ty, s.sp, s.d, s.k, s.side, by); else if (e) hurt(G, e, s.d, s.k, by, s.side); G.ev.push({ t: 'boom', k: s.k, x: s.tx, y: s.ty, r: s.sp || .5 });
    }
    G.shots = G.shots.filter(s => !s.gone);
    for (const r of G.rains) { r.t -= dt; if (r.t <= 0) { splash(G, r.x, r.y, 1.7, 95, 'boom', r.side, null); G.ev.push({ t: 'boom', k: 'boom', x: r.x, y: r.y, r: 1.7 }); } } G.rains = G.rains.filter(r => r.t > 0);
    for (const f of G.flares) f.t -= dt; G.flares = G.flares.filter(f => f.t > 0);
    for (const p of G.points) { // 站在旁边就能占；两边都在就僵着
      let a = 0, b = 0; for (const u of G.units) if (u.k !== 'harv' && !UNITS[u.k].fly && hyp(u.x - p.cx, u.y - p.cy) < GRAB) u.side ? b++ : a++; const s = a && !b ? 0 : b && !a ? 1 : -1; p.fight = a > 0 && b > 0;
      if (s < 0 || s === p.side) { if (!p.fight) p.prog = Math.max(0, p.prog - dt / GRAB_T); continue; } if (p.who !== s) { p.who = s; p.prog = 0; }
      p.prog += dt / GRAB_T * Math.min(2, 1 + .25 * ((s ? b : a) - 1)); if (p.prog >= 1) { const was = p.side; p.side = s; p.prog = 0; G.sides[s].st.grabs++; gain(G, s, was < 0 ? 60 : 120); G.ev.push({ t: 'grab', side: s, was, k: p.k, x: p.cx, y: p.cy }); G.visT = 0; }
    }
    if (G.units.some(u => u.dead)) G.units = G.units.filter(u => !u.dead);
  }

  // ---------- 电脑对手：和玩家用一样的规则，只知道自己看见过的 ----------
  function think(G, s) {
    const S = G.sides[s], B = S.brain, L = S.ai, hq = G.by.get(S.hq), foe = 1 - s, R = G.rnd; if (!hq) return;
    const mine = G.units.filter(u => u.side === s), army = mine.filter(u => u.k !== 'harv'), val = l => l.reduce((n, u) => n + UNITS[u.k].c * (.4 + .6 * u.hp / u.max), 0);
    for (const u of G.units) if (u.side === foe && sees(G, s, u)) B.mem.set(u.id, u.k); for (const id of B.mem.keys()) if (!G.by.get(id)) B.mem.delete(id);
    const seenU = G.units.filter(u => u.side === foe && sees(G, s, u)), seenB = G.blds.filter(b => b.side === foe && b.seen[s]);
    if (S.offer) { const lik = { gift: 3, plate: 2.5, line: 2.4, quick: 2.6, salt: G.t < 420 ? 3 : 1, cheap: 2.5, deep: wells(G, s) > 2 ? 2.4 : 1, nap: 1.8, vet: 1.8 }; choose(G, s, S.offer.slice().sort((a, b) => (lik[b] || 1) - (lik[a] || 1))[L.think > 2 ? Math.floor(R() * 3) : 0]); }
    // 盖房子
    const have = {}; for (const b of G.blds) if (b.side === s) have[b.k] = (have[b.k] || 0) + 1; let save = 0; const need = {}; need.mill = 1;
    let next = null; const cnt = { mill: 1 }; if (!(have.mill > 0)) next = 'mill'; else for (const k of B.style.plan) { cnt[k] = (cnt[k] || 0) + 1; if ((have[k] || 0) < cnt[k]) { next = k; break; } }
    if (!next && S.money > 1800) next = R() < .4 ? 'cannon' : R() < .5 ? 'gun' : (have.shop || 0) < 3 ? 'shop' : 'camp';
    if (next === 'mill' && have.mill && G.t < 100) next = have.camp ? have.shop ? next : has(G, s, 'camp') ? 'shop' : null : 'camp';
    if (next && has(G, s, BLDS[next].need) && busy(G, s) < (L.think > 2 ? 1 : 2)) {
      const c = BLDS[next].c, def = army.length < 3 && G.t > 60; if (!def) save = c;
      if (S.money >= c) { const E = { x: N - hq.cx, y: N - hq.cy }, l = hyp(E.x - hq.cx, E.y - hq.cy), tw = next === 'gun' || next === 'cannon', ore = next === 'mill' && have.mill ? bestOre(G, s) : null, a = Math.atan2(E.y - hq.cy, E.x - hq.cx) + (R() - .5) * 1.8; const to = ore || (next === 'mill' ? nearOre(G, hq.cx, hq.cy) : tw ? { x: hq.cx + Math.cos(a) * 7, y: hq.cy + Math.sin(a) * 7 } : { x: hq.cx + (E.x - hq.cx) / l * 3 + (R() - .5) * 8, y: hq.cy + (E.y - hq.cy) / l * 3 + (R() - .5) * 8 }) || hq, p = findSpot(G, s, next, { x: to.x ?? to.cx, y: to.y ?? to.cy }, 10); if (p) build(G, s, next, p.x, p.y); }
    }
    // 造兵：看对面有什么就造什么来克它
    const e = { inf: 0, light: 0, heavy: 0, air: 0 }; for (const k of B.mem.values()) e[UNITS[k].arm] += UNITS[k].c / 700; const tow = seenB.filter(b => BLDS[b.k].w1).length, love = B.style.love, am = k => army.filter(u => u.k === k).length;
    const W = { rifle: .8 + e.inf * .7 + (G.t < 150 ? 2 : 0), rocket: .5 + e.heavy * .8 + e.air * 1.6, fixer: army.length > 7 && am('fixer') < 2 ? 1.2 : 0, buggy: .7 + e.inf * .9, tank: 1.3 + e.light * .8 + e.heavy * .5, arty: am('arty') < 4 ? .5 + tow * .4 : 0, kite: Math.max(.1, .5 + e.heavy * .4 - am('kite') * .1) };
    const hv = mine.filter(u => u.k === 'harv').length + S.q.mill.length, wantH = Math.min(L.harv, count(G, s, 'mill') * 3); if (hv < wantH && !S.q.mill.length && S.money > 500 * .88) train(G, s, 'harv');
    for (const from of ['camp', 'shop']) { if (!has(G, s, from) || S.q[from].length) continue; const ks = Object.keys(W).filter(k => UNITS[k].from === from && has(G, s, UNITS[k].need)); let r = R() * ks.reduce((n, k) => n + W[k] * (love[k] || 1), 0), k = ks[0]; for (const q of ks) { r -= W[q] * (love[q] || 1); if (r <= 0) { k = q; break; } } if (S.money - save > price(G, s, k) || S.money > price(G, s, k) && (army.length < 5 || S.alert && G.t - S.alert.t < 10)) train(G, s, k); }
    // 分队：小队去占点，其他的攒着
    B.squads = B.squads.filter(q => { q.ids = q.ids.filter(i => { const u = G.by.get(i); return u && (!u.ord || u.ord.t !== 'fix'); }); const p = G.points.find(p => p.id === q.p); return q.ids.length && p && p.side !== s && G.t < q.till; });
    const inSq = new Set(B.squads.flatMap(q => q.ids)), idle = army.filter(u => !inSq.has(u.id) && !(u.ord && u.ord.t === 'fix'));
    const danger = p => seenU.filter(u => u.k !== 'harv' && hyp(u.x - p.cx, u.y - p.cy) < 7).length;
    if (B.squads.length < L.squads && idle.length >= 3) { const t = G.points.filter(p => p.side !== s && !B.squads.some(q => q.p === p.id)).sort((a, b) => (hyp(a.cx - hq.cx, a.cy - hq.cy) + danger(a) * 6) - (hyp(b.cx - hq.cx, b.cy - hq.cy) + danger(b) * 6))[0]; if (t && (B.mode !== 'attack' || L.think < 1)) { const g = idle.filter(u => !UNITS[u.k].fly && u.k !== 'arty' && u.k !== 'fixer').sort((a, b) => hyp(a.x - t.cx, a.y - t.cy) - hyp(b.x - t.cx, b.y - t.cy)).slice(0, clamp(2 + danger(t), 2, 6)); if (g.length > 1) { B.squads.push({ p: t.id, ids: g.map(u => u.id), till: G.t + 50 }); order(G, s, g.map(u => u.id), { t: 'go', x: t.cx, y: t.cy + 1.6 }); g.forEach(u => inSq.add(u.id)); } } }
    for (const q of B.squads) { const p = G.points.find(p => p.id === q.p), z = q.ids.filter(i => !G.by.get(i).ord && hyp(G.by.get(i).x - p.cx, G.by.get(i).y - p.cy) > 2.2); if (z.length) order(G, s, z, { t: 'go', x: p.cx, y: p.cy + 1.6 }); }
    const main = idle.filter(u => !inSq.has(u.id)), mv = val(main), ids = l => l.map(u => u.id), al = S.alert && G.t - S.alert.t < 6 && G.blds.some(b => b.side === s && hyp(b.cx - S.alert.x, b.cy - S.alert.y) < 9) ? S.alert : null;
    if (!B.need) B.need = L.wave * B.style.need;
    if (al && (B.mode !== 'attack' || hq.hp < hq.max * .6)) { B.mode = 'gather'; order(G, s, ids(main.filter(u => !u.tgt && hyp(u.x - al.x, u.y - al.y) > 3)), { t: 'go', x: al.x, y: al.y }); }
    else if (B.mode === 'gather') { if (G.t > L.first * (B.style.need < 1 ? .85 : 1) && (mv >= B.need || pop(G, s) >= cap(G, s) - 1 && mv > 1500)) { B.mode = 'attack'; B.sent = mv; B.aim = null; } else { const far = main.filter(u => !u.ord && !u.tgt && hyp(u.x - S.rally.x, u.y - S.rally.y) > 6); if (far.length) order(G, s, ids(far), { t: 'go', ...S.rally }); } }
    if (B.mode === 'attack') {
      const c = main.length ? { x: main.reduce((n, u) => n + u.x, 0) / main.length, y: main.reduce((n, u) => n + u.y, 0) / main.length } : hq, foes = val(seenU.filter(u => u.k !== 'harv' && hyp(u.x - c.x, u.y - c.y) < 9)) + seenB.filter(b => BLDS[b.k].w1 && hyp(b.cx - c.x, b.cy - c.y) < 8).length * 500;
      if (mv < B.sent * .3 || foes > mv * 1.7 && L.think < 2) { B.mode = 'gather'; B.need = Math.min(B.need * L.grow, 9000); order(G, s, ids(main), { t: 'run', ...S.rally }); }
      else {
        const T = B.aim && (B.aim.hq || G.by.get(B.aim.id)); if (!T || hyp(c.x - B.aim.x, c.y - B.aim.y) < 3 && !seenB.some(b => b.id === B.aim.id)) { const l = seenB.map(b => ({ id: b.id, x: b.cx, y: b.cy, v: hyp(b.cx - c.x, b.cy - c.y) - (b.k === 'hq' ? 6 : b.k === 'mill' ? 3 : 0) + (BLDS[b.k].w1 ? 3 : 0) })).sort((a, b) => a.v - b.v); B.aim = l[0] || { hq: 1, x: N - hq.cx, y: N - hq.cy }; order(G, s, ids(main), { t: 'go', x: B.aim.x, y: B.aim.y }); }
        else { const z = main.filter(u => !u.ord && !u.tgt); if (z.length) order(G, s, ids(z), { t: 'go', x: B.aim.x, y: B.aim.y }); }
        if (R() < L.skill * .5) { if (S.cd.rain <= 0 && has(G, s, 'lab')) { const b = seenB.find(b => sees(G, s, b) && hyp(b.cx - c.x, b.cy - c.y) < 14); if (b) skill(G, s, 'rain', b.cx, b.cy); } if (S.cd.drop <= 0 && has(G, s, 'lab')) skill(G, s, 'drop', c.x, c.y); }
      }
    }
    if (S.cd.fix <= 0 && R() < L.skill && has(G, s, 'camp')) { const h = army.filter(u => u.hp < u.max * .55), c = h.find(u => h.filter(v => hyp(u.x - v.x, u.y - v.y) < 4).length >= 3); if (c) skill(G, s, 'fix', c.x, c.y); }
  }
  function bestOre(G, s) { // 新炼盐厂挨着哪片盐：自家地盘够得着、盐最多的
    let b = null, bs = 0; const own = G.blds.filter(x => x.side === s).map(x => [x.cx, x.cy, 9]).concat(G.points.filter(p => p.side === s).map(p => [p.cx, p.cy, 7])), mills = G.blds.filter(x => x.side === s && x.k === 'mill');
    for (let i = 0; i < N * N; i += 3) if (G.cry[i] > 50) { const x = i % N + .5, y = Math.floor(i / N) + .5; if (!own.some(([a, c, r]) => hyp(a - x, c - y) < r + 1)) continue; let v = 0; for (let j = -3; j <= 3; j++) for (let k = -3; k <= 3; k++) { const c = i + j * N + k; if (c >= 0 && c < N * N) v += G.cry[c]; } v *= mills.some(m => hyp(m.cx - x, m.cy - y) < 6) ? .35 : 1; if (v > bs) { bs = v; b = { x, y }; } } return b;
  }

  root.SaltCore = { N, DT, FLAT, BRINE, ROCK, UNITS, BLDS, HURT, PERKS, SKILLS, LEVELS, STYLES, MAPS, POINTS, GRAB, XP, create, step, canPlace, build, sell, train, untrain, toggleRep, order, choose, skill, sees, inStorm, range, gapTo, has, count, cap, pop, price, wells, cell, free, busy, flood, findSpot };
})(typeof window === 'undefined' ? globalThis : window);
