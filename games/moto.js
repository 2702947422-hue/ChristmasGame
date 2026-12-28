(() => {
  'use strict';
  const { $, clamp, store, HOME } = Kit, GLX = MotoGL, ART = MotoArt, { mul, mat, move, rotX, rotY, rotZ, at, cross, sub, dot, norm } = GLX;
  const cv = $('c'), fx = $('fx'), g = fx.getContext('2d'), panel = $('panel');
  const lerp = (a, b, k) => a + (b - a) * k, rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
  const near = (v, to, step) => v + clamp(to - v, -step, step), soft = (v, to, k, dt) => lerp(v, to, 1 - Math.exp(-k * dt)), ease = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
  const fmt = s => { s = Math.max(0, s); const m = Math.floor(s / 60), r = s - m * 60; return `${m}:${r < 10 ? '0' : ''}${r.toFixed(1)}`; }, yuan = n => '¥' + Math.round(n).toLocaleString('en-US');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;

  // ---------- 要调难度和手感，改这几张表 ----------
  // top 极速（米/秒，表盘上的 km/h 是它的 3 倍），acc 起步，turn 转向，tough 抗摔，hit 出手多重，off 开到路外还剩几成速度
  const BIKES = [
    { id: 'scooter', n: '买菜踏板', d: '后座还绑着外卖箱，能跑就行', price: 0, color: '#2fa99a', top: 54, acc: 15, turn: 1, tough: 1, hit: 1, off: .55 },
    { id: 'naked', n: '街车 250', d: '听话，哪样都不差', price: 3500, color: '#f07a1c', top: 58, acc: 18, turn: 1.1, tough: 1.1, hit: 1, off: .55 },
    { id: 'dirt', n: '泥猴越野', d: '开到路外也不怎么掉速', price: 7000, color: '#4fae2f', top: 60, acc: 21, turn: 1.28, tough: 1.05, hit: 1.05, off: .9 },
    { id: 'cruiser', n: '铁牛巡航', d: '沉，耐摔，出手特别重', price: 12000, color: '#7a1f2b', top: 63, acc: 17, turn: .9, tough: 1.7, hit: 1.35, off: .5 },
    { id: 'sport', n: '红蝎仿赛', d: '这条路上没有比它更快的', price: 20000, color: '#e0251f', top: 71, acc: 24, turn: 1.12, tough: .9, hit: 1, off: .4 },
  ];
  const ROUTES = [
    { theme: 'coast', n: '环岛海边', d: '下午四点，左边是海，右边是弯', len: 5200, seed: 77, pay: 1, cop: 0 },
    { theme: 'grass', n: '草原天路', d: '一个坡接一个坡，车会飞起来', len: 5600, seed: 21, pay: 1.15, cop: 0 },
    { theme: 'desert', n: '戈壁黄昏', d: '路直，车快，风里都是沙', len: 6200, seed: 58, pay: 1.3, cop: 1 },
    { theme: 'city', n: '雨夜山城', d: '路滑，灯多，货车也多', len: 5800, seed: 93, pay: 1.5, cop: 1 },
    { theme: 'snow', n: '雪山垭口', d: '弯最急，右边就是崖', len: 6400, seed: 40, pay: 1.8, cop: 1 },
  ];
  // speed 对手大约多快，hp 多耐打，dmg 打你多疼，cars 路上多少车，wait 出手前会亮多久架势（秒）
  const LEVELS = [
    { n: '新手局', speed: 50, hp: 1, dmg: .6, cars: 4, wait: .6, pay: 1, cops: 1 },
    { n: '老手局', speed: 56.5, hp: 1.25, dmg: .75, cars: 6, wait: .48, pay: 1.8, cops: 1 },
    { n: '狠人局', speed: 63, hp: 1.5, dmg: .86, cars: 7, wait: .38, pay: 3, cops: 2 },
  ];
  const PRIZE = [2400, 1600, 1100, 700, 500, 350, 200, 0], KO_PAY = 250, COP_PAY = 600, FIX = 6, FINE = 800; // 名次奖金、打翻一个、打翻交警、每一点车损的修理费、被抓的罚款
  const HIT = { punch: { n: '拳头', dmg: 13, reach: 2.15, push: 3, dur: .32, at: .1, pop: '砰！' }, kick: { n: '脚', dmg: 9, reach: 2.4, push: 12, dur: .46, at: .16, pop: '咚！' } };
  const WEAPONS = { bat: { n: '球棒', dmg: 25, reach: 2.8, push: 6, pop: '梆！' }, chain: { n: '铁链', dmg: 21, reach: 3.3, push: 4, pop: '哗啦！' }, wrench: { n: '扳手', dmg: 24, reach: 2.6, push: 4, pop: '铛！' }, slipper: { n: '拖鞋', dmg: 16, reach: 2.5, push: 3, pop: '啪！' }, pan: { n: '平底锅', dmg: 28, reach: 2.5, push: 8, pop: '哐！' }, baton: { n: '警棍', dmg: 22, reach: 2.7, push: 5, pop: '梆！' } };
  for (const k in WEAPONS) Object.assign(WEAPONS[k], { dur: .44, at: .17 });
  const USES = 10; // 抢来的家伙能用几下
  // 七个对手：f 快慢，hp 耐打，mad 多爱动手；back 是背上的字
  const FOES = [
    { id: 'tie', n: '铁头', f: .985, hp: 1.15, mad: .9, bike: 'cruiser', color: '#3b3f4a', weapon: 'bat', look: { jacket: '#8a2a22', pants: '#2b3350', helmet: '#c8281e', head: 'bald', back: 1, bare: 1 }, hit: ['就这点劲？', '挠痒呢？'], ko: ['我头铁！', '路先动的手！'], win: ['躺会儿吧你'], mad2: '上回把我弄下车的，是你吧？' },
    { id: 'hong', n: '红姐', f: 1.01, hp: 1, mad: .75, bike: 'sport', color: '#c4123c', weapon: 'chain', look: { jacket: '#b3122f', pants: '#1c1d24', helmet: '#d81e3f', head: 'ponytail', back: 2 }, hit: ['手挺欠啊', '你等着'], ko: ['我的漆！新喷的！'], win: ['让开，挡道了'], mad2: '我那车漆，你打算怎么赔？' },
    { id: 'jing', n: '眼镜', f: 1.03, hp: .75, mad: .2, bike: 'naked', color: '#2e6fd0', weapon: '', look: { jacket: '#2b5f9e', pants: '#6b6f78', helmet: '#f2f2ee', head: 'glasses', back: 3 }, hit: ['别打脸！', '讲道理行不行'], ko: ['我眼镜呢？', '我就是来兜风的！'], win: ['啊？我碰到你了？'], mad2: '今天能不能只比车，不动手？' },
    { id: 'pao', n: '老炮', f: .965, hp: 1.35, mad: .65, bike: 'cruiser', color: '#20232b', weapon: 'wrench', look: { jacket: '#2a2c33', pants: '#3b4a63', helmet: '#33353c', head: 'beard', back: 4 }, hit: ['年轻人火气大', '哎，腰'], ko: ['扶我起来！', '老了老了'], win: ['我骑车那年你还没生呢'], mad2: '小子，修车钱记你账上了。' },
    { id: 'jiao', n: '小辣椒', f: 1.0, hp: .85, mad: 1, bike: 'dirt', color: '#e6d21e', weapon: '', look: { jacket: '#3f9e36', pants: '#26282f', helmet: '#e6381e', head: 'mohawk', back: 5 }, hit: ['再来！', '就喜欢你这样的'], ko: ['爽！', '等我扶车！'], win: ['哈哈哈哈走你！'], mad2: '你就是那个能打的？来来来！' },
    { id: 'zu', n: '包租公', f: .975, hp: 1, mad: .7, bike: 'scooter', color: '#d8c49a', weapon: 'slipper', look: { jacket: '#f2efe6', pants: '#4a6a9e', helmet: '#e2bf6e', head: 'straw', back: 6, bare: 1 }, hit: ['房租还没交就打人！'], ko: ['我的拖鞋！', '涨房租！都涨！'], win: ['下个月涨两百'], mad2: '欠我的医药费，从押金里扣。' },
    { id: 'men', n: '闷三', f: .995, hp: 1.1, mad: .8, bike: 'naked', color: '#5a3b8c', weapon: 'pan', look: { jacket: '#4a2f7a', pants: '#1f2026', helmet: '#24252b', head: 'horns', back: 7 }, hit: ['……', '嗯？'], ko: ['…………'], win: ['……呵'], mad2: '……（盯着你）' },
  ];
  const COP = { id: 'cop', n: '交警', cop: true, f: 1.12, hp: 1.3, mad: 1.3, bike: 'naked', color: '#f4f6fa', weapon: 'baton', look: { jacket: '#b6e02a', pants: '#1b2440', helmet: '#f6f8fb', head: 'cop', back: 'cop' }, hit: ['袭警是吧！'], ko: ['呼叫支援！'], win: ['靠边停车！'], mad2: '' };
  const ME = { jacket: '#f0b81c', pants: '#23252d', helmet: '#f4f4f0', head: 'helmet', back: 0 };
  const LINES = {
    car: ['人没事，车有事', '司机师傅：？', '这车会赔的吧', '看路啊！'], side: ['护栏很结实', '树：我先来的', '骑沟里了'], beat: ['被打下来了', '先躺一会儿', '这笔账记下了'],
  };

  // ---------- 声音 ----------
  const snd = Kit.sound(panel), { seq, slide, toggleHtml } = snd; let nbuf = null, eng = null;
  function hiss(dur, f0, f1, vol, type = 'bandpass', q = 1, delay = 0) { // 一段噪声：风声、撞击、刮擦
    const ac = snd.on && snd.audio(); if (!ac) return;
    try {
      if (!nbuf) { nbuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), v = ac.createGain(), t = ac.currentTime + delay; s.buffer = nbuf; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
      v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f).connect(v).connect(snd.out); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
    } catch (e) {}
  }
  const sfx = {
    swing: () => hiss(.14, 500, 1800, .1), punch: () => { hiss(.09, 1400, 300, .5, 'lowpass'); slide(190, 55, .13, 'sine', .4); }, kick: () => { hiss(.12, 700, 160, .6, 'lowpass'); slide(130, 42, .18, 'sine', .45); },
    bat: () => { hiss(.05, 2400, 900, .5); slide(330, 190, .09, 'triangle', .35); slide(150, 60, .14, 'sine', .3); }, baton: () => sfx.bat(), chain: () => { for (let i = 0; i < 5; i++) hiss(.05, 5200 - i * 400, 3000, .22, 'bandpass', 5, i * .025); slide(160, 60, .12, 'sine', .3); },
    wrench: () => { slide(1250, 1180, .3, 'triangle', .22); hiss(.06, 3000, 1200, .35); slide(150, 60, .12, 'sine', .3); }, slipper: () => { hiss(.05, 3800, 1600, .7, 'bandpass', .8); }, pan: () => { for (const [f, v] of [[430, .3], [1130, .16], [1890, .09]]) slide(f, f * .985, .7, 'sine', v); hiss(.05, 2600, 900, .35); },
    hurt: () => { hiss(.1, 900, 200, .55, 'lowpass'); slide(240, 90, .16, 'square', .1); }, ko: () => { slide(620, 70, .5, 'sawtooth', .1); hiss(.5, 1600, 200, .4, 'lowpass', 1, .08); }, crash: () => { hiss(.7, 2600, 160, .65, 'lowpass'); slide(120, 34, .4, 'sine', .5); for (let i = 0; i < 6; i++) hiss(.1, 3500 + rnd(2000), 1500, .2, 'bandpass', 4, .1 + i * .09); },
    grab: () => seq([523, 784, 1047], .05, 'square', .07), whoosh: () => hiss(.32, 1900, 300, .32, 'bandpass', .8), nitro: () => { hiss(.9, 500, 4200, .26, 'bandpass', .7); slide(90, 420, .5, 'sawtooth', .09); }, land: () => { hiss(.12, 500, 120, .5, 'lowpass'); slide(90, 40, .14, 'sine', .3); },
    horn: () => { for (const f of [392, 494]) slide(f * 1.07, f * .9, .75, 'square', .05); }, beep: hi => seq([hi ? 988 : 494], .16, 'square', .07), win: () => seq([330, 415, 494, 659, 0, 494, 659, 831], .1, 'square', .07), lose: () => seq([330, 311, 294, 0, 220], .17, 'sawtooth', .06), buy: () => seq([659, 880, 1319], .07, 'square', .06), scrape: () => hiss(.12, 5200, 3600, .13, 'bandpass', 3),
  };
  function engine(on, v = 0, top = 60, push = 0, siren = 0) { // 引擎分五个挡，转速到头就换挡；风声跟着车速；警笛跟着交警的远近
    const ac = snd.ac; if (!ac) return;
    try {
      if (!eng) {
        const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), v2 = ac.createGain(), w = ac.createGain(), wf = ac.createBiquadFilter(), s = ac.createOscillator(), sv = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain();
        hiss(.01, 100, 100, .001); const ws = ac.createBufferSource(); ws.buffer = nbuf || ac.createBuffer(1, 100, ac.sampleRate); ws.loop = true; o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; wf.type = 'bandpass'; wf.frequency.value = 700; wf.Q.value = .4; s.type = 'triangle'; s.frequency.value = 780; l.frequency.value = .55; lg.gain.value = 260;
        for (const x of [v2, w, sv]) x.gain.value = 0; o.connect(f); o2.connect(f); f.connect(v2).connect(snd.out); ws.connect(wf).connect(w).connect(snd.out); l.connect(lg).connect(s.frequency); s.connect(sv).connect(snd.out); for (const x of [o, o2, ws, s, l]) x.start(); eng = { o, o2, f, v: v2, w, wf, sv };
      }
      const t = ac.currentTime, q = clamp(v / top, 0, 1.3) * 5, gear = Math.min(4, Math.floor(q)), rpm = clamp(q - gear, 0, 1.4) * .55 + .45 + gear * .05, hz = 38 + rpm * 78 + push * 22;
      eng.o.frequency.setTargetAtTime(hz, t, .035); eng.o2.frequency.setTargetAtTime(hz * .5, t, .035); eng.f.frequency.setTargetAtTime(420 + rpm * 900 + push * 900, t, .05);
      eng.v.gain.setTargetAtTime(on ? .035 + rpm * .03 : 0, t, .06); eng.w.gain.setTargetAtTime(on ? (v / 70) ** 2 * .07 : 0, t, .1); eng.wf.frequency.setTargetAtTime(500 + v * 14, t, .1); eng.sv.gain.setTargetAtTime(on ? siren * .06 : 0, t, .15);
    } catch (e) {}
  }

  // ---------- 存档 ----------
  const raw = store.get('moto', null) || {}, S = { cash: Math.max(0, +raw.cash || 0), own: Array.isArray(raw.own) ? raw.own : ['scooter'], bike: raw.bike || 'scooter', route: raw.route | 0, level: raw.level | 0, best: raw.best || {}, time: raw.time || {}, grudge: raw.grudge || {}, kos: raw.kos | 0, races: raw.races | 0 };
  if (!S.own.includes('scooter')) S.own.push('scooter'); if (!S.own.includes(S.bike)) S.bike = 'scooter';
  const save = () => store.set('moto', S), key = (l, r) => `${l}-${r}`, passed = (l, r) => S.best[key(l, r)] > 0 && S.best[key(l, r)] <= 3;
  const openLevel = l => l === 0 || ROUTES.every((_, i) => passed(l - 1, i)), openRoute = (l, r) => openLevel(l) && (r === 0 || passed(l, r - 1));
  S.level = clamp(S.level, 0, 2); S.route = clamp(S.route, 0, ROUTES.length - 1); if (!openLevel(S.level)) S.level = 0; while (!openRoute(S.level, S.route)) S.route--;
  let show = BIKES.findIndex(b => b.id === S.bike); // 车库里正在看哪辆

  // ---------- 画面 ----------
  const R = GLX.create(cv);
  if (!R) { panel.innerHTML = `<h2>这个浏览器画不了 3D</h2><p>暴力摩托需要 WebGL 2。换成新一点的 Chrome、Edge、Safari 或 Firefox 再试试。</p><div class="btns">${HOME}</div>`; return; }
  const M = ART.init(R), sea = ART.seaMesh();
  if (document.fonts) document.fonts.load('80px "ZCOOL QingKe HuangYou"', '暴力摩托终点起点').then(() => ART.redraw()).catch(() => {}); // 字体到了，把牌子上的字重画一遍
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); if (state === 'race' || state === 'count') pause(); }); cv.addEventListener('webglcontextrestored', () => location.reload());
  let W = 0, H = 0, qual = 1, slowN = 0, frames = 0;
  function resize() { W = innerWidth; H = innerHeight; const d = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (W * H))) * qual; R.size(Math.round(W * d), Math.round(H * d)); const e = Math.min(devicePixelRatio || 1, 2); fx.width = Math.round(W * e); fx.height = Math.round(H * e); g.setTransform(e, 0, 0, e, 0, 0); if (state === 'pause') render(0); }

  // ---------- 状态 ----------
  let state = 'menu', G = null, track = null, now = 0, T0 = 0, orbit = 2.5; const cam = { eye: [0, 0, 0], r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, 1], fov: 1.1, x: 0, y: 0, roll: 0, s: 0 };
  const FONT = '"ZCOOL QingKe HuangYou","PingFang SC","Microsoft YaHei",sans-serif', TAU = Math.PI * 2, GRAV = 20;
  const newRider = (o, s, x) => ({ ...o, s, x, v: 0, vx: 0, y: track.Y(s), vy: 0, air: 0, push: 0, lean: 0, st: 0, spin: 0, whl: 0, hpMax: 100, hp: 100, mode: 'ride', inv: 0, hurt: 0, hs: 1, atk: null, atkCd: 0, weapon: o.weapon || '', uses: 99, boost: 0, fin: 0, eng: 0, engCd: rnd(4, 9), side: 1, tx: x, think: rnd(.3), say: '', sayT: 0, stick: 3, last: null, look2: 0, rgb: ART.col(o.color) });
  function useTrack(i) { if (track && track.route === ROUTES[i]) return; if (track) track.drop(); track = ART.makeTrack(ROUTES[i]); for (let c = 0; c < 3; c++) track.ready(c); }
  function newRace() {
    useTrack(S.route); const L = LEVELS[S.level], B = BIKES.find(b => b.id === S.bike);
    const P = newRider({ me: 1, id: 'me', n: '你', bike: B.id, color: B.color, look: ME }, 24, 1.75); Object.assign(P, { B, nitro: 34, cond: 100, kos: 0, combo: 0, comboT: 0, near: 0, calm: 0, tap: 0 });
    const foes = FOES.map((f, i) => { const r = newRider(f, 31 + (i >> 1) * 6, [1.75, 5.25, -1.75, 5.25, 1.75, -1.75, 5.25][i]); r.hpMax = r.hp = 62 * f.hp * L.hp; r.mad = f.mad * (1 + Math.min(3, S.grudge[f.id] || 0) * .25); r.look = { ...f.look }; return r; });
    G = { P, foes, L, all: [P, ...foes], cop: null, copAt: [], cars: [], dots: [], pops: [], t: 0, rank: 8, shake: 0, slow: 0, slowK: 1, log: [], prize: 0, over: 0, endT: 0, bust: 0, flash: 0, hot: 0, tips: {} };
    if (ROUTES[S.route].cop || S.level) for (let i = 0; i < L.cops; i++) G.copAt.push(track.L * (L.cops > 1 ? .28 + i * .38 : .42) + rnd(-200, 200));
    for (let i = 0; i < L.cars; i++) { addCar(1, 170 + i * 110 + rnd(40)); addCar(-1, 200 + i * 120 + rnd(40)); }
  }
  const lanes = { 1: [1.75, 5.25], '-1': [-1.75, -5.25] }, PAINTS = ['#e8e8e4', '#24262c', '#8f1d24', '#2f5fa8', '#9aa1ab', '#3f6b4c', '#c9a43a'].map(ART.col);
  function addCar(way, s) {
    const x = pick(lanes[way]); if (s > track.L + 500 || G.cars.some(c => c.way === way && Math.abs(c.s - s) < 34)) return; // 同方向的车前后错开，不会并排把路堵死
    const q = Math.random(), k = way > 0 && q < .13 ? 'ramp' : q < .3 ? 'truck' : q < .4 ? 'bus' : q < .52 ? (way > 0 ? 'trike' : 'van') : q < .66 ? 'van' : q < .8 ? 'taxi' : 'sedan', D = ART.CARS[k];
    G.cars.push({ k, ...D, s, x, way, v: way * (k === 'trike' ? 11 : k === 'truck' || k === 'ramp' ? rnd(15, 18) : rnd(18, 23)), c: k === 'taxi' ? ART.col('#ffc021') : k === 'ramp' ? ART.col('#2f6fb5') : k === 'bus' ? ART.col('#2f8f6b') : pick(PAINTS), ds: 0, horn: 0 });
  }

  // ---------- 屏幕上蹦出来的字、火星和灰 ----------
  let bannerT = 0;
  function banner(t, sub = '', dur = 1.8) { const b = $('banner'); b.children[0].textContent = t; b.children[1].textContent = sub; b.classList.remove('hidden', 'pop'); void b.offsetWidth; b.classList.add('pop'); bannerT = dur; }
  function tip(id, t) { if (G.tips[id] || S.races > 2 || G.tipT > 0 || (id === 'grab' && !G.tips.hit)) return; G.tips[id] = 1; const e = $('tip'); e.textContent = t; e.classList.remove('hidden'); G.tipT = 4.5; }
  const pop = (t, b, big = 1, c = '#ffc629') => { G.pops.push({ t, s: b.s, x: b.x + rnd(-.3, .3), h: b.y - track.Y(b.s) + 1.9, life: 1, big, c, a: rnd(-.08, .08) }); if (G.pops.length > 4) G.pops.shift(); };
  const say = (r, a) => { if (r.me || !a) return; r.say = pick(a); r.sayT = 2.2; };
  function puff(p, n, o) { for (let i = 0; i < n && G.dots.length < 420; i++) { const k = o.sp || 2; G.dots.push({ p: [p[0] + rnd(-.2, .2), p[1] + rnd(.2), p[2] + rnd(-.2, .2)], v: [rnd(-k, k) + (o.v ? o.v[0] : 0), rnd(k * .3, k) * (o.up == null ? 1 : o.up) + (o.v ? o.v[1] : 0), rnd(-k, k) + (o.v ? o.v[2] : 0)], r: (o.r || .2) * rnd(.6, 1.4), c: Array.isArray(o.c[0]) ? pick(o.c) : o.c, a: o.a || .6, life: 1, k: 1 / (o.t || .6), grow: o.grow || 0, g: o.g || 0 }); } }
  const SPARK = [[255, 236, 150], [255, 190, 70], [255, 140, 40]], dust = () => track.T.id === 'snow' ? [238, 243, 252] : track.T.id === 'desert' ? [214, 164, 112] : track.T.id === 'city' ? [150, 160, 190] : [176, 164, 134];
  const jolt = k => { G.shake = Math.max(G.shake, still ? k * .25 : k); }, slowmo = (t, k) => { if (!still) { G.slow = t; G.slowK = k; } }, buzz = n => { try { if (touch && navigator.vibrate) navigator.vibrate(n); } catch (e) {} };

  // ---------- 打架 ----------
  function swing(b, kind, side, wait = 0) { if (b.atk || b.mode !== 'ride') return; const D = kind === 'weapon' ? WEAPONS[b.weapon] : HIT[kind]; b.atk = { k: kind, side, t: -wait, wait, D, done: false }; if (!wait) sfx.swing(); }
  const fighters = () => G.cop ? [...G.all, G.cop] : G.all;
  function target(b, reach, ds = 2.8, side = 0) { // 伸手够得着的人里最近的一个
    let best = null, bd = 9e9; for (const o of fighters()) { if (o === b || o.mode !== 'ride' || o.inv > 0 || (o.fin && !o.me)) continue; const dx = o.x - b.x, d = Math.abs(o.s - b.s); if (d > ds || Math.abs(dx) > reach || Math.abs(o.y - b.y) > 1.8 || (side && dx * side < -.15)) continue; const q = d + Math.abs(dx); if (q < bd) { bd = q; best = o; } } return best;
  }
  function act(kind) { // 你按了拳或脚
    const P = G && G.P; if (state !== 'race' || !P) return; if (P.mode !== 'ride') { P.tap = Math.min(1, P.tap + .34); return; } if (P.atk && P.atk.t < P.atk.D.dur * .7) return;
    P.atk = null; const o = target(P, 3.9, 4.2), side = o ? Math.sign(o.x - P.x) || 1 : P.st < -.2 ? -1 : P.st > .2 ? 1 : P.side; P.side = side; if (o) P.pull = { o, t: .22 }; // 旁边有人就往他那边凑一点
    swing(P, kind === 'punch' && P.weapon ? 'weapon' : kind, side);
  }
  function land(b, o, a) { // 打中了
    const D = a.D, L = G.L, side = a.side; let dmg = D.dmg;
    if (b.me) { P_combo(b); dmg *= b.B.hit * (1 + Math.min(4, b.combo - 1) * .12); } else if (o.me) dmg *= L.dmg / Math.sqrt(o.B.tough); else dmg *= .5;
    if (b.me && o.weapon && a.k !== 'kick' && ((o.atk && o.atk.t < 0) || Math.random() < .16)) { // 他正要动手时打中他：把家伙抢过来
      const w = o.weapon; o.weapon = ''; if (!b.weapon) { b.weapon = w; b.uses = USES; pop(`抢到${WEAPONS[w].n}！`, b, 1.25, '#7dffb0'); sfx.grab(); b.nitro = Math.min(100, b.nitro + 10); } else pop(`${WEAPONS[w].n}打飞了`, o, 1, '#7dffb0');
    }
    if (o.atk && o.atk.t < 0) o.atk = null; o.hp -= dmg; o.push += side * D.push; o.hurt = 1; o.hs = side; o.last = { by: b, t: G.t }; o.atkCd = Math.max(o.atkCd, .35); if (o.me) o.calm = 3;
    const s = a.k === 'weapon' ? b.weapon || 'punch' : a.k; if (b.me || o.me) { (sfx[s] || sfx.punch)(); pop(D.pop, o, a.k === 'weapon' ? 1.25 : 1, o.me ? '#ff5a45' : '#ffc629'); const q = track.point(o.s, o.x - side * .3, o.y - track.Y(o.s) + 1.2); puff(q, 7, { c: SPARK, r: .09, sp: 4, t: .3, a: 1, v: fwd(o) }); }
    if (b.me) { b.nitro = Math.min(100, b.nitro + 7); jolt(.16); slowmo(.055, .12); buzz(18); if (a.k === 'weapon' && --b.uses <= 0) { pop(`${WEAPONS[b.weapon].n}打坏了`, b, .9, '#ffffff'); b.weapon = ''; } } else if (o.me) { sfx.hurt(); jolt(.35); G.flash = 1; buzz(50); }
    if (o.hp <= 0) wreck(o, 'beat'); else if (Math.random() < .5) say(o, o.hit);
  }
  const P_combo = P => { P.combo = P.comboT > 0 ? P.combo + 1 : 1; P.comboT = 2.2; };
  const fwd = b => track.frame(b.s).f.map(v => v * b.v * .8);
  function wreck(b, why) { // 摔车：人往前滚，车在地上打转，停下来以后跑回去扶
    if (b.mode !== 'ride' || b.inv > 0) return; const by = b.last && G.t - b.last.t < 2.6 ? b.last.by : null, far = clamp(b.v * .42, 5, 26), out = Math.sign(b.x || 1) * clamp(Math.abs(b.x) + 2.5, 7.6, 8.3);
    b.mode = 'down'; b.atk = null; b.boost = 0; b.eng = 0; b.hp = 0; b.whl = 0; b.dw = { t: 0, s: b.s, x: b.x, h: b.y - track.Y(b.s), run: far, xs: b.x + (out - b.x) * .8, bs: b.s + far + rnd(5, 10), bx: out, T: 1.15 + far * .012, yaw: rnd(3, 6) * (Math.random() < .5 ? -1 : 1) }; b.v0 = b.v;
    const q = track.point(b.s, b.x, .5); puff(q, 26, { c: SPARK, r: .1, sp: 8, t: .7, a: 1, g: 14, v: fwd(b) }); puff(q, 14, { c: dust(), r: .7, sp: 3, t: 1.2, a: .5, grow: 1.6, v: fwd(b).map(v => v * .5) });
    if (b.me) { b.cond = Math.max(0, b.cond - ({ car: 17, side: 15, beat: 11 }[why]) / b.B.tough); b.combo = 0; sfx.crash(); jolt(.9); slowmo(.5, .3); buzz([80, 40, 120]); banner(pick(LINES[why]), b.cond > 0 ? (touch ? '连点拳头，跑快点去扶车' : '连按 J，跑快点去扶车') : '车彻底散架了', 2); if (by && !by.me) say(by, by.win); }
    else {
      say(b, b.ko); if (by && by.me) { const P = G.P; P.kos++; P.nitro = Math.min(100, P.nitro + 28); P.hp = Math.min(100, P.hp + 18); G.log.push({ n: b.n, cop: b.cop }); if (!b.cop) S.grudge[b.id] = Math.min(9, (S.grudge[b.id] || 0) + 1); sfx.ko(); slowmo(.42, .28); jolt(.3); G.pops.length = 0; pop(why === 'car' ? '送上车头！' : why === 'side' ? '踹出去了！' : '下车吧你！', b, 1.5, '#ff5a45'); if (b.weapon && !P.weapon) { P.weapon = b.weapon; P.uses = USES; b.weapon = ''; setTimeout(() => G && pop(`${WEAPONS[P.weapon]?.n || '家伙'}归你了`, P, 1.05, '#7dffb0'), 500); } }
      else if (Math.abs(b.s - G.P.s) < 60) sfx.crash();
    }
  }
  function lying(b, dt) { // 摔倒以后到重新上车之前
    const d = b.dw; d.t += dt; const e = 1 - (1 - Math.min(1, d.t / d.T)) ** 2; b.vx = 0; b.push = 0; b.lean = 0;
    if (b.mode === 'down') { b.s = d.s + d.run * e; b.x = lerp(d.x, d.xs, e); b.hop = Math.max(0, Math.sin(Math.min(1, d.t / .75) * Math.PI) * 1.5 + d.h * (1 - Math.min(1, d.t / .4))) + (d.t > .75 ? Math.max(0, Math.sin((d.t - .75) / .4 * Math.PI)) * .4 * (d.t < 1.15) : 0); b.v = b.v0 * (1 - Math.min(1, d.t / d.T)); if (d.t < d.T && Math.random() < .5) puff(track.point(bikeS(b), bikeX(b), .1), 1, { c: SPARK, r: .08, sp: 3, t: .4, a: 1, g: 9 }); if (d.t > d.T + .3) { b.mode = 'run'; b.runP = 0; b.hop = 0; } }
    else {
      const ds = d.bs - b.s, dx = d.bx - b.x, l = Math.hypot(ds, dx), v = 7.5 + (b.me ? b.tap * 6 : 1.5); b.tap = Math.max(0, (b.tap || 0) - dt * 1.4); b.runP += dt * v * 1.75; b.v = v;
      if (l < .8) { if (b.me && b.cond <= 0) return end('wreck'); b.mode = 'ride'; b.s = d.bs; b.x = d.bx; b.v = 6; b.y = track.Y(b.s); b.vy = 0; b.hp = b.me ? 60 : b.hpMax * .7; b.inv = b.me ? 2.4 : 1.5; b.tx = b.x; b.engCd = rnd(5, 9); if (b.me) b.calm = 0; } else { b.s += ds / l * v * dt; b.x += dx / l * v * dt; b.look2 = Math.atan2(dx, ds); }
    }
    b.y = track.Y(b.s);
  }
  const bikeE = b => 1 - (1 - Math.min(1, b.dw.t / (b.dw.T * 1.15))) ** 2, bikeS = b => lerp(b.dw.s, b.dw.bs, bikeE(b)), bikeX = b => lerp(b.dw.x, b.dw.bx, bikeE(b));

  // ---------- 骑车 ----------
  function fly(b, dt) { // 上下：路面往下掉得比人快，车就飞起来
    b.vy -= GRAV * dt; b.y += b.vy * dt; const gy = track.Y(b.s), sl = track.slope(b.s) * b.v;
    if (b.y <= gy) { if (b.air > .32 && b.me) { sfx.land(); jolt(clamp(b.air * .35, .12, .5)); puff(track.point(b.s, b.x), 8, { c: dust(), r: .4, sp: 2, t: .6, a: .4, grow: 1 }); if (b.air > .9) { pop('飞起来了！', b, 1.1, '#8fe6ff'); b.nitro = Math.min(100, b.nitro + 12); } } b.y = gy; b.vy = sl; b.air = 0; } else if (b.y - gy > .05) b.air += dt;
  }
  function body(b, dt, steerV) { // 左右：转向、弯道往外甩、被打的惯性
    const k = track.K(b.s), out = -k * b.v * (b.air > .1 ? 2 : 15); b.vx = soft(b.vx, steerV, 9, dt); b.push = soft(b.push, 0, 3.6, dt); b.x += (b.vx + (b.me ? out : 0) + b.push) * dt;
    b.lean = soft(b.lean, clamp(b.vx / 13 * .62 + k * b.v * b.v / 34, -.86, .86), 8, dt); b.spin += b.v * dt / .32; b.hurt = Math.max(0, b.hurt - dt * 3); if (b.inv > 0) b.inv -= dt; if (b.atkCd > 0) b.atkCd -= dt; if (b.sayT > 0) b.sayT -= dt;
    b.s += b.v * dt; fly(b, dt); edges(b, dt); if (b.mode !== 'ride') return;
    if (b.atk) { const a = b.atk; a.t += dt; if (!a.done && a.t >= a.D.at) { a.done = true; if (a.wait) sfx.swing(); const o = target(b, a.D.reach + (b.me ? .45 : 0), 2.9, a.side); if (o) land(b, o, a); } if (a.t > a.D.dur) { b.atk = null; } }
  }
  function edges(b, dt) { // 护栏、路边的树和牌子
    const sd = Math.sign(b.x), ax = Math.abs(b.x);
    if (track.rail(sd) && ax > 8.35 && b.y - track.Y(b.s) < 1) { b.x = sd * 8.35; const slam = Math.abs(b.push) > 5.5 && Math.sign(b.push) === sd; if (slam && b.v > 18) return wreck(b, 'side'); b.push = -sd * 1.5; b.v *= 1 - dt * .55; if (b.me && b.v > 12) { if (Math.random() < dt * 30) { puff(track.point(b.s, b.x + sd * .3, .7), 3, { c: SPARK, r: .08, sp: 3, t: .35, a: 1, g: 8, v: fwd(b).map(v => v * .5) }); } if ((b.scr = (b.scr || 0) - dt) <= 0) { sfx.scrape(); b.scr = .1; jolt(.08); } } }
    b.x = clamp(b.x, -13, 13);
    if (Math.abs(b.x) > 9 && b.v > 9 && b.y - track.Y(b.s) < 2.2) { const q = Math.floor(b.s / 40); for (const c of [q, q + 1]) for (const o of track.obs.get(c) || []) if (Math.abs(o.s - b.s) < .6 + b.v * dt && Math.abs(o.x - b.x) < o.r + .32) return b.v > 15 ? wreck(b, 'side') : (b.v *= .3, b.x -= sd * .6); }
  }
  const keys = {}, steer = { id: null, x0: 0, y0: 0, v: 0, brake: false };
  function me(P, dt) {
    const B = P.B, race = state === 'race'; let st = 0, brake = false; if (race) { st = (keys.r ? 1 : 0) - (keys.l ? 1 : 0) || steer.v; brake = !!keys.b || steer.brake; } else st = clamp((1.75 - P.x) * .3 + track.K(P.s) * 90, -1, 1);
    P.st = near(P.st, st, dt * (st ? 6.5 : 9)); const off = Math.abs(P.x) > 7.4 && P.air < .1; if (P.boost > 0) P.boost -= dt;
    let top = B.top * (P.boost > 0 ? 1.27 : 1) * (off ? B.off : 1) * (P.cond < 35 ? .96 : 1); if (!race) top *= .55; P.brake = brake;
    if (brake) P.v = Math.max(0, P.v - 34 * dt); else if (P.v < top) P.v += B.acc * (P.boost > 0 ? 2.1 : 1) * (1 - (P.v / top) ** 2 * .92) * dt; else P.v -= Math.min(P.v - top, (off ? 26 : 9) * dt); P.v -= track.slope(P.s) * 7 * dt;
    let sv = P.st * 13.2 * B.turn * clamp(P.v / 16, 0, 1) * (track.T.env.wet ? .92 : 1); if (P.pull) { const o = P.pull.o, want = o.x - Math.sign(o.x - P.x) * 1.45; sv += clamp((want - P.x) * 6, -7, 7); if ((P.pull.t -= dt) <= 0 || o.mode !== 'ride') P.pull = null; }
    P.whl = soft(P.whl, P.boost > .3 && P.air < .1 ? .24 : P.air > .15 ? .1 : 0, 5, dt); body(P, dt, sv); if (P.mode !== 'ride') return;
    if (P.calm > 0) P.calm -= dt; else P.hp = Math.min(100, P.hp + 5 * dt); if (P.comboT > 0) P.comboT -= dt; P.nitro = Math.min(100, P.nitro + dt * 1.2);
    if (off && P.v > 14 && Math.random() < dt * 40) puff(track.point(P.s - .8, P.x), 1, { c: dust(), r: .5, sp: 1.6, t: .9, a: .5, grow: 1.5 }); if (brake && P.v > 14 && Math.random() < dt * 40) puff(track.point(P.s - .7, P.x, .1), 1, { c: [225, 225, 230], r: .35, sp: .8, t: .7, a: .35, grow: 1.4 });
    if (P.boost > 0 && Math.random() < dt * 90) puff(track.point(P.s - 1.05, P.x + .16, .5 + P.y - track.Y(P.s)), 2, { c: [[120, 190, 255], [255, 200, 110], [255, 255, 255]], r: .13, sp: .7, t: .2, a: .95, v: fwd(P).map(v => v * .7) });
    if (P.cond < 35 && Math.random() < dt * 14) puff(track.point(P.s - .1, P.x, .7), 1, { c: [70, 70, 76], r: .3, sp: .6, t: 1.1, a: .45, grow: 1.3, v: fwd(P).map(v => v * .6) });
  }
  function nitro() { const P = G && G.P; if (state !== 'race' || !P || P.mode !== 'ride' || P.nitro < 33 || P.boost > .25) return; P.nitro -= 33; P.boost = 2.1; sfx.nitro(); jolt(.2); buzz(25); }
  function danger(r, x, look) { // 这条道前面有没有要撞上的
    let c = 0; for (const o of G.cars) { const ds = o.s - r.s, rel = r.v - o.v; if (ds > -4 && ds < Math.max(14, rel * look) && Math.abs(o.x - x) < o.hw + .75) c += 60 - Math.min(50, ds * .25); }
    for (const o of G.all) if (o !== r && o.mode === 'ride' && Math.abs(o.s - r.s) < 5 && Math.abs(o.x - x) < 1.1) c += 9; return c;
  }
  function foe(r, dt) {
    const P = G.P, L = G.L, racing = state === 'race', ds = r.s - P.s, up = P.mode === 'ride';
    let tv = r.cop ? Math.max(P.B.top * 1.1, 58) : L.speed * r.f * (1 - clamp(ds / 1100, -.14, .13)); if (r.fin) tv *= .5; if (r.engCd > 0) r.engCd -= dt;
    if (racing && up && r.eng <= 0 && r.engCd <= 0 && Math.abs(ds) < 20 && !r.fin && P.inv <= 0) { const busy = fighters().filter(o => o.eng > 0).length; if (busy < (S.level ? 2 : 1) && Math.random() < r.mad * dt * 1.6) { r.eng = rnd(4, 7); r.side = Math.sign(r.x - P.x) || 1; if (Math.abs(P.x + r.side * 1.6) > 7) r.side *= -1; } }
    if (r.eng > 0) { // 贴上来动手
      r.eng -= dt; if (!up || Math.abs(ds) > 34) r.eng = 0; tv = clamp(P.v - ds * 1.7, P.v - 12, Math.max(tv * 1.2, Math.min(P.v + 13, P.B.top * 1.2))); r.tx = clamp(P.x + r.side * 1.6, -7.6, 7.6);
      if (danger(r, r.tx, .9) > 20) { r.eng = 0; r.engCd = 2; } else if (Math.abs(ds) < 1.8 && Math.abs(P.x - r.x) < 2.3 && !r.atk && r.atkCd <= 0 && r.hurt < .2) { r.atkCd = rnd(1, 2) / Math.min(1.4, r.mad + .3); swing(r, r.weapon && Math.random() < .8 ? 'weapon' : Math.random() < .4 ? 'kick' : 'punch', -r.side, L.wait); if (r.weapon) tip('grab', '他举起家伙的时候给他一拳，能抢过来'); }
      if (r.eng <= 0) r.engCd = rnd(5, 10) / r.mad;
    } else if ((r.think -= dt) <= 0) {
      r.think = .22; let best = r.tx, bc = 1e9; for (const x of [1.75, 5.25, -1.75, -5.25, 3.5]) { const c = danger(r, x, 3) + Math.abs(x - r.x) * .9 + (x < 0 ? 5 : 0) + (r.lane0 === x ? -2 : 0); if (c < bc) { bc = c; best = x; } } r.tx = best; if (bc > 40) r.v -= 5; if (Math.random() < .03) r.lane0 = pick([1.75, 5.25, 3.5]);
      if (racing && !r.atk && r.atkCd <= 0 && Math.random() < r.mad * .1) { const o = target(r, 2.2, 2); if (o && !o.me && !o.cop) { r.atkCd = 2; swing(r, r.weapon ? 'weapon' : 'punch', Math.sign(o.x - r.x) || 1, .3); } }
    }
    // 你追上来贴着打的时候，他会跟你并排骑一会儿，不至于一拳就错过去
    if (racing && up && r.eng <= 0 && Math.abs(ds) < 5 && Math.abs(P.x - r.x) < 4 && P.boost <= 0 && r.stick > 0) { r.stick -= dt; tv = lerp(tv, P.v - ds * .8, .85); tip('hit', touch ? '贴着他，点「拳」打他，点「脚」把他踹出去' : '贴着他，按 J 出拳，按 K 把他踹出去'); } else r.stick = Math.min(3.5, r.stick + dt * .4);
    r.v += clamp(tv - r.v, -26 * dt, (r.cop ? 30 : 17) * dt * (r.v < 30 ? 1.2 : 1)); r.v = Math.max(0, r.v); r.look2 = r.eng > 0 ? clamp(-r.side * 1.1, -1.1, 1.1) : 0; body(r, dt, clamp((r.tx - r.x) * 3.2, -9, 9));
  }
  function crowd() { // 车和车并排挤到一起，互相弹开
    const a = fighters(); for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) { const p = a[i], q = a[j]; if (p.mode !== 'ride' || q.mode !== 'ride') continue; const dx = q.x - p.x, ds = q.s - p.s; if (Math.abs(ds) < 1.9 && Math.abs(dx) < .82 && Math.abs(p.y - q.y) < 1) { const s = Math.sign(dx) || 1, k = (.82 - Math.abs(dx)) / 2; p.x -= s * k; q.x += s * k; p.push -= s * 1.2; q.push += s * 1.2; if ((p.me || q.me) && Math.random() < .3) sfx.scrape(); } }
  }
  function traffic(dt) {
    const P = G.P; let a = 0, b = 0;
    for (const c of G.cars) {
      let v = c.v; if (c.way > 0) for (const o of G.cars) if (o !== c && o.way > 0 && Math.abs(o.x - c.x) < 1 && o.s > c.s && o.s - c.s < 16) v = Math.min(v, o.v * .9); c.s += v * dt; c.way > 0 ? a++ : b++;
      for (const r of fighters()) {
        if (r.mode !== 'ride') continue; const ds = c.s - r.s, dx = r.x - c.x, adx = Math.abs(dx), h = r.y - track.Y(r.s), rel = Math.abs(r.v - v);
        if (Math.abs(ds) < c.hl + .8 + rel * dt * .5 && adx < c.hw + .3 && h < c.h) {
          if (c.ramp && r.v > v + 3 && ds > 0) { if (r.y - track.Y(r.s) < 1.7) { r.y = track.Y(r.s) + 1.8; r.vy = 7.5 + r.v * .07; r.s = Math.max(r.s, c.s - 1); r.air = .3; if (r.me) { sfx.whoosh(); banner('起飞！', '', 1); } } continue; } // 坡板车：冲上去飞起来
          if (r.inv > 0) { r.x += Math.sign(dx || 1) * dt * 12; continue; }
          if (adx > c.hw - .12 && Math.abs(ds) < c.hl) { r.x = c.x + Math.sign(dx) * (c.hw + .34); r.push = Math.sign(dx) * 3; r.v *= .94; if (r.me) { sfx.scrape(); jolt(.25); r.hp -= 5; r.calm = 2; if (r.hp <= 0) wreck(r, 'car'); } }
          else if (rel > 8) wreck(r, 'car'); else { r.v = Math.max(0, v - 2); r.s = c.s - Math.sign(ds) * (c.hl + .9); }
        }
        if (r.me) { const s0 = c.ds; c.ds = ds; if (s0 > 0 && ds <= 0 && s0 < 30 && adx < c.hw + 1.35 && rel > 20 && state === 'race') { P.near++; P.nitro = Math.min(100, P.nitro + (c.way < 0 ? 16 : 7)); sfx.whoosh(); if (c.way < 0) { pop(h > c.h ? '从头顶飞过！' : '擦身而过！', P, 1, '#8fe6ff'); jolt(.12); } } if (c.way < 0 && !c.horn && ds > 0 && ds < 95 && adx < 1.5) { c.horn = 1; sfx.horn(); } }
      }
    }
    G.cars = G.cars.filter(c => c.s > P.s - 70 && c.s < P.s + 760); const n = G.L.cars; if (P.s < track.L - 400) { if (a < n) addCar(1, P.s + rnd(470, 720)); if (b < n + 1) addCar(-1, P.s + rnd(480, 740)); }
  }
  function police(dt) {
    const P = G.P; if (!G.cop) { if (G.copAt.length && P.s > G.copAt[0]) { G.copAt.shift(); const c = newRider({ ...COP }, P.s - 75, 3.5); c.v = P.v; c.hpMax = c.hp = 70 * COP.hp * G.L.hp; c.engCd = 1; c.life = 34; G.cop = c; banner('交警来了！', '别停车，也别摔', 1.8); } return; }
    const c = G.cop; c.life -= dt; if (c.mode === 'ride') foe(c, dt); else lying(c, dt); if (c.life < 0 && c.eng <= 0) c.f = .5; if (c.life < -8 || c.s < P.s - 260) { G.cop = null; return; } if (c.life < 0) c.v = Math.min(c.v, P.v * .8);
    const slow = (P.mode !== 'ride' && P.dw.t > 1.2) || P.v < 9; if (c.mode === 'ride' && slow) { c.tx = P.x; c.v = Math.min(c.v, Math.max(0, (P.s - c.s) * 1.2 + 4)); if (Math.abs(c.s - P.s) < 9) { G.bust += dt; if (G.bust > 2) end('bust'); } } else G.bust = Math.max(0, G.bust - dt);
  }
  function update(dt) {
    const P = G.P; G.t += dt; if (P.mode === 'ride') me(P, dt); else lying(P, dt); if (state === 'over') return;
    for (const r of G.foes) { if (r.mode === 'ride') foe(r, dt); else { lying(r, dt); if (r.sayT > 0) r.sayT -= dt; } if (!r.fin && r.s >= track.L) r.fin = G.t; if (r.fin && r.s > track.L + 700) r.v = 0; } if (state === 'race') police(dt); crowd(); traffic(dt);
    if (state === 'race') { const rk = 1 + G.foes.filter(r => r.fin || r.s > P.s).length; if (rk < G.rank && G.t > 4 && P.mode === 'ride') seq([660, 880], .06, 'square', .05); G.rank = rk; if (P.s >= track.L && P.mode === 'ride') { P.fin = G.t; G.final = 1 + G.foes.filter(r => r.fin && r.fin < G.t).length; state = 'fin'; G.endT = 2.4; banner(G.final === 1 ? '第一！' : `第 ${G.final} 名`, G.final <= 3 ? '这条路归你了' : '前三才算过关', 2.4); G.final <= 3 ? sfx.win() : sfx.lose(); G.cop = null; } } else if (state === 'fin' && (G.endT -= dt) <= 0) end('fin');
    const siren = G.cop && G.cop.mode === 'ride' ? clamp(1 - Math.abs(G.cop.s - P.s) / 90, .1, 1) : 0; G.hot = soft(G.hot, siren, 4, dt); engine(state !== 'over', P.mode === 'ride' ? P.v : 0, P.B.top, P.boost > 0 ? 1 : 0, siren); snd.rate(Math.round((.94 + clamp(P.v / 70, 0, 1) * .14) * 50) / 50);
  }

  // ---------- 镜头 ----------
  function aim(eye, to, roll, fov) { cam.eye = eye; const f = norm(sub(to, eye)), r = norm(cross([0, 1, 0], f)), u = cross(f, r), c = Math.cos(roll), s = Math.sin(roll); cam.f = f; cam.r = r.map((v, i) => v * c - u[i] * s); cam.u = u.map((v, i) => v * c + r[i] * s); const asp = W / H; cam.fov = clamp(asp < 1 ? 2 * Math.atan(Math.tan(fov * .43) / asp) : fov, .5, 1.55); }
  function chase(dt) {
    const P = G.P, down = P.mode !== 'ride', v = P.v / 60, back = down ? 7.2 : 4.7 + v * .7 + (P.boost > 0 ? .8 : 0); cam.back = soft(cam.back || back, back, 5, dt); cam.x = soft(cam.x, P.x * .9, down ? 5 : 11, dt); cam.roll = soft(cam.roll, still ? 0 : P.lean * .2, 6, dt); cam.fv = soft(cam.fv || 1, 1.02 + v * .16 + (P.boost > 0 ? .16 : 0), 5, dt);
    const s = P.s - cam.back, ry = track.Y(s), py = P.y, e = track.point(s, cam.x), t = track.point(P.s + 8, lerp(cam.x, P.x, .5)), k = G.shake * .22; e[1] = lerp(ry, py, .55) + (down ? 2.9 : 2.15) + rnd(-k, k); e[0] += rnd(-k, k); t[1] = lerp(track.Y(P.s + 8), py, .5) + (down ? .7 : 1.15); return [e, t, cam.roll, cam.fv];
  }
  function camera(dt) {
    const c = chase(dt), P = G.P; if (state !== 'menu' && state !== 'count') return aim(...c);
    if (state === 'menu') orbit += dt * (still ? 0 : .22); const wide = W > H, d = wide ? 4.3 : 4.6, h = track.frame(P.s).h, a = h + orbit, p = track.point(P.s, P.x, .78), e = [p[0] + Math.sin(a) * d, p[1] + .75, p[2] + Math.cos(a) * d], f = norm(sub(p, e)), r = norm(cross([0, 1, 0], f)), off = wide ? -1.35 : 0, t = [p[0] + r[0] * off, p[1] + (wide ? .05 : -1.25), p[2] + r[2] * off]; // 菜单里绕着车慢慢转，把车让到没被面板挡住的那边
    if (state === 'menu') return aim(e, t, 0, .95); const k = ease((3 - G.count) / 1.9); aim(e.map((v, i) => lerp(v, c[0][i], k)), t.map((v, i) => lerp(v, c[1][i], k)), 0, lerp(.95, c[3], k));
  }

  // ---------- 把这一刻画出来 ----------
  function drawRider(b) {
    const P = G.P, d = b.s - P.s; if (d < -14 || d > 460) return; const F = track.frame(b.s), gp = track.point(b.s, b.x), plane = d < 90 ? { n: F.u, d: dot(F.u, gp) + .035 } : null, lamp = lampAt(b.s), sh = b.bike, far = d > 60;
    if (b.mode !== 'ride') {
      const s = bikeS(b), x = bikeX(b), Q = track.frame(s), q = track.point(s, x, .16), e = 1 - bikeE(b), pl = plane && { n: Q.u, d: dot(Q.u, track.point(s, x)) + .035 }; ART.bike(mul(mul(mat(Q.r, Q.u, Q.f, q), rotY(b.dw.yaw * (1 - e))), rotZ(1.42)), sh, b.rgb, b.spin, .3, pl, lamp);
      const base = mat(F.r, F.u, F.f, track.point(b.s, b.x, (b.hop || 0) + (b.mode === 'down' ? .3 : 0))); ART.rider(b.mode === 'run' ? mul(base, rotY(b.look2)) : mul(mul(base, rotX(-Math.min(b.dw.t / b.dw.T, 1) * (b.v0 > 25 ? 12.2 : 6))), rotZ(b.dw.yaw * .2)), sh, b.look, b.mode === 'run' ? { run: b.runP } : { fall: b.dw.t * 7 }, plane, lamp); return;
    }
    if (b.inv > 0 && b.me && Math.floor(now * 12) % 2) return; const zr = ART.SHAPES[sh].w[2]; let B = mul(mul(mat(F.r, F.u, F.f, track.point(b.s, b.x, b.y - track.Y(b.s))), rotY(b.vx / Math.max(18, b.v) * .55)), rotZ(b.lean + b.hurt * b.hs * .16)); if (b.whl > .01) B = mul(mul(mul(B, move(0, 0, zr)), rotX(b.whl)), move(0, 0, -zr));
    ART.bike(B, sh, b.rgb, b.spin, clamp(b.vx * .02, -.25, .25), plane, lamp, b.brake); if (b.me && sh === 'scooter') R.add(M.sign.food, B, undefined, null, 3, 0, lamp); if (b.cop) { const on = now * 5 % 1 < .5; R.add(M.siren, B); R.add(M[on ? 'lightR' : 'lightB'], B); }
    let atk = null; if (b.atk) { const a = b.atk, t = a.t, D = a.D; atk = { k: a.k, side: a.side, w: t < 0 ? ease(1 + t / a.wait * .999) : t < D.at ? 1 : 1 - (t - D.at) / (D.dur - D.at), e: t < 0 ? 0 : t < D.at ? ease(t / D.at) : ease(1 - (t - D.at) / (D.dur - D.at)) }; }
    b.head = ART.rider(B, sh, b.look, { atk, weapon: b.weapon, hurt: b.hurt, hurtSide: b.hs, far, look: b.me && b.pull ? b.side * .8 : b.look2 * (b.eng > 0 ? 1 : 0), tuck: b.boost > 0 ? .22 : 0 }, plane, lamp);
  }
  const lampAt = s => track.T.lamp ? Math.exp(-(((s % 40) - 20) ** 2) * .009) * .9 : 0;
  function render(dt) {
    camera(dt); const P = G.P, E = track.T.env, menu = state === 'menu', ci = Math.floor(cam.eye && (P.s - 8) / 200), chunks = []; for (let i = Math.max(0, ci - (menu || state === 'count' ? 1 : 0)); i < ci + 6 && i < track.total; i++) { if (i < ci + 4) track.ready(i); if (track.chunks[i]) chunks.push(track.chunks[i]); }
    if (menu) drawRider(P); else { for (const b of fighters()) drawRider(b);
      for (const c of G.cars) { const d = c.s - P.s; if (d < -16 || d > 640) continue; const F = track.frame(c.s), p = track.point(c.s, c.x); R.add(M.car[c.k], mul(mat(F.r, F.u, F.f, p), rotY(c.way > 0 ? 0 : Math.PI)), c.c, d < 110 ? { n: F.u, d: dot(F.u, p) + .03 } : null, 0, 0, lampAt(c.s)); if (c.k === 'taxi' && d < 120) R.add(M.sign.taxi, mul(mat(F.r, F.u, F.f, p), rotY(c.way > 0 ? 0 : Math.PI)), undefined, null, 3); } }
    for (const w of track.spins) if (w.s > P.s - 150 && w.s < P.s + 900) R.add(M.blade, mul(mul(move(...w.p), rotY(w.h)), rotZ(now * 1.1 + w.o)));
    const hf = track.frame(P.s), hp = track.point(P.s, P.x, P.y - track.Y(P.s) + 1); if (menu) hp[1] -= 50; R.frame({ cam, E, t: now, chunks, backdrop: track.back, water: track.T.sea ? { m: sea, y: track.seaY } : null, head: { p: hp, d: norm([hf.f[0], hf.f[1] - .06, hf.f[2]]), a: [Math.sin(hf.h), Math.cos(hf.h)] }, dotsList: G.dots }); overlay(dt);
  }
  function overlay(dt) { // 压在 3D 上面的一层：名字和血条、蹦字、雨、速度线、警灯
    g.clearRect(0, 0, W, H); if (state === 'menu') return; const P = G.P, u = clamp(Math.min(W, H) / 720, .62, 1.15), playing = state === 'race' || state === 'fin';
    if (track.T.env.wet && !still) { g.strokeStyle = 'rgba(190,205,255,.34)'; g.lineWidth = 1.2; g.beginPath(); for (let i = 0; i < 70; i++) { const a = rnd(TAU), r0 = rnd(.12, .75) * Math.max(W, H), l = 14 + P.v * .9, x = W / 2 + Math.cos(a) * r0, y = H * .42 + Math.sin(a) * r0, k = clamp(P.v / 45, 0, 1), vx = Math.cos(a) * k, vy = Math.sin(a) * k + (1 - k) * 1.2; g.moveTo(x, y); g.lineTo(x + vx * l, y + vy * l); } g.stroke(); }
    if ((P.boost > 0 || P.v > 56) && playing && !still && P.mode === 'ride') { g.strokeStyle = `rgba(255,255,255,${P.boost > 0 ? .5 : .18})`; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 22; i++) { const a = rnd(TAU), r0 = Math.hypot(W, H) * rnd(.32, .46), r1 = r0 + rnd(40, 170); g.moveTo(W / 2 + Math.cos(a) * r0, H * .44 + Math.sin(a) * r0); g.lineTo(W / 2 + Math.cos(a) * r1, H * .44 + Math.sin(a) * r1); } g.stroke(); }
    if (G.hot > .05 && playing) { const on = now * 2.4 % 1 < .5; for (const [x, c] of [[0, on ? '255,40,30' : '40,90,255'], [W, on ? '40,90,255' : '255,40,30']]) { const q = g.createRadialGradient(x, H * .8, 0, x, H * .8, W * .3); q.addColorStop(0, `rgba(${c},${.4 * G.hot})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(0, 0, W, H); } }
    if (G.flash > 0) { const q = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.hypot(W, H) * .55); q.addColorStop(0, 'rgba(210,20,10,0)'); q.addColorStop(1, `rgba(210,20,10,${G.flash * .42})`); g.fillStyle = q; g.fillRect(0, 0, W, H); G.flash -= dt * 2.6; }
    if (P.hp < 32 && playing && P.mode === 'ride') { g.strokeStyle = `rgba(255,60,40,${.35 + Math.sin(now * 9) * .2})`; g.lineWidth = 8; g.strokeRect(0, 0, W, H); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    for (const r of fighters()) { // 对手头上的名字、体力和台词
      const d = r.s - P.s; if (r.me || d < -4 || d > 46 || !playing) continue; const hp = r.mode === 'ride' && r.head ? [r.head[0], r.head[1] + .42, r.head[2]] : track.point(r.s, r.x, 2), q = R.project(hp); if (!q) continue; const x = q[0] * W, y = q[1] * H, z = clamp(16 - d * .1, 11, 16) * Math.max(.85, u), al = clamp((46 - d) / 14, 0, 1); g.globalAlpha = al; g.font = `${z}px ${FONT}`; g.lineWidth = 3.5; g.strokeStyle = 'rgba(12,12,16,.85)';
      if (r.mode === 'ride') { const w = 46 * u + 8, warn = r.atk && r.atk.t < 0 && d < 8; g.fillStyle = 'rgba(12,12,16,.75)'; g.fillRect(x - w / 2 - 1.5, y - 1.5, w + 3, 7); g.fillStyle = r.cop ? '#4f8dff' : r.hp / r.hpMax > .4 ? '#ffc629' : '#ff4a36'; g.fillRect(x - w / 2, y, w * clamp(r.hp / r.hpMax, 0, 1), 4); const t = r.n + ((S.grudge[r.id] || 0) >= 2 ? '（记仇）' : ''); g.strokeText(t, x, y - 11); g.fillStyle = '#fff'; g.fillText(t, x, y - 11); if (warn) { const k = 1 + Math.sin(now * 26) * .15; g.font = `${34 * u * k}px ${FONT}`; g.lineWidth = 6; g.strokeText('！', x, y - 40 * u); g.fillStyle = '#ff4a36'; g.fillText('！', x, y - 40 * u); } }
      if (r.sayT > 0 && d < 45) { g.font = `${15 * Math.max(.9, u)}px ${FONT}`; const w = g.measureText(r.say).width + 20, bx = clamp(x, w / 2 + 6, W - w / 2 - 6), by = y - 46 * Math.max(.9, u); g.fillStyle = '#f7f5ee'; g.beginPath(); g.roundRect ? g.roundRect(bx - w / 2, by - 14, w, 28, 5) : g.rect(bx - w / 2, by - 14, w, 28); g.moveTo(bx - 6, by + 13); g.lineTo(bx, by + 22); g.lineTo(bx + 6, by + 13); g.fill(); g.fillStyle = '#17181c'; g.fillText(r.say, bx, by + 1); }
    }
    g.globalAlpha = 1;
    const put = []; // 已经占了的位置：后来的字碰上了就往上让，而且让了不缩回来
    G.pops = G.pops.filter(p => { p.life -= dt * 1.25; if (p.life <= 0) return false; p.s = Math.max(p.s, P.s + .5); const q = R.project(track.point(p.s, p.x, p.h + (1 - p.life) * .9)); if (!q) return true; const k = p.life > .86 ? lerp(1.5, 1, (1 - p.life) / .14) : 1, z = 34 * u * p.big * k; g.save(); g.globalAlpha = Math.min(1, p.life * 2.4); g.font = `${z}px ${FONT}`; const w = g.measureText(p.t).width / 2 + 8, x = clamp(q[0] * W, w, W - w), y0 = clamp(q[1] * H, 60, H - 60), h = 34 * u * p.big; let y = y0 - (p.up || 0); for (const o of put) if (Math.abs(o.x - x) < o.w + w && Math.abs(o.y - y) < (o.h + h) * .62) y = o.y - (o.h + h) * .62; p.up = y0 - y; put.push({ x, y, w, h }); g.translate(x, y); g.rotate(p.a); g.lineWidth = z * .2; g.strokeStyle = '#17181c'; g.strokeText(p.t, 0, 0); g.fillStyle = p.c; g.fillText(p.t, 0, 0); g.restore(); return true; });
  }

  // ---------- 仪表 ----------
  const txt = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v; }, bar = (id, v) => $(id).style.setProperty('--v', clamp(v, 0, 1).toFixed(3));
  $('dots').innerHTML = FOES.map(f => `<i style="--c:${f.look.jacket}"></i>`).join('') + '<i class="me"></i>'; const dotEls = [...$('dots').children];
  function hud() {
    const P = G.P; txt('rank', String(state === 'fin' ? G.final : G.rank)); txt('time', fmt(P.fin || G.t)); txt('left', `还有 ${Math.max(0, (track.L - P.s) / 1000).toFixed(1)} 公里`); txt('kmh', String(Math.round(P.mode === 'ride' ? P.v * 3 : 0)));
    bar('hp', P.hp / 100); bar('cond', P.cond / 100); $('hp').classList.toggle('low', P.hp < 32); $('cond').classList.toggle('low', P.cond < 35); bar('nBtn', P.nitro / 100); $('nBtn').classList.toggle('ready', P.nitro >= 33); $('nBtn').classList.toggle('fire', P.boost > 0);
    txt('pName', P.mode !== 'ride' ? '跑！' : P.weapon ? WEAPONS[P.weapon].n : '拳'); txt('pUse', P.mode === 'ride' && P.weapon ? `×${P.uses}` : ''); $('pBtn').classList.toggle('armed', !!P.weapon && P.mode === 'ride');
    G.foes.forEach((r, i) => { dotEls[i].style.left = clamp(r.s / track.L, 0, 1) * 100 + '%'; }); dotEls[7].style.left = clamp(P.s / track.L, 0, 1) * 100 + '%';
  }
  const showHud = on => { for (const id of ['hud', 'dash', 'acts']) $(id).classList.toggle('hidden', !on); if (!on) for (const id of ['banner', 'tip', 'count']) $(id).classList.add('hidden'); };

  // ---------- 面板 ----------
  const setPanel = (html, cls) => { panel.className = 'overlay ' + cls; panel.innerHTML = html; panel.scrollTop = 0; const p = panel.querySelector('[data-primary]'); if (p) p.focus({ preventScroll: true }); };
  const RULES = `<details class="how"><summary>怎么玩</summary><ul class="rules"><li>油门自动给，你管方向和动手。8 个人抢名次，前三名过关，开下一条路</li><li>贴近对手出拳；用脚踹能把人蹬进车流、护栏和沟里</li><li>对手头上冒「！」是要动手了，这时候给他一拳，能把家伙抢过来</li><li>对向来车擦身而过、打人、飞坡都攒氮气，攒够一格就能冲</li><li>开坡板车上得去，冲上去就能飞</li><li>摔了要自己跑回去扶车。车损满了就退赛，被交警按住要罚款</li><li>手机：左边按住左右拖是转向，往下拖是刹车；右边三个钮是拳、脚、氮气</li><li>电脑：← → / A D 转向，↓ / S 刹车，J 拳，K 脚，空格氮气；P / Esc 暂停，M 开关音乐</li></ul></details>`;
  function bikeBox() {
    const b = BIKES[show], own = S.own.includes(b.id), st = [['极速', (b.top - 46) / 25], ['起步', (b.acc - 10) / 14], ['转向', (b.turn - .6) / .7], ['耐摔', (b.tough - .4) / 1.3]];
    return `<div class="bikes"><button data-act="prev" aria-label="上一辆">‹</button><div class="bk"><b>${b.n}</b><span>${b.d}</span></div><button data-act="next" aria-label="下一辆">›</button></div><div class="stats">${st.map(([n, v]) => `<span>${n}</span><i style="--v:${clamp(v, .06, 1)}"></i>`).join('')}</div>${own ? '' : `<p class="need">${S.cash >= b.price ? `<button class="btn buy" data-act="buy">${yuan(b.price)} 买下</button>` : `要 ${yuan(b.price)}，还差 ${yuan(b.price - S.cash)}`}</p>`}`;
  }
  function menuHtml() {
    const r = ROUTES[S.route], mad = FOES.filter(f => S.grudge[f.id]).sort((a, b) => S.grudge[b.id] - S.grudge[a.id])[0];
    return `<h1 class="logo">暴力摩托</h1><div class="cash">奖金 <b>${yuan(S.cash)}</b></div>
      <div class="lvls" role="group" aria-label="难度">${LEVELS.map((l, i) => `<button data-lvl="${i}" aria-pressed="${i === S.level}"${openLevel(i) ? '' : ' disabled'}>${l.n}</button>`).join('')}</div>
      <div class="routes" role="group" aria-label="选路线">${ROUTES.map((q, i) => { const b = S.best[key(S.level, i)], ok = openRoute(S.level, i); return `<button class="rt ${q.theme}" data-route="${i}" aria-pressed="${i === S.route}"${ok ? '' : ' disabled'}><b>${q.n}</b><span>${ok ? b ? `最好第 ${b}` : '没跑过' : '没解锁'}</span></button>`; }).join('')}</div>
      <p class="rd">${r.d}。${(r.len / 1000).toFixed(1)} 公里，第一名\u00a0${yuan(PRIZE[0] * r.pay * LEVELS[S.level].pay)}</p>${bikeBox()}
      <div class="btns"><button class="btn" data-act="start" data-primary>出发</button>${HOME}</div>${Coins.bag('moto')}${mad ? `<p class="quip"><b>${mad.n}</b>${mad.mad2}</p>` : ''}${toggleHtml()}${RULES}`;
  }
  const lookBike = () => { const b = BIKES[show]; Object.assign(G.P, { bike: b.id, color: b.color, rgb: ART.col(b.color) }); };
  function showMenu() { state = 'menu'; engine(false); snd.rate(1); newRace(); showHud(false); show = BIKES.findIndex(b => b.id === S.bike); setPanel(menuHtml(), 'side'); lookBike(); }
  const redrawMenu = () => { const y = panel.scrollTop, open = panel.querySelector('.how')?.open; panel.innerHTML = menuHtml(); panel.scrollTop = y; if (open) panel.querySelector('.how').open = true; };
  function browse(d) { show = (show + d + BIKES.length) % BIKES.length; if (S.own.includes(BIKES[show].id)) { S.bike = BIKES[show].id; save(); } lookBike(); redrawMenu(); panel.querySelector(`[data-act="${d < 0 ? 'prev' : 'next'}"]`).focus({ preventScroll: true }); }
  let lastCount = '';
  function start() {
    engine(false); newRace(); state = 'count'; G.count = 3; lastCount = ''; panel.classList.add('hidden'); showHud(true); hud(); steer.id = null; steer.v = 0; steer.brake = false; orbit = 2.2; cam.back = 5; cam.x = G.P.x; $('count').classList.remove('hidden'); bannerT = 0; $('banner').classList.add('hidden'); $('tip').classList.add('hidden');
    if (Coins.use('bat')) { G.P.weapon = 'bat'; G.P.uses = USES; }
  }
  function countdown(dt) { G.count -= dt; const t = G.count > 0 ? String(Math.ceil(G.count)) : '走！'; if (t !== lastCount) { lastCount = t; $('count').textContent = t; sfx.beep(t === '走！'); $('count').classList.remove('pop'); void $('count').offsetWidth; $('count').classList.add('pop'); } if (G.count <= 0) { state = 'race'; G.hideCount = .7; tip('go', touch ? '左边按住左右拖转向，右边按钮动手' : '← → 转向，J 出拳，K 出脚，空格氮气'); } }
  function pause() { if (state !== 'race' && state !== 'count') return; G.paused = state; state = 'pause'; engine(false); for (const k in keys) keys[k] = false; steer.v = 0; steer.brake = false; steer.id = null; setPanel(`<h2>歇会儿</h2><p>第 ${G.rank} 名，打翻 ${G.P.kos} 个，用时 ${fmt(G.t)}</p><div class="btns"><button class="btn" data-act="resume" data-primary>继续</button><button class="btn alt" data-act="start">重跑</button><button class="btn alt" data-act="menu">回车库</button></div>${toggleHtml()}${RULES}`, 'mid'); }
  function resume() { if (state !== 'pause') return; state = G.paused; panel.classList.add('hidden'); T0 = performance.now(); }
  function end(how) { // 结算：名次奖金 + 打翻的人 - 修车 - 罚款
    if (state === 'over') return; state = 'over'; engine(false); snd.rate(1); const P = G.P, r = ROUTES[S.route], L = G.L, fin = how === 'fin', rank = fin ? G.final : 8, mul2 = r.pay * L.pay, first = fin && rank <= 3 && !passed(S.level, S.route);
    const kos = G.log.filter(k => !k.cop).length, cops = G.log.length - kos, rows = []; if (fin) rows.push([`第 ${rank} 名`, PRIZE[rank - 1] * mul2]); if (kos) rows.push([`打翻 ${kos} 个对手`, kos * KO_PAY * L.pay]); if (cops) rows.push(['打翻交警', cops * COP_PAY * L.pay]); const fix = Math.round((100 - P.cond) * FIX); if (fix) rows.push(['修车', -fix]); if (how === 'bust') rows.push(['罚款', -FINE]);
    const sum = Math.round(rows.reduce((a, q) => a + q[1], 0)), old = S.cash; S.cash = Math.max(0, S.cash + sum); S.kos += G.log.length; S.races++; let nb = false; if (fin) { const k = key(S.level, S.route); S.best[k] = Math.min(S.best[k] || 9, rank); nb = !S.time[k] || P.fin < S.time[k]; if (nb) S.time[k] = +P.fin.toFixed(1); }
    const played = S.route, lvl = S.level, lastOne = first && played === ROUTES.length - 1; save(); const coins = Coins.finish('moto', { rank, out: !fin, level: lvl, kos: G.log.length, done: fin ? 1 : 0, top3: fin && rank <= 3 ? 1 : 0 });
    const est = q => q.fin || G.t + (track.L - q.s) / Math.max(30, L.speed * q.f), board = [P, ...G.foes].map(q => ({ n: q.n, me: q.me, t: q.me ? P.fin : est(q) })).sort((a, b) => a.t - b.t), next = fin && rank <= 3 && played < ROUTES.length - 1, can = BIKES.find(b => !S.own.includes(b.id) && b.price <= S.cash && b.price > old);
    const title = how === 'bust' ? '被交警按住了' : how === 'wreck' ? '车散架了' : rank === 1 ? '第一名！' : `第 ${rank} 名`, line = how === 'bust' ? '摔倒的时候别让交警靠近' : how === 'wreck' ? '车损满了就得退赛，少摔几次' : lastOne ? (lvl < 2 ? `五条路全过，${LEVELS[lvl + 1].n}开了` : '五条路全拿下，没人敢跟你比了') : rank <= 3 ? (next ? (first ? `新路开了：${ROUTES[played + 1].n}` : '过关') : '过关') : '前三名才能开下一条路';
    showHud(false); setPanel(`<h2>${title}</h2><p>${line}</p>${fin ? `<p class="big">${fmt(P.fin)}${nb ? '<small>新纪录</small>' : ''}</p>` : ''}<dl class="bill">${rows.map(([n, v]) => `<div><dt>${n}</dt><dd class="${v < 0 ? 'out' : ''}">${v < 0 ? '−' : '+'}${yuan(Math.abs(v))}</dd></div>`).join('')}<div class="sum"><dt>现在有</dt><dd>${yuan(S.cash)}</dd></div></dl>${can ? `<p class="need">钱够买${can.n}了</p>` : ''}${coins}
      <div class="btns">${next ? '<button class="btn" data-act="nextRoute" data-primary>跑下一条</button><button class="btn alt" data-act="start">再跑一次</button>' : '<button class="btn" data-act="start" data-primary>再跑一次</button>'}<button class="btn alt" data-act="menu">回车库</button></div>${Coins.bag('moto')}${fin ? `<ol class="res">${board.map((q, i) => `<li class="${q.me ? 'me' : ''}"><span>${i + 1}. ${q.n}</span><span>${fmt(q.t)}</span></li>`).join('')}</ol>` : ''}`, 'side');
  }
  panel.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; if (b.dataset.route) { S.route = +b.dataset.route; save(); newRace(); lookBike(); redrawMenu(); panel.querySelector(`[data-route="${S.route}"]`).focus({ preventScroll: true }); return; }
    if (b.dataset.lvl) { S.level = +b.dataset.lvl; while (!openRoute(S.level, S.route)) S.route--; save(); newRace(); lookBike(); redrawMenu(); return; }
    const a = b.dataset.act; if (!a) return; if (a === 'start') start(); else if (a === 'resume') resume(); else if (a === 'menu') showMenu(); else if (a === 'prev') browse(-1); else if (a === 'next') browse(1); else if (a === 'nextRoute') { S.route++; save(); start(); }
    else if (a === 'buy') { const k = BIKES[show]; if (S.cash >= k.price && !S.own.includes(k.id)) { S.cash -= k.price; S.own.push(k.id); S.bike = k.id; save(); sfx.buy(); lookBike(); redrawMenu(); } } else snd.click(a);
  });

  // ---------- 操作 ----------
  const KEYS = { arrowleft: 'l', a: 'l', arrowright: 'r', d: 'r', arrowdown: 'b', s: 'b' };
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase(), on = e.target.closest && e.target.closest('button,a,summary');
    if (k === 'm') { if (!e.repeat) snd.toggleMusic(); return; } if (k === 'p' || k === 'escape') { if (e.repeat) return; if (state === 'pause') resume(); else pause(); return; }
    if (state === 'menu' && !panel.classList.contains('hidden')) { if (k === 'arrowleft') { browse(-1); e.preventDefault(); } else if (k === 'arrowright') { browse(1); e.preventDefault(); } else if (k === 'enter' && !on) start(); return; }
    if (state !== 'race' && state !== 'count') return; if (KEYS[k]) { keys[KEYS[k]] = true; e.preventDefault(); } if (e.repeat) { if (k === ' ') e.preventDefault(); return; }
    if (k === 'j' || k === 'z') act('punch'); else if (k === 'k' || k === 'x') act('kick'); else if (k === ' ' || k === 'shift' || k === 'l') { nitro(); e.preventDefault(); }
  });
  addEventListener('keyup', e => { const k = KEYS[e.key.toLowerCase()]; if (k) keys[k] = false; }); addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  // 手机：按住左边拖动转向，往下拖刹车。拖过头时起点跟着手指走，回拉马上有反应
  fx.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' || steer.id !== null) return; steer.id = e.pointerId; steer.x0 = e.clientX; steer.y0 = e.clientY; try { fx.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault(); });
  fx.addEventListener('pointermove', e => { if (e.pointerId !== steer.id) return; const R0 = 52, dx = e.clientX - steer.x0; if (Math.abs(dx) > R0) steer.x0 = e.clientX - Math.sign(dx) * R0; steer.v = clamp((e.clientX - steer.x0) / R0, -1, 1); if (Math.abs(steer.v) < .08) steer.v = 0; steer.brake = e.clientY - steer.y0 > 58; });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) fx.addEventListener(ev, e => { if (e.pointerId === steer.id) { steer.id = null; steer.v = 0; steer.brake = false; } });
  for (const [id, f] of [['pBtn', () => act('punch')], ['kBtn', () => act('kick')], ['nBtn', nitro]]) { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); f(); }); b.addEventListener('click', e => { if (!e.detail) f(); }); }
  for (const [id, f] of [['pauseBtn', pause], ['musBtn', () => snd.toggleMusic()], ['mute', () => snd.toggleSfx()]]) $(id).addEventListener('click', e => { f(); e.currentTarget.blur(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  // ---------- 每一帧 ----------
  let idle = 0;
  function frame(ts) {
    requestAnimationFrame(frame); const real = (ts - T0) / 1000, dt0 = clamp(real, 0, .1); T0 = ts; if (state === 'pause') return; now = ts / 1000;
    let dt = dt0; if (G.slow > 0) { G.slow -= dt0; dt *= G.slowK; } if (state === 'count') countdown(dt0); if (state === 'race' || state === 'fin') { for (let n = Math.ceil(dt / .026), i = 0; i < n && state !== 'over'; i++) update(dt / n); if (state !== 'over') hud(); }
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt0 * 1.9); if (bannerT > 0 && (bannerT -= dt0) <= 0) $('banner').classList.add('hidden'); if (G.tipT > 0 && (G.tipT -= dt0) <= 0) $('tip').classList.add('hidden'); if (G.hideCount > 0 && (G.hideCount -= dt0) <= 0) $('count').classList.add('hidden');
    for (const d of G.dots) { d.life -= dt * d.k; d.v[1] -= d.g * dt; for (let i = 0; i < 3; i++) d.p[i] += d.v[i] * dt; d.r += d.grow * dt; d.a0 = d.a0 || d.a; d.a = d.a0 * Math.max(0, d.life); } if (G.dots.length) G.dots = G.dots.filter(d => d.life > 0);
    if (idle < track.total && (++frames % 2)) { while (idle < track.total && track.chunks[idle]) idle++; track.ready(idle); } if (idle >= track.total && !track.chunks[track.total - 1]) idle = 0; // 趁空闲把后面的路一块一块先搭好
    render(dt0); if ((state === 'race' || state === 'count') && real < .4) { slowN = Math.max(0, slowN + (real > .06 ? 4 : real > .025 ? 1 : -1)); if (slowN > 45 && qual > .45) { qual = Math.max(.45, qual * (real > .06 ? .62 : .82)); slowN = 0; resize(); } } // 带不动就把画面调糊一点，保流畅；卡得厉害就多降一点
  }
  addEventListener('resize', resize); resize(); showMenu(); snd.open(10); requestAnimationFrame(t => { T0 = t; frame(t); });
})();
