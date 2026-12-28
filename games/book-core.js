// 旧书店夜战的规则：格子、文具、墨水怪、波次和强化。只算数，不画画，画面在 book.js。
// 坐标以格子为单位：x 是第几排（从上往下），y 是离大书多远，0 是书页边，ROWS 是柜台；画面上大书在右、柜台在左。
// 要调难度，改 LEVEL；要细调，改后面几张表。
(() => {
  'use strict';
  const COLS = 5, ROWS = 8, MAX_LV = 9;
  const START = { coins: 3000, hp: 10 };
  // 难度：hp 墨水怪整体多硬，bite 啃得多疼，v 走多快，grow 每波硬多少，rich 每波赏钱多多少，n0、n1 第一波几个和每波加几个，fix 一波打完文具修好几成
  const LEVEL = { hp: 2, bite: 1.8, v: 1.35, grow: 1.27, rich: 1.13, n0: 14, n1: 4, max: 90, fix: .3 };

  // ---------- 文具：price 价格，hp 耐久，d 伤害，cd 隔几秒出一次手 ----------
  const TOOLS = {
    stapler: { price: 100, hp: 110, d: 15, cd: .8, tip: '朝正前方喷钉子', up: '一颗钉子能穿过两个' },
    eraser: { price: 60, hp: 620, d: 0, cd: 0, tip: '挡在前面挨啃', up: '会自己慢慢长回来' },
    glue: { price: 90, hp: 110, d: 9, cd: 2.4, r: 1.2, reach: 3.6, tip: '打喷嚏，把一片敌人粘慢', up: '喷得更远，粘得更大片' },
    pins: { price: 140, hp: 180, d: 60, cd: 4.6, r: 1.6, tip: '敌人靠近就炸一圈，炸完再憋', up: '憋气更快' },
    lamp: { price: 160, hp: 110, d: 46, cd: 3.2, tip: '强光照穿一整排', up: '上下两排也照到一半' },
    ruler: { price: 120, hp: 240, d: 34, cd: 3.4, knock: 2.4, tip: '把身前的敌人弹回去', up: '上下两排的也一起弹' },
  };
  const lvD = lv => Math.pow(2.12, lv - 1), lvH = lv => Math.pow(2, lv - 1);
  const SP = 3; // 升到这一级解锁 up 里写的本事

  // ---------- 墨水怪：v 每秒走几格，d 每秒啃多少，pay 打跑给多少铜板，leak 摸到柜台扣几颗心 ----------
  const FOES = {
    blot: { hp: 42, v: .36, d: 14, pay: 8, leak: 1, r: .34 }, comma: { hp: 17, v: .66, d: 7, pay: 4, leak: 1, r: .24 },
    dict: { hp: 190, v: .27, d: 24, pay: 20, leak: 1, r: .38 }, plane: { hp: 40, v: .46, d: 0, pay: 12, leak: 1, r: .34, fly: true },
    quest: { hp: 66, v: .4, d: 14, pay: 14, leak: 1, r: .32 }, king: { hp: 250, v: .12, d: 60, pay: 500, leak: 5, r: .7 },
  };
  // 从第几波开始出现什么，数字是出现的比重；逗号一来就是一串
  const WAVES = [
    [1, { blot: 1 }], [2, { blot: 4, comma: 1 }], [3, { blot: 4, comma: 1, dict: 1 }], [5, { blot: 3, comma: 1.4, plane: 1.4, dict: 1 }],
    [7, { blot: 3, comma: 1.4, quest: 2, plane: 1.2, dict: 1.4 }], [11, { blot: 2, comma: 2, quest: 2, plane: 1.8, dict: 2 }],
  ];
  const BOSS = 10, PICK = 3, REST = 7;                 // 每 10 波一个首领，每 3 波选一次强化，两波之间歇几秒
  const hard = n => Math.pow(LEVEL.grow, n - 1) * (1 + Math.max(0, n - 25) * .03);
  const count = n => Math.min(LEVEL.max, LEVEL.n0 + (n - 1) * LEVEL.n1), rich = n => Math.pow(LEVEL.rich, n - 1);

  // ---------- 强化：每次三选一，可以重复拿；n 是已经拿了几次 ----------
  const PERKS = [
    { id: 'nail', e: '📎', n: '钉子加粗', d: '钉钉伤害 +35%' }, { id: 'tea', e: '🍵', n: '浓茶提神', d: '所有文具出手快 12%' },
    { id: 'hard', e: '🧱', n: '越擦越硬', d: '老橡耐久 +60%' }, { id: 'cold', e: '🤧', n: '鼻炎加重', d: '黏黏喷得大 20%，粘得更久' },
    { id: 'rage', e: '💢', n: '火气更大', d: '炸毛伤害 +35%，范围 +8%' }, { id: 'bulb', e: '💡', n: '大功率灯泡', d: '亮哥伤害 +35%' },
    { id: 'bend', e: '📏', n: '弹性十足', d: '弹弹伤害 +40%，弹得更远' }, { id: 'sale', e: '💰', n: '生意兴隆', d: '打跑墨水怪多给 25% 铜板' },
    { id: 'wipe', e: '🧽', n: '重擦柜台', d: '加 1 颗心的位置，再补 3 颗心' }, { id: 'page', e: '📖', n: '翻书如飞', d: '翻页攒得快 25%，伤害 +50%' },
    { id: 'bulk', e: '🏷️', n: '批发价', d: '文具和升级便宜 10%' }, { id: 'crit', e: '🎯', n: '正中眉心', d: '10% 的机会打出 3 倍伤害', max: 5 },
  ];

  const newRun = () => ({ wave: 1, coins: START.coins, hp: START.hp, charge: 0, kills: 0, bosses: 0, flips: 0, best: 1, perks: {}, grid: Array(COLS * ROWS).fill(null) });
  let uid = 0;
  const tool = (k, lv = 1) => ({ id: ++uid, k, lv, hp: 0, cd: Math.random() * .5, act: 0, hurt: 0, stun: 0, fuse: 0 });

  // save 是 dump() 存下来的东西；不给就开新的一局
  function create(save, rand = Math.random) {
    const G = Object.assign(newRun(), save || {}); G.perks = Object.assign({}, G.perks);
    G.grid = Array.from({ length: COLS * ROWS }, (_, i) => { const u = G.grid[i]; if (!u || !TOOLS[u.k]) return null; const q = tool(u.k, u.lv); q.hp = u.hp; return q; });
    Object.assign(G, { foes: [], shots: [], ev: [], state: G.picks ? 'pick' : 'rest', rest: G.wave === 1 ? Infinity : REST, queue: [], qt: 0, t: 0, picks: G.picks || null, total: 1 });
    const ri = n => Math.floor(rand() * n), has = id => G.perks[id] || 0, emit = (t, o) => G.ev.push(Object.assign({ t }, o));
    const idx = (c, r) => r * COLS + c, inside = (c, r) => c >= 0 && c < COLS && r >= 0 && r < ROWS, get = (c, r) => inside(c, r) ? G.grid[idx(c, r)] : null;
    G.at = get;
    G.maxHp = () => START.hp + has('wipe');

    // ---------- 价格和属性 ----------
    const off = () => Math.pow(.9, has('bulk'));
    G.price = (k, lv = 1) => Math.round(TOOLS[k].price * Math.pow(2, lv - 1) * off()); // 升级的价钱等于再买一个同级的
    G.back = u => Math.round(TOOLS[u.k].price * Math.pow(2, u.lv - 1) * off() * .7);
    const DMG = { stapler: ['nail', .35], glue: ['cold', .2], pins: ['rage', .35], lamp: ['bulb', .35], ruler: ['bend', .4] };
    G.stat = (k, lv) => {
      const b = TOOLS[k], p = DMG[k], hp = b.hp * lvH(lv) * (k === 'eraser' ? 1 + .6 * has('hard') : 1);
      return { hp, d: b.d * lvD(lv) * (p ? 1 + p[1] * has(p[0]) : 1), cd: b.cd * Math.pow(.89, has('tea')) * (k === 'pins' && lv >= SP ? .75 : 1),
        r: (b.r || 0) * (k === 'glue' ? 1 + .2 * has('cold') + (lv >= SP ? .25 : 0) : k === 'pins' ? 1 + .08 * has('rage') : 1), reach: (b.reach || 0) + (lv >= SP ? 1.4 : 0), knock: (b.knock || 0) + .35 * has('bend') };
    };

    // ---------- 摆放 ----------
    G.canPlace = (k, c, r) => { // 'new' 新摆，'up' 升级，否则是不能摆的原因
      if (!inside(c, r)) return 'out'; const u = get(c, r);
      if (!u) return G.coins >= G.price(k) ? 'new' : 'poor';
      return u.k !== k ? 'busy' : u.lv >= MAX_LV ? 'max' : G.coins >= G.price(k, u.lv) ? 'up' : 'poor';
    };
    function levelUp(u, c, r) { u.lv++; u.hp = G.stat(u.k, u.lv).hp; G.best = Math.max(G.best, u.lv); emit('up', { c, r, lv: u.lv, k: u.k }); }
    G.place = (k, c, r) => {
      const w = G.canPlace(k, c, r); if (w !== 'new' && w !== 'up') return w;
      if (w === 'new') { const u = tool(k); u.hp = G.stat(k, 1).hp; G.coins -= G.price(k); G.grid[idx(c, r)] = u; emit('place', { c, r, k }); }
      else { const u = get(c, r); G.coins -= G.price(k, u.lv); levelUp(u, c, r); }
      return w;
    };
    G.upgrade = (c, r) => { const u = get(c, r); return u ? G.place(u.k, c, r) : 'out'; };
    // 同一种的全部升一轮，从最低级的开始，钱不够就停；返回升了几个
    G.upgradeAll = k => {
      const l = []; for (let i = 0; i < G.grid.length; i++) if (G.grid[i] && G.grid[i].k === k) l.push(i);
      const lo = Math.min(...l.map(i => G.grid[i].lv)); let n = 0;
      for (const i of l) if (G.grid[i].lv === lo && G.place(k, i % COLS, Math.floor(i / COLS)) === 'up') n++;
      return n;
    };
    G.allPrice = k => { const l = G.grid.filter(u => u && u.k === k), lo = Math.min(...l.map(u => u.lv)); return lo >= MAX_LV ? 0 : l.filter(u => u.lv === lo).length * G.price(k, lo); };
    G.sell = (c, r) => { const u = get(c, r); if (!u) return 0; const p = G.back(u); G.coins += p; G.grid[idx(c, r)] = null; emit('sell', { c, r, p }); return p; };
    // 拖动：空格子就搬过去，同种同级就合并，不然互相换位置
    G.move = (c, r, c2, r2) => {
      const a = get(c, r), b = get(c2, r2); if (!a || !inside(c2, r2) || a === b) return '';
      if (b && b.k === a.k && b.lv === a.lv && a.lv < MAX_LV) { G.grid[idx(c, r)] = null; levelUp(b, c2, r2); return 'merge'; }
      G.grid[idx(c2, r2)] = a; G.grid[idx(c, r)] = b; if (G.state === 'fight') { a.stun = Math.max(a.stun, 1); if (b) b.stun = Math.max(b.stun, 1); }
      emit('move', { c: c2, r: r2 }); return b ? 'swap' : 'move';
    };

    // ---------- 波次 ----------
    const mix = n => { let m = WAVES[0][1]; for (const [w, x] of WAVES) if (n >= w) m = x; let s = 0; for (const k in m) s += m[k]; let q = rand() * s; for (const k in m) if ((q -= m[k]) <= 0) return k; return 'blot'; };
    function plan(n) { // 排好这一波谁、什么时候、从哪一排出来
      const q = [], len = 15 + Math.min(n, 20) * .5; let left = count(n);
      while (left > 0) {
        const k = mix(n), c = ri(COLS), burst = rand() < .3, at = burst ? len * (Math.floor(rand() * 3) + 1) / 4 + rand() * 1.2 : rand() * len;
        if (k === 'comma') { const m = Math.min(left, 4 + ri(3)); for (let i = 0; i < m; i++) q.push({ k, c, at: at + i * .28, v: i % 3 }); left -= m; } else { q.push({ k, c, at }); left -= k === 'dict' ? 2 : 1; }
      }
      if (n % BOSS === 0) for (let i = 0; i < Math.min(3, Math.ceil(n / 30)); i++) q.push({ k: 'king', c: i ? 1 + ri(COLS - 1) : 2, at: 5 + i * 6 });
      return q.sort((a, b) => a.at - b.at);
    }
    G.start = () => {
      if (G.state !== 'rest') return; const tip = G.rest < REST ? Math.round(G.rest * 12 * rich(G.wave)) : 0; if (tip) { G.coins += tip; emit('tip', { p: tip }); } // 提前开始给点赏钱
      G.queue = plan(G.wave); G.total = G.queue.length; G.qt = 0; G.state = 'fight'; emit('wave', { n: G.wave, boss: G.wave % BOSS === 0 });
    };
    function spawn(k, c, y, v = 0) {
      const b = FOES[k], hp = b.hp * LEVEL.hp * hard(G.wave) * (k === 'king' ? 1 + (G.wave / BOSS - 1) * .5 : 1);
      const f = { id: ++uid, k, c, x: c, y, jx: k === 'king' ? 0 : (rand() - .5) * .42, hp, max: hp, v: b.v * LEVEL.v * (.9 + rand() * .2), var: v, slow: 0, sf: 1, stun: 0, hurt: 0, act: 0, eat: false, pushed: 0, tick: 2 + rand() * 2, ph: rand() * 6.28 };
      G.foes.push(f); return f;
    }
    function clear() {
      const n = G.wave, pay = Math.round((160 + n * 40) * rich(n) * .8); G.coins += pay; emit('clear', { n, p: pay });
      for (const [i, u] of G.grid.entries()) if (u) { const m = G.stat(u.k, u.lv).hp; if (u.hp < m) { u.hp = Math.min(m, u.hp + m * LEVEL.fix); emit('fix', { c: i % COLS, r: Math.floor(i / COLS) }); } }
      G.wave++; G.shots.length = 0; G.rest = REST;
      if (n % PICK === 0) { const pool = PERKS.filter(p => !(p.max && has(p.id) >= p.max)); G.picks = []; while (G.picks.length < 3) G.picks.push(pool.splice(ri(pool.length), 1)[0].id); G.state = 'pick'; } else G.state = 'rest';
    }
    G.pick = id => { // 选好一张强化
      if (G.state !== 'pick' || !G.picks.includes(id)) return; const old = G.grid.map(u => u && u.hp / G.stat(u.k, u.lv).hp);
      G.perks[id] = has(id) + 1; if (id === 'wipe') G.hp = Math.min(G.maxHp(), G.hp + 3);
      G.grid.forEach((u, i) => { if (u) u.hp = G.stat(u.k, u.lv).hp * old[i]; }); G.picks = null; G.state = 'rest'; emit('perk', { id });
    };

    // ---------- 打 ----------
    const alive = f => f.hp > 0, OUT = .15, out = f => f.hp > 0 && f.y > OUT; // 从书里整个爬出来了才会挨打
    function hit(f, d) {
      if (!alive(f)) return; const crit = rand() < has('crit') * .1; if (crit) d *= 3;
      const was = f.hp / f.max; f.hp -= d; if (f.hurt < .1) f.hurt = 1;
      if (f.k === 'dict' && was >= .5 && f.hp / f.max < .5 && f.hp > 0) { f.stun = Math.max(f.stun, .9); emit('book', { x: f.x + f.jx, y: f.y }); }
      if (crit) emit('crit', { x: f.x + f.jx, y: f.y });
      if (f.hp <= 0) {
        const p = Math.round(FOES[f.k].pay * rich(G.wave) * (1 + .25 * has('sale')) * (f.small ? .2 : 1)); G.coins += p; G.kills++; if (f.k === 'king') G.bosses++;
        G.charge = Math.min(100, G.charge + (f.k === 'king' ? 30 : (f.small ? 20 : 105) / count(G.wave)) * (1 + .25 * has('page'))); emit('die', { x: f.x + f.jx, y: f.y, k: f.k, var: f.var, p });
      }
    }
    const near = (f, x, y, r) => { const dx = f.x - x, dy = f.y - y; return dx * dx + dy * dy <= (r + FOES[f.k].r * .5) ** 2; };
    // 弹得越多次越弹不动，不会一直僵着
    const back = (f, k, stun = .35) => { f.y = Math.max(-.6, f.y - k * (f.k === 'king' ? .1 : 1) * Math.pow(.84, f.pushed++)); f.stun = Math.max(f.stun, f.k === 'king' ? 0 : stun); f.eat = false; };
    G.flip = () => { // 翻页：把所有敌人掀回去
      if (G.charge < 100 || G.state !== 'fight') return false; G.charge = 0; G.flips++; const d = 48 * LEVEL.hp * hard(G.wave) * (1 + .5 * has('page'));
      for (const f of G.foes) { hit(f, d); back(f, 3, 1.2); } emit('flip', {}); return true;
    };
    function boom(u, c, r, st) { for (const f of G.foes) if (f.y > OUT - .4 && near(f, c, r + .5, st.r)) hit(f, st.d); emit('boom', { c, r, rad: st.r }); }

    function act(u, c, r, dt) {
      const st = G.stat(u.k, u.lv), y = r + .5, sp = u.lv >= SP; u.hurt = Math.max(0, u.hurt - dt * 3); u.act = Math.max(0, u.act - dt);
      if (u.k === 'eraser') { if (sp && u.hp < st.hp) u.hp = Math.min(st.hp, u.hp + st.hp * .025 * dt); return; }
      if (u.stun > 0) { u.stun -= dt; return; }
      if (u.fuse > 0) { if ((u.fuse -= dt) <= 0) { boom(u, c, r, st); u.cd = st.cd; } return; }
      u.cd -= dt; if (u.cd > 0) return;
      const ahead = f => f.c === c && f.y < y + .3 && f.y > OUT;
      if (u.k === 'stapler') { if (!G.foes.some(f => alive(f) && Math.abs(f.x - c) < .5 && f.y < y + .3 && f.y > OUT)) return; u.act = .5; G.shots.push({ k: 'nail', x: c, y: y - .3, d: st.d, left: sp ? 2 : 1, seen: [] }); emit('nail', { c, r }); }
      else if (u.k === 'glue') {
        let b = null; for (const f of G.foes) if (out(f) && Math.abs(f.x - c) < 1.6 && Math.abs(f.y - y) < st.reach && f.slow < .6 && (!b || f.y > b.y)) b = f; if (!b) return;
        u.act = .7; G.shots.push({ k: 'glue', x: c, y: y - .4, x0: c, y0: y - .4, x1: b.x, y1: b.y + .15, p: 0, d: st.d, r: st.r, dur: 2.4 + .4 * has('cold') }); emit('sneeze', { c, r });
      } else if (u.k === 'pins') { if (!G.foes.some(f => out(f) && near(f, c, y, st.r * .72))) return; u.fuse = .65; u.act = 1.3; emit('fuse', { c, r }); return; }
      else if (u.k === 'lamp') {
        if (!G.foes.some(f => alive(f) && ahead(f))) return; u.act = 1;
        for (const f of G.foes) if (f.y < y + .3 && f.y > OUT) { const dx = Math.abs(f.x - c); if (dx < .55) hit(f, st.d); else if (sp && dx < 1.5) hit(f, st.d * .5); } emit('beam', { c, r, wide: sp });
      } else if (u.k === 'ruler') {
        const l = G.foes.filter(f => out(f) && f.y < y + .35 && y - f.y < 1.35 && Math.abs(f.x - c) < (sp ? 1.5 : .55)); if (!l.length) return;
        u.act = .8; for (const f of l) { hit(f, st.d); back(f, st.knock); } emit('whip', { c, r });
      }
      u.cd = st.cd;
    }

    function walk(f, dt) {
      const b = FOES[f.k]; f.hurt = Math.max(0, f.hurt - dt * 2.4); f.act = Math.max(0, f.act - dt); f.tick -= dt;
      if (f.slow > 0) f.slow -= dt; if (Math.abs(f.x - f.c) > .01) f.x += Math.sign(f.c - f.x) * Math.min(Math.abs(f.c - f.x), dt * 1.6);
      if (f.k === 'king' && f.tick <= 0) { f.tick = 6.5; f.act = 1.3; for (let i = 0; i < 4; i++) { const c = Math.max(0, Math.min(COLS - 1, f.c + [-1, 1, -2, 2][i])); const b = spawn('blot', c, f.y - .1); b.stun = .5; b.small = true; } emit('burp', { x: f.x, y: f.y }); }
      if (f.stun > 0) { f.stun -= dt; return; }
      const k = f.slow > 0 ? (f.k === 'king' ? .72 : .42) : 1, r = Math.floor(f.y + .42), u = b.fly || f.y < OUT + .05 ? null : get(f.c, r); // 爬出来以前够不着人
      f.eat = !!u && f.y < r + .5;
      if (f.eat) { const d = b.d * LEVEL.bite * hard(G.wave) * .62 * dt * k; u.hp -= d; if (u.hurt <= 0) u.hurt = 1; if (u.hp <= 0) { if (u.k === 'pins') boom(u, f.c, r, G.stat(u.k, u.lv)); G.grid[idx(f.c, r)] = null; emit('gone', { c: f.c, r, k: u.k }); } return; }
      if (f.tick <= 0 && f.y > .2) {
        if (f.k === 'blot') { f.tick = 5 + rand() * 7; f.act = 1; f.stun = 1; return; }             // 自己绊倒
        if (f.k === 'quest') { f.tick = 2 + rand() * 1.6; f.act = .8; const q = rand(); if (q < .75) f.c = f.c === 0 ? 1 : f.c === COLS - 1 ? COLS - 2 : f.c + (rand() < .5 ? -1 : 1); else f.rev = 1; }
        if (f.k === 'comma') { f.tick = 4 + rand() * 4; f.act = .8; }
        if (f.k === 'plane' || f.k === 'dict') { f.tick = 3 + rand() * 3; f.act = 1.2; }
      }
      let v = f.v * k; if (f.rev > 0) { f.rev -= dt; v = -v * .7; } f.y = Math.max(-.7, f.y + v * dt);
      if (f.y > ROWS + .1) { f.hp = 0; f.gone = true; G.hp = Math.max(0, G.hp - b.leak); emit('leak', { x: f.x + f.jx, n: b.leak, k: f.k }); }
    }

    function fly(s, dt) {
      if (s.k === 'nail') {
        const y0 = s.y; s.y -= 8.5 * dt; if (s.y < -.4) return false; let best;
        while (s.left > 0) { best = null; for (const f of G.foes) if (out(f) && !s.seen.includes(f.id) && Math.abs(f.x + f.jx * .5 - s.x) < (f.k === 'king' ? .95 : .5) && f.y <= y0 + .3 && f.y >= s.y - .2 && (!best || f.y > best.y)) best = f; if (!best) break; hit(best, s.d); s.seen.push(best.id); s.left--; emit('tick', { x: s.x, y: best.y }); }
        return s.left > 0;
      }
      s.p += dt / .42; s.x = s.x0 + (s.x1 - s.x0) * s.p; s.y = s.y0 + (s.y1 - s.y0) * s.p; if (s.p < 1) return true;
      for (const f of G.foes) if (near(f, s.x1, s.y1, s.r)) { hit(f, s.d); f.slow = Math.max(f.slow, s.dur); } emit('splat', { x: s.x1, y: s.y1, r: s.r }); return false;
    }

    G.step = dt => {
      if (G.state === 'pick' || G.state === 'over') return; G.t += dt;
      if (G.state === 'rest') { for (const u of G.grid) if (u) { u.act = Math.max(0, u.act - dt); u.hurt = 0; u.stun = 0; u.fuse = 0; } G.rest -= dt; if (G.rest <= 0) { G.rest = 0; G.start(); } return; }
      G.qt += dt; while (G.queue.length && G.queue[0].at <= G.qt && G.foes.length < 95) { const q = G.queue.shift(); spawn(q.k, q.c, -.7, q.v || 0); }
      if (!G.foes.length && G.queue.length && G.queue[0].at > G.qt + 1) G.qt = G.queue[0].at - 1; // 场上空了就让后面的早点来
      G.grid.forEach((u, i) => u && act(u, i % COLS, Math.floor(i / COLS), dt));
      G.shots = G.shots.filter(s => fly(s, dt)); for (const f of G.foes) if (alive(f)) walk(f, dt);
      G.foes = G.foes.filter(alive);
      if (G.hp <= 0) { G.state = 'over'; emit('over', {}); } else if (!G.foes.length && !G.queue.length) clear();
    };
    for (const u of G.grid) if (u) { u.lv = Math.max(1, Math.min(MAX_LV, Math.floor(u.lv) || 1)); const m = G.stat(u.k, u.lv).hp; u.hp = u.hp > 0 ? Math.min(u.hp, m) : m; } // 存档里的数不对也不会出错
    G.progress = () => G.state === 'fight' ? 1 - (G.queue.length + G.foes.length) / Math.max(G.total, G.queue.length + G.foes.length) : 0;
    G.dump = () => ({ wave: G.wave, coins: G.coins, hp: G.hp, charge: G.charge, kills: G.kills, bosses: G.bosses, flips: G.flips, best: G.best, perks: G.perks, picks: G.picks, grid: G.grid.map(u => u && { k: u.k, lv: u.lv, hp: Math.round(u.hp) }) });
    return G;
  }
  window.BookCore = { COLS, ROWS, MAX_LV, SP, BOSS, PICK, TOOLS, FOES, PERKS, create, hard, count };
})();
