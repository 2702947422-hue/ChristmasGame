// 雪球大作战：自动扔雪球，只管走位；升级三选一，撑过三个首领。贴图在 snow-art.js。
// 想调难度：WAVES 出怪、FOES 敌人、WEAPONS 武器、GEAR 装备、PERM 永久强化都在前面。
{
  'use strict';
  const { $, clamp, store, HOME } = Kit, Art = SnowArt, S = Art.S, TAU = Math.PI * 2;
  const cv = $('c'), ctx = cv.getContext('2d'), panel = $('panel'), snd = Kit.sound(panel), { seq, slide } = snd;
  const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
  const lerp = (a, b, k) => a + (b - a) * k, hyp = Math.hypot, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FONT = '"ZCOOL KuaiLe","PingFang SC","Microsoft YaHei",sans-serif';

  // ---------- 数值 ----------
  // 每一项的数组是 1 到 5 级；evo 是满级后的终极形态，need 是要配的装备
  const WEAPONS = {
    ball: { n: '雪球', d: '砸向最近的敌人', cd: .8, num: [1, 2, 2, 3, 4], dmg: [13, 13, 18, 20, 25], need: 'glove', up: ['', '一次扔 2 个', '伤害提高', '一次扔 3 个', '一次扔 4 个，伤害提高'], evo: '雪崩', evoD: '巨大的雪球一路碾过去' },
    carrot: { n: '胡萝卜', d: '飞得快，能穿过敌人', cd: 1.15, num: [1, 1, 2, 2, 3], dmg: [20, 29, 29, 38, 43], pierce: [2, 3, 3, 4, 6], need: 'boot', up: ['', '伤害提高，多穿一个', '一次射 2 根', '伤害提高，多穿一个', '一次射 3 根，穿得更多'], evo: '胡萝卜火箭', evoD: '打中就爆炸' },
    bell: { n: '铃铛', d: '围着你转，碰到就响', num: [2, 3, 3, 4, 5], dmg: [10, 12, 17, 19, 24], rad: [64, 68, 74, 80, 86], need: 'star', up: ['', '多 1 个铃铛', '伤害提高', '多 1 个铃铛', '多 1 个铃铛，伤害提高'], evo: '圣诞钟声', evoD: '定时敲响，震开四周的敌人' },
    cane: { n: '拐杖糖', d: '飞出去再转回来，来回都能打', cd: 1.7, num: [1, 1, 2, 2, 3], dmg: [20, 30, 30, 40, 46], need: 'clock', up: ['', '伤害提高', '一次扔 2 根', '伤害提高', '一次扔 3 根，伤害提高'], evo: '糖果风暴', evoD: '朝八个方向一起扔' },
    fire: { n: '烟花', d: '随机炸一片', cd: 2.1, num: [1, 1, 2, 2, 3], dmg: [30, 44, 44, 60, 70], rad: [58, 64, 68, 74, 82], need: 'clover', up: ['', '伤害提高', '一次放 2 个', '伤害和范围提高', '一次放 3 个，伤害提高'], evo: '跨年烟花', evoD: '每朵烟花再炸出四朵小的' },
    frost: { n: '寒气', d: '冻伤身边的敌人，让他们变慢', cd: .45, dmg: [5, 7, 9, 12, 16], rad: [66, 74, 83, 93, 105], slow: [.25, .28, .32, .36, .4], need: 'cocoa', up: ['', '范围和伤害提高', '范围和伤害提高', '范围和伤害提高', '范围和伤害提高'], evo: '暴风雪', evoD: '范围大得多，还会把敌人冻住' },
    gift: { n: '礼物炸弹', d: '丢在脚下，踩到就炸', cd: 2.2, num: [1, 1, 2, 2, 3], dmg: [40, 58, 58, 80, 95], rad: [56, 62, 66, 72, 80], need: 'magnet', up: ['', '伤害提高', '一次丢 2 个', '伤害和范围提高', '一次丢 3 个，伤害提高'], evo: '礼物山', evoD: '往四周撒一大圈礼物' },
    light: { n: '彩灯', d: '电一下，在敌人之间跳', cd: 1.55, num: [3, 4, 5, 7, 9], dmg: [18, 23, 29, 34, 40], need: 'scarf', up: ['', '多跳 1 个', '多跳 1 个，伤害提高', '多跳 2 个', '多跳 2 个，伤害提高'], evo: '极光', evoD: '一次放出两道，能跳十六个' },
  };
  const ICON = { ball: 'ball', carrot: 'carrot', bell: 'bell', cane: 'cane', fire: 'rocket', frost: 'storm', gift: 'gift', light: 'bulb' };
  const GEAR = {
    glove: { e: '🧤', n: '厚手套', d: '所有伤害 +12%' }, boot: { e: '👢', n: '雪地靴', d: '走路快 9%' }, star: { e: '⭐', n: '大星星', d: '范围和个头 +11%' }, clock: { e: '⏰', n: '闹钟', d: '出手快 8%' },
    clover: { e: '🍀', n: '四叶草', d: '暴击机会 +7%，更容易多一张牌' }, cocoa: { e: '☕', n: '热可可', d: '体力上限 +20，慢慢回血' }, magnet: { e: '🧲', n: '磁铁', d: '更远就能吸到糖球，经验 +6%' }, scarf: { e: '🧣', n: '厚围巾', d: '每次挨打少掉 2 点' },
  };
  const MAXLV = 5, SLOTS = 4;
  const HEROES = {
    santa: { n: '圣诞老人', w: 'ball', d: '带着雪球出发，经验多 10%', how: '' },
    snowman: { n: '雪人', w: 'carrot', d: '带着胡萝卜出发，体力多 30', how: '累计打倒 1000 个捣蛋鬼', ok: r => r.kills >= 1000, now: r => `${Math.min(r.kills, 1000)}/1000` },
    deer: { n: '驯鹿', w: 'bell', d: '带着铃铛出发，走得快 15%', how: '打败一次暴躁大雪人', ok: r => r.boss1 > 0 },
    penguin: { n: '企鹅', w: 'cane', d: '带着拐杖糖出发，滚雪球冷却少四成', how: '通关一次', ok: r => r.wins > 0 },
  };
  // 永久强化：花圣诞币，每一局都有效
  const PERM = {
    str: { e: '💪', n: '力气', d: '伤害 +5%', cost: [30, 60, 100, 150, 220] }, hp: { e: '❤️', n: '体力', d: '体力上限 +12', cost: [30, 60, 100, 150, 220] },
    run: { e: '👟', n: '脚力', d: '走路快 3%', cost: [40, 80, 130, 190, 260] }, pull: { e: '🧲', n: '吸力', d: '吸糖球远 15%', cost: [20, 40, 70, 110, 160] },
    dice: { e: '🎲', n: '换牌', d: '升级时能多换 1 次牌', cost: [60, 120, 200] }, life: { e: '🍪', n: '备用姜饼', d: '倒下时站起来一次', cost: [350] },
  };
  // hp 体力，v 速度，d 伤害，r 个头，xp 掉的经验，kb 被打退的程度
  const FOES = {
    snow: { hp: 15, v: 54, d: 9, r: 13, xp: 1, kb: 1, hop: 5 }, bat: { hp: 8, v: 104, d: 7, r: 11, xp: 1, kb: 1.4 }, cookie: { hp: 28, v: 76, d: 10, r: 13, xp: 2, kb: .9, tilt: .14 },
    elf: { hp: 22, v: 60, d: 9, r: 13, xp: 2, kb: 1, tilt: .1 }, ice: { hp: 85, v: 42, d: 15, r: 20, xp: 4, kb: .35, hop: 3 }, bit: { hp: 14, v: 92, d: 7, r: 10, xp: 1, kb: 1.3, hop: 6 },
    nut: { hp: 62, v: 58, d: 17, r: 15, xp: 4, kb: .5, tilt: .08 }, yeti: { hp: 520, v: 60, d: 20, r: 30, xp: 12, kb: .08, tilt: .07, elite: true },
    boss1: { hp: 2000, v: 58, d: 24, r: 42, xp: 40, kb: 0, boss: '暴躁大雪人' }, boss2: { hp: 7500, v: 46, d: 26, r: 44, xp: 60, kb: 0, boss: '暴走圣诞树' }, boss3: { hp: 21000, v: 74, d: 30, r: 48, xp: 60, kb: 0, boss: '雪怪王' },
  };
  const WAVES = [ // 从第几秒开始，出哪些怪、各占多少
    [0, { snow: 1 }], [25, { snow: 4, bat: 1 }], [60, { snow: 3, cookie: 3, bat: 1 }], [100, { cookie: 3, elf: 1.2, snow: 2 }], [150, { cookie: 3, ice: 1, bat: 2, elf: 1 }],
    [210, { ice: 1.3, nut: 1, cookie: 3, elf: 1.1, bat: 1 }], [285, { nut: 1.8, ice: 1.5, bat: 3, cookie: 2, elf: .8 }], [350, { nut: 2, ice: 2.4, elf: 1.6, cookie: 3 }],
  ];
  const BOSS = [[120, 'boss1'], [270, 'boss2'], [420, 'boss3']], ELITE = [80, 190, 235, 325, 375], SWARM = [58, 165, 215, 305, 365, 395];
  const COLD = [.13, .1, .04]; // 寒冷每加一级：敌人体力、伤害、数量各多多少
  const hpMul = t => { const m = t / 60; return (1 + .26 * m + .1 * m * m) * (1 + COLD[0] * G.cold); }, dmgMul = t => (.72 + .125 * t / 60) * (1 + COLD[1] * G.cold);
  const xpNeed = lv => 5 + Math.round(lv * 5 + Math.max(0, lv - 12) * 5);
  const SKY = [ // 天色：雪地的颜色、四周压暗的颜色和程度
    [0, [205, 223, 244], [60, 100, 170], .16], [105, [205, 223, 244], [60, 100, 170], .18], [140, [238, 205, 206], [130, 60, 120], .3], [255, [214, 178, 208], [90, 40, 120], .42], [290, [122, 146, 205], [10, 16, 62], .62], [420, [96, 122, 190], [6, 10, 48], .72],
  ];

  // ---------- 存档 ----------
  const KEY = 'xmas-snow', rec = Object.assign({ best: 0, kills: 0, boss1: 0, wins: 0, cold: 0, top: 0, hero: 'santa', perm: {} }, store.get(KEY, null) || {});
  // cold 现在选的寒冷等级，top 已经解锁到第几级
  const saveRec = () => store.set(KEY, rec), unlocked = id => !HEROES[id].ok || HEROES[id].ok(rec);
  const perm = id => Math.min(rec.perm[id] || 0, PERM[id].cost.length);
  const MAXCOLD = 10;

  // ---------- 音效：同时打中很多敌人时只响几下 ----------
  const lastS = {}, gate = (k, ms, f) => { const n = performance.now(); if (n - (lastS[k] || 0) > ms) { lastS[k] = n; f(); } };
  const sfx = {
    throw: () => gate('t', 90, () => slide(520, 300, .07, 'sine', .035)), hit: () => gate('h', 60, () => slide(260, 120, .06, 'triangle', .05)), kill: () => gate('k', 70, () => slide(rand(420, 560), 180, .09, 'triangle', .06)),
    gem: n => gate('g', 45, () => seq([523 * 2 ** (Math.min(n, 14) / 12)], .04, 'sine', .06)), boom: () => gate('b', 90, () => { slide(150, 40, .24, 'square', .06); slide(90, 34, .3, 'sine', .14); }), zap: () => gate('z', 90, () => slide(1400, 300, .1, 'sawtooth', .03)),
    bell: () => gate('l', 160, () => seq([1568], .1, 'sine', .035)), gong: () => { seq([523, 784, 1047], .02, 'sine', .08); }, hurt: () => slide(240, 80, .18, 'sawtooth', .1), roll: () => slide(120, 300, .35, 'triangle', .14),
    level: () => seq([523, 659, 784, 1047], .06), pick: () => seq([659, 988], .06, 'triangle', .12), evo: () => seq([523, 659, 784, 1047, 1319, 1568], .07, 'square', .06), chest: () => seq([392, 523, 659, 784, 1047], .08),
    boss: () => seq([98, 92, 98, 87, 73], .16, 'sawtooth', .12), win: () => seq([523, 523, 523, 698, 880, 784, 698, 880, 1047], .13), over: () => seq([392, 349, 311, 262], .18, 'triangle', .14), heal: () => seq([659, 784, 1047], .05, 'sine', .1), warn: () => slide(700, 500, .16, 'square', .04),
  };

  for (const k in sfx) { const f = sfx[k]; sfx[k] = n => { if (k === 'pick' || G && !G.demo) f(n); }; } // 菜单背景里的演示不出声

  // ---------- 画布 ----------
  let W, H, DPR, Z = 1, VW, VH, quality = 1, slow = 0; // Z 镜头远近，VW × VH 屏幕能看到的范围
  function resize() {
    W = innerWidth; H = innerHeight; DPR = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (W * H))) * quality; /* 大屏幕最多画 260 万个像素 */ cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    const z = clamp(Math.sqrt(W * H) / 800, .76, 1.9), k = z * DPR; Z = z; VW = W / Z; VH = H / Z; if (Math.abs(k - (resize.k || 0)) > .01) { resize.k = k; Art.build(k); }
  }

  // ---------- 一局 ----------
  let state = 'menu', G, parts = [], pops = [], rings = [], bolts = [], banner = null, shake = 0, freeze = 0, hurtT = 0;
  function fresh(hero, demo) {
    parts = []; pops = []; rings = []; bolts = []; banner = null; shake = freeze = hurtT = 0;
    G = {
      demo, hero, t: 0, x: 0, y: 0, vx: 0, vy: 0, face: 1, ax: 1, ay: 0, walk: 0, up: 0, hp: 1, lv: 1, xp: 0, due: 0, kills: 0, bosses: 0, cold: demo ? 0 : rec.cold, won: false, endless: false, paid: { t: 0, k: 0, b: 0 },
      wp: [], gear: {}, inv: 0, roll: 0, rollCd: 0, rollMax: hero === 'penguin' ? 3.6 : 6, dice: perm('dice'), life: perm('life'), en: [], shots: [], foe: [], gems: [], things: [], mines: [], zones: [], steps: [], spawnT: 0, boxT: 8, iB: 0, iE: 0, iS: 0, chain: 0, chainT: 0, sum: {}, boss: null, storm: 0,
    };
    addWeapon(HEROES[hero].w); stats(); G.hp = G.max;
  }
  const lvOf = id => G.gear[id] || 0, weapon = id => G.wp.find(w => w.id === id);
  function addWeapon(id) { G.wp.push({ id, lv: 1, cd: .4, evo: false }); }
  function stats() { // 装备、角色、永久强化合在一起算出当前能力
    const h = G.hero, old = G.max || 0;
    G.dmg = 1 + .12 * lvOf('glove') + .05 * perm('str'); G.speed = 142 * (1 + .09 * lvOf('boot') + .03 * perm('run') + (h === 'deer' ? .15 : 0)); G.area = 1 + .11 * lvOf('star'); G.haste = 1 - .08 * lvOf('clock');
    G.crit = .05 + .07 * lvOf('clover'); G.max = 100 + 20 * lvOf('cocoa') + 12 * perm('hp') + (h === 'snowman' ? 30 : 0); G.regen = .45 * lvOf('cocoa'); G.pull = 62 * (1 + .38 * lvOf('magnet')) * (1 + .15 * perm('pull')); G.gain = (1 + .06 * lvOf('magnet')) * (h === 'santa' ? 1.1 : 1); G.armor = 2 * lvOf('scarf');
    if (old && G.max > old) G.hp += G.max - old;
  }

  // ---------- 找敌人：按格子存，每一帧重建 ----------
  const CELL = 64, grid = new Map(), key = (cx, cy) => cx * 73856 + cy;
  function regrid() { grid.clear(); for (const e of G.en) { const k = key(Math.floor(e.x / CELL), Math.floor(e.y / CELL)); const a = grid.get(k); if (a) a.push(e); else grid.set(k, [e]); } }
  function near(x, y, r, f) { // 圆圈里碰到的每个敌人；f 返回真就停
    const R = r + 50; for (let cx = Math.floor((x - R) / CELL); cx <= Math.floor((x + R) / CELL); cx++) for (let cy = Math.floor((y - R) / CELL); cy <= Math.floor((y + R) / CELL); cy++) { const a = grid.get(key(cx, cy)); if (a) for (const e of a) if (!e.dead && hyp(e.x - x, e.y - y) < r + e.r && f(e)) return; }
  }
  const onView = (o, m = 0) => Math.abs(o.x - G.x) < VW / 2 + m && Math.abs(o.y - G.y) < VH / 2 + m;
  function closest(n, x = G.x, y = G.y, skip) { // 屏幕里最近的 n 个
    const out = []; for (const e of G.en) { if (e.dead || skip && skip.has(e) || !onView(e, 10)) continue; const d = (e.x - x) ** 2 + (e.y - y) ** 2; let i = out.length; while (i && out[i - 1].d > d) i--; if (i < n) { out.splice(i, 0, { e, d }); if (out.length > n) out.pop(); } }
    return out.map(o => o.e);
  }

  // ---------- 特效 ----------
  function puff(x, y, n, sp, colors = '#fff', r = 3.2) { const m = still ? n / 2 : n; for (let i = 0; i < m && parts.length < 420; i++) { const a = rand(TAU), v = sp * rand(.25, 1); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .75, z: rand(4, 14), vz: rand(20, 95), life: 1, k: rand(1.5, 2.6), r: r * rand(.5, 1.2), c: Array.isArray(colors) ? pick(colors) : colors }); } }
  const ring = (x, y, r, c, w = 5, life = .4) => rings.push({ x, y, r, c, w, t: 0, T: life });
  const pop = (x, y, t, c = '#fff', s = 15) => { if (pops.length > 70) pops.shift(); pops.push({ x: x + rand(-6, 6), y, t, c, s, life: 1 }); };
  const say = (t, life = 2.2) => { banner = { t, life, T: life }; }, quake = n => { if (!still) shake = Math.max(shake, n); };

  // ---------- 打敌人 ----------
  function hit(e, dmg, src, kx = 0, ky = 0, kb = 0) {
    if (e.dead || e.born > 0) return;
    const crit = Math.random() < G.crit, d = dmg * G.dmg * (crit ? 2 : 1) * rand(.9, 1.1); e.hp -= d; e.flash = .09; G.sum[src] = (G.sum[src] || 0) + d;
    const n = hyp(kx, ky); if (n && kb) { const f = kb * FOES[e.k].kb / n; e.kx += kx * f; e.ky += ky * f; }
    pop(e.x, e.y - e.r * 2.2, Math.max(1, Math.round(d)), crit ? '#ffd54a' : '#fff', crit ? 21 : 14); sfx.hit(); if (e.hp <= 0) kill(e);
  }
  function kill(e) {
    e.dead = true; const f = FOES[e.k]; G.kills++; sfx.kill();
    puff(e.x, e.y - e.r, f.boss ? 90 : f.elite ? 34 : 8, f.boss ? 300 : 130, e.k === 'cookie' ? ['#c98544', '#fff'] : e.k === 'nut' ? ['#e23c4c', '#fff'] : e.k === 'elf' ? ['#9355cc', '#fff'] : ['#fff', '#cfe0fa', '#a9c6ee'], f.boss ? 7 : 3.4);
    if (e.k === 'ice') for (const s of [-1, 1]) spawn('bit', e.x + s * 12, e.y, { kx: s * 130, ky: rand(-60, 60) });
    if (f.boss) { bossDown(e); return; }
    if (f.elite) { G.things.push({ k: 'chest', x: e.x, y: e.y, n: 1 }); quake(.5); }
    drop(e.x, e.y, f.xp);
  }
  function drop(x, y, xp) { // 经验糖球；地上太多时加到别的糖球上
    if (xp >= 12) { for (let i = 0; i < 6; i++) drop(x + rand(-34, 34), y + rand(-26, 26), Math.round(xp / 6)); return; }
    if (G.gems.length > 240) { pick(G.gems).v += xp; return; }
    G.gems.push({ x: x + rand(-5, 5), y: y + rand(-4, 4), v: xp, s: 0 });
  }
  function boom(x, y, r, dmg, src, color = '#ffd54a') { ring(x, y, r, color, 7); puff(x, y, 12, r * 3, [color, '#fff', '#ff8a5a'], 3.4); near(x, y, r, e => { hit(e, dmg, src, e.x - x, e.y - y, 170); }); sfx.boom(); }

  // ---------- 武器 ----------
  const shot = (k, a, sp, o) => { G.shots.push({ k, x: G.x, y: G.y - 18, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 9, dmg: 10, pierce: 1, life: 1.6, rot: a, seen: new Set(), ...o }); G.up = .18; };
  const aim = e => Math.atan2(e.y - e.r - (G.y - 18), e.x - G.x);
  const FIRE = {
    ball(w, D, i) {
      const T = closest(D.num[i]); if (!T.length) return false; const n = w.evo ? 3 : D.num[i];
      for (let j = 0; j < n; j++) { const a = aim(T[j % T.length]) + (j >= T.length ? rand(-.25, .25) : 0); if (w.evo) shot('big', a, 230, { r: 27 * G.area, big: 1, dmg: 52, pierce: 999, life: 2.6, kb: 210, src: 'ball' }); else shot('ball', a, 400, { r: 8 * G.area, dmg: D.dmg[i], kb: 95, src: 'ball' }); }
      sfx.throw();
    },
    carrot(w, D, i) { const [e] = closest(1), b = e ? aim(e) : Math.atan2(G.ay, G.ax), n = w.evo ? 4 : D.num[i]; if (!e) return false; for (let j = 0; j < n; j++) shot('carrot', b + (j - (n - 1) / 2) * .2, 540, { r: 9 * G.area, dmg: w.evo ? 40 : D.dmg[i], pierce: w.evo ? 2 : D.pierce[i], kb: 60, src: 'carrot', boom: w.evo ? 62 * G.area : 0 }); sfx.throw(); },
    cane(w, D, i) { const n = w.evo ? 8 : D.num[i], T = closest(n); if (!T.length) return false; for (let j = 0; j < n; j++) { const a = w.evo ? j * TAU / 8 + G.t : T[j] ? aim(T[j]) : rand(TAU); shot('cane', a, 430, { r: 15 * G.area, dmg: w.evo ? 50 : D.dmg[i], pierce: 999, life: 1.7, back: .5, kb: 50, spin: 14, src: 'cane' }); } sfx.throw(); },
    fire(w, D, i) { const T = G.en.filter(e => !e.dead && onView(e, -20)); if (!T.length) return false; const n = w.evo ? 4 : D.num[i]; for (let j = 0; j < n; j++) { const e = pick(T); G.shots.push({ k: 'rocket', x: G.x, y: G.y - 24, sx: G.x, sy: G.y - 24, tx: e.x + rand(-14, 14), ty: e.y + rand(-10, 10), fly: 0, T: .5 + j * .09, dmg: w.evo ? 80 : D.dmg[i], rad: (w.evo ? 84 : D.rad[i]) * G.area, evo: w.evo, src: 'fire', life: 9, c: pick(['#ff5a7a', '#ffd54a', '#5ad0ff', '#8ae68a', '#d08aff']) }); } G.up = .18; sfx.throw(); },
    frost(w, D, i) { const r = auraR(w), e2 = w.evo, d = e2 ? 26 : D.dmg[i], s = e2 ? .5 : D.slow[i]; w.beat = (w.beat || 0) + 1; near(G.x, G.y, r, e => { e.slow = s; e.slowT = .7; if (e2 && w.beat % 5 === 0 && !FOES[e.k].boss) e.ice = 1.1; hit(e, d, 'frost'); }); if (e2 && w.beat % 5 === 0) ring(G.x, G.y, r, '#bdeaff', 8, .5); },
    gift(w, D, i) { const n = w.evo ? 7 : D.num[i], a = rand(TAU); for (let j = 0; j < n && G.mines.length < 60; j++) { const q = a + j * TAU / n, d = w.evo ? 90 : n > 1 ? 26 : 0; G.mines.push({ x: G.x + Math.cos(q) * d, y: G.y + Math.sin(q) * d * .8, z: 24, t: 0, life: 14, dmg: w.evo ? 105 : D.dmg[i], rad: (w.evo ? 82 : D.rad[i]) * G.area }); } },
    light(w, D, i) {
      const first = closest(w.evo ? 2 : 1); if (!first.length) return false;
      for (const f of first) { const seen = new Set(), pts = [[G.x, G.y - 30]]; let e = f, n = w.evo ? 16 : D.num[i]; while (e && n--) { seen.add(e); pts.push([e.x, e.y - e.r]); hit(e, w.evo ? 52 : D.dmg[i], 'light', 0, 0, 0); let best = null, bd = 150 * G.area; near(e.x, e.y, bd, o => { const d = hyp(o.x - e.x, o.y - e.y); if (!seen.has(o) && d < bd) { bd = d; best = o; } }); e = best; } bolts.push({ pts, life: 1, evo: w.evo }); }
      sfx.zap();
    },
  };
  const auraR = w => (w.evo ? 150 : WEAPONS.frost.rad[w.lv - 1]) * G.area, bellR = w => (w.evo ? 100 : WEAPONS.bell.rad[w.lv - 1]) * G.area, bellN = w => w.evo ? 7 : WEAPONS.bell.num[w.lv - 1];
  function arms(dt) {
    for (const w of G.wp) {
      const D = WEAPONS[w.id], i = w.lv - 1;
      if (w.id === 'bell') { // 铃铛一直在转，每个敌人隔一会儿才会再被打到
        w.a = (w.a || 0) + dt * (w.evo ? 3 : 2.5) / G.haste; const n = bellN(w), R = bellR(w), d = w.evo ? 34 : D.dmg[i];
        for (let j = 0; j < n; j++) { const a = w.a + j * TAU / n, x = G.x + Math.cos(a) * R, y = G.y - 14 + Math.sin(a) * R * .86; near(x, y, 11 * G.area, e => { if ((e.bellT || 0) > G.t) return; e.bellT = G.t + .45; hit(e, d, 'bell', e.x - G.x, e.y - G.y, 90); sfx.bell(); }); }
        if (w.evo && (w.cd -= dt) <= 0) { w.cd = 2.4 * G.haste; ring(G.x, G.y - 14, 170 * G.area, '#ffd54a', 10, .5); near(G.x, G.y, 170 * G.area, e => { hit(e, 48, 'bell', e.x - G.x, e.y - G.y, 230); }); sfx.gong(); }
        continue;
      }
      if ((w.cd -= dt) <= 0) w.cd = FIRE[w.id](w, D, i) === false ? .1 : (w.evo && w.id === 'ball' ? 1.15 : D.cd) * G.haste;
    }
  }

  // ---------- 出怪 ----------
  function spawn(k, x, y, o) {
    if (x === undefined) { const a = rand(TAU), R = hyp(VW, VH) / 2 + 46; x = G.x + Math.cos(a) * R; y = G.y + Math.sin(a) * R; }
    const f = FOES[k], hp = f.hp * (f.boss ? (1 + COLD[0] * G.cold) * (G.endless ? 1 + (G.t - 420) / 150 : 1) : hpMul(G.t));
    const e = { k, x, y, r: f.r, hp, max: hp, kx: 0, ky: 0, ph: rand(TAU), v: f.v * rand(.9, 1.1), dir: 1, cd: rand(1.5, 3.5), st: 0, ...o }; G.en.push(e); return e;
  }
  const mix = () => { let m = WAVES[0][1]; for (const [t, w] of WAVES) if (G.t >= t) m = w; let s = 0; for (const k in m) s += m[k]; let r = rand(s); for (const k in m) if ((r -= m[k]) <= 0) return k; return 'snow'; };
  function director(dt) {
    const m = G.t / 60, busy = G.boss ? .35 : 1, cap = Math.min(240, 22 + G.t * .5) * busy;
    G.spawnT -= dt * (1.35 + m * 1.35) * busy * (1 + COLD[2] * G.cold); while (G.spawnT <= 0) { G.spawnT += 1; if (G.en.length < cap) spawn(mix()); }
    if (G.en.length < 6 + m * 4 && !G.boss) spawn(mix()); // 清得太快就马上补上
    if (G.t >= (ELITE[G.iE] ?? 420 + (G.iE - ELITE.length + 1) * 40)) { G.iE++; if (!G.boss || G.endless) { spawn('yeti'); say('雪怪来了！打倒它有宝箱'); sfx.warn(); } }
    if (G.t >= (SWARM[G.iS] ?? 420 + (G.iS - SWARM.length + 1) * 33)) {
      G.iS++; if (!G.boss) {
        if (G.iS % 2) { const n = 9 + Math.round(m * 5), R = Math.min(VW, VH) * .62 + 60; for (let i = 0; i < n; i++) { const a = i / n * TAU; spawn(m > 4 ? 'cookie' : 'snow', G.x + Math.cos(a) * R, G.y + Math.sin(a) * R); } say('被包围了！滚雪球冲出去'); }
        else { const a = rand(TAU), n = 10 + Math.round(m * 5); for (let i = 0; i < n; i++) spawn('bat', G.x + Math.cos(a) * (hyp(VW, VH) / 2 + 60 + i * 9) + rand(-70, 70), G.y + Math.sin(a) * (hyp(VW, VH) / 2 + 60 + i * 9) + rand(-70, 70)); say('一大群冰蝙蝠！'); }
        sfx.warn();
      }
    }
    const nb = BOSS[G.iB] || G.endless && [420 + (G.iB - 2) * 110, pick(['boss1', 'boss2', 'boss3'])];
    if (nb && G.t >= nb[0] && !G.boss) { G.iB++; const a = rand(TAU), R = Math.min(hyp(VW, VH) / 2 + 40, 520); G.boss = spawn(nb[1], G.x + Math.cos(a) * R, G.y + Math.sin(a) * R, { st: 'walk', cd: 2.4 }); say(`${FOES[nb[1]].boss}来了！`, 3); sfx.boss(); snd.rate(1.14); }
    if ((G.boxT -= dt) <= 0) { G.boxT = rand(13, 19); const a = rand(TAU), R = rand(.3, .46) * Math.min(VW, VH) + 60; if (G.things.filter(o => o.k === 'box').length < 4) G.things.push({ k: 'box', x: G.x + Math.cos(a) * R, y: G.y + Math.sin(a) * R, fall: 1 }); }
  }
  function bossDown(e) {
    G.boss = null; G.bosses++; quake(1); freeze = still ? 0 : .25; snd.rate(1); G.foe = []; G.zones = []; for (let i = 0; i < 4; i++) ring(e.x, e.y - 30, 90 + i * 70, pick(['#ffd54a', '#fff', '#ff8ab0']), 9, .5 + i * .15); sfx.boom();
    if (e.k === 'boss1') { rec.boss1++; saveRec(); }
    if (e.k === 'boss3' && !G.won) { G.won = true; for (const o of G.en) if (!o.dead) { o.dead = true; puff(o.x, o.y - 10, 5, 120); } G.winT = 1.5; return; }
    drop(e.x, e.y, FOES[e.k].xp); G.things.push({ k: 'chest', x: e.x, y: e.y + 10, n: 3 }); say(`打败了${FOES[e.k].boss}！`, 2.6);
  }

  // ---------- 首领和敌人的动作 ----------
  const bullet = (x, y, a, sp, d, r = 8) => { if (G.foe.length < 200) G.foe.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r, d: d * dmgMul(G.t), life: 6 }); };
  const zone = (x, y, r, T, d, o) => G.zones.push({ x, y, r, t: 0, T, d: d * dmgMul(G.t), ...o }); // 地上的红圈，时间到了才会伤人
  function brain(e, dt, dx, dy, d) { // 返回这一刻想走的速度倍率
    const rage = e.hp < e.max * .5; e.cd -= dt;
    if (e.k === 'elf') { if (e.cd <= 0 && d < 330 && onView(e)) { e.cd = rand(2.6, 3.8); bullet(e.x + e.dir * 14, e.y - 24, Math.atan2(dy, dx), 165, 9, 7); } return d < 170 ? -.7 : d < 230 ? 0 : 1; }
    if (e.k === 'nut') {
      if (e.st === 1) { if (e.cd <= 0) { e.st = 2; e.cd = .75; } return 0; }
      if (e.st === 2) { e.x += e.ax * 340 * dt; e.y += e.ay * 340 * dt; if (e.cd <= 0) { e.st = 0; e.cd = rand(2.5, 4); } return 0; }
      if (e.cd <= 0 && d < 230) { e.st = 1; e.cd = .65; e.ax = dx / d; e.ay = dy / d; } return 1;
    }
    if (e.k === 'boss1') { // 跳起来砸人、扔一把雪球
      if (e.st === 'jump') { const k = clamp(1 - e.cd / .95, 0, 1); e.x = lerp(e.ox, e.tx, k); e.y = lerp(e.oy, e.ty, k); e.z = Math.sin(k * Math.PI) * 190; if (e.cd <= 0) { e.z = 0; e.st = 'walk'; e.cd = rage ? 1.7 : 2.5; quake(.8); ring(e.x, e.y, 120, '#fff', 12, .5); puff(e.x, e.y, 26, 300); for (let i = 0; i < 14; i++) bullet(e.x, e.y - 10, i * TAU / 14, 130, 10); } return 0; }
      if (e.st === 'throw') { if (e.cd <= 0) { const a = Math.atan2(G.y - e.y, G.x - e.x); for (let i = -2; i <= 2; i++) bullet(e.x, e.y - 60, a + i * .2, 205, 11, 10); sfx.throw(); if (--e.n > 0) e.cd = .42; else { e.st = 'walk'; e.cd = rage ? 1.4 : 2.2; } } return .3; }
      if (e.cd <= 0) { if (e.odd = !e.odd) { e.st = 'jump'; e.cd = .95; e.ox = e.x; e.oy = e.y; const q = Math.min(1, 380 / d); e.tx = e.x + dx * q; e.ty = e.y + dy * q; zone(e.tx, e.ty, 112, .95, 24); sfx.warn(); } else { e.st = 'throw'; e.cd = .5; e.n = rage ? 4 : 3; } }
      return 1;
    }
    if (e.k === 'boss2') { // 旋转弹幕、砸彩球、叫姜饼人
      if (e.st === 'spin') { e.gun = (e.gun || 0) - dt; if (e.gun <= 0) { e.gun = rage ? .12 : .16; e.a = (e.a || 0) + .37; for (let i = 0; i < 3; i++) bullet(e.x, e.y - 50, e.a + i * TAU / 3, 125, 11); } if (e.cd <= 0) { e.st = 'walk'; e.cd = 2; } return .15; }
      if (e.cd <= 0) { e.n = ((e.n || 0) + 1) % 3; if (e.n === 1) { e.st = 'spin'; e.cd = 3.4; } else if (e.n === 2) { const c = rage ? 9 : 6; for (let i = 0; i < c; i++) zone(G.x + (i ? rand(-190, 190) : 0), G.y + (i ? rand(-160, 160) : 0), 58, 1.05 + i * .13, 24, { orb: pick(['#ff4b5a', '#4cc9f0', '#ffd54a', '#c77dff']) }); sfx.warn(); e.cd = 2.8; } else { for (let i = 0; i < 6; i++) spawn('cookie', e.x + rand(-60, 60), e.y + rand(-40, 40), { born: .5 }); e.cd = 2; } }
      return 1;
    }
    if (e.k === 'boss3') { // 连着冲撞、冰刺、吼一声
      if (e.st === 'aim') { if (e.cd <= 0) { e.st = 'dash'; e.cd = .62; } return 0; }
      if (e.st === 'dash') { e.x += e.ax * 620 * dt; e.y += e.ay * 620 * dt; if (!still) puff(e.x, e.y, 1, 90); if (e.cd <= 0) { quake(.4); if (--e.n > 0) charge(e, dx, dy, d); else { e.st = 'walk'; e.cd = rage ? 1.1 : 1.7; } } return 0; }
      if (e.cd <= 0) {
        e.q = ((e.q || 0) + 1) % 3;
        if (e.q === 1) { e.n = rage ? 4 : 3; charge(e, dx, dy, d); }
        else if (e.q === 2) { const a = Math.atan2(dy, dx), rows = rage ? [-.55, -.2, .2, .55] : [-.4, 0, .4]; for (const b of rows) for (let i = 1; i <= 7; i++) zone(e.x + Math.cos(a + b) * i * 66, e.y + Math.sin(a + b) * i * 66, 34, .75 + i * .08, 26, { spike: 1 }); sfx.warn(); e.cd = 2.3; }
        else { ring(e.x, e.y - 40, 260, '#c9bdf5', 14, .7); sfx.boss(); quake(.6); for (let i = 0; i < 22; i++) bullet(e.x, e.y - 40, i * TAU / 22, i % 2 ? 120 : 165, 12); for (let i = 0; i < 8; i++) spawn('bat', e.x + rand(-90, 90), e.y + rand(-90, 90), { born: .4 }); e.cd = 2; }
      }
      return 1;
    }
    return 1;
  }
  function charge(e, dx, dy, d) { e.st = 'aim'; e.cd = .55; e.ax = dx / d; e.ay = dy / d; e.dir = dx < 0 ? -1 : 1; G.zones.push({ line: 1, x: e.x, y: e.y, a: Math.atan2(dy, dx), len: 385, w: 84, t: 0, T: .55 }); sfx.warn(); }
  function hurt(d) {
    if (G.inv > 0 || G.roll > 0 || G.demo || G.won && !G.endless) return;
    const n = Math.max(1, Math.round(d - G.armor)); G.hp -= n; G.inv = .55; hurtT = .35; quake(.35); pop(G.x, G.y - 62, '-' + n, '#ff6a78', 18); sfx.hurt(); if (navigator.vibrate && !still) try { navigator.vibrate(30); } catch (e) {}
    if (G.hp > 0) return;
    if (G.life > 0) { G.life--; G.hp = G.max * .5; G.inv = 2.5; say('🍪 备用姜饼：站起来！'); ring(G.x, G.y, 240, '#ffd54a', 14, .6); near(G.x, G.y, 240, e => { hit(e, 60, 'roll', e.x - G.x, e.y - G.y, 420); }); sfx.evo(); return; }
    G.hp = 0; state = 'dying'; G.dieT = 1.1; puff(G.x, G.y - 16, 30, 200); sfx.over(); snd.rate(1);
  }

  // ---------- 每一步 ----------
  const keys = {}; let stick = null, mouse = null;
  function input() {
    let x = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0), y = (keys.arrowdown || keys.s ? 1 : 0) - (keys.arrowup || keys.w ? 1 : 0);
    if (!x && !y && stick) { x = stick.dx / 46; y = stick.dy / 46; if (hyp(x, y) < .16) x = y = 0; }
    if (!x && !y && mouse) { x = (mouse.x - W / 2) / 60; y = (mouse.y - H / 2 + 18 * Z) / 60; if (hyp(x, y) < .25) x = y = 0; }
    const n = hyp(x, y); return n > 1 ? [x / n, y / n] : [x, y];
  }
  function roll() { // 滚成大雪球冲出去，期间不会受伤
    if (state !== 'play' || G.roll > 0 || G.rollCd > 0) return;
    const [x, y] = input(), n = hyp(x, y); if (n) { G.ax = x / n; G.ay = y / n; } G.roll = .62; G.rollCd = G.rollMax; G.rollHit = new Set(); sfx.roll();
  }
  function move(dt) {
    let [x, y] = G.demo ? demoMove() : input(); const n = hyp(x, y); if (n > .05) { G.ax = x / n; G.ay = y / n; if (Math.abs(x) > .1) G.face = x < 0 ? -1 : 1; }
    G.rollCd = Math.max(0, G.rollCd - dt); G.inv = Math.max(0, G.inv - dt); G.up = Math.max(0, G.up - dt);
    if (G.roll > 0) { G.roll -= dt; x = G.ax * 3.1; y = G.ay * 3.1; if (Math.random() < .7) puff(G.x, G.y, 2, 90); near(G.x, G.y - 10, 30 * G.area, e => { if (G.rollHit.has(e)) return; G.rollHit.add(e); hit(e, 34 + G.lv * 3, 'roll', e.x - G.x + G.ax * 20, e.y - G.y + G.ay * 20, 380); }); if (G.roll <= 0) { G.inv = Math.max(G.inv, .3); puff(G.x, G.y - 10, 14, 170); } }
    G.x += x * G.speed * dt; G.y += y * G.speed * dt; const sp = hyp(x, y);
    if (sp > .05) { G.walk += dt * 10 * Math.max(.6, Math.min(sp, 1.2)); const last = G.steps[G.steps.length - 1]; if (!last || hyp(last.x - G.x, last.y - G.y) > 17) { G.n = (G.n || 0) + 1; const s = G.n % 2 ? 5 : -5; G.steps.push({ x: G.x, y: G.y, ox: -G.ay * s, oy: G.ax * s * .6, t: G.t, r: G.roll > 0 ? 15 : 0 }); if (G.steps.length > 60) G.steps.shift(); } } else G.walk = 0;
    if (G.regen && G.hp > 0) G.hp = Math.min(G.max, G.hp + G.regen * dt);
  }
  const demoMove = () => { const a = G.t * .35; return [Math.cos(a) * .6, Math.sin(a) * .6]; };
  function update(dt) {
    G.t += dt; move(dt); if (!(G.won && !G.endless)) director(dt); regrid(); arms(dt);
    const far = hyp(VW, VH) / 2 + 190;
    for (const e of G.en) {
      if (e.dead) continue; const f = FOES[e.k]; if (e.born > 0) { e.born -= dt; continue; } e.flash = Math.max(0, (e.flash || 0) - dt);
      let dx = G.x - e.x, dy = G.y - e.y, d = hyp(dx, dy) || 1;
      if (d > far && !f.boss) { const a = Math.atan2(G.ay, G.ax) + rand(-1.3, 1.3), R = hyp(VW, VH) / 2 + 50; e.x = G.x + Math.cos(a) * R; e.y = G.y + Math.sin(a) * R; continue; } // 被甩太远，绕到前面来
      if (e.slowT > 0) e.slowT -= dt; if (e.ice > 0) { e.ice -= dt; continue; }
      const go = brain(e, dt, dx, dy, d) * e.v * (e.slowT > 0 ? 1 - (f.boss ? e.slow * .4 : e.slow) : 1); if (Math.abs(dx) > 4 && !['aim', 'dash', 'jump'].includes(e.st)) e.dir = dx < 0 ? -1 : 1;
      e.x += (dx / d * go + e.kx) * dt; e.y += (dy / d * go + e.ky) * dt; const q = Math.exp(-7 * dt); e.kx *= q; e.ky *= q; e.ph += dt * (go ? 1 : .4) * (f.v / 60);
      if (!f.boss) { const a = grid.get(key(Math.floor(e.x / CELL), Math.floor(e.y / CELL))); if (a) for (let i = 0, m = 0; i < a.length && m < 7; i++) { const o = a[i]; if (o === e || o.dead) continue; const ox = e.x - o.x, oy = e.y - o.y, r = (e.r + o.r) * .82, l = hyp(ox, oy) || .1; if (l < r) { m++; const p = (r - l) / l * .28; e.x += ox * p; e.y += oy * p; } } } // 互相挤开，不叠在一起
      if (d < e.r * .85 + 11 && !(e.z > 30)) hurt(f.d * dmgMul(G.t) * (e.st === 2 || e.st === 'dash' ? 1.3 : 1));
    }
    shots(dt); ground(dt);
    G.en = G.en.filter(e => !e.dead);
    if (G.winT > 0 && (G.winT -= dt) <= 0) win();
    if (state === 'play' && G.due > 0 && !G.winT) levelUp();
  }
  function shots(dt) {
    const add = [];
    for (const s of G.shots) {
      s.life -= dt;
      if (s.k === 'rocket') { s.fly += dt / s.T; const k = Math.min(1, s.fly); s.x = lerp(s.sx, s.tx, k); s.y = lerp(s.sy, s.ty, k) - Math.sin(k * Math.PI) * 110; if (k < 1) { s.rot = Math.atan2(s.ty - s.sy - Math.cos(k * Math.PI) * 340, s.tx - s.sx); if (Math.random() < .5) parts.push({ x: s.x, y: s.y, vx: 0, vy: 0, z: 0, vz: 0, life: .7, k: 2.4, r: 2.2, c: s.c }); } else { s.life = 0; boom(s.tx, s.ty, s.rad, s.dmg, 'fire', s.c); spark(s.tx, s.ty, s.c); if (s.evo) for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + rand(1); add.push({ ...s, sx: s.tx, sy: s.ty, tx: s.tx + Math.cos(a) * 92, ty: s.ty + Math.sin(a) * 78, fly: 0, T: .32, dmg: s.dmg * .5, rad: s.rad * .62, evo: false, life: 9 }); } } continue; }
      if (s.back !== undefined && (s.back -= dt) <= 0) { if (!s.ret) { s.ret = 1; s.seen.clear(); } const a = Math.atan2(G.y - 18 - s.y, G.x - s.x); s.vx = lerp(s.vx, Math.cos(a) * 520, Math.min(1, dt * 7)); s.vy = lerp(s.vy, Math.sin(a) * 520, Math.min(1, dt * 7)); if (hyp(G.x - s.x, G.y - 18 - s.y) < 22) { s.life = 0; continue; } }
      s.x += s.vx * dt; s.y += s.vy * dt; if (s.spin) s.rot += s.spin * dt; if (s.big) { s.rot += dt * 5 * Math.sign(s.vx || 1); if (Math.random() < .3) puff(s.x, s.y + 16, 1, 50); }
      near(s.x, s.y + 12, s.r, e => { if (s.seen.has(e) || e.z > 60) return; s.seen.add(e); hit(e, s.dmg, s.src, s.vx, s.vy, s.kb); if (s.boom) boom(s.x, s.y + 10, s.boom, 42, s.src, '#ff9a3c'); else if (s.k === 'ball') puff(s.x, s.y, 4, 100, '#fff', 2.6); if (--s.pierce <= 0) { s.life = 0; return true; } });
      for (const o of G.things) if (o.k === 'box' && !o.gone && hyp(o.x - s.x, o.y - 12 - s.y) < 20 + s.r) { open(o); if (s.pierce < 99) s.life = 0; }
    }
    G.shots = G.shots.filter(s => s.life > 0).concat(add);
    for (const b of G.foe) { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; if (hyp(b.x - G.x, b.y - (G.y - 16)) < b.r + 10) { if (G.roll > 0) puff(b.x, b.y, 5, 100, '#ff9ac8', 2.5); else hurt(b.d); b.life = 0; } else if (!onView(b, 120)) b.life = 0; }
    G.foe = G.foe.filter(b => b.life > 0);
  }
  const spark = (x, y, c) => { for (let i = 0; i < (still ? 8 : 18); i++) { const a = i * TAU / 18; parts.push({ x, y, vx: Math.cos(a) * 170, vy: Math.sin(a) * 140, z: 10, vz: 30, life: 1, k: 1.7, r: 2.8, c: i % 3 ? c : '#fff' }); } };
  function open(o) { // 打开雪地上的礼盒
    o.gone = true; puff(o.x, o.y - 12, 14, 160, ['#3db876', '#fff', '#ffd54a']); const r = Math.random(), k = G.hp < G.max * .5 ? (r < .7 ? 'cocoa' : r < .85 ? 'magnet' : 'storm') : r < .34 ? 'cocoa' : r < .68 ? 'magnet' : 'storm'; G.things.push({ k, x: o.x, y: o.y }); sfx.pick();
  }
  function ground(dt) { // 地上的东西：礼物炸弹、红圈、糖球、道具
    for (const m of G.mines) { m.t += dt; m.z = Math.max(0, m.z - dt * 120); m.life -= dt; if (m.t < .3) continue; let on = m.life <= 0; if (!on) near(m.x, m.y, 14, () => on = true); if (on) { m.life = -1; boom(m.x, m.y, m.rad, m.dmg, 'gift', '#ff8a5a'); } }
    G.mines = G.mines.filter(m => m.life > 0);
    for (const z of G.zones) { z.t += dt; if (z.t < z.T || z.line) continue; if (hyp((G.x - z.x), (G.y - z.y) * 1.25) < z.r + 6) hurt(z.d); if (z.spike) z.ice = .5; else { ring(z.x, z.y, z.r, z.orb || '#fff', 7, .35); puff(z.x, z.y, 10, 170, z.orb ? [z.orb, '#fff'] : '#fff'); } if (z.spike) G.steps.push({ x: z.x, y: z.y, spike: 1, t: G.t }); }
    G.zones = G.zones.filter(z => z.t < z.T);
    if ((G.chainT -= dt) <= 0) G.chain = 0;
    for (const g of G.gems) {
      const dx = G.x - g.x, dy = G.y - 10 - g.y, d = hyp(dx, dy); if (g.s || d < G.pull) { g.s = Math.min(720, g.s + dt * 900 + 4); g.x += dx / d * Math.min(d, g.s * dt); g.y += dy / d * Math.min(d, g.s * dt); }
      if (d < 16) { g.v2 = 1; gain(g.v); G.chain++; G.chainT = .5; sfx.gem(G.chain); }
    }
    G.gems = G.gems.filter(g => !g.v2);
    for (const o of G.things) {
      if (o.gone) continue; if (o.fall > 0) { o.fall = Math.max(0, o.fall - dt * 2.2); if (!o.fall) puff(o.x, o.y, 8, 110); continue; }
      const d = hyp(o.x - G.x, o.y - G.y); if (o.k === 'box') { if (d < 26) open(o); continue; } if (d > 26) { if (d < G.pull * .8 && o.k !== 'chest') { o.x += (G.x - o.x) * dt * 5; o.y += (G.y - o.y) * dt * 5; } continue; } o.gone = true;
      if (o.k === 'cocoa') { const h = Math.round(Math.min(G.max - G.hp, 30)); G.hp += h; pop(G.x, G.y - 60, h ? `+${h}` : '满了', '#8ae6a2', 20); sfx.heal(); }
      else if (o.k === 'magnet') { for (const g of G.gems) g.s = 300; pop(G.x, G.y - 60, '全部吸过来！', '#ffd54a', 18); sfx.heal(); }
      else if (o.k === 'storm') { say('❄️ 暴雪来袭！'); ring(G.x, G.y, hyp(VW, VH) / 2, '#bdeaff', 18, .7); quake(.6); sfx.boom(); for (const e of G.en) if (!e.dead && onView(e, 30)) { if (!FOES[e.k].boss) e.ice = 2; hit(e, 60 + G.t * .35, 'storm'); } }
      else if (o.k === 'chest') { chest(o.n); break; }
    }
    G.things = G.things.filter(o => !o.gone && hyp(o.x - G.x, o.y - G.y) < 1500);
  }
  function gain(v) { G.xp += v * G.gain; while (G.xp >= xpNeed(G.lv)) { G.xp -= xpNeed(G.lv); G.lv++; G.due++; } }

  // ---------- 升级、宝箱 ----------
  const canEvo = w => !w.evo && w.lv >= MAXLV && lvOf(WEAPONS[w.id].need) > 0;
  function pool() {
    const out = [], gears = Object.keys(G.gear);
    for (const w of G.wp) if (canEvo(w)) out.push({ t: 'evo', id: w.id, p: 40 }); else if (!w.evo && w.lv < MAXLV) out.push({ t: 'wp', id: w.id, p: 1.5 });
    if (G.wp.length < SLOTS) for (const id in WEAPONS) if (!weapon(id)) out.push({ t: 'wp', id, p: G.lv < 6 ? 1.7 : 1 });
    for (const id in GEAR) { const v = lvOf(id); if (v ? v < MAXLV : gears.length < SLOTS) out.push({ t: 'gear', id, p: (v ? 1.2 : .8) * (G.wp.some(w => WEAPONS[w.id].need === id && !w.evo) && !v ? 1.8 : 1) }); }
    return out;
  }
  function deal(n) {
    const p = pool(), out = []; while (out.length < n && p.length) { let r = rand(p.reduce((a, b) => a + b.p, 0)), i = 0; while ((r -= p[i].p) > 0 && i < p.length - 1) i++; out.push(p.splice(i, 1)[0]); }
    while (out.length < Math.min(n, 2)) out.push(out.some(o => o.t === 'heal') ? { t: 'gem' } : { t: 'heal' }); return out;
  }
  function apply(c) {
    if (c.t === 'wp') { const w = weapon(c.id); if (w) w.lv++; else addWeapon(c.id); } else if (c.t === 'evo') { weapon(c.id).evo = true; say(`✨ ${WEAPONS[c.id].evo}！`, 2.6); }
    else if (c.t === 'gear') G.gear[c.id] = lvOf(c.id) + 1; else if (c.t === 'heal') G.hp = Math.min(G.max, G.hp + 40); else if (c.t === 'gem') G.inv = 5;
    stats(); syncSlots();
  }
  const icons = {}, icon = id => `<img src="${icons[id] || (icons[id] = Art.icon(ICON[id]))}" alt="">`;
  function face(c) { // 一张牌上写什么：[图标, 名字, 小标签, 说明]
    if (c.t === 'heal') return ['<i>❤️</i>', '喝口热汤', '', '马上回 40 点体力']; if (c.t === 'gem') return ['<i>🛡️</i>', '厚雪外套', '', '5 秒内不会受伤'];
    if (c.t === 'gear') { const g = GEAR[c.id], v = lvOf(c.id), w = G.wp.find(o => WEAPONS[o.id].need === c.id && !o.evo); return [`<i>${g.e}</i>`, g.n, v ? `${v} → ${v + 1} 级` : '新装备', g.d + (w ? `<em>${WEAPONS[w.id].n}满级后靠它变成「${WEAPONS[w.id].evo}」</em>` : '')]; }
    const d = WEAPONS[c.id], w = weapon(c.id); if (c.t === 'evo') return [icon(c.id), d.evo, '终极形态', d.evoD];
    return [icon(c.id), d.n, w ? `${w.lv} → ${w.lv + 1} 级` : '新武器', (w ? d.up[w.lv] : d.d) + (w ? '' : `<em>满级后配上 ${GEAR[d.need].e} ${GEAR[d.need].n}有终极形态</em>`)];
  }
  const card = (c, i) => { const [ic, n, tag, d] = face(c); return `<button class="pick ${c.t}${i < 0 ? ' got' : ''}" ${i < 0 ? 'disabled' : `data-pick="${i}"`}><span class="p-i">${ic}</span><span class="p-t"><b>${n}</b>${tag ? `<small>${tag}</small>` : ''}<span>${d}</span></span></button>`; };
  const show = Kit.shower(panel); let cards = [], openAt = 0;
  function levelUp(again) {
    if (!pool().length) { G.hp = Math.min(G.max, G.hp + 12 * G.due); G.due = 0; pop(G.x, G.y - 60, '升级回血', '#8ae6a2', 17); sfx.gem(12); return; } // 全都满级了，不再弹窗打断
    state = 'level'; if (!again) { G.due--; sfx.level(); cards = deal(3 + (Math.random() < lvOf('clover') * .08 ? 1 : 0)); }
    openAt = performance.now(); mouse = null;
    show(`<h2>升到 ${G.lv - G.due} 级！</h2><p class="sub">选一个带走</p><div class="picks">${cards.map(card).join('')}</div><div class="btns">${G.dice ? `<button class="tg on" data-act="dice">🎲 换一批（还有 ${G.dice} 次）</button>` : ''}</div>${build()}`); panel.classList.add('soft');
  }
  function choose(i) { if (state !== 'level' || performance.now() - openAt < 260 || !cards[i]) return; apply(cards[i]); cards[i].t === 'evo' ? sfx.evo() : sfx.pick(); if (G.due > 0) levelUp(); else play(); }
  function chest(n) { // 宝箱直接给升级；能进化的先进化
    const got = []; for (let i = 0; i < n; i++) { const p = pool(), own = p.filter(c => c.t === 'evo'); const c = own[0] || pick(p.filter(c => c.t === 'wp' ? weapon(c.id) : lvOf(c.id))) || p[0] || { t: 'heal' }; got.push(card(c, -1)); apply(c); }
    state = 'chest'; sfx.chest(); mouse = null; openAt = performance.now(); show(`<h2>🎁 打开宝箱</h2><div class="picks">${got.join('')}</div><div class="btns"><button class="btn" data-act="take">收下</button></div>`); panel.classList.add('soft');
  }
  const build = () => `<div class="build">${G.wp.map(w => `<span class="${w.evo ? 'evo' : ''}">${icon(w.id)}<small>${w.evo ? '终极' : w.lv}</small></span>`).join('')}${Object.keys(G.gear).map(id => `<span><i>${GEAR[id].e}</i><small>${G.gear[id]}</small></span>`).join('')}</div>`;

  // ---------- 面板 ----------
  const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  function play() { state = 'play'; stick = mouse = null; panel.classList.add('hidden'); panel.classList.remove('soft'); if (document.activeElement) document.activeElement.blur(); for (const id of ['xp', 'top', 'roll']) $(id).classList.remove('hidden'); }
  const hideHud = () => { for (const id of ['xp', 'top', 'roll', 'bossBox']) $(id).classList.add('hidden'); hud.b = false; };
  function newGame() { fresh(unlocked(rec.hero) ? rec.hero : 'santa'); snd.rate(1); play(); syncSlots(); say(G.cold ? `寒冷 ${G.cold} 级，出发！` : '打倒捣蛋鬼，捡糖球升级！', 2.6); if (Coins.use('kit')) { G.due = 3; G.lv += 3; } }
  function pause() {
    if (state !== 'play') return; state = 'pause';
    show(`<h2>⏸ 暂停</h2>${build()}${snd.toggleHtml()}<div class="btns"><button class="btn" data-act="resume" data-primary>继续</button><button class="btn alt" data-act="quit">结束这一局</button></div><p class="hint">结束这一局会照常结算圣诞币</p>`);
  }
  function showMenu() {
    state = 'menu'; hideHud(); snd.rate(1); panel.classList.remove('soft'); if (!G || !G.demo) fresh(unlocked(rec.hero) ? rec.hero : 'santa', true);
    show(`<h1>雪球大作战</h1><p>捣蛋鬼把圣诞小镇围住了！雪球会自己扔出去，你只管走位、捡糖球、挑升级。撑过 7 分钟，打败雪怪王。</p>
      <div class="heroes">${Object.keys(HEROES).map(id => { const h = HEROES[id], ok = unlocked(id); return `<button class="hero${rec.hero === id && ok ? ' on' : ''}${ok ? '' : ' lock'}" data-hero="${id}" aria-pressed="${rec.hero === id}"><img src="${icons[id] || (icons[id] = Art.icon(id, 72))}" alt=""><b>${ok ? '' : '🔒 '}${h.n}</b></button>`; }).join('')}</div><p class="sub" id="heroD">${HEROES[G.hero].d}</p>
      ${rec.top ? `<div class="cold"><button data-act="cold-" aria-label="降低寒冷等级"${rec.cold ? '' : ' disabled'}>−</button><span>❄️ 寒冷 <b>${rec.cold}</b> 级<small>${rec.cold ? '敌人更硬更多，圣诞币 +' + rec.cold * 10 + '%' : '普通难度'}</small></span><button data-act="cold+" aria-label="提高寒冷等级"${rec.cold < rec.top ? '' : ' disabled'}>+</button></div>` : ''}
      <div class="btns"><button class="btn" data-act="new" data-primary>出发</button><button class="btn gold" data-act="perm">永久强化</button>${HOME}</div>${Coins.bag('snow')}
      <ul class="rules"><li>👆 按住屏幕拖动走路，武器全自动</li><li>❄️ 右下角的按钮：滚成大雪球撞飞敌人，途中不会受伤</li><li>🍬 捡糖球升级，三张牌选一张；最多带 4 种武器、4 件装备</li><li>✨ 武器满级，再配上对应的装备，就能变成终极形态</li><li>🎁 雪地上的绿礼盒里有热可可、磁铁和暴雪</li></ul>
      ${snd.toggleHtml()}<p class="hint">电脑：WASD 或方向键走路，也可以按住鼠标；空格滚雪球，1 2 3 选牌，P 暂停${rec.best ? `<br>最久撑了 ${clock(rec.best)} · 通关 ${rec.wins} 次 · 一共打倒 ${rec.kills} 个` : ''}</p>`);
  }
  function showPerm(focus) {
    state = 'menu'; if (!G.demo) fresh(G.hero, true);
    show(`<h2>永久强化</h2><p class="sub">${Coins.icon}<b class="gold-n">${Coins.n}</b>　买了以后每一局都有效</p><div class="perms">${Object.keys(PERM).map(id => { const p = PERM[id], v = perm(id), c = p.cost[v]; return `<div class="perm"><i>${p.e}</i><div><b>${p.n}</b><span>${p.d}</span><span class="dots">${p.cost.map((_, i) => `<u${i < v ? ' class="on"' : ''}></u>`).join('')}</span></div>${c === undefined ? '<em>满级</em>' : `<button data-perm="${id}"${Coins.n < c ? ' disabled' : ''} aria-label="花 ${c} 圣诞币强化${p.n}">${Coins.icon}${c}</button>`}</div>`; }).join('')}</div><div class="btns"><button class="btn" data-act="menu" data-primary>返回</button></div><p class="hint">每局结束都有圣诞币，撑得越久越多</p>`);
    const b = focus && panel.querySelector(`[data-perm="${focus}"]`); if (b) b.focus({ preventScroll: true });
  }
  function settle() { // 圣诞币只算上次结算以后的部分：通关后继续无尽不会重复给
    const p = G.paid, r = { t: G.t - p.t, kills: G.kills - p.k, bosses: G.bosses - p.b, min: Math.floor(G.t / 60), win: G.won && !p.won, cold: G.cold };
    rec.kills += r.kills; rec.best = Math.max(rec.best, Math.floor(G.t)); G.paid = { t: G.t, k: G.kills, b: G.bosses, won: G.won }; const seen = Object.keys(HEROES).filter(id => HEROES[id].ok && !HEROES[id].ok(before)); saveRec();
    return { coins: Coins.finish('snow', r), news: seen.filter(unlocked) };
  }
  let before = { ...rec }; // 上次结算时的记录，用来看这一局新解锁了谁
  function report(title, line, btns) {
    const old = rec.best, { coins, news } = settle(); before = { ...rec }; hideHud(); panel.classList.remove('soft');
    const top = Object.entries(G.sum).filter(([k]) => WEAPONS[k]).sort((a, b) => b[1] - a[1]).slice(0, 4), max = top.length ? top[0][1] : 1;
    show(`<h2>${title}</h2><p class="big">${clock(G.t)}</p><p>${line}${G.t > old + 1 && old ? '🎉 新纪录！<br>' : ''}${G.lv} 级 · 打倒 ${G.kills} 个 · 首领 ${G.bosses} 个${G.cold ? ` · 寒冷 ${G.cold} 级` : ''}</p>${news.map(id => `<p class="news"><img src="${icons[id] || (icons[id] = Art.icon(id, 72))}" alt="">新角色「${HEROES[id].n}」可以选了</p>`).join('')}
      <div class="sums">${top.map(([k, v]) => `<div>${icon(k)}<span><u style="width:${v / max * 100}%"></u></span><small>${v > 9999 ? (v / 10000).toFixed(1) + ' 万' : Math.round(v)}</small></div>`).join('')}</div>${coins}${Coins.bag('snow')}<div class="btns">${btns}</div>`);
  }
  function win() {
    rec.wins++; const next = G.cold >= rec.top && rec.top < MAXCOLD; if (next) { rec.top++; rec.cold = rec.top; } state = 'over'; G.winT = 0; sfx.win(); banner = null;
    report('🎄 守住圣诞小镇啦！', `雪怪王被打跑了${next ? `，解锁寒冷 ${rec.top} 级` : ''}<br>`, `<button class="btn" data-act="endless" data-primary>继续无尽模式</button><button class="btn alt" data-act="menu">回到菜单</button>${HOME}`);
  }
  function gameOver(quit) { state = 'over'; report(quit ? '先撤了！' : '被埋进雪里啦！', G.won ? '' : `离雪怪王${G.t < 420 ? `还有 ${clock(420 - G.t)}` : '只差一点'}<br>`, `<button class="btn" data-act="new" data-primary>再来一局</button><button class="btn gold" data-act="perm">永久强化</button><button class="btn alt" data-act="menu">菜单</button>${HOME}`); }

  panel.addEventListener('click', e => {
    const b = e.target.closest('[data-act],[data-pick],[data-hero],[data-perm]'); if (!b) return; const a = b.dataset.act;
    if (b.dataset.pick) choose(+b.dataset.pick);
    else if (b.dataset.hero) { const id = b.dataset.hero, h = HEROES[id]; if (!unlocked(id)) { $('heroD').textContent = `${h.n}：${h.how}就能解锁${h.now ? `（${h.now(rec)}）` : ''}`; return; } rec.hero = id; saveRec(); G.demo = false; const y = panel.scrollTop; showMenu(); panel.scrollTop = y; panel.querySelector(`[data-hero="${id}"]`).focus({ preventScroll: true }); }
    else if (b.dataset.perm) { const id = b.dataset.perm, v = perm(id), c = PERM[id].cost[v]; if (c !== undefined && Coins.spend(c)) { rec.perm[id] = v + 1; saveRec(); sfx.pick(); } showPerm(id); }
    else if (a === 'new') newGame(); else if (a === 'resume') play(); else if (a === 'menu') showMenu(); else if (a === 'perm') showPerm(); else if (a === 'quit') gameOver(true);
    else if (a === 'take') { if (performance.now() - openAt > 260) { if (G.due > 0) levelUp(); else play(); } }
    else if (a === 'dice') { if (G.dice > 0) { G.dice--; cards = deal(cards.length); sfx.pick(); levelUp(true); } }
    else if (a === 'endless') { G.endless = true; G.boss = null; G.inv = 2; play(); say('无尽模式：看看能撑多久！', 3); }
    else if (a === 'cold+' || a === 'cold-') { rec.cold = clamp(rec.cold + (a === 'cold+' ? 1 : -1), 0, rec.top); saveRec(); const y = panel.scrollTop; showMenu(); panel.scrollTop = y; }
    else snd.click(a);
  });

  // ---------- 操作 ----------
  cv.addEventListener('pointerdown', e => { if (state !== 'play') return; e.preventDefault(); if (e.pointerType === 'mouse') { if (e.button === 0) mouse = { x: e.clientX, y: e.clientY }; else roll(); } else if (!stick) stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; try { cv.setPointerCapture(e.pointerId); } catch (q) {} });
  cv.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') { if (mouse) { mouse.x = e.clientX; mouse.y = e.clientY; } return; } if (!stick || stick.id !== e.pointerId) return;
    stick.dx = e.clientX - stick.x; stick.dy = e.clientY - stick.y; const d = hyp(stick.dx, stick.dy); if (d > 60) { const k = 1 - 60 / d; stick.x += stick.dx * k; stick.y += stick.dy * k; stick.dx -= stick.dx * k; stick.dy -= stick.dy * k; } // 手指拖太远，摇杆跟过去
  });
  const lift = e => { if (e.pointerType === 'mouse') mouse = null; else if (stick && stick.id === e.pointerId) stick = null; }; cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift); cv.addEventListener('contextmenu', e => e.preventDefault());
  $('roll').addEventListener('pointerdown', e => { e.preventDefault(); roll(); }); $('roll').addEventListener('click', e => { if (!e.detail) roll(); });
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(); if (k === 'm' && !e.repeat) { snd.toggleMusic(); return; }
    if ((k === 'p' || k === 'escape') && !e.repeat) { if (state === 'play') pause(); else if (state === 'pause') play(); return; }
    if (state === 'level' && k >= '1' && k <= '4') { choose(k - 1); return; } if (state !== 'play') return;
    keys[k] = true; if (k === ' ') { e.preventDefault(); if (!e.repeat) roll(); } if (k.startsWith('arrow')) e.preventDefault();
  });
  addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse = stick = null; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  const hudBtn = (id, f) => { $(id).onclick = e => { e.currentTarget.blur(); f(); }; }; hudBtn('pauseBtn', pause); hudBtn('musBtn', () => snd.toggleMusic()); hudBtn('mute', () => snd.toggleSfx());

  // ---------- 上方的数字 ----------
  const hud = {}, text = (id, v) => { if (hud[id] !== v) { hud[id] = v; $(id).textContent = v; } }, wide = (id, v) => { v = Math.round(v * 1000) / 10 + '%'; if (hud[id] !== v) { hud[id] = v; $(id).style.width = v; } };
  function syncSlots() { $('slots').innerHTML = build(); }
  function syncHud() {
    text('time', clock(G.t)); text('lv', `${G.lv - G.due} 级`); text('kills', `打倒 ${G.kills}`); wide('xpBar', G.due ? 1 : G.xp / xpNeed(G.lv));
    const b = G.boss && !G.boss.dead ? G.boss : null; if (hud.b !== !!b) { hud.b = !!b; $('bossBox').classList.toggle('hidden', !b); } if (b) { text('bossN', FOES[b.k].boss); wide('bossBar', clamp(b.hp / b.max, 0, 1)); }
    const r = $('roll'), ok = G.rollCd <= 0; if (hud.r !== ok) { hud.r = ok; r.classList.toggle('ready', ok); } const v = Math.round((1 - G.rollCd / G.rollMax) * 60) * 6; if (hud.v !== v) { hud.v = v; r.style.setProperty('--a', v + 'deg'); }
  }

  // ---------- 画面 ----------
  const put = (s, x, y, sx = 1, sy = 1, rot = 0, white = false) => { if (sx === 1 && sy === 1 && !rot) { ctx.drawImage(white ? s.hit : s.c, x + s.x, y + s.y, s.w, s.h); return; } ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); ctx.scale(sx, sy); ctx.drawImage(white ? s.hit : s.c, s.x, s.y, s.w, s.h); ctx.restore(); };
  const shade = (x, y, r, a = .2) => { ctx.fillStyle = `rgba(28,48,100,${a})`; ctx.beginPath(); ctx.ellipse(x, y, r, r * .38, 0, 0, TAU); ctx.fill(); };
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const DECO = [[.17, 'pine0', 26], [.27, 'pine1', 20], [.34, 'rock', 20], [.42, 'bush', 20], [.47, 'canes', 14], [.52, 'lamp', 9], [.56, 'lit', 26]]; // 每一格雪地放什么：小于这个数就放
  function sky() { let i = 0; while (i < SKY.length - 2 && G.t >= SKY[i + 1][0]) i++; const a = SKY[i], b = SKY[i + 1], k = clamp((G.t - a[0]) / (b[0] - a[0]), 0, 1), m = (p, q) => p.map((v, j) => Math.round(lerp(v, q[j], k))); return { snow: m(a[1], b[1]), edge: m(a[2], b[2]), a: lerp(a[3], b[3], k) }; }
  const flakes = Array.from({ length: still ? 24 : 70 }, () => ({ x: rand(1), y: rand(1), z: rand(.4, 1) }));
  function draw(t, dt) {
    const s = sky(), camX = G.x, camY = G.y - 14; let sx = 0, sy = 0; if (shake > 0) { sx = rand(-7, 7) * shake; sy = rand(-7, 7) * shake; }
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.fillStyle = `rgb(${s.snow})`; ctx.fillRect(0, 0, W, H);
    const ox = Math.round((W / 2 + sx - camX * Z) * DPR), oy = Math.round((H / 2 + sy - camY * Z) * DPR); // 对齐到整像素，画面更清楚也更快
    ctx.setTransform(1, 0, 0, 1, ox, oy); ctx.fillStyle = S.ground.pat; ctx.fillRect(-ox, -oy, cv.width, cv.height); ctx.setTransform(DPR * Z, 0, 0, DPR * Z, ox, oy);
    const L = camX - VW / 2 - 10, T = camY - VH / 2 - 10, R = L + VW + 20, B = T + VH + 20, inV = (x, y, m) => x > L - m && x < R + m && y > T - m && y < B + m * 1.6;
    for (const f of G.steps) { // 雪地上的脚印
      const a = 1 - (G.t - f.t) / 7; if (a <= 0) continue; if (f.spike) { const k = (G.t - f.t) / .6; if (k < 1) spike(f.x, f.y, 1 - k * k); continue; }
      ctx.fillStyle = `rgba(50,85,150,${.24 * a})`; ctx.beginPath(); ctx.ellipse(f.x + f.ox, f.y + f.oy, f.r || 4.2, f.r ? f.r * .5 : 2.8, 0, 0, TAU); ctx.fill();
    }
    const list = [], lamps = []; // 要按前后顺序画的东西
    const C = 150; for (let cx = Math.floor((L - 60) / C); cx <= (R + 60) / C; cx++) for (let cy = Math.floor((T - 20) / C); cy <= (B + 110) / C; cy++) { const h = hash(cx, cy), d = DECO.find(o => h < o[0]); if (!d || !cx && !cy) continue; const x = (cx + .15 + hash(cx + 9, cy) * .7) * C, y = (cy + .15 + hash(cx, cy + 9) * .7) * C; list.push({ y, deco: d, x }); if (d[1] === 'lamp' || d[1] === 'lit') lamps.push([x, y - (d[1] === 'lamp' ? 58 : 45), d[1] === 'lamp' ? 95 : 80]); }
    zones(t);
    const fr = weapon('frost'); if (fr) { const r = auraR(fr), q = ctx.createRadialGradient(G.x, G.y, r * .2, G.x, G.y, r); q.addColorStop(0, 'rgba(120,205,255,.05)'); q.addColorStop(.8, 'rgba(120,205,255,.22)'); q.addColorStop(1, 'rgba(190,235,255,.5)'); ctx.fillStyle = q; ctx.beginPath(); ctx.arc(G.x, G.y, r, 0, TAU); ctx.fill(); for (let i = 0; i < 8; i++) { const a = t * .9 + i * TAU / 8, d = r * (.55 + .4 * Math.sin(i * 2.3 + t)); put(S.frost, G.x + Math.cos(a) * d, G.y + Math.sin(a) * d, .6, .6, a); } }
    for (const g of G.gems) if (inV(g.x, g.y, 20)) { const s = S[g.v >= 8 ? 'g3' : g.v >= 2 ? 'g2' : 'g1']; shade(g.x, g.y + 5, 5, .16); put(s, g.x, g.y - 2 - Math.abs(Math.sin(t * 3 + g.x)) * 2.5); }
    for (const m of G.mines) { shade(m.x, m.y, 10); const k = 1 + Math.sin(t * 9 + m.x) * .05; put(S.gift, m.x, m.y - 9 - m.z, k, 2 - k); }
    for (const e of G.en) if (inV(e.x, e.y, 90)) list.push(e); for (const o of G.things) if (inV(o.x, o.y, 60)) list.push(o); list.push({ y: G.y, me: 1 });
    const bl = weapon('bell'); if (bl) { const n = bellN(bl), r = bellR(bl); for (let i = 0; i < n; i++) { const a = (bl.a || 0) + i * TAU / n; list.push({ y: G.y + Math.sin(a) * r * .86 + 4, x: G.x + Math.cos(a) * r, bell: a }); } }
    list.sort((a, b) => a.y - b.y); for (const o of list) if (o.me) me(t); else if (o.deco) deco(o); else if (o.bell !== undefined) { shade(o.x, o.y + 6, 8, .16); put(S.bell, o.x, o.y - 18, G.area, G.area, Math.sin(o.bell * 3) * .35); } else if (FOES[o.k]) foe(o, t); else thing(o, t);
    for (const s of G.shots) { if (!inV(s.x, s.y, 40)) continue; if (s.k === 'rocket') { put(S.rocket, s.x, s.y, 1, 1, s.rot + Math.PI / 2); continue; } shade(s.x, s.y + 20, s.big ? 20 : 6, .15); const k = s.k === 'big' ? s.r / 27 : s.k === 'ball' ? s.r / 7.5 : s.k === 'cane' ? s.r / 15 : s.r / 9; put(S[s.k], s.x, s.y, k, k, s.rot); }
    for (const b of G.foe) { shade(b.x, b.y + 14, b.r * .8, .16); put(S.foe, b.x, b.y, b.r / 8, b.r / 8); }
    fx(t, dt); night(s, lamps);
  }
  function deco({ x, y, deco: [, k, r] }) { const hide = k !== 'rock' && k !== 'bush' && Math.abs(x - G.x) < 34 && y > G.y && y - G.y < 78; shade(x, y, r, .17); if (hide) ctx.globalAlpha = .45; put(S[k], x, y); ctx.globalAlpha = 1; }
  function thing(o, t) {
    if (o.k === 'box') { const z = (o.fall || 0) * 260; shade(o.x, o.y, 18 - (o.fall || 0) * 8); put(S.box, o.x, o.y - z, 1, 1, Math.sin(t * 3 + o.x) * .04); return; }
    const y = o.y - 14 - Math.sin(t * 3.4) * 4; shade(o.x, o.y, 13); const q = ctx.createRadialGradient(o.x, y, 0, o.x, y, 38); q.addColorStop(0, 'rgba(255,226,120,.75)'); q.addColorStop(1, 'rgba(255,226,120,0)'); ctx.fillStyle = q; ctx.fillRect(o.x - 38, y - 38, 76, 76); put(S[o.k], o.x, y + (o.k === 'chest' ? 6 : 0));
  }
  function foe(e, t) {
    const f = FOES[e.k], w = e.ph * 7; let s = S[e.k], sx = e.dir, sy = 1, rot = 0, y = e.y, z = e.z || 0;
    if (e.k === 'bat') { s = S[Math.sin(t * 16 + e.ph) > 0 ? 'bat0' : 'bat1']; z = 9 + Math.sin(t * 5 + e.ph) * 4; }
    if (e.ice > 0) { /* 冻住了，一动不动 */ } else if (f.hop) { const h = Math.abs(Math.sin(w)); z += h * f.hop; sy = 1 + (h - .5) * .12; sx *= 1 - (h - .5) * .1; } else if (f.tilt) { rot = Math.sin(w) * f.tilt; z += Math.abs(Math.cos(w)) * 2; } else if (f.boss) { const h = Math.sin(w * .7); sy = 1 + h * .03; rot = Math.cos(w * .7) * .03; }
    if (e.k === 'nut' && e.st === 1) { sx *= 1.1; sy = .9; } if (e.k === 'nut' && e.st === 2) rot = e.ax * .3; if (e.st === 'aim') { sy = .9; sx *= 1.06; e.x += rand(-1, 1); } if (e.st === 'dash') rot = e.ax * .2;
    if (e.born > 0) { ctx.globalAlpha = clamp(1 - e.born * 2, .1, 1); } shade(e.x, y, e.r * (z > 40 ? .8 : 1.1), .22); put(s, e.x, y - z, sx, sy, rot, e.flash > 0); ctx.globalAlpha = 1;
    if (e.ice > 0 || e.slowT > 0) { ctx.globalAlpha = e.ice > 0 ? .62 : .24; ctx.fillStyle = '#9adfff'; ctx.beginPath(); ctx.ellipse(e.x, y - z - e.r, e.r * 1.25, e.r * 1.4, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
    if (f.elite && e.hp < e.max) { ctx.fillStyle = 'rgba(20,28,60,.6)'; ctx.fillRect(e.x - 26, y - 98, 52, 6); ctx.fillStyle = '#ff5a6a'; ctx.fillRect(e.x - 25, y - 97, 50 * clamp(e.hp / e.max, 0, 1), 4); }
  }
  function me(t) {
    if (state === 'dying' || state === 'over' && G.hp <= 0) { shade(G.x, G.y, 20); put(S.big, G.x, G.y - 8, 1, .62); put(S[G.hero][0][0], G.x, G.y - 4, G.face * .8, .8, -1.5 * G.face); return; }
    shade(G.x, G.y, G.roll > 0 ? 24 : 14, .26);
    if (G.roll > 0) { const k = Math.min(1, (.62 - G.roll) * 8) * G.area, a = (.62 - G.roll) * 15 * (G.ax < 0 ? -1 : 1); put(S[G.hero][0][1], G.x, G.y - 26 * k, .62 * G.face, .62, a); put(S.big, G.x, G.y - 24 * k, k * .98, k * .98, a); return; }
    const f = S[G.hero][Math.floor(G.walk) % 8], bob = G.walk ? Math.abs(Math.sin(G.walk * Math.PI / 4)) * 2.5 : Math.sin(t * 2.4) * .6; if (G.inv > 0 && Math.floor(t * 18) % 2) ctx.globalAlpha = .45;
    put(f[G.up > 0 ? 1 : 0], G.x, G.y - bob, G.face * .86, .86 + (G.walk ? 0 : Math.sin(t * 2.4) * .012), G.walk ? Math.sin(G.walk * Math.PI / 4) * .05 : 0); ctx.globalAlpha = 1;
    if (!G.demo) { const w = 38, x = G.x - w / 2, y = G.y + 8, k = clamp(G.hp / G.max, 0, 1); ctx.fillStyle = 'rgba(20,28,60,.72)'; rr(x - 1.5, y - 1.5, w + 3, 8, 4); ctx.fillStyle = k > .5 ? '#5fe08a' : k > .25 ? '#ffc14a' : '#ff5a5a'; if (k > 0) rr(x, y, Math.max(5, w * k), 5, 2.5); }
  }
  const rr = (x, y, w, h, r) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); ctx.fill(); };
  function spike(x, y, k) { for (const [dx, h, w] of [[-13, 30, 8], [11, 34, 9], [0, 52, 11]]) { ctx.fillStyle = '#4c9bd6'; ctx.beginPath(); ctx.moveTo(x + dx - w, y); ctx.lineTo(x + dx, y - h * k); ctx.lineTo(x + dx + w, y); ctx.fill(); ctx.fillStyle = '#d8f4ff'; ctx.beginPath(); ctx.moveTo(x + dx - w, y); ctx.lineTo(x + dx, y - h * k); ctx.lineTo(x + dx - 1, y); ctx.fill(); } }
  function zones() {
    for (const z of G.zones) {
      const k = clamp(z.t / z.T, 0, 1); if (z.line) { ctx.save(); ctx.translate(z.x, z.y); ctx.rotate(z.a); ctx.fillStyle = 'rgba(230,30,70,.18)'; ctx.fillRect(0, -z.w / 2, z.len, z.w); ctx.fillStyle = 'rgba(230,30,70,.3)'; ctx.fillRect(0, -z.w / 2, z.len * k, z.w); ctx.restore(); continue; }
      ctx.fillStyle = 'rgba(230,30,70,.17)'; ctx.strokeStyle = 'rgba(230,30,70,.75)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(z.x, z.y, z.r, z.r * .8, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(230,30,70,.3)'; ctx.beginPath(); ctx.ellipse(z.x, z.y, z.r * k, z.r * .8 * k, 0, 0, TAU); ctx.fill();
      if (z.orb && k > .45) { const y = z.y - (1 - k) * 700; ctx.fillStyle = z.orb; ctx.strokeStyle = '#1d2440'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(z.x, y - 14, 15, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc(z.x - 5, y - 19, 4, 0, TAU); ctx.fill(); }
    }
  }
  function fx(t, dt) {
    for (const r of rings) { r.t += dt; const k = clamp(r.t / r.T, 0, 1), e = 1 - (1 - k) ** 3; ctx.globalAlpha = 1 - k; ctx.strokeStyle = r.c; ctx.lineWidth = r.w * (1 - k) + 1; ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r * e, r.r * e * .86, 0, 0, TAU); ctx.stroke(); } rings = rings.filter(r => r.t < r.T);
    for (const b of bolts) { b.life -= dt * 4.5; ctx.globalAlpha = Math.max(0, b.life); const cs = b.evo ? ['#7df0c0', '#7fb4ff', '#d08aff'] : ['#ffd54a', '#ff7a8a', '#7fd0ff']; for (let i = 1; i < b.pts.length; i++) { const [x1, y1] = b.pts[i - 1], [x2, y2] = b.pts[i], mx = (x1 + x2) / 2 + rand(-13, 13), my = (y1 + y2) / 2 + rand(-13, 13); for (const [c, w] of [[cs[i % 3], b.evo ? 9 : 6], ['#fff', 2.2]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(mx, my); ctx.lineTo(x2, y2); ctx.stroke(); } } } bolts = bolts.filter(b => b.life > 0);
    for (const p of parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= 260 * dt; if (p.z < 0) { p.z = 0; p.vz = 0; p.vx *= .8; p.vy *= .8; } p.life -= dt * p.k; if (p.life <= 0) continue; ctx.globalAlpha = Math.min(1, p.life * 1.5); ctx.fillStyle = p.c; ctx.beginPath(); ctx.arc(p.x, p.y - p.z, p.r, 0, TAU); ctx.fill(); } parts = parts.filter(p => p.life > 0);
    ctx.globalAlpha = 1;
  }
  const edgeC = document.createElement('canvas'); let edgeK = ''; edgeC.width = edgeC.height = 64;
  function edge(s) { // 四周压暗用的小图，颜色变了才重画
    const k = `${s.edge.map(v => v >> 2)},${s.a.toFixed(2)},${W},${H}`; if (k === edgeK) return edgeC; edgeK = k;
    const g = edgeC.getContext('2d'), R = hyp(W, H) / 2; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 64, 64); g.scale(64 / W, 64 / H); const q = g.createRadialGradient(W / 2, H / 2, R * .3, W / 2, H / 2, R); q.addColorStop(0, `rgba(${s.edge},0)`); q.addColorStop(1, `rgba(${s.edge},${s.a})`); g.fillStyle = q; g.fillRect(0, 0, W, H); return edgeC;
  }
  function night(s, lamps) { // 四周压暗，路灯和自己身边亮一些；再画飘雪、数字和提示
    if (s.a > .4) { ctx.globalCompositeOperation = 'lighter'; for (const [x, y, r] of lamps) { const q = ctx.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(255,196,90,${(s.a - .3) * 1.1})`); q.addColorStop(1, 'rgba(255,170,60,0)'); ctx.fillStyle = q; ctx.fillRect(x - r, y - r, r * 2, r * 2); } ctx.globalCompositeOperation = 'source-over'; }
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0); const R = hyp(W, H) / 2; ctx.drawImage(edge(s), 0, 0, W, H);
    ctx.fillStyle = '#fff'; for (const f of flakes) { const x = ((f.x * W * 1.3 - G.x * Z * f.z * .6) % (W + 20) + W + 20) % (W + 20) - 10, y = ((f.y * H * 1.3 - G.y * Z * f.z * .6) % (H + 20) + H + 20) % (H + 20) - 10; ctx.globalAlpha = .75 * f.z; ctx.beginPath(); ctx.arc(x, y, 1 + f.z * 1.7, 0, TAU); ctx.fill(); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(24,32,70,.85)';
    for (const p of pops) { const x = W / 2 + (p.x - G.x) * Z, y = H / 2 + (p.y - G.y + 14 - (1 - p.life) * 26) * Z; ctx.globalAlpha = clamp(p.life * 2, 0, 1); ctx.font = `${p.s * Math.max(.95, Z)}px ${FONT}`; ctx.lineWidth = 3.5; ctx.strokeText(p.t, x, y); ctx.fillStyle = p.c; ctx.fillText(p.t, x, y); }
    ctx.globalAlpha = 1;
    if (hurtT > 0) { const h = ctx.createRadialGradient(W / 2, H / 2, R * .45, W / 2, H / 2, R); h.addColorStop(0, 'rgba(255,40,60,0)'); h.addColorStop(1, `rgba(255,40,60,${hurtT * 1.5})`); ctx.fillStyle = h; ctx.fillRect(0, 0, W, H); }
    if (banner && !G.demo && (state === 'play' || state === 'dying')) { const k = clamp(Math.min(banner.life * 3, (banner.T - banner.life) * 6), 0, 1); ctx.globalAlpha = k; ctx.font = `${Math.min(34, W / 13)}px ${FONT}`; ctx.lineWidth = 7; const y = H * .27 - (1 - k) * 12; ctx.strokeText(banner.t, W / 2, y, W - 24); ctx.fillStyle = '#ffe27a'; ctx.fillText(banner.t, W / 2, y, W - 24); ctx.globalAlpha = 1; }
    if (stick && state === 'play') { ctx.fillStyle = 'rgba(20,32,80,.22)'; ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(stick.x, stick.y, 50, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.beginPath(); ctx.arc(stick.x + stick.dx * .75, stick.y + stick.dy * .75, 21, 0, TAU); ctx.fill(); }
  }

  let last = performance.now(), T = 0;
  function loop(now) {
    const gap = now - last, real = clamp(gap / 1000, 0, .05); last = now;
    if (state === 'play' && gap < 900) { slow = Math.max(0, slow + (gap > 40 ? 5 : gap > 22 ? 1 : -1.5)); if (slow > 80 && quality > .45) { quality -= .2; slow = 0; resize(); } } // 连续掉帧就降一档清晰度
    const run = ['play', 'dying', 'menu'].includes(state); let dt = run ? real : 0; if (freeze > 0) { freeze -= real; dt *= .15; } T += dt;
    if (state === 'play' || state === 'menu') { for (let i = 0; i < 2 && (state === 'play' || state === 'menu'); i++) update(dt / 2); } else if (state === 'dying' && (G.dieT -= real) <= 0) gameOver();
    shake = Math.max(0, shake - real * 2.2); hurtT = Math.max(0, hurtT - real); if (run) { for (const p of pops) p.life -= dt * 1.5; pops = pops.filter(p => p.life > 0); if (banner && (banner.life -= dt) <= 0) banner = null; const w = dt * .05; for (const f of flakes) { f.y = (f.y + w * f.z * 1.6) % 1; f.x = (f.x + w * .3 * Math.sin(T + f.z * 9) + 1) % 1; } }
    if (G.demo && G.t > 95) fresh(G.hero, true);
    draw(T, dt); if (!G.demo) syncHud(); requestAnimationFrame(loop);
  }
  addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250));
  resize(); showMenu(); snd.open(3);
  requestAnimationFrame(loop);
}
