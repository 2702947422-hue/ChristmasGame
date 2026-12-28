// 小镇停车场的规则：车怎么动、怎么算碰、怎么算停好，还有 20 个关卡。只管算，不碰画面。
// 长度单位是米，角度是弧度；x 向右，y 向下，角度 0 朝右，顺时针变大。
(() => {
  'use strict';
  const PI = Math.PI, UP = -PI / 2, DOWN = PI / 2, LEFT = PI;

  // ---------- 调手感改这里 ----------
  // l 车长，w 车宽，wb 前后轮距离（越长越难转），ro 后轮到车尾，st 前轮最多转多少
  const CARS = {
    mini: { n: '小不点', l: 3.4, w: 1.7, wb: 2.1, ro: .62, st: .66 },
    sedan: { n: '小轿车', l: 4.4, w: 1.9, wb: 2.6, ro: .9, st: .66 },
    van: { n: '送货车', l: 5.6, w: 2.1, wb: 3.3, ro: 1.1, st: .68 },
    bus: { n: '大巴', l: 9, w: 2.5, wb: 5.1, ro: 2.1, st: .74 },
  };
  // fwd 前进最快，rev 倒车最快（米/秒）；acc 加速，brake 刹车，coast 松手自己慢下来；steer 方向盘多快（每秒能从中间打到底几次）
  const FEEL = { fwd: 5.6, rev: 3.2, acc: 3.4, brake: 9, coast: 4.5, steer: 2.6 };
  const HITS = 3;      // 碰几下就要重来
  const HOLD = .9;     // 停稳多少秒算停好
  const SLACK = .1;    // 压线多少米以内不算出界

  // ---------- 几何 ----------
  // 所有方的东西都是 { x, y 中心, l 长, w 宽, a 朝向 }，圆的是 { x, y, r }
  const box = (x, y, l, w, a = 0) => ({ x, y, l, w, a });
  function corners(b) {
    const c = Math.cos(b.a), s = Math.sin(b.a), p = b.l / 2, q = b.w / 2;
    return [[p, q], [p, -q], [-p, -q], [-p, q]].map(([u, v]) => [b.x + c * u - s * v, b.y + s * u + c * v]);
  }
  const local = (b, x, y) => { const c = Math.cos(b.a), s = Math.sin(b.a), dx = x - b.x, dy = y - b.y; return [c * dx + s * dy, c * dy - s * dx]; };
  // 点到方块（或圆）边上的距离，在里面就是 0
  function far(o, x, y) {
    if (o.r) return Math.max(0, Math.hypot(x - o.x, y - o.y) - o.r);
    const [u, v] = local(o, x, y); return Math.hypot(Math.max(0, Math.abs(u) - o.l / 2), Math.max(0, Math.abs(v) - o.w / 2));
  }
  function overlap(b, o) {
    if (o.r) return far(b, o.x, o.y) < o.r;
    const dx = o.x - b.x, dy = o.y - b.y, R = (Math.hypot(b.l, b.w) + Math.hypot(o.l, o.w)) / 2;
    if (dx * dx + dy * dy > R * R) return false;
    for (const a of [b.a, b.a + PI / 2, o.a, o.a + PI / 2]) { // 分离轴
      const c = Math.cos(a), s = Math.sin(a);
      const half = q => (Math.abs(Math.cos(q.a) * c + Math.sin(q.a) * s) * q.l + Math.abs(-Math.sin(q.a) * c + Math.cos(q.a) * s) * q.w) / 2;
      if (Math.abs(dx * c + dy * s) > half(b) + half(o)) return false;
    }
    return true;
  }
  const norm = a => Math.atan2(Math.sin(a), Math.cos(a));

  // ---------- 搭关卡用的积木 ----------
  function builder(L, seed) {
    const R = Kit.rng(seed), pick = a => a[Math.floor(R() * a.length)], B = { solid: [], slots: [], ice: [], movers: [], goal: null, R };
    const TINT = ['#e9eef5', '#2f6db3', '#3e8a68', '#d9a23a', '#7d6bb0', '#5c6675', '#c97b4a', '#86b8c9'];
    B.goalAt = (x, y, a, l, w, face) => { B.goal = { x, y, a, l, w, face: !!face }; };
    B.car = (x, y, a, kind = 'sedan', tint) => { const k = CARS[kind]; B.solid.push({ t: 'car', kind, tint: tint || pick(TINT), x, y, a, l: k.l, w: k.w }); };
    B.pile = (x, y, r = 1) => B.solid.push({ t: 'pile', x, y, r });
    B.tree = (x, y, r = .9) => B.solid.push({ t: 'tree', x, y, r });
    B.lamp = (x, y) => B.solid.push({ t: 'lamp', x, y, r: .28 });
    B.cone = (...xy) => { for (let i = 0; i < xy.length; i += 2) B.solid.push({ t: 'cone', x: xy[i], y: xy[i + 1], r: .3 }); };
    // 房子和摊位用左上角和宽高，写起来顺手
    B.house = (x, y, w, h, tint = '#b5574a') => B.solid.push({ t: 'house', tint, x: x + w / 2, y: y + h / 2, l: w, w: h, a: 0 });
    B.stall = (x, y, w, h, tint = '#d8434e') => B.solid.push({ t: 'stall', tint, x: x + w / 2, y: y + h / 2, l: w, w: h, a: 0 });
    B.skate = (x, y, rx, ry) => B.ice.push({ x, y, rx, ry });
    B.peng = (x1, y1, x2, y2, sp = 1.1) => B.movers.push({ t: 'peng', x1, y1, x2, y2, sp, p: R(), dir: 1, rest: 0, r: .42 });
    B.plow = (x1, y1, x2, y2, sp = 2.4) => B.movers.push({ t: 'plow', x1, y1, x2, y2, sp, p: 0, dir: 1, rest: 0, l: 4.8, w: 2.2, a: Math.atan2(y2 - y1, x2 - x1) });
    // 一排车位：从 (x0, y0) 往右数 n 个。d 为 1 时在上面、口朝下，-1 时在下面、口朝上
    // goal 第几个是目标，open 哪几个空着，out 要车头朝外，p 每个多宽，dep 多深，kind 停的什么车
    B.bays = (x0, y0, n, d, o = {}) => {
      const p = o.p || 2.9, dep = o.dep || 5.4, inn = d > 0 ? UP : DOWN;
      for (let i = 0; i < n; i++) {
        const x = x0 + p * (i + .5), y = y0 + dep / 2, a = i === o.goal && o.out ? -inn : inn;
        B.slots.push({ x, y, a, l: dep, w: p });
        if (i === o.goal) { B.goalAt(x, y, a, dep, p, o.out); continue; }
        if ((o.open || []).includes(i)) continue;
        const kind = o.kind || pick(['sedan', 'sedan', 'mini', 'sedan']);
        B.car(x + (R() - .5) * .16, y + (R() - .5) * .3, (R() < .4 ? -inn : inn) + (R() - .5) * .05, kind);
      }
    };
    // 路边一排：xs 是每辆车的中心，a 朝哪边
    B.curb = (y, a, xs, kind = 'sedan') => xs.forEach(x => B.car(x, y + (R() - .5) * .12, a + (R() - .5) * .03, kind));
    L.build(B); return B;
  }

  // ---------- 关卡 ----------
  // w h 场地大小，at 出发时车的中心和朝向，par 几秒以内拿第三颗星，tip 开始前看车雪人说的话
  const SCENES = [
    { id: 'day', n: '超市门口' }, { id: 'dusk', n: '集市街边' }, { id: 'lake', n: '结冰的湖边' }, { id: 'night', n: '打烊以后' },
  ];
  const LEVELS = [
    // —— 超市门口 ——
    { n: '慢慢往前开', scene: 0, car: 'mini', w: 26, h: 18, at: [4, 9, 0], par: 12, tip: '新来的？先练练手。整辆车开进发亮的框里，停稳就算停好。',
      build(b) { b.bays(1.4, .4, 8, 1); b.bays(1.4, 12.2, 8, -1); b.goalAt(20.5, 9, 0, 5, 2.8); } },
    { n: '转个弯', scene: 0, car: 'mini', w: 26, h: 18, at: [3.2, 9.6, 0], par: 14, tip: '转弯别急，车头先过一点再打方向。地上的虚线是车轮接下来要走的路。',
      build(b) { b.bays(1.4, .4, 8, 1, { goal: 5, open: [4, 6] }); b.bays(1.4, 12.2, 8, -1); } },
    { n: '两车中间', scene: 0, car: 'sedan', w: 26, h: 18, at: [3.4, 8.8, 0], par: 16,
      build(b) { b.bays(1.4, .4, 8, 1, { open: [2] }); b.bays(1.4, 12.2, 8, -1, { goal: 5 }); } },
    { n: '倒着进去', scene: 0, car: 'sedan', w: 26, h: 18, at: [3.4, 9.4, 0], par: 20, tip: '看见框里的箭头没？车头要朝箭头那边。先开过一点，再倒进去。',
      build(b) { b.bays(1.4, .4, 8, 1, { goal: 3, out: true }); b.bays(1.4, 12.2, 8, -1, { open: [5] }); } },
    { n: '绕过雪堆', scene: 0, car: 'sedan', w: 26, h: 18, at: [3.4, 15.4, 0], par: 22, tip: '昨晚扫的雪全堆这儿了。碰雪堆也算碰，碰满三下就得重来。',
      build(b) { b.bays(1.4, .4, 8, 1, { goal: 7 }); b.pile(9.6, 15.6, 1.5); b.pile(13.2, 9.6, 1.5); b.pile(17.2, 15.8, 1.6); b.pile(6, 8.8, 1.3); b.pile(24.2, 16.2, 1.3); b.cone(9.4, 8.2); } },

    // —— 集市街边 ——
    { n: '贴边停', scene: 1, car: 'sedan', w: 26, h: 15, at: [5, 8.6, 0], par: 20, tip: '贴边停车：先开到前面那辆车旁边，往右打方向倒，车尾进去了再打回来。',
      build(b) { b.stall(1, .3, 5, 2.4); b.stall(7.4, .3, 5, 2.4, '#2f7d4f'); b.stall(13.8, .3, 5, 2.4, '#e0a030'); b.stall(20.2, .3, 5, 2.4); b.curb(13.2, 0, [3, 8.2, 21.6]); b.goalAt(14.9, 13.2, 0, 7.6, 2.6); } },
    { n: '再窄一点', scene: 1, car: 'sedan', w: 26, h: 15, at: [22, 6.4, LEFT], par: 22,
      build(b) { b.stall(1, 12.3, 5, 2.4, '#2f7d4f'); b.stall(7.4, 12.3, 5, 2.4); b.stall(13.8, 12.3, 5, 2.4, '#e0a030'); b.stall(20.2, 12.3, 5, 2.4, '#2f7d4f'); b.curb(1.8, LEFT, [2.8, 7.9, 19.3, 24]); b.goalAt(13.6, 1.8, LEFT, 6.5, 2.6); } },
    { n: '斜着的车位', scene: 1, car: 'sedan', w: 26, h: 16, at: [3.4, 9.6, 0], par: 22, tip: '这排车位是斜的，还得车头朝外。开过去，顺着斜线倒进去。',
      build(b) { for (let i = 0; i < 6; i++) { const x = 4.8 + i * 3.5, a = -PI / 3 + PI; b.slots.push({ x, y: 3.2, a, l: 5.4, w: 2.9 }); if (i === 3) b.goalAt(x, 3.2, a - PI, 5.4, 2.9); else b.car(x, 3.2, a - PI); }
        const g = b.goal; g.a += PI; g.face = true; b.stall(1.5, 13.3, 6, 2.4); b.stall(9.5, 13.3, 6, 2.4, '#2f7d4f'); b.stall(17.5, 13.3, 6, 2.4, '#e0a030'); } },
    { n: '开进死胡同了', scene: 1, car: 'sedan', w: 26, h: 18, at: [3.6, 8.6, LEFT], par: 20, tip: '前面没路了，掉不了头。慢慢倒出来，再找车位。',
      build(b) { b.house(.3, .3, 14.4, 6.2); b.house(.3, 10.7, 14.4, 7, '#6b7fa8'); b.bays(16.4, .4, 3, 1, { goal: 1 }); b.pile(18, 16.4, 1.3); b.pile(24, 15.6, 1.6); b.cone(15.2, 12.2); } },
    { n: '企鹅过马路', scene: 1, car: 'sedan', w: 28, h: 15, at: [3.6, 8, 0], par: 30, tip: '企鹅走路不看车，你得让着点。碰到它，算你的。',
      build(b) { b.stall(1, .3, 5, 2.4, '#e0a030'); b.stall(13, .3, 5, 2.4); b.stall(22, .3, 5, 2.4, '#2f7d4f'); b.curb(13.2, 0, [3, 13.6, 25]); b.goalAt(19.3, 13.2, 0, 6.6, 2.6); b.peng(9.4, 1.2, 9.4, 14, 1.3); b.peng(10.6, 14, 10.6, 1.2, 1); b.peng(20, 1.2, 20, 10.6, .9); } },

    // —— 结冰的湖边 ——
    { n: '踩到冰了', scene: 2, car: 'sedan', w: 26, h: 18, at: [3.4, 9, 0], par: 20, tip: '亮的地方是冰，刹车刹不住，拐弯会往外滑。上冰之前就要慢下来。',
      build(b) { b.bays(1.4, .4, 8, 1, { goal: 6 }); b.skate(12.5, 9.2, 5, 2.5); b.pile(8, 15.6, 1.7); b.pile(16, 15.8, 1.9); b.tree(4, 15.6, 1.1); b.tree(12, 16.3, 1.1); b.tree(21.4, 15.8, 1.2); b.tree(24.6, 14.6, 1); } },
    { n: '冰上倒车', scene: 2, car: 'sedan', w: 26, h: 18, at: [3.4, 8.4, 0], par: 26,
      build(b) { b.bays(1.4, 12.2, 8, -1, { goal: 4, out: true }); b.skate(14.5, 9, 4.4, 2.6); b.tree(3, 2.2, 1.2); b.tree(8.5, 2.8, 1.1); b.pile(13.6, 2.2, 1.5); b.tree(18.4, 2.6, 1.2); b.pile(23, 2.6, 1.5); } },
    { n: '湖边小路', scene: 2, car: 'mini', w: 28, h: 18, at: [3, 14.8, 0], par: 34, tip: '湖边小路窄，还有企鹅遛弯。看准了再走。',
      build(b) { b.house(.3, .3, 6.4, 5.4, '#6b7fa8'); b.tree(3, 10.6, 1.2); b.pile(8.6, 10, 1.7); b.tree(10, 16.6, 1); b.skate(12.6, 12.4, 3, 2.6); b.pile(15.4, 16, 1.7); b.tree(13, 7.2, 1.2); b.pile(18, 9.6, 1.6); b.tree(17.4, 4.6, 1); b.skate(22.4, 11.4, 2.8, 3.2); b.tree(22, 16.6, 1); b.peng(15.4, 13.6, 20, 13.6, .9); b.peng(20.4, 7, 26.8, 7, 1);
        b.curb(1.6, 0, [10, 26]); b.car(15, 1.6, 0, 'mini'); b.goalAt(20.3, 1.6, 0, 5.4, 2.4); } },
    { n: '送货车', scene: 2, car: 'van', w: 28, h: 20, at: [4.4, 17, 0], par: 28, tip: '今天帮忙送货。这车长，拐弯时车尾会扫到旁边，多留点地方。',
      build(b) { b.house(.3, .3, 9.6, 13, '#6b7fa8'); b.house(17.6, 13.9, 10, 5.8); b.skate(13.6, 14, 2.6, 2.4); b.bays(14.2, .4, 4, 1, { p: 3.3, dep: 6.6, goal: 2, kind: 'van' }); b.cone(10.6, 1, 11.6, 1, 12.6, 1); } },
    { n: '送货车贴边停', scene: 2, car: 'van', w: 30, h: 16, at: [5, 8.4, 0], par: 26,
      build(b) { b.tree(3, 2, 1.2); b.tree(8, 2.4, 1.1); b.pile(13, 2, 1.5); b.tree(18.6, 2.2, 1.2); b.pile(24, 2.2, 1.6); b.skate(17.5, 9, 4.6, 2.2); b.curb(14, 0, [3.6, 9.2], 'sedan'); b.car(23.6, 14, 0, 'van'); b.goalAt(16.2, 14, 0, 8.4, 2.9); } },

    // —— 打烊以后 ——
    { n: '天黑了', scene: 3, car: 'sedan', w: 26, h: 18, at: [22.6, 9.2, LEFT], par: 22, tip: '灯灭得差不多了，就靠你自己的车灯。倒车时听着点雷达，滴得越快越近。',
      build(b) { b.bays(1.6, .4, 8, 1, { p: 2.75, goal: 3, out: true }); b.bays(1.6, 12.2, 8, -1, { p: 2.75, open: [6] }); b.lamp(24.8, 3); b.lamp(24.8, 15); } },
    { n: '铲雪车来了', scene: 3, car: 'sedan', w: 28, h: 20, at: [3.4, 11.8, 0], par: 32, tip: '铲雪车整晚来回跑，它会让你，你别往它身上撞。',
      build(b) { b.bays(1.5, .4, 9, 1, { p: 2.75, goal: 6, out: true }); b.bays(1.5, 14.2, 9, -1, { p: 2.75, open: [2] }); b.plow(8, 8.2, 24, 8.2, 2.2); b.lamp(27.2, 3.4); b.lamp(27.2, 17); } },
    { n: '大巴进站', scene: 3, car: 'bus', w: 38, h: 25, at: [6.4, 21, 0], par: 28, tip: '末班车就交给你了。大巴得早打方向、慢慢拐，别贴着里边走。',
      build(b) { b.pile(16.5, 14.8, 2.2); b.pile(25, 21.6, 2); b.pile(9, 11.6, 1.8); b.house(.4, .4, 11, 7, '#6b7fa8'); b.lamp(20, 11.4); b.curb(2.2, 0, [16.6], 'bus'); b.goalAt(30.6, 3, 0, 11.4, 3.7); b.tree(35.6, 22.4, 1.4); b.tree(20.5, 23.2, 1.3); b.pile(34.4, 14.4, 1.6); } },
    { n: '大巴倒车', scene: 3, car: 'bus', w: 38, h: 26, at: [7, 17.4, 0], par: 34,
      build(b) { b.bays(5.4, .4, 7, 1, { p: 3.9, dep: 10.6, goal: 3, out: true, kind: 'bus' }); b.lamp(3, 5); b.lamp(35.4, 5); b.pile(9, 24, 1.6); b.tree(20, 24.6, 1.2); b.pile(30, 24, 1.7); } },
    { n: '最后一个车位', scene: 3, car: 'bus', w: 42, h: 22, at: [8, 12, 0], par: 36, tip: '全镇就剩这一个车位了。停进去，我请你喝热可可。',
      build(b) { b.house(1, .4, 11, 5); b.house(15, .4, 11, 5, '#6b7fa8'); b.house(29, .4, 11, 5, '#3e8a68'); b.curb(19.6, 0, [6, 36.4], 'bus'); b.goalAt(21.2, 19.6, 0, 14.4, 3.4); b.peng(13.4, 6, 13.4, 16.8, 1); b.peng(29.4, 16.8, 29.4, 6, 1.2); b.skate(20.5, 11.5, 4, 1.8); } },
  ];

  // ---------- 一局 ----------
  function create(i) {
    const L = LEVELS[i], K = CARS[L.car], B = builder(L, 4200 + i * 97), [x, y, a] = L.at, back = K.l / 2 - K.ro;
    // 车的位置按后轮中间算；v 往前的速度，s 在冰上横着滑的速度，st 前轮角度
    const car = { x: x - Math.cos(a) * back, y: y - Math.sin(a) * back, a, v: 0, s: 0, st: 0 };
    return { i, L, K, ...B, car, back, time: 0, started: false, hits: 0, touch: 0, hold: 0, inside: false, wrong: false, gear: 0, swaps: 0, onIce: false, over: '' };
  }
  const body = (G, c = G.car, grow = 0) => box(c.x + Math.cos(c.a) * G.back, c.y + Math.sin(c.a) * G.back, G.K.l + grow, G.K.w + grow, c.a);

  function blocked(G, b) { // 撞到了什么：返回那个东西，出了场地返回 'edge'
    for (const [x, y] of corners(b)) if (x < 0 || y < 0 || x > G.L.w || y > G.L.h) return 'edge';
    for (const o of G.solid) if (overlap(b, o)) return o;
    for (const o of G.movers) if (overlap(b, o)) return o;
    return null;
  }
  function fits(G) { // 四个角都在框里
    const g = G.goal; return corners(body(G)).every(([x, y]) => { const [u, v] = local(g, x, y); return Math.abs(u) <= g.l / 2 + SLACK && Math.abs(v) <= g.w / 2 + SLACK; });
  }
  const place = o => { o.x = o.x1 + (o.x2 - o.x1) * o.p; o.y = o.y1 + (o.y2 - o.y1) * o.p; };

  // 往前算一小步。input：gas -1 到 1，steer -1 到 1（右为正），brake 刹车
  // 返回这一步里碰到的东西（没碰是 null）
  function step(G, input, dt) {
    const c = G.car, K = G.K, gas = input.gas || 0;
    if (!G.started && (gas || input.steer)) G.started = true;
    if (G.started) G.time += dt;

    const me = body(G, c, .9);
    for (const o of G.movers) { // 会动的东西：前面有车就等一等
      if (o.x === undefined) place(o);
      if (o.rest > 0) { o.rest -= dt; o.go = false; continue; }
      const p = o.p, d = Math.hypot(o.x2 - o.x1, o.y2 - o.y1); o.p += o.dir * o.sp * dt / d; place(o);
      if (overlap(me, o)) { o.p = p; place(o); o.go = false; continue; }
      o.go = true;
      if (o.p >= 1 || o.p <= 0) { o.p = o.p >= 1 ? 1 : 0; o.dir *= -1; o.rest = o.t === 'plow' ? 1.2 : .8; }
    }

    const m = body(G); G.onIce = G.ice.some(e => ((m.x - e.x) / e.rx) ** 2 + ((m.y - e.y) / e.ry) ** 2 < 1);
    const grip = G.onIce ? .3 : 1;
    const want = Math.max(-1, Math.min(1, input.steer || 0)) * K.st, turn = FEEL.steer * K.st * dt;
    c.st += Math.max(-turn, Math.min(turn, want - c.st));
    const toZero = n => { c.v = Math.abs(c.v) <= n ? 0 : c.v - Math.sign(c.v) * n; };
    if (input.brake) toZero(FEEL.brake * grip * dt);
    else if (gas && c.v * gas < 0) toZero(FEEL.brake * grip * dt); // 往反方向踩就是刹车
    else if (gas) { const top = gas > 0 ? FEEL.fwd : FEEL.rev; c.v = Math.max(-FEEL.rev, Math.min(FEEL.fwd, c.v + gas * FEEL.acc * (G.onIce ? .6 : 1) * dt)); if (Math.abs(c.v) > top * Math.abs(gas)) toZero(FEEL.coast * 2 * dt); }
    else toZero(FEEL.coast * grip * dt);
    if (Math.abs(c.v) > .15 && Math.sign(c.v) !== G.gear) { if (G.gear) G.swaps++; G.gear = Math.sign(c.v); }

    const old = { x: c.x, y: c.y, a: c.a }, da = c.v / K.wb * Math.tan(c.st) * dt;
    c.a += da;
    if (G.onIce) { const q = da * .8, v = c.v; c.v = v * Math.cos(q) + c.s * Math.sin(q); c.s = c.s * Math.cos(q) - v * Math.sin(q); } // 冰上拐弯，车身转了，还在往原来的方向滑
    c.s *= Math.exp(-(G.onIce ? 1.3 : 9) * dt);
    if (Math.abs(c.s) < .01) c.s = 0;
    const cs = Math.cos(c.a), sn = Math.sin(c.a);
    c.x += (cs * c.v - sn * c.s) * dt; c.y += (sn * c.v + cs * c.s) * dt;

    let hit = null; G.touch -= dt;
    const what = blocked(G, body(G));
    if (what) { // 退回上一步，轻轻弹开；一直顶着只算一下
      c.x = old.x; c.y = old.y; c.a = old.a; const speed = Math.hypot(c.v, c.s);
      if (G.touch <= 0) { G.hits++; hit = { what, speed }; if (G.hits >= HITS) G.over = 'fail'; }
      G.touch = .5; c.v *= -.3; c.s *= -.3;
    }

    G.inside = fits(G); G.wrong = G.inside && G.goal.face && Math.cos(c.a - G.goal.a) < 0;
    G.hold = G.inside && !G.wrong && !gas && Math.abs(c.v) < .05 && Math.abs(c.s) < .05 ? G.hold + dt : 0;
    if (G.hold >= HOLD && !G.over) G.over = 'win';
    return hit;
  }

  // 停得正不正：歪几度、离正中间几厘米
  function neat(G) {
    const g = G.goal, d = norm((G.car.a - g.a) * 2) / 2, b = body(G);
    return { deg: Math.abs(d) * 180 / PI, cm: Math.abs(local(g, b.x, b.y)[1]) * 100 };
  }
  // 雷达：车尾（dir 为 -1）或车头左中右三个点，离最近的东西多远
  function radar(G, dir) {
    const b = body(G), c = Math.cos(b.a), s = Math.sin(b.a);
    return [-1, 0, 1].map(k => {
      const u = dir * b.l / 2, v = k * b.w * .42, x = b.x + c * u - s * v, y = b.y + s * u + c * v;
      let d = Math.min(x, y, G.L.w - x, G.L.h - y);
      for (const o of G.solid) d = Math.min(d, far(o, x, y));
      for (const o of G.movers) if (o.x !== undefined) d = Math.min(d, far(o, x, y));
      return { x, y, d: Math.max(0, d), k };
    });
  }
  // 三颗星：停进去、一下没碰、时间以内
  const rate = G => [true, G.hits === 0, G.time <= G.L.par];

  globalThis.ParkCore = { CARS, FEEL, HITS, HOLD, SCENES, LEVELS, create, step, body, corners, overlap, blocked, fits, neat, radar, rate, box, local, far };
})();
