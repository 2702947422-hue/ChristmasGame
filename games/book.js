// 旧书店夜战：画面、操作、存档和声音。规则和数值在 book-core.js，角色在 book-art.js。
{
  const { $, clamp, store, HOME } = Kit, { COLS, ROWS, MAX_LV, SP, TOOLS, FOES, PERKS } = BookCore, ART = { ...BookArt.TOOLS, ...BookArt.FOES }, INK = BookArt.INK;
  const cv = $('c'), ctx = cv.getContext('2d'), panel = $('panel'), show = Kit.shower(panel), snd = Kit.sound(panel);
  const KEYS = Object.keys(TOOLS), FONT = '"ZCOOL KuaiLe","PingFang SC","Microsoft YaHei",sans-serif', TAU = Math.PI * 2;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- 存档：rec 最好成绩，save 没打完的一局（每波开始前存一次） ----------
  const KEY = 'book-night', obj = v => v && typeof v === 'object' ? v : {};
  const rec = Object.assign({ best: 0, kills: 0, top: 0, runs: 0 }, obj(store.get(KEY, null)));
  const loadRun = () => { const s = store.get(KEY + '-run', null); return s && s.wave > 0 && Array.isArray(s.grid) && s.grid.length <= COLS * ROWS ? s : null; };
  const saveRun = () => { if (G && (G.state === 'rest' || G.state === 'pick') && state !== 'menu') store.set(KEY + '-run', { ...G.dump(), was }); };
  const dropRun = () => store.set(KEY + '-run', null);

  // ---------- 画面尺寸：棋盘用 686×360 的坐标，按屏幕缩放。左边柜台，右边大书，敌人从右往左走 ----------
  const BW = 686, BH = 360, CW = 66, BX = 84, BY = 15, BE = BX + ROWS * CW; // BX 柜台边，BE 书页边
  const PX = d => BE - d * CW, LY = c => BY + (c + .5) * CW, BTN = { x: 7, y: 262, w: 72, h: 90 }; // PX 离大书 d 格的横坐标，LY 第 c 排正中的纵坐标
  // 转 90 度画：里面的「上」就是屏幕的右，横坐标 0 到 BH，纵坐标 0 是大书那边，BW 是柜台那边
  const turn = c => { c.translate(BW, 0); c.rotate(Math.PI / 2); };
  let W, H, DPR, S = 1, OX = 0, OY = 0, back = null, G = null, state = 'menu', speed = 1;
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    const y0 = $('top').getBoundingClientRect().bottom + 4, y1 = $('dock').getBoundingClientRect().top - 4;
    S = Math.max(.3, Math.min((W - 6) / BW, (y1 - y0) / BH, 2)); OX = (W - BW * S) / 2; OY = y0 + (y1 - y0 - BH * S) / 2; back = paintBack(); cache.clear();
  }
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
  const ink = (c, fill, w = 3) => { if (fill) { c.fillStyle = fill; c.fill(); } if (w) { c.strokeStyle = INK; c.lineWidth = w; c.lineJoin = c.lineCap = 'round'; c.stroke(); } };

  // 不动的背景画一次存起来：整屏的书架，中间是书桌、草稿纸格子、摊开的大书和柜台
  function paintBack() {
    const o = document.createElement('canvas'); o.width = cv.width; o.height = cv.height; const c = o.getContext('2d'), r = Kit.rng(77); c.scale(DPR, DPR);
    c.fillStyle = '#3a2a78'; c.fillRect(0, 0, W, H); const cols = ['#ff6b6b', '#ffb52e', '#35d0c0', '#5b8cff', '#a04be0', '#ff8fc0', '#7bd35a'];
    for (let y = 0; y < H; y += 92) { c.fillStyle = '#2b1d5c'; c.fillRect(0, y + 78, W, 14); for (let x = -4; x < W;) { const w = 13 + r() * 15, h = 46 + r() * 28; c.fillStyle = cols[r() * 7 | 0]; c.globalAlpha = .42; rr(c, x, y + 78 - h, w, h, 3); c.fill(); c.globalAlpha = .28; c.fillStyle = '#fff'; c.fillRect(x + 3, y + 78 - h * .8, w - 6, 4); c.globalAlpha = 1; x += w + 2; } }
    c.translate(OX, OY); c.scale(S, S);
    rr(c, 1, 1, BW - 36, BH - 2, 18); ink(c, '#ffb85c', 5); c.save(); c.clip(); c.strokeStyle = '#ef9a3c'; c.lineWidth = 2; for (let y = 14; y < BH; y += 23) { c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(220, y + r() * 8 - 4, 440, y + r() * 8 - 4, BW, y); c.stroke(); } c.restore();
    for (let i = 0; i < ROWS; i++) for (let j = 0; j < COLS; j++) {
      const x = BX + i * CW, y = BY + j * CW, d = (i + j) % 2; rr(c, x + 1.5, y + 1.5, CW - 3, CW - 3, 8); c.fillStyle = d ? '#fff8df' : '#dff4ff'; c.fill(); c.strokeStyle = d ? '#f0dcae' : '#bfe0f2'; c.lineWidth = 1.5; c.stroke();
      for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(x + 8, y + k * 16.5); c.lineTo(x + CW - 8, y + k * 16.5); c.stroke(); }
    }
    // 大书
    c.save(); turn(c);
    c.beginPath(); c.moveTo(8, 22); c.quadraticCurveTo(95, -4, 180, 18); c.quadraticCurveTo(265, -4, 352, 22); c.lineTo(354, 70); c.quadraticCurveTo(265, 52, 180, 74); c.quadraticCurveTo(95, 52, 6, 70); c.closePath(); ink(c, '#e23b4e', 5);
    c.beginPath(); c.moveTo(16, 18); c.quadraticCurveTo(98, -8, 180, 14); c.quadraticCurveTo(262, -8, 344, 18); c.lineTo(345, 62); c.quadraticCurveTo(262, 44, 180, 66); c.quadraticCurveTo(98, 44, 15, 62); c.closePath(); ink(c, '#fffaea', 3.5);
    c.beginPath(); c.moveTo(180, 14); c.lineTo(180, 66); ink(c, null, 3); c.strokeStyle = '#d8cfae'; c.lineWidth = 2; for (let i = 0; i < 3; i++) for (const d of [-1, 1]) { c.beginPath(); c.moveTo(180 + d * 14, 24 + i * 12); c.quadraticCurveTo(180 + d * 82, 6 + i * 12, 180 + d * 150, 24 + i * 12); c.stroke(); }
    for (let i = 0; i < COLS; i++) { c.beginPath(); c.ellipse(LY(i), 44 - Math.abs(i - 2) % 2 * 6, 22, 9, 0, 0, TAU); c.fillStyle = '#4b35b0'; c.fill(); for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(LY(i) - 24 + r() * 48, 34 + r() * 22, 1.5 + r() * 2.5, 0, TAU); c.fill(); } }
    c.restore();
    // 柜台
    rr(c, 3, 3, BX - 6, BH - 6, 14); ink(c, '#8b2fc9', 4.5); rr(c, BX - 16, 3, 13, BH - 6, 7); ink(c, '#b565ea', 4);
    if (W < 560 && H > W && H - OY - BH * S > 150) { c.fillStyle = '#fff'; c.globalAlpha = .8; c.font = `${Math.round(15 / S)}px ${FONT}`; c.textAlign = 'center'; c.fillText('手机横过来，棋盘更大', BW / 2, BH + 26 / S); }
    return o;
  }

  // ---------- 提示、飘字和特效 ----------
  let fx = [], decals = [], flying = [], pops = [], banner = null, shake = 0, msg = null, sel = null, pickU = null, drag = null, hover = null, T = 0, flipT = 0, coinPop = 0;
  const say = (text, t = 2) => { banner = { text, life: t, t }; };
  const tell = (text, t = 2.2) => { msg = { text, t }; bar(); };
  const pop = (x, y, text, col = '#ffe14d', z = 17) => { if (pops.length < 26) pops.push({ x, y, text, col, z, life: 1 }); };
  const bits = (x, y, n, cols, v = 130) => { if (fx.length > 170) return; for (let i = 0; i < (calm ? n / 3 : n); i++) { const a = Math.random() * TAU, q = v * (.4 + Math.random() * .8); fx.push({ k: 'bit', x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - 60, r: 2 + Math.random() * 3.5, c: cols[i % cols.length], life: 1, sp: 1.6 }); } };
  // 同一种声音隔一小会儿才响一次，敌人再多也不吵
  const quiet = {}; const sound = (id, gap, f) => { const n = performance.now(); if (n - (quiet[id] || 0) > gap) { quiet[id] = n; f(); } };
  const COL = { blot: ['#5b6cff', '#8f9bff'], comma: ['#ff5fb0', '#ffc21a', '#35d0c0'], dict: ['#a04be0', '#c78cff'], plane: ['#2fb4ff', '#fff'], quest: ['#ff8a1f', '#ffc21a'], king: ['#6a35d9', '#ffe14d', '#5b6cff'] };

  const ON = {
    place: e => { bits(PX(e.r + .5), LY(e.c) + 17, 7, ['#fff', '#ffe14d'], 80); sound('place', 40, () => snd.slide(260, 420, .09, 'triangle', .13)); saveRun(); },
    up: e => { fx.push({ k: 'ring', x: PX(e.r + .5), y: LY(e.c) + 3, r: 40, c: '#ffe14d', life: 1, sp: 2 }); bits(PX(e.r + .5), LY(e.c) - 3, 10, ['#ffe14d', '#ff8fc0', '#35d0c0'], 120); pop(PX(e.r + .5), LY(e.c) - 25, e.lv === SP ? '学会新本事！' : `${e.lv} 级`, '#fff'); sound('up', 60, () => snd.seq([523, 659, 784 + e.lv * 40], .06, 'triangle', .12)); saveRun(); },
    sell: e => { pop(PX(e.r + .5), LY(e.c) - 9, `+${e.p}`); snd.seq([660, 440], .07); saveRun(); }, move: () => { snd.slide(320, 380, .08, 'triangle', .1); saveRun(); },
    tip: e => { pop(BW / 2, 110, `开得早，赏 ${e.p}`); },
    wave: e => { say(e.boss ? `第 ${e.n} 波：墨水大王来了！` : `第 ${e.n} 波`, e.boss ? 2.6 : 1.5); e.boss ? snd.seq([196, 185, 175, 131], .16, 'sawtooth', .07) : snd.seq([392, 523], .1); bar(); },
    clear: e => { say(`守住了！+${e.p} 铜板`, 2); snd.seq([523, 659, 784, 1047], .09); if (e.n > rec.best) { rec.best = e.n; store.set(KEY, rec); } saveRun(); if (G.state === 'pick') setTimeout(() => state === 'play' && G.state === 'pick' && showPick(), 750); },
    fix: e => bits(PX(e.r + .5), LY(e.c) - 3, 2, ['#9cf0b0'], 50), perk: () => saveRun(),
    nail: () => sound('nail', 85, () => snd.slide(900, 300, .045, 'square', .025)), tick: e => { if (fx.length < 120) fx.push({ k: 'spark', x: PX(e.y), y: LY(e.x), life: 1, sp: 6, a: Math.random() * 3 }); },
    sneeze: () => sound('sneeze', 260, () => { snd.slide(300, 520, .1, 'triangle', .05); snd.slide(700, 160, .14, 'sawtooth', .035, .1); }),
    splat: e => { fx.push({ k: 'splat', x: PX(e.y), y: LY(e.x) + 14, r: e.r * CW, life: 1, sp: .9, a: Math.random() * 6 }); },
    fuse: () => sound('fuse', 200, () => snd.slide(180, 640, .5, 'triangle', .05)),
    boom: e => { fx.push({ k: 'boom', x: PX(e.r + .5), y: LY(e.c), r: (e.rad + .1) * CW, life: 1, sp: 2.4 }); shake = Math.min(7, shake + 2.4); sound('boom', 110, () => { snd.slide(210, 45, .26, 'square', .07); snd.slide(90, 40, .3, 'sine', .2); }); },
    beam: e => { fx.push({ k: 'beam', x: LY(e.c) - 11, y: BW - PX(e.r + .5) - 14, w: e.wide ? 1 : 0, life: 1, sp: 1.7 }); sound('beam', 160, () => snd.slide(1300, 620, .22, 'triangle', .05)); },
    whip: e => { fx.push({ k: 'whip', x: LY(e.c), y: BW - PX(e.r + .5) - 29, life: 1, sp: 3 }); sound('whip', 100, () => snd.slide(160, 760, .1, 'triangle', .13)); },
    book: e => { flying.push({ k: 'bookfall', x: PX(e.y), y: LY(e.x), vx: 90 * (Math.random() < .5 ? -1 : 1), vy: -170, a: 0, va: 8, life: 1.2 }); pop(PX(e.y), LY(e.x) - 24, '？！', '#fff', 20); sound('book', 80, () => snd.seq([220, 165], .06, 'square', .05)); },
    crit: e => pop(PX(e.y), LY(e.x) - 10, '正中！', '#ff8a5c', 15),
    die: e => {
      const x = PX(e.y), y = LY(e.x); bits(x, y, e.k === 'king' ? 50 : e.k === 'comma' ? 4 : 8, COL[e.k], e.k === 'king' ? 260 : 130); coinPop = 1;
      if (decals.length > 40) decals.shift(); decals.push({ x, y: y + 16, r: e.k === 'king' ? 44 : 9 + Math.random() * 9, c: COL[e.k][e.k === 'comma' ? e.var : 0], a: Math.random() * 6, life: 1 });
      if (flying.length < 22) flying.push({ k: e.k, var: e.var, x, y: y + 20, vx: (Math.random() - .5) * 260, vy: -260 - Math.random() * 130, a: 0, va: (Math.random() < .5 ? -1 : 1) * (7 + Math.random() * 7), life: 1.3 });
      if (e.k !== 'comma' || Math.random() < .3) pop(x, y - 16, `+${e.p}`); sound('die', 55, () => snd.slide(520 + Math.random() * 260, 150, .13, 'triangle', .085)); if (e.k === 'king') { shake = 12; say('墨水大王被打跑了！', 2.2); snd.seq([392, 523, 659, 784, 1047], .1, 'triangle', .16); }
    },
    burp: e => { fx.push({ k: 'ring', x: PX(e.y), y: LY(e.x), r: 90, c: '#8f9bff', life: 1, sp: 1.6 }); pop(PX(e.y), LY(e.x) - 50, '嗝！', '#fff', 26); snd.slide(130, 62, .4, 'sawtooth', .13); },
    gone: e => { bits(PX(e.r + .5), LY(e.c) + 3, 14, [BookArt.TOOLS[e.k].col, '#fff'], 150); shake = Math.min(6, shake + 2); if (pickU && pickU.c === e.c && pickU.r === e.r) { pickU = null; bar(); } sound('gone', 120, () => snd.slide(330, 80, .22, 'sawtooth', .07)); },
    leak: e => { shake = 9; fx.push({ k: 'red', life: 1, sp: 1.6 }); bits(BX - 8, LY(e.x), 16, COL[e.k]); pop(BX + 40, LY(e.x) - 8, `柜台被弄脏 -${e.n}`, '#ff9d9d'); snd.seq([220, 165], .1, 'sawtooth', .08); },
    flip: () => { flipT = 1; shake = 6; snd.slide(200, 900, .5, 'triangle', .14); snd.slide(120, 420, .5, 'sawtooth', .04); }, over: () => gameOver(),
  };

  // ---------- 顶上和底下的条 ----------
  const btn = (act, t, cls = '', dis = false) => `<button class="mini ${cls}" data-do="${act}"${dis ? ' disabled' : ''}>${t}</button>`;
  let barKey = '';
  function bar() { // 底下的说明条：选中了谁就说谁
    let h = ''; if (!G) return;
    if (msg) h = `<span class="tip warn">${msg.text}</span>`;
    else if (pickU && G.at(pickU.c, pickU.r)) {
      const u = G.at(pickU.c, pickU.r), p = G.price(u.k, u.lv), all = G.allPrice(u.k), many = G.grid.filter(q => q && q.k === u.k).length > 1;
      h = `<span class="tip"><b>${ART[u.k].n} ${u.lv} 级</b><small>${u.lv < SP ? `${SP} 级：${TOOLS[u.k].up}` : TOOLS[u.k].up}</small></span>${u.lv >= MAX_LV ? '<span class="full">满级</span>' : btn('up', `升级<small>${p}</small>`, 'go', G.coins < p)}${many && all ? btn('all', `同类都升<small>${all}</small>`, '', G.coins < p) : ''}${btn('sell', `收回<small>+${G.back(u)}</small>`, 'soft')}`;
    } else if (sel) h = `<span class="tip"><b>${ART[sel].n}：${TOOLS[sel].tip}</b><small>点格子摆下，按住划过去能连着摆；点同一种就升级</small></span>${btn('off', '放下', 'soft')}`;
    else h = `<span class="tip"><b>${G.grid.some(Boolean) ? '点场上的文具可以升级、收回' : '铜板管够，随便摆！'}</b><small>${G.grid.some(Boolean) ? '拖到同种同级的上面就合并' : '先点下面的文具，再点上面的格子'}</small></span>`;
    if (h !== barKey) { barKey = h; $('bar').innerHTML = h; }
  }
  const cards = $('cards'); cards.innerHTML = KEYS.map((k, i) => `<button class="card" data-k="${k}" title="${ART[k].n}（${i + 1}）" aria-pressed="false"><canvas width="128" height="120" aria-hidden="true"></canvas><b>${ART[k].n}</b><span></span></button>`).join('');
  const portrait = (el, k, o = {}) => { const c = el.getContext('2d'), z = Math.min(el.width / 104, el.height * .92 / (k === 'king' ? 120 : 100)); c.clearRect(0, 0, el.width, el.height); c.save(); c.translate(el.width / 2, el.height * .92); c.scale(z, z); ART[k].draw(c, 1, Object.assign({ act: 0, hurt: 0, hp: 1 }, o)); c.restore(); };
  for (const b of cards.children) portrait(b.querySelector('canvas'), b.dataset.k);
  let hudKey = '';
  function hud() {
    const rest = G.state === 'rest', left = G.rest === Infinity ? '' : ` ${Math.ceil(G.rest)}`, key = [G.coins, G.wave, G.state, left, Math.round(G.progress() * 50), sel, speed].join(); if (key === hudKey) return; hudKey = key;
    $('cash').textContent = G.coins > 999999 ? `${(G.coins / 10000).toFixed(0)}万` : G.coins; const w = $('wave'); w.disabled = !rest; w.classList.toggle('go', rest);
    w.innerHTML = rest ? (G.wave === 1 && G.rest === Infinity ? '开门营业' : `第 ${G.wave} 波${left ? `<small>${left} 秒</small>` : ''}`) + ' ▶' : `第 ${G.wave} 波<i style="width:${Math.round(G.progress() * 100)}%"></i>`;
    $('fast').textContent = `${speed}×`; for (const b of cards.children) { const p = G.price(b.dataset.k); b.lastChild.textContent = p; b.classList.toggle('poor', G.coins < p); b.classList.toggle('on', sel === b.dataset.k); b.setAttribute('aria-pressed', sel === b.dataset.k); }
    bar();
  }

  // ---------- 操作 ----------
  const spot = e => { const x = (e.clientX - OX) / S, y = (e.clientY - OY) / S, c = Math.floor((y - BY) / CW), r = Math.floor((BE - x) / CW); return { x, y, c, r, ok: c >= 0 && c < COLS && r >= 0 && r < ROWS }; };
  const WHY = { poor: '铜板不够了，打跑墨水怪就有', busy: '这里有别的文具了', max: '已经满级了' };
  const choose = k => { sel = sel === k ? null : k; pickU = null; msg = null; bar(); };
  function put(p, quietly) { const w = G.place(sel, p.c, p.r); if (w !== 'new' && w !== 'up' && !quietly) { tell(WHY[w] || ''); snd.seq([196], .08, 'square', .05); } return w; }
  const doFlip = () => { if (state !== 'play') return; if (!G.flip()) tell(G.state === 'fight' ? '还没攒满，再打跑一些墨水怪' : '等墨水怪来了再翻'); };
  cv.addEventListener('pointerdown', e => {
    if (state !== 'play' || G.state === 'pick' || drag) return; const p = spot(e); msg = null;
    if (p.x > BTN.x && p.x < BTN.x + BTN.w && p.y > BTN.y && p.y < BTN.y + BTN.h) return doFlip();
    if (!p.ok) { pickU = null; bar(); return; } const u = G.at(p.c, p.r);
    if (sel && (!u || u.k === sel)) { put(p); drag = { id: e.pointerId, paint: true, c: p.c, r: p.r }; hover = p; } else if (u) { sel = null; drag = { id: e.pointerId, c: p.c, r: p.r, x: p.x, y: p.y, u, was: pickU && pickU.c === p.c && pickU.r === p.r }; pickU = { c: p.c, r: p.r }; } else pickU = null; bar();
  });
  cards.addEventListener('pointerdown', e => { const b = e.target.closest('.card'); if (!b || state !== 'play' || drag) return; const q = e.target; if (q.hasPointerCapture && q.hasPointerCapture(e.pointerId)) q.releasePointerCapture(e.pointerId); const p = spot(e); drag = { id: e.pointerId, card: b.dataset.k, x: p.x, y: p.y }; });
  addEventListener('pointermove', e => {
    if (state !== 'play') return; const p = spot(e); hover = p; if (!drag || drag.id !== e.pointerId) return;
    if (drag.paint) { if (p.ok && (p.c !== drag.c || p.r !== drag.r)) { drag.c = p.c; drag.r = p.r; if (sel && !G.at(p.c, p.r)) put(p, true); } return; }
    if (!drag.moved && Math.hypot(p.x - drag.x, p.y - drag.y) > 12) { drag.moved = true; if (drag.card) { sel = drag.card; pickU = null; bar(); } }
  });
  function drop(e, cancel) {
    if (!drag || drag.id !== e.pointerId) return; const d = drag, p = spot(e); drag = null; if (e.pointerType !== 'mouse') hover = null; if (state !== 'play' || cancel) return;
    if (d.card) { if (!d.moved) choose(d.card); else if (p.ok) { put(p); } }
    else if (!d.paint) { if (!d.moved) { if (d.was) pickU = null; } else if (p.ok && G.at(d.c, d.r) === d.u) { G.move(d.c, d.r, p.c, p.r); pickU = null; } } bar();
  }
  addEventListener('pointerup', e => drop(e)); addEventListener('pointercancel', e => drop(e, true));
  cards.addEventListener('click', e => { const b = e.target.closest('.card'); if (b && e.detail === 0 && state === 'play') choose(b.dataset.k); }); // 键盘按下的
  $('bar').addEventListener('click', e => {
    const b = e.target.closest('[data-do]'); if (!b || state !== 'play') return; const a = b.dataset.do; if (a === 'off') sel = null;
    if (pickU) { const { c, r } = pickU, u = G.at(c, r); if (u && a === 'up') G.upgrade(c, r); if (u && a === 'all') { const n = G.upgradeAll(u.k); if (n) pop(BW / 2, 130, `${n} 个${ART[u.k].n}升级了`, '#fff', 20); } if (u && a === 'sell') { G.sell(c, r); pickU = null; } } bar();
  });
  $('wave').onclick = () => { if (state === 'play' && G.state === 'rest') { if (!G.grid.some(Boolean)) return tell('先摆几个文具再开门'); G.start(); } };
  $('fast').onclick = () => { speed = speed % 3 + 1; }; $('pauseBtn').onclick = () => pause(); $('musBtn').onclick = snd.toggleMusic; $('mute').onclick = snd.toggleSfx;
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return; const k = e.key.toLowerCase();
    if (k === 'm') return snd.toggleMusic(); if (k === 'p' || k === 'escape') return state === 'play' ? pause() : state === 'pause' ? resume() : 0;
    if (state !== 'play') { if (G && G.state === 'pick' && '123'.includes(k) && G.picks && $('panel').querySelector('.perk')) takePerk(G.picks[k - 1]); return; }
    if (KEYS[k - 1]) return choose(KEYS[k - 1]); if (k === ' ') { e.preventDefault(); doFlip(); } if (k === 'enter' && !e.target.closest('button')) $('wave').click(); if (k === 'f') $('fast').click();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { saveRun(); if (state === 'play' && G.state !== 'pick') pause(); } });

  // ---------- 面板 ----------
  const hudOn = v => { for (const id of ['top', 'dock']) $(id).classList.toggle('off', !v); };
  const go = () => { state = 'play'; panel.classList.add('hidden'); hudOn(true); hudKey = barKey = ''; hud(); resize(); last = performance.now(); };
  let was = 0; // 开局时的最好成绩，用来判断破没破纪录
  function begin(save) {
    G = BookCore.create(save); was = save ? Math.min(rec.best, save.was || 0) : rec.best; fx = []; decals = []; flying = []; pops = []; banner = null; msg = null; sel = null; pickU = null; drag = null; flipT = 0; shake = 0; go();
    if (!save) { dropRun(); rec.runs++; store.set(KEY, rec); say('铜板管够，随便摆！', 2.4); } if (G.state === 'pick') showPick();
  }
  const rules = `<ul class="rules"><li>📖 墨水怪从右边的大书里爬出来，往左冲向柜台</li><li>🖍️ 点文具再点格子就能摆，按住划过去能连着摆</li><li>⬆️ 点场上的文具能升级；拖到同种同级的上面就合并</li><li>⭐ 升到 ${SP} 级，每种文具都会学会一个新本事</li><li>🌪️ 打跑墨水怪攒「翻页」，攒满一点，全部掀回去</li><li>🃏 每 3 波选一个强化，每 10 波来一次墨水大王</li></ul>`;
  function showMenu() {
    state = 'menu'; hudOn(false); const s = loadRun();
    show(`<canvas id="cast" width="720" height="250" role="img" aria-label="守店的文具和捣乱的墨水怪"></canvas><h1>旧书店夜战</h1><p>打烊以后，旧书里的墨水怪全跑出来了！一桌子文具决定守住柜台。</p>${rec.best ? `<p class="rec">最远守住第 <b>${rec.best}</b> 波 · 一共打跑 <b>${rec.kills}</b> 个墨水怪</p>` : ''}
      <div class="btns">${s ? `<button class="btn" data-act="cont" data-primary>接着守 · 第 ${s.wave} 波</button><button class="btn alt" data-act="new">重新开店</button>` : '<button class="btn" data-act="new" data-primary>开店</button>'}<button class="btn blue" data-act="book">角色图鉴</button>${HOME}</div>${rules}${snd.toggleHtml()}<p class="hint">电脑：1 到 6 选文具，空格翻页，回车开始下一波，F 加速，P 暂停，M 开关音乐</p>`);
    const c = $('cast').getContext('2d'); [['stapler', 78], ['eraser', 190], ['pins', 292], ['king', 420], ['blot', 540], ['quest', 640]].forEach(([k, x]) => { c.save(); c.translate(x, 232); c.scale(k === 'king' ? 1.75 : 1.5, k === 'king' ? 1.75 : 1.5); ART[k].draw(c, 1, { act: 0, hurt: 0, hp: 1 }); c.restore(); });
  }
  function showBook() {
    const one = k => `<li><canvas data-p="${k}" width="180" height="150" aria-hidden="true"></canvas><b>${ART[k].n}<small>${ART[k].what}</small></b><span>${ART[k].d}${TOOLS[k] ? `<em>${SP} 级：${TOOLS[k].up}</em>` : ''}</span></li>`;
    show(`<h2>角色图鉴</h2><h3>守店的文具</h3><ul class="dex">${KEYS.map(one).join('')}</ul><h3>来捣乱的墨水怪</h3><ul class="dex">${Object.keys(FOES).map(one).join('')}</ul><div class="btns"><button class="btn" data-act="menu" data-primary>返回</button></div>`); panel.scrollTop = 0;
    for (const el of panel.querySelectorAll('[data-p]')) portrait(el, el.dataset.p);
  }
  const perkList = () => { const l = PERKS.filter(p => G.perks[p.id]); return l.length ? `<p class="have">${l.map(p => `<span title="${p.d}">${p.e} ${p.n}${G.perks[p.id] > 1 ? ` ×${G.perks[p.id]}` : ''}</span>`).join('')}</p>` : ''; };
  function showPick() { state = 'pick'; sel = null; drag = null; show(`<h2>选一个强化</h2><p>已经守住 ${G.wave - 1} 波，效果这一局一直有</p><div class="perks">${G.picks.map((id, i) => { const p = PERKS.find(x => x.id === id), n = G.perks[id] || 0; return `<button class="perk" data-perk="${id}"${i ? '' : ' data-primary'}><i>${p.e}</i><b>${p.n}</b><span>${p.d}</span>${n ? `<small>已经有 ${n} 个</small>` : ''}</button>`; }).join('')}</div>${perkList()}`); }
  function takePerk(id) { if (!G || G.state !== 'pick' || !G.picks.includes(id)) return; G.pick(id); snd.seq([659, 880, 1175], .07); go(); }
  function pause() { if (state !== 'play') return; saveRun(); state = 'pause'; drag = null; show(`<h2>歇一会儿</h2><p>第 ${G.wave} 波 · 打跑了 ${G.kills} 个墨水怪</p>${perkList()}<div class="btns"><button class="btn" data-act="resume" data-primary>接着守</button><button class="btn alt" data-act="again">重新开店</button><button class="btn blue" data-act="menu">回到菜单</button>${HOME}</div>${snd.toggleHtml()}<p class="hint">进度会自动存好，下次从第 ${G.wave} 波开头接着打。</p>`); }
  const resume = () => { if (G.state === 'pick') return showPick(); go(); };
  function gameOver() {
    const n = G.wave - 1, fresh = n > was; rec.kills += G.kills; rec.best = Math.max(rec.best, n); rec.top = Math.max(rec.top, G.kills); store.set(KEY, rec); dropRun(); state = 'over'; drag = null; snd.seq([392, 349, 311, 262], .2, 'triangle', .15);
    setTimeout(() => { if (state !== 'over') return; show(`<h2>柜台被弄脏了！</h2><p>墨水怪在账本上画满了鬼脸……明天再擦吧</p><p class="big">守住了 ${n} 波</p>${fresh ? '<p class="rec">新纪录！</p>' : `<p>最远守住第 ${rec.best} 波</p>`}<ul class="sum"><li><b>${G.kills}</b>打跑墨水怪</li><li><b>${G.bosses}</b>赶走大王</li><li><b>${G.best} 级</b>最高的文具</li><li><b>${G.flips}</b>翻页</li></ul>${perkList()}<div class="btns"><button class="btn" data-act="new" data-primary>再开一局</button><button class="btn blue" data-act="menu">菜单</button>${HOME}</div>`); }, 900);
  }
  let sure = 0;
  panel.addEventListener('click', e => {
    const k = e.target.closest('[data-perk]'); if (k) return takePerk(k.dataset.perk); const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act;
    if (a === 'new' || a === 'again') { if (loadRun() && performance.now() - sure > 3000) { sure = performance.now(); b.textContent = '这一局不要了？再点一次'; return; } sure = 0; begin(null); }
    else if (a === 'cont') begin(loadRun()); else if (a === 'resume') resume(); else if (a === 'menu') showMenu(); else if (a === 'book') showBook(); else snd.click(a);
  });

  // ---------- 画场上的东西 ----------
  const ACT = { stapler: [.5, .36], glue: [.7, .44], pins: [1.3, 0], lamp: [1, .3], ruler: [.8, .4], blot: [1, 0], comma: [.8, 0], dict: [1.2, 0], plane: [1.2, 0], quest: [.8, 0], king: [1.3, .45] };
  const prog = (k, a) => { const q = ACT[k]; return a > 0 && q ? Math.min(.999, q[1] + (1 - a / q[0]) * (1 - q[1])) : 0; };
  // 手机吃力时，把小怪的动作存成小图重复用
  const cache = new Map(); let low = false, slowT = 0;
  function drawFoe(k, t, s, z) {
    if (!low || k === 'king' || s.act > 0) { ctx.scale(z, z); ART[k].draw(ctx, t, s); return; }
    const f = Math.floor(t * 10 % 24), key = `${k}${s.one || 0}${s.hp < .5 ? 'x' : ''}${s.hurt > .2 ? 'h' : ''}${f}`; let im = cache.get(key); const q = z * S * DPR;
    if (!im) { im = document.createElement('canvas'); im.width = im.height = Math.ceil(120 * q); const c = im.getContext('2d'); c.scale(q, q); c.translate(60, 106); ART[k].draw(c, f / 10, { ...s, hurt: s.hurt > .2 ? .6 : 0 }); cache.set(key, im); }
    ctx.drawImage(im, -60 * z, -106 * z, 120 * z, 120 * z);
  }
  const SIZE = { blot: .66, comma: .86, dict: .68, plane: .72, quest: .62, king: 1.15 };
  function badge(x, y, lv) { ctx.beginPath(); ctx.arc(x, y, 9, 0, TAU); ink(ctx, lv >= 7 ? '#ff5fb0' : lv >= 5 ? '#ff8a1f' : lv >= SP ? '#ffe14d' : '#fff', 2.4); ctx.fillStyle = INK; ctx.font = `13px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(lv, x, y + .5); }
  function drawTool(u, x, y, t, ghost) {
    ctx.save(); ctx.translate(x, y + 28); const z = .66 * (1 + Math.min(4, u.lv - 1) * .025); ctx.scale(z, z); ART[u.k].draw(ctx, t + u.id * .7, { g: 1, act: prog(u.k, u.act), hurt: u.hurt * .6, hp: u.k === 'eraser' ? u.hp / (u.max || 1) : 1 }); ctx.restore();
    if (ghost) return; if (u.lv > 1) badge(x + 23, y + 21, u.lv);
    const h = u.hp / u.max; if (h < .98) { rr(ctx, x - 20, y + 28, 40, 5, 2.5); ctx.fillStyle = 'rgba(42,27,61,.55)'; ctx.fill(); rr(ctx, x - 20, y + 28, Math.max(3, 40 * h), 5, 2.5); ctx.fillStyle = h > .5 ? '#3fcf6a' : h > .25 ? '#ffb52e' : '#ff4d5e'; ctx.fill(); }
    if (u.stun > 0) { ctx.fillStyle = '#fff'; ctx.font = `14px ${FONT}`; ctx.fillText('…', x, y - 30); }
  }
  function heart(x, y, r, on) { ctx.beginPath(); ctx.moveTo(x, y + r * .9); ctx.bezierCurveTo(x - r * 1.6, y - r * .2, x - r * .8, y - r * 1.3, x, y - r * .45); ctx.bezierCurveTo(x + r * .8, y - r * 1.3, x + r * 1.6, y - r * .2, x, y + r * .9); ink(ctx, on ? '#ff4d5e' : '#5b1f86', 2.4); }
  function drawCounter(t) {
    const m = G.maxHp(), rows = Math.ceil(m / 2), gap = Math.min(42, 236 / rows); for (let i = 0; i < m; i++) { const beat = G.hp <= 3 && i < G.hp ? 1 + Math.sin(t * 9) * .12 : 1; heart(i % 2 ? 50 : 22, 28 + Math.floor(i / 2) * gap, Math.min(8.5, gap * .3) * beat, i < G.hp); }
    const full = G.charge >= 100, k = G.charge / 100, { x, y, w, h } = BTN, b = full ? Math.sin(t * 7) * 2 : 0;
    ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.scale(1 + b * .012, 1 + b * .012); rr(ctx, -w / 2 + 3, -h / 2 + 4, w - 6, h - 8, 12); ink(ctx, full ? '#ffe14d' : '#4a2390', 3.4);
    if (!full) { ctx.save(); ctx.clip(); ctx.fillStyle = '#35b8c9'; ctx.fillRect(-w / 2, h / 2 - 4 - (h - 8) * k, w, h); ctx.restore(); rr(ctx, -w / 2 + 3, -h / 2 + 4, w - 6, h - 8, 12); ink(ctx, null, 3.4); }
    ctx.translate(0, -8); ctx.scale(.86, .86); ctx.beginPath(); ctx.moveTo(0, -10); ctx.quadraticCurveTo(-14, -21, -30, -15); ctx.lineTo(-30, 5); ctx.quadraticCurveTo(-14, 0, 0, 9); ctx.quadraticCurveTo(14, 0, 30, 5); ctx.lineTo(30, -15); ctx.quadraticCurveTo(14, -21, 0, -10); ctx.closePath(); ink(ctx, '#fffaea', 3); ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(0, 9); ink(ctx, null, 2.6);
    ctx.font = `15px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = full ? INK : '#fff'; ctx.font = `18px ${FONT}`; ctx.fillText(full ? '翻页！' : `${Math.floor(G.charge)}%`, 0, 30); ctx.restore();
  }
  function drawFx(dt) {
    for (const f of fx) {
      f.life -= dt * f.sp; const q = clamp(1 - f.life, 0, 1); if (f.life <= 0) continue; ctx.save();
      if (f.k === 'bit') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 520 * dt; ctx.globalAlpha = Math.min(1, f.life * 2); ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, TAU); ink(ctx, f.c, 1.4); }
      else if (f.k === 'spark') { ctx.translate(f.x, f.y); ctx.rotate(f.a); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; for (let i = 0; i < 4; i++) { ctx.rotate(TAU / 4); ctx.beginPath(); ctx.moveTo(4 + q * 6, 0); ctx.lineTo(9 + q * 8, 0); ctx.stroke(); } }
      else if (f.k === 'ring') { ctx.globalAlpha = f.life; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (.3 + q * .7), 0, TAU); ctx.strokeStyle = f.c; ctx.lineWidth = 6 * f.life + 1; ctx.stroke(); }
      else if (f.k === 'boom') { const r = f.r * (.45 + Math.min(1, q * 2.2) * .55); ctx.globalAlpha = f.life * f.life; ctx.translate(f.x, f.y); for (const [m, c] of [[1, '#ff7a1a'], [.66, '#fff2a0']]) { ctx.beginPath(); for (let i = 0; i < 28; i++) { const a = i / 28 * TAU + q * .4, d = r * m * (i % 2 ? .68 : 1); ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d); } ctx.closePath(); ink(ctx, c, m === 1 ? 3 : 0); } }
      else if (f.k === 'beam') { turn(ctx); const a = Math.min(1, f.life * 1.6); ctx.globalAlpha = a * (f.w ? .42 : .6); const top = 24, g = ctx.createLinearGradient(0, f.y, 0, top); g.addColorStop(0, '#fff6a0'); g.addColorStop(1, 'rgba(255,240,130,.35)'); ctx.fillStyle = g; const w1 = f.w ? CW * 1.45 : CW * .46; ctx.beginPath(); ctx.moveTo(f.x - 9, f.y); ctx.lineTo(Math.max(6, f.x - w1), f.w ? Math.max(top, f.y - 90) : top); ctx.lineTo(Math.max(6, f.x - w1), top); ctx.lineTo(Math.min(BH - 6, f.x + w1), top); ctx.lineTo(Math.min(BH - 6, f.x + w1), f.w ? Math.max(top, f.y - 90) : top); ctx.lineTo(f.x + 9, f.y); ctx.fill(); ctx.globalAlpha = a * .8; ctx.fillStyle = '#fff'; ctx.fillRect(f.x - 6 * f.life, top, 12 * f.life, f.y - top); }
      else if (f.k === 'whip') { turn(ctx); ctx.globalAlpha = f.life; ctx.strokeStyle = '#ff4d5e'; ctx.lineWidth = 5; ctx.lineCap = 'round'; for (let i = -1; i < 2; i++) { ctx.beginPath(); ctx.moveTo(f.x + i * 16, f.y - q * 40); ctx.lineTo(f.x + i * 24, f.y - 20 - q * 60); ctx.stroke(); } }
      else if (f.k === 'red') { ctx.globalAlpha = f.life * .3; ctx.fillStyle = '#ff2a4a'; ctx.fillRect(0, 0, BW, BH); }
      ctx.restore();
    }
    fx = fx.filter(f => f.life > 0);
  }
  function drawFloor(dt) { // 地上的墨渍和胶水
    for (const d of decals) { d.life -= dt * .09; if (d.life <= 0) continue; ctx.globalAlpha = Math.min(.42, d.life); ctx.fillStyle = d.c; ctx.beginPath(); for (let i = 0; i <= 12; i++) { const a = i / 12 * TAU, r = d.r * (.8 + .32 * Math.sin(i * 2.6 + d.a)); ctx.lineTo(d.x + Math.cos(a) * r, d.y + Math.sin(a) * r * .55); } ctx.fill(); } decals = decals.filter(d => d.life > 0); ctx.globalAlpha = 1;
    for (const f of fx) if (f.k === 'splat') { ctx.globalAlpha = Math.min(.75, f.life * 1.5); const r = f.r * Math.min(1, (1 - f.life) * 9 + .3); ctx.fillStyle = '#b9f5e0'; ctx.strokeStyle = '#5cc9b0'; ctx.lineWidth = 2.4; ctx.beginPath(); for (let i = 0; i <= 18; i++) { const a = i / 18 * TAU, q = r * (.82 + .16 * Math.sin(i * 2.1 + f.a)); ctx.lineTo(f.x + Math.cos(a) * q, f.y + Math.sin(a) * q * .6); } ctx.closePath(); ctx.fill(); ctx.stroke(); } ctx.globalAlpha = 1;
  }
  function drawFlip() { // 一张大书页从柜台往大书翻过去
    const edge = BW - BX, q = 1 - flipT, y = edge + 20 - q * (edge + 60), h = 150 * Math.sin(Math.PI * clamp(q, .08, .95)) + 30; ctx.save(); turn(ctx); rr(ctx, 1, 0, BH - 2, edge + 4, 18); ctx.clip();
    ctx.beginPath(); ctx.moveTo(0, y); ctx.quadraticCurveTo(BH / 2, y - 46, BH, y); ctx.lineTo(BH, y + h); ctx.quadraticCurveTo(BH / 2, y + h - 30, 0, y + h); ctx.closePath(); ctx.globalAlpha = .95; ink(ctx, '#fffaea', 5); ctx.clip(); ctx.strokeStyle = '#d8cfae'; ctx.lineWidth = 3; for (let i = 1; i < 8; i++) { ctx.beginPath(); ctx.moveTo(18, y + i * 22); ctx.quadraticCurveTo(BH / 2, y + i * 22 - 40, BH - 18, y + i * 22); ctx.stroke(); } ctx.restore();
  }
  function draw(dt) {
    const t = T, sx = calm ? 0 : (Math.random() - .5) * shake, sy = calm ? 0 : (Math.random() - .5) * shake;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(back, 0, 0); if (state === 'menu' || !G) return;
    ctx.setTransform(DPR * S, 0, 0, DPR * S, (OX + sx) * DPR, (OY + sy) * DPR); drawFloor(dt);
    // 选中卡片时标出能摆的格子
    if (sel && state === 'play') for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const w = G.canPlace(sel, c, r); if (w === 'new' || w === 'up') { rr(ctx, PX(r + 1) + 4, BY + c * CW + 4, CW - 8, CW - 8, 9); ctx.strokeStyle = w === 'up' ? '#ff8a1f' : '#35b86a'; ctx.globalAlpha = .55 + Math.sin(t * 5) * .15; ctx.lineWidth = 2.6; ctx.setLineDash(w === 'up' ? [] : [6, 6]); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; } }
    if (pickU && G.at(pickU.c, pickU.r)) { rr(ctx, PX(pickU.r + 1) + 2, BY + pickU.c * CW + 2, CW - 4, CW - 4, 10); ctx.strokeStyle = '#ff4d8d'; ctx.lineWidth = 4; ctx.stroke(); }
    const dragU = drag && drag.moved && drag.u; if (dragU) for (let i = 0; i < G.grid.length; i++) { const u = G.grid[i]; if (u && u !== dragU && u.k === dragU.k && u.lv === dragU.lv && u.lv < MAX_LV) { rr(ctx, PX(Math.floor(i / COLS) + 1) + 3, BY + i % COLS * CW + 3, CW - 6, CW - 6, 10); ctx.strokeStyle = '#ffb52e'; ctx.lineWidth = 4; ctx.stroke(); } }
    // 按排从上往下画，下面的盖住上面的
    const list = []; G.grid.forEach((u, i) => { if (u) { u.max = G.stat(u.k, u.lv).hp; list.push([i % COLS, () => { ctx.save(); if (u === dragU) ctx.globalAlpha = .35; drawTool(u, PX(Math.floor(i / COLS) + .5), LY(i % COLS), t); ctx.restore(); }]); } });
    for (const f of G.foes) list.push([f.x + .3 + f.jx * .5 + (FOES[f.k].fly ? .4 : 0), () => {
      const up = clamp((f.y + .7) / .7, .25, 1), z = SIZE[f.k] * up, x = PX(f.y), y = LY(f.x + f.jx) + (FOES[f.k].fly ? 12 : 26) + (f.eat ? Math.abs(Math.sin(t * 14 + f.ph)) * -4 : 0); ctx.save(); ctx.translate(x, y);
      if (f.slow > 0) { ctx.beginPath(); ctx.ellipse(0, 1, 26 * z + 6, 9, 0, 0, TAU); ink(ctx, '#b9f5e0', 2); }
      ctx.save(); if (f.k === 'plane') ctx.scale(-1, 1); drawFoe(f.k, (f.slow > 0 ? .55 : 1) * t + f.ph, { g: 1, act: prog(f.k, f.act), hurt: f.hurt, hp: f.hp / f.max, one: f.k === 'comma' ? f.var : null }, z); ctx.restore();
      if (f.hp < f.max * .98 && f.k !== 'king' && f.max > 60) { const w = 30; rr(ctx, -w / 2, 5, w, 4, 2); ctx.fillStyle = 'rgba(42,27,61,.5)'; ctx.fill(); rr(ctx, -w / 2, 5, Math.max(2, w * f.hp / f.max), 4, 2); ctx.fillStyle = '#ff5fb0'; ctx.fill(); } ctx.restore();
    }]);
    list.sort((a, b) => a[0] - b[0]).forEach(l => l[1]());
    for (const s of G.shots) { ctx.save(); ctx.translate(PX(s.y), LY(s.x) + 6 - (s.k === 'glue' ? Math.sin(Math.min(1, s.p) * Math.PI) * 34 : 0)); if (s.k === 'nail') { ctx.rotate(t * 16); ctx.beginPath(); ctx.moveTo(-6, 5); ctx.lineTo(-6, -4); ctx.lineTo(6, -4); ctx.lineTo(6, 5); ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.stroke(); ctx.strokeStyle = s.left > 1 ? '#ffe14d' : '#fff'; ctx.lineWidth = 3; ctx.stroke(); } else { ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ink(ctx, '#d6ffef', 3); } ctx.restore(); }
    for (const f of flying) { f.life -= dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 620 * dt; f.a += f.va * dt; ctx.save(); ctx.globalAlpha = clamp(f.life * 2, 0, 1); ctx.translate(f.x, f.y - 20); ctx.rotate(f.a); if (f.k === 'bookfall') { rr(ctx, -17, -12, 34, 24, 3); ink(ctx, '#e23b4e', 3); ctx.fillStyle = '#ffd23e'; ctx.fillRect(-8, -7, 17, 9); } else { ctx.translate(0, 20); drawFoe(f.k, t, { g: 1, act: 0, hurt: .9, hp: .3, one: f.k === 'comma' ? f.var : null }, SIZE[f.k]); } ctx.restore(); } flying = flying.filter(f => f.life > 0);
    drawFx(dt); if (flipT > 0) { flipT -= dt * 1.7; if (flipT > 0) drawFlip(); } drawCounter(t);
    const king = G.foes.find(f => f.k === 'king'); if (king) { rr(ctx, 178, 0, 340, 17, 8); ink(ctx, '#2a1b3d', 3); rr(ctx, 180, 2, Math.max(6, 336 * king.hp / king.max), 13, 6); ctx.fillStyle = '#ff5fb0'; ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = `12px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('墨水大王', 348, 9); }
    if (drag && drag.moved && hover) { ctx.globalAlpha = .85; drawTool(dragU || { k: drag.card, lv: 1, id: 0, act: 0, hurt: 0, hp: 1, max: 1 }, hover.x, hover.y - 14, t, true); ctx.globalAlpha = 1; }
    else if (sel && hover && hover.ok && !drag && state === 'play' && G.canPlace(sel, hover.c, hover.r) === 'new') { ctx.globalAlpha = .45; drawTool({ k: sel, lv: 1, id: 0, act: 0, hurt: 0, hp: 1, max: 1 }, PX(hover.r + .5), LY(hover.c), t, true); ctx.globalAlpha = 1; }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.strokeStyle = INK;
    for (const p of pops) { p.y -= 34 * dt; p.life -= dt * 1.15; ctx.globalAlpha = clamp(p.life * 2, 0, 1); ctx.font = `${p.z}px ${FONT}`; ctx.lineWidth = 4.5; const x = clamp(p.x, 44, BW - 44); ctx.strokeText(p.text, x, p.y); ctx.fillStyle = p.col; ctx.fillText(p.text, x, p.y); } pops = pops.filter(p => p.life > 0);
    if (banner) { banner.life -= dt; const q = banner.t - banner.life, z = q < .2 ? .5 + q * 2.8 : 1.06; ctx.save(); ctx.globalAlpha = clamp(banner.life * 3, 0, 1); ctx.translate(BX + ROWS * CW / 2, 150); ctx.scale(z, z); ctx.rotate(-.03); ctx.font = `32px ${FONT}`; ctx.lineWidth = 8; ctx.strokeText(banner.text, 0, 0, 500); ctx.fillStyle = '#ffe14d'; ctx.fillText(banner.text, 0, 0, 500); ctx.restore(); if (banner.life <= 0) banner = null; }
    ctx.globalAlpha = 1;
  }

  // ---------- 主循环 ----------
  let last = performance.now();
  function loop(now) {
    const raw = (now - last) / 1000, dt = clamp(raw, 0, .05); last = now; if (W !== innerWidth || H !== innerHeight) resize();
    if (state === 'play' || state === 'over') {
      T += dt; shake = Math.max(0, shake - dt * 22); if (msg && (msg.t -= dt) <= 0) { msg = null; bar(); }
      if (state === 'play') { let left = dt * speed; while (left > 1e-6 && state === 'play') { const s = Math.min(left, .025); G.step(s); left -= s; for (const e of G.ev.splice(0)) ON[e.t] && ON[e.t](e); } for (const e of G.ev.splice(0)) ON[e.t] && ON[e.t](e); hud(); }
      if (!low && raw < .25) { slowT = raw > .026 ? slowT + raw : Math.max(0, slowT - raw * 2); if (slowT > 2.5) low = true; }
    }
    draw(state === 'play' || state === 'over' ? dt : 0); requestAnimationFrame(loop);
  }
  addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250));
  resize(); showMenu(); snd.open(Math.max(0, (Kit.XM.SONGS || []).findIndex(s => s.n === '书店夜猫')), { loop: true }); requestAnimationFrame(loop);
}
