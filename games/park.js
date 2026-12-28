// 小镇停车场：操作、画面、声音和面板。规则和关卡在 park-core.js，画在 park-art.js。
{
  const { $, clamp, store, HOME } = Kit, P = ParkCore, A = ParkArt, { LEVELS, SCENES } = P;
  const cv = $('c'), ctx = cv.getContext('2d'), panel = $('panel'), TAU = Math.PI * 2;
  const TINTS = { mini: '#f2b632', sedan: '#dc3440', van: '#3b78d8', bus: '#d8413c' }; // 玩家开的车

  // ---------- 声音 ----------
  const snd = Kit.sound(panel), { seq, slide, toggleHtml } = snd;
  const sfx = {
    bump: v => { slide(150, 45, .2, 'square', clamp(.05 + v * .03, .06, .18)); slide(700, 180, .08, 'triangle', .1); },
    alarm: () => seq([740, 560, 740, 560, 740, 560], .13, 'square', .035),
    peng: () => slide(520, 900, .13, 'sawtooth', .05, .08),
    beep: () => slide(1480, 1480, .05, 'square', .035),
    inside: () => seq([880, 1175], .06, 'sine', .09),
    win: () => { seq([392, 0, 392], .13, 'square', .05); setTimeout(() => state === 'win' && seq([523, 659, 784, 1047, 1319], .09), 420); },
    fail: () => seq([330, 294, 262, 196], .16, 'triangle', .14),
  };
  let eng = null;
  function engine() { // 发动机：一直响着的低音，跟着车速变高
    if (!eng) {
      if (state !== 'play' || !snd.audio()) return; const ac = snd.ac, o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
      o.type = 'sawtooth'; o2.type = 'triangle'; f.frequency.value = 260; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g).connect(snd.out); o.start(); o2.start(); eng = { o, o2, g };
    }
    const run = state === 'play', v = run ? Math.abs(G.car.v) : 0, big = run && G.K.l > 5 ? .7 : 1, t = snd.ac.currentTime, hz = (46 + v * 11 + (input.gas ? 9 : 0)) * big;
    eng.o.frequency.setTargetAtTime(hz, t, .08); eng.o2.frequency.setTargetAtTime(hz * 1.5, t, .08); eng.g.gain.setTargetAtTime(run ? .035 + (input.gas ? .025 : 0) : 0, t, .08);
  }

  // ---------- 状态 ----------
  // menu 菜单 / intro 说明 / play / pause / win 停好了的庆祝 / done 结算
  let state = 'menu', G = null, LK = A.LOOK.night, winT = 0, banner = null, beepT = 0, wasIn = false, wasWrong = false, bits = [], prev = null, last = -1;
  const input = { gas: 0, steer: 0, brake: false };
  const save = () => { const s = store.get('xmas-park', null) || {}; return { st: Array.isArray(s.st) ? s.st : [], t: Array.isArray(s.t) ? s.t : [] }; };
  const reach = () => Math.min(save().st.length, LEVELS.length - 1);

  function start(i) {
    G = P.create(i); LK = A.LOOK[SCENES[G.L.scene].id]; P.step(G, {}, 0); winT = 0; banner = null; bits = []; prev = null; wasIn = wasWrong = false; letGo();
    $('top').classList.remove('hidden'); $('pad').classList.remove('hidden');
    layout(); hud();
    if (G.L.tip && last !== i) {
      state = 'intro'; const s = SCENES[G.L.scene];
      panel.classList.add('peek'); show(`<h2>第 ${i + 1} 关　${G.L.n}</h2><div class="say">${A.keeper()}<p>${G.L.tip}</p></div><p>${s.n} · 开${G.K.n} · ${G.L.par} 秒以内有第三颗星</p><div class="btns"><button class="btn" data-act="resume" data-primary>开车</button><button class="btn alt" data-act="levels">选关</button>${HOME}</div>`);
    } else { play(); say(`第 ${i + 1} 关　${G.L.n}`); }
    last = i;
  }
  function play() { state = 'play'; panel.classList.add('hidden'); if (document.activeElement) document.activeElement.blur(); }
  function pause() {
    if (state !== 'play') return; state = 'pause'; letGo();
    show(`<h2>暂停</h2>${toggleHtml()}<div class="btns"><button class="btn" data-act="resume" data-primary>继续</button><button class="btn alt" data-act="again">重新开始</button><button class="btn alt" data-act="levels">选关</button>${HOME}</div>`);
  }

  const any = a => a[Math.floor(Math.random() * a.length)];
  function remark(n, neat) { // 看车雪人怎么说
    if (G.hits) return ['no', any(['停是停进去了，刚才那一下我可听见了。', '车没事吧？下次倒慢点，雷达响就停。', '那边车主要是问起来，我就说是风刮的。'])];
    if (G.swaps <= 1 && neat.deg < 2.5) return ['happy', any(['一把就进，还停得这么正。老司机啊！', '漂亮！我看车二十个冬天，这样的不多见。', '这车停的，我都想拍照挂墙上。'])];
    if (G.swaps >= 7) return ['ok', `揉了 ${G.swaps} 把，总算进去了。不急，谁都是这么过来的。`];
    if (neat.deg > 4) return ['ok', any(['有点歪，不过没压线，算你停好。', '斜着看，还是挺正的。'])];
    return n === 3 ? ['happy', any(['又快又稳，没话说。', '行，这手艺可以来替我的班了。'])] : ['ok', any(['停得挺稳。再麻利点就更好了。', '不错不错，热可可在那边，自己倒。'])];
  }
  function finish() {
    state = 'done'; const { i, L } = G, r = P.rate(G), n = r.filter(Boolean).length, neat = P.neat(G), s = save(), was = s.st[i] || 0, t = Math.round(G.time * 10) / 10, fast = s.t[i];
    s.st[i] = Math.max(was, n); s.t[i] = fast ? Math.min(fast, t) : t; store.set('xmas-park', s);
    const coins = Coins.finish('park', { gain: Math.max(0, n - was), win: 1, clean: G.hits ? 0 : 1, three: n === 3 ? 1 : 0 }), end = i === LEVELS.length - 1, [mood, talk] = remark(n, neat);
    const rows = [[r[0], '停进去了', `歪 ${neat.deg.toFixed(1)}°，偏 ${neat.cm.toFixed(0)} 厘米`], [r[1], '一下没碰', G.hits ? `碰了 ${G.hits} 下` : G.swaps < 2 ? '一把就进' : `揉了 ${G.swaps} 把`], [r[2], `${L.par} 秒以内`, `用了 ${t.toFixed(1)} 秒`]];
    show(`<h2>${end ? '全镇的车位都难不倒你了！' : '停好啦！'}</h2><div class="say">${A.keeper(mood)}<p>${talk}</p></div>
      <ul class="got">${rows.map(([ok, a, b]) => `<li class="${ok ? '' : 'no'}"><i>⭐</i>${a}<span>${b}</span></li>`).join('')}</ul>${fast ? `<p class="hint">这一关最快 ${s.t[i].toFixed(1)} 秒</p>` : ''}${coins}
      <div class="btns">${end ? '' : '<button class="btn" data-act="next" data-primary>下一关</button>'}<button class="btn alt" data-act="again"${end ? ' data-primary' : ''}>再停一次</button><button class="btn alt" data-act="levels">选关</button>${HOME}</div>`);
  }
  function fail() {
    state = 'done'; sfx.fail(); letGo();
    show(`<h2>碰了三下</h2><div class="say">${A.keeper('no')}<p>${any(['先熄火，喝口水。慢一点，车位又不会跑。', '再碰下去，我这帽子都要被震掉了。', '不着急，松开踏板车自己会停。'])}</p></div><div class="btns"><button class="btn" data-act="again" data-primary>再来一次</button><button class="btn alt" data-act="levels">选关</button>${HOME}</div>`);
  }

  // ---------- 面板 ----------
  const show = html => { letGo(); if (state !== 'intro') panel.classList.remove('peek'); Kit.shower(panel)(html); };
  function away() { state = 'menu'; G = null; LK = A.LOOK.night; $('top').classList.add('hidden'); $('pad').classList.add('hidden'); layout(); }
  function showMenu() {
    away(); const s = save(), n = s.st.length, sum = s.st.reduce((a, b) => a + (b || 0), 0);
    show(`<h1>小镇停车场</h1><div class="say">${A.keeper('happy')}<p>快过节了，车位难找啊。这车你来停，我给你看着。</p></div>
      <div class="btns"><button class="btn" data-act="go" data-primary>${n >= LEVELS.length ? '选一关' : n ? `继续第 ${n + 1} 关` : '开始停车'}</button>${n ? '<button class="btn alt" data-act="levels">选关</button>' : ''}${HOME}</div>
      <ul class="rules"><li>🅿️ 整辆车开进发亮的框里，停稳就过关</li><li>⭐ 停进去、一下没碰、时间以内，各一颗星</li><li>📱 手机：左手转方向盘，右手踩前进和后退</li><li>⌨️ 电脑：方向键或 WASD 开车，空格刹车</li></ul>${toggleHtml()}
      <p class="hint">松开踏板车会自己停下，往反方向踩就是刹车<br>电脑还可以按 R 重来，P 暂停，M 开关音乐${n ? `<br>已停好 ${n} / ${LEVELS.length} 关 · ⭐ ${sum} / ${LEVELS.length * 3}` : ''}</p>`);
  }
  function showLevels() {
    away(); const s = save().st, r = reach();
    show(`<h2>选关</h2><div class="zones">${SCENES.map((z, k) => `<section><h3>${z.n}</h3><div class="lvs">${LEVELS.map((L, i) => L.scene !== k ? '' : `<button class="lv${i === r && !s[i] ? ' now' : ''}" data-act="lv" data-i="${i}" ${i > r ? 'disabled' : ''} title="${L.n}" aria-label="第 ${i + 1} 关，${L.n}，${s[i] || 0} 颗星">${i > r ? '🔒' : i + 1}<small>${'⭐'.repeat(s[i] || 0)}</small></button>`).join('')}</div></section>`).join('')}</div>
      <div class="btns"><button class="btn alt" data-act="menu">返回</button>${HOME}</div>`);
  }
  panel.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act;
    if (a === 'go') save().st.length >= LEVELS.length ? showLevels() : start(reach());
    else if (a === 'levels') showLevels(); else if (a === 'lv') start(+b.dataset.i); else if (a === 'next') start(G.i + 1);
    else if (a === 'again') start(G.i); else if (a === 'menu') showMenu(); else if (a === 'resume') play(); else snd.click(a);
  });
  let shown = '';
  function hud() {
    const t = G.time.toFixed(1), k = G.i + '|' + t + '|' + G.hits; if (k === shown) return; shown = k;
    $('name').innerHTML = `<small>第 ${G.i + 1} 关</small>${G.L.n}`; $('time').textContent = `${t} / ${G.L.par} 秒`; $('time').classList.toggle('late', G.time > G.L.par);
    $('hits').innerHTML = Array.from({ length: P.HITS }, (_, i) => `<i class="${i < P.HITS - G.hits ? '' : 'no'}"></i>`).join(''); $('hits').setAttribute('aria-label', `还能碰 ${P.HITS - G.hits} 下`);
  }

  // ---------- 操作 ----------
  const keys = new Set(), foot = { go: null, back: null }, hand = { id: null, val: 0, ang: 0 }, FULL = 150; // 方向盘转 150° 就到底
  function letGo() { keys.clear(); foot.go = foot.back = hand.id = null; hand.val = 0; for (const id of ['go', 'back']) $(id).classList.remove('on'); }
  const KEY = { arrowup: 'up', w: 'up', arrowdown: 'down', s: 'down', arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right', ' ': 'stop' };
  function read() {
    input.gas = (keys.has('up') || foot.go !== null ? 1 : 0) - (keys.has('down') || foot.back !== null ? 1 : 0); input.brake = keys.has('stop');
    input.steer = keys.has('left') || keys.has('right') ? (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0) : hand.id !== null ? hand.val : 0;
  }
  addEventListener('keydown', e => {
    const k = e.key.toLowerCase(); if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === 'm') { if (!e.repeat) snd.toggleMusic(); return; }
    if (k === 'p' || k === 'escape') { if (!e.repeat) state === 'play' ? pause() : state === 'pause' && play(); return; }
    if (state === 'win' && (k === ' ' || k === 'enter')) { e.preventDefault(); if (winT > .6 && !e.repeat) finish(); return; }
    if (state !== 'play') return;
    if (KEY[k]) { e.preventDefault(); keys.add(KEY[k]); } else if (k === 'r' && !e.repeat) start(G.i);
  });
  addEventListener('keyup', e => { const k = KEY[e.key.toLowerCase()]; if (k) { if (keys.delete(k) || (k === 'stop' && state === 'play')) e.preventDefault(); } });
  addEventListener('blur', () => { letGo(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  for (const id of ['go', 'back']) {
    const b = $(id), up = e => { if (foot[id] === e.pointerId) { foot[id] = null; b.classList.remove('on'); } };
    b.addEventListener('pointerdown', e => { if (e.button > 0 || state !== 'play') return; e.preventDefault(); foot[id] = e.pointerId; try { b.setPointerCapture(e.pointerId); } catch (_) {} b.classList.add('on'); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, up);
  }
  const wheel = $('wheel'), angle = e => { const r = wheel.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; };
  wheel.addEventListener('pointerdown', e => { if (e.button > 0 || state !== 'play') return; e.preventDefault(); hand.id = e.pointerId; hand.ang = angle(e); hand.val = G.car.st / G.K.st; try { wheel.setPointerCapture(e.pointerId); } catch (_) {} });
  wheel.addEventListener('pointermove', e => { if (hand.id !== e.pointerId) return; const a = angle(e); let d = a - hand.ang; if (d > 180) d -= 360; if (d < -180) d += 360; hand.ang = a; hand.val = clamp(hand.val + d / FULL, -1, 1); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) wheel.addEventListener(ev, e => { if (hand.id === e.pointerId) { hand.id = null; hand.val = 0; } }); // 松手自己回正
  cv.addEventListener('pointerdown', () => { if (state === 'win' && winT > .6) finish(); });
  document.addEventListener('contextmenu', e => e.preventDefault());
  const btn = (id, f) => { $(id).onclick = e => { e.currentTarget.blur(); f(); }; };
  btn('pauseBtn', pause); btn('musBtn', () => snd.toggleMusic()); btn('mute', () => snd.toggleSfx()); btn('againBtn', () => { if (state === 'play') start(G.i); });

  // ---------- 画布：竖屏时整个场地转 90°，长边竖着放，车能画大一点 ----------
  let W, H, D, S = 20, OX = 0, OY = 0, tall = false;
  const ground = document.createElement('canvas'), gx = ground.getContext('2d'), dark = document.createElement('canvas'), dx = dark.getContext('2d'), DK = .5;
  const world = (g, k) => tall ? g.setTransform(0, -S * k, S * k, 0, OX * k, OY * k) : g.setTransform(S * k, 0, 0, S * k, OX * k, OY * k);
  const toScreen = (x, y) => tall ? [OX + y * S, OY - x * S] : [OX + x * S, OY + y * S];
  const toWorld = (x, y) => tall ? [(OY - y) / S, (x - OX) / S] : [(x - OX) / S, (y - OY) / S];
  const sun = () => tall ? [-.5, .34] : [.34, .5]; // 影子在屏幕上总是往右下偏
  const upright = (g, x, y, f) => { g.save(); g.translate(x, y); if (tall) g.rotate(Math.PI / 2); f(); g.restore(); };

  function layout() {
    D = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; tall = H > W;
    for (const c of [cv, ground]) { c.width = Math.round(W * D); c.height = Math.round(H * D); }
    dark.width = Math.ceil(W * DK); dark.height = Math.ceil(H * DK);
    const lw = G ? G.L.w : 26, lh = G ? G.L.h : 18, css = document.documentElement.style;
    if (tall) {
      const w = clamp(H * .19, 104, Math.min(170, W * .42)), top = G ? $('top').offsetHeight + 12 : 20, bot = G ? w + 52 : 20; css.setProperty('--wheel', w + 'px'); css.setProperty('--pedal', clamp((W - w - 60) / 2, 60, 92) + 'px');
      S = Math.min((W - 20) / lh, (H - top - bot) / lw); OX = (W - lh * S) / 2; OY = top + (H - top - bot + lw * S) / 2;
    } else {
      const side = G ? clamp(W * .17, 146, 230) : 20, w = clamp(Math.min(side - 24, H * .42), 100, 176); css.setProperty('--wheel', w + 'px'); css.setProperty('--pedal', clamp((side - 40) / 2, 50, 84) + 'px');
      S = Math.min((W - side * 2) / lw, (H - 24) / lh); OX = (W - lw * S) / 2; OY = (H - lh * S) / 2;
    }
    paint();
  }

  // 不会动的都画在这一张上：雪地、地面、车位线、冰、停着的车；轮胎印也往上面加
  function paint() {
    const g = gx, L = G ? G.L : { w: 26, h: 18 }, R = Kit.rng(G ? 900 + G.i : 7), [ax, ay] = toWorld(0, 0), [bx, by] = toWorld(W, H), x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), y0 = Math.min(ay, by), y1 = Math.max(ay, by);
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = LK.out; g.fillRect(0, 0, ground.width, ground.height); world(g, D);
    g.fillStyle = LK.out2; for (let i = 0; i < 26; i++) { g.globalAlpha = .5; g.beginPath(); g.ellipse(x0 + R() * (x1 - x0), y0 + R() * (y1 - y0), 1 + R() * 3, .5 + R(), R() * 3, 0, TAU); g.fill(); } g.globalAlpha = 1;
    const woods = []; for (let i = 0; i < 160 && woods.length < 46; i++) { const r = .9 + R() * 1, x = x0 + R() * (x1 - x0), y = y0 + R() * (y1 - y0); if (x > -r - 1.2 && x < L.w + r + 1.2 && y > -r - 1.2 && y < L.h + r + 1.2 || woods.some(t => Math.hypot(t.x - x, t.y - y) < t.r + r)) continue; woods.push({ t: 'tree', x, y, r }); }
    for (const t of woods) A.shadow(g, t, sun(), LK); for (const t of woods) A.thing(g, t, LK);
    if (!G) return;
    g.fillStyle = LK.road; g.fillRect(0, 0, L.w, L.h);
    g.save(); g.beginPath(); g.rect(0, 0, L.w, L.h); g.clip(); g.fillStyle = LK.dust; // 地上薄薄一层雪
    for (let i = 0; i < 34; i++) { g.globalAlpha = .12 + R() * .2; g.beginPath(); g.ellipse(R() * L.w, R() * L.h, .8 + R() * 3.4, .3 + R() * 1, R() * .5 - .25, 0, TAU); g.fill(); } g.globalAlpha = .5; for (let i = 0; i < 260; i++) g.fillRect(R() * L.w, R() * L.h, .07, .07);
    g.globalAlpha = 1; for (const e of G.ice) A.ice(g, e); g.restore();
    g.strokeStyle = LK.line; g.lineWidth = .11; g.globalAlpha = .75; // 车位线：两边和里头，口子不画
    for (const s of G.slots) { g.save(); g.translate(s.x, s.y); g.rotate(s.a); const p = s.l / 2, q = s.w / 2; g.beginPath(); g.moveTo(-p, -q); g.lineTo(p, -q); g.moveTo(-p, q); g.lineTo(p, q); g.stroke(); g.restore(); } g.globalAlpha = 1;
    // 四周推成一圈的雪
    g.save(); g.beginPath(); g.rect(0, 0, L.w, L.h); g.clip(); for (const o of G.solid) A.shadow(g, o, sun(), LK); g.restore();
    const rim = [], lump = (x, y, out) => { const r = .42 + R() * .5; rim.push([x + out[0] * (r - .06), y + out[1] * (r - .06), r]); }; // 大小不一，里边都贴着场地的线
    for (let x = -.4; x < L.w + .5; x += .34 + R() * .5) { lump(x, 0, [0, -1]); lump(x, L.h, [0, 1]); } for (let y = -.4; y < L.h + .5; y += .34 + R() * .5) { lump(0, y, [-1, 0]); lump(L.w, y, [1, 0]); }
    const [sx, sy] = sun(); for (const [c, k, dr] of [[LK.sh, .5, 0], [LK.snow[1], 0, 0], [LK.snow[0], -.3, -.1]]) { g.fillStyle = c; g.beginPath(); for (const [x, y, r] of rim) { g.moveTo(x + sx * k + r + dr, y + sy * k); g.arc(x + sx * k, y + sy * k, r + dr, 0, TAU); } g.fill(); }
    for (const o of G.solid) A.thing(g, o, LK);
  }
  function tracks() { // 四个轮子压过雪地的印子
    const c = G.car, q = G.K.w / 2 - .12, cs = Math.cos(c.a), sn = Math.sin(c.a), at = [[0, -q], [0, q], [G.K.wb, -q], [G.K.wb, q]].map(([u, v]) => [c.x + cs * u - sn * v, c.y + sn * u + cs * v]);
    if (prev && Math.hypot(at[0][0] - prev[0][0], at[0][1] - prev[0][1]) + Math.hypot(at[2][0] - prev[2][0], at[2][1] - prev[2][1]) < .12) return;
    if (prev) { world(gx, D); gx.strokeStyle = G.onIce ? 'rgba(255,255,255,.4)' : 'rgba(18,24,52,.13)'; gx.lineWidth = .2; gx.beginPath(); at.forEach((p, i) => { gx.moveTo(...prev[i]); gx.lineTo(...p); }); gx.stroke(); }
    prev = at;
  }

  // ---------- 每一帧 ----------
  const say = text => { banner = { text, life: 2 }; };
  function puff(x, y, n, colors, sp = 3) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = sp * (.3 + Math.random()); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: .08 + Math.random() * .13, life: 1, c: any(colors) }); } if (bits.length > 300) bits.splice(0, bits.length - 300); }
  const OUCH = { car: '碰到别人的车了！', pile: '撞雪堆上了', tree: '撞到树了', lamp: '灯杆晃了三晃', cone: '压到路锥了', house: '这是墙！', stall: '摊主探出头看了你一眼', peng: '企鹅很生气', plow: '撞上铲雪车了' };
  function bumped({ what, speed }) {
    const b = P.body(G), o = what === 'edge' ? null : what, x = o ? (b.x + o.x) / 2 : clamp(b.x, 1, G.L.w - 1), y = o ? (b.y + o.y) / 2 : clamp(b.y, 1, G.L.h - 1);
    sfx.bump(speed); puff(x, y, 14, ['#fff', LK.snow[1]]); say(o ? OUCH[o.t] : '开到场地外面去了');
    if (o && o.t === 'car') { o.alarm = 1.7; sfx.alarm(); } if (o && o.t === 'peng') sfx.peng();
    if (navigator.vibrate) try { navigator.vibrate(60); } catch (e) {}
  }
  let left = 0;
  function update(dt) {
    for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vx *= 1 - 2.4 * dt; b.vy *= 1 - 2.4 * dt; b.life -= dt * 1.3; } bits = bits.filter(b => b.life > 0);
    for (const o of G.solid) if (o.alarm > 0) o.alarm -= dt;
    if (banner && (banner.life -= dt) <= 0) banner = null;
    if (state === 'win') { winT += dt; if (winT > 1.9) finish(); return; }
    if (state !== 'play') return;
    read(); left += dt;
    for (const h = 1 / 120; left >= h; left -= h) { const hit = P.step(G, input, h); if (hit) bumped(hit); if (G.over) { left = 0; break; } }
    tracks(); hud();
    if (G.onIce && Math.abs(G.car.s) > .6 && Math.random() < .5) puff(G.car.x, G.car.y, 1, ['#fff'], 1);
    if (G.inside && !wasIn) sfx.inside(); wasIn = G.inside; if (G.wrong && !wasWrong) say('反啦，车头要朝箭头那边'); wasWrong = G.wrong;
    beepT -= dt; const near = G.gear < 0 && (input.gas < 0 || G.car.v < -.1) ? Math.min(...P.radar(G, -1).map(r => r.d)) : 9;
    if (near < 1.8 && beepT <= 0) { sfx.beep(); beepT = near < .3 ? .09 : near < .7 ? .17 : near < 1.2 ? .3 : .5; }
    if (G.over === 'fail') fail();
    else if (G.over === 'win') { state = 'win'; winT = 0; letGo(); sfx.win(); const b = P.body(G); puff(b.x, b.y, 60, ['#ffd24a', '#ff6b5e', '#7be0a0', '#6cc6ff', '#fff'], 7); }
  }

  function drawGoal(t) {
    const g = G.goal, p = g.l / 2, q = g.w / 2, ok = G.inside && !G.wrong || state === 'win', c = ok ? '#4dea93' : '#ffd24a', k = .5 + .5 * Math.sin(t * 3.2);
    ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.a);
    ctx.globalAlpha = ok ? .42 : .2 + .12 * k; ctx.fillStyle = c; ctx.fillRect(-p, -q, g.l, g.w); ctx.globalAlpha = 1;
    ctx.strokeStyle = c; ctx.lineWidth = .16; ctx.lineCap = 'butt'; ctx.setLineDash([.7, .35]); ctx.lineDashOffset = -t * .8; ctx.strokeRect(-p, -q, g.l, g.w); ctx.setLineDash([]);
    if (g.face) { // 车头要朝的方向
      ctx.fillStyle = c; ctx.globalAlpha = .9; const m = p - 1.35 + .16 * k; ctx.beginPath(); ctx.moveTo(m + 1, 0); ctx.lineTo(m, -.72); ctx.lineTo(m, -.26); ctx.lineTo(m - 1.5, -.26); ctx.lineTo(m - 1.5, .26); ctx.lineTo(m, .26); ctx.lineTo(m, .72); ctx.closePath(); ctx.fill();
    }
    ctx.restore(); ctx.globalAlpha = 1;
    if (!g.face) upright(ctx, g.x, g.y, () => { ctx.globalAlpha = .9; ctx.strokeStyle = c; ctx.lineWidth = .3; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-.38, .75); ctx.lineTo(-.38, -.75); ctx.lineTo(.08, -.75); ctx.arc(.08, -.3, .45, -Math.PI / 2, Math.PI / 2); ctx.lineTo(-.38, .15); ctx.stroke(); });
    ctx.globalAlpha = 1;
  }
  function drawGuide() { // 照现在的方向盘，车头（或车尾）两角接下来走哪儿
    const c = { ...G.car }, K = G.K, dir = input.gas || (Math.abs(c.v) > .1 ? Math.sign(c.v) : G.gear || 1), u = dir > 0 ? K.l - K.ro : -K.ro, q = K.w / 2, pts = [[], []];
    for (let i = 0; i <= 22; i++) { const cs = Math.cos(c.a), sn = Math.sin(c.a), two = [-q, q].map(v => [c.x + cs * u - sn * v, c.y + sn * u + cs * v]); if (i && two.some(([x, y]) => x < 0 || y < 0 || x > G.L.w || y > G.L.h)) break; two.forEach((p, j) => pts[j].push(p)); const d = dir * .22; c.a += d / K.wb * Math.tan(c.st); c.x += Math.cos(c.a) * d; c.y += Math.sin(c.a) * d; }
    ctx.lineWidth = .1; ctx.setLineDash([.34, .26]); ctx.strokeStyle = dir > 0 ? 'rgba(255,255,255,.75)' : 'rgba(255,214,90,.9)'; for (const l of pts) { ctx.beginPath(); l.forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p)); ctx.stroke(); } ctx.setLineDash([]);
  }
  function drawRadar() { // 离得近了，保险杠外面亮起弧线：黄色当心，红色要碰上了
    const dir = input.gas || Math.sign(G.car.v) || G.gear || 1; ctx.lineCap = 'round';
    for (const r of P.radar(G, dir)) {
      if (r.d > 1.3) continue; const a = G.car.a + (dir < 0 ? Math.PI : 0) + r.k * dir * .4; ctx.strokeStyle = r.d < .35 ? '#ff3b30' : r.d < .75 ? '#ff9d2e' : '#ffe14d'; ctx.lineWidth = .13;
      for (let i = 0; i < (r.d < .35 ? 3 : r.d < .75 ? 2 : 1); i++) { ctx.beginPath(); ctx.arc(r.x, r.y, .26 + i * .24, a - .55, a + .55); ctx.stroke(); }
    }
  }
  function drawDark(b) { // 夜里：盖一层黑，再把有灯的地方擦亮
    const g = dx; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, dark.width, dark.height); g.fillStyle = LK.dark > .3 ? '#060a24' : '#3a1238'; g.globalAlpha = LK.dark; g.fillRect(0, 0, dark.width, dark.height); g.globalAlpha = 1;
    if (LK.dark > .3) {
      g.globalCompositeOperation = 'destination-out'; world(g, DK);
      const pool = (x, y, r, a) => { const s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, `rgba(0,0,0,${a})`); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
      const beam = (x, y, a, r, w, k) => { const s = g.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, `rgba(0,0,0,${k})`); s.addColorStop(.5, `rgba(0,0,0,${k * .7})`); s.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = s; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, a - w, a + w); g.fill(); };
      for (const o of G.solid) if (o.t === 'lamp') pool(o.x, o.y, 9, .9);
      pool(G.goal.x, G.goal.y, Math.max(4.5, G.goal.l * .75), .75); pool(b.x, b.y, b.l * .95, .75);
      const c = Math.cos(b.a), s = Math.sin(b.a); for (const k of [-1, 1]) { const u = b.l / 2 - .2, v = k * (b.w / 2 - .35); beam(b.x + c * u - s * v, b.y + s * u + c * v, b.a + k * .06, 11, .34, .8); }
      for (const o of G.movers) if (o.t === 'plow') { pool(o.x, o.y, 4, .7); beam(o.x + Math.cos(o.a) * 2, o.y + Math.sin(o.a) * 2, o.a, 7, .5, .6); } else pool(o.x, o.y, 2, .6);
    }
    ctx.setTransform(D, 0, 0, D, 0, 0); ctx.drawImage(dark, 0, 0, W, H); if (LK.dark < .3) return;
    world(ctx, D); ctx.globalCompositeOperation = 'lighter'; // 灯光染一点暖色
    const warm = (x, y, r, k, a = 0, w = Math.PI) => { const s = ctx.createRadialGradient(x, y, 0, x, y, r); s.addColorStop(0, `rgba(255,190,90,${k})`); s.addColorStop(1, 'rgba(255,170,70,0)'); ctx.fillStyle = s; ctx.beginPath(); if (w < Math.PI) ctx.moveTo(x, y); ctx.arc(x, y, r, a - w, a + w); ctx.fill(); };
    for (const o of G.solid) if (o.t === 'lamp') warm(o.x, o.y, 8, .34);
    const u = b.l / 2 - .2; for (const k of [-1, 1]) { const v = k * (b.w / 2 - .35), c = Math.cos(b.a), s = Math.sin(b.a); warm(b.x + c * u - s * v, b.y + s * u + c * v, 9, .2, b.a + k * .06, .32); }
    ctx.globalCompositeOperation = 'source-over';
  }

  const flakes = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), r: .8 + Math.random() * 1.8, s: .03 + Math.random() * .06, d: Math.random() * 6 }));
  function draw(t, dt) {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(ground, 0, 0);
    if (G) {
      const b = P.body(G), c = G.car, live = state === 'play'; world(ctx, D);
      drawGoal(t);
      if (live || state === 'intro' || state === 'pause') drawGuide();
      for (const o of G.movers) { A.shadow(ctx, o.t === 'peng' ? { ...o, r: .38 } : o, sun(), LK); o.t === 'peng' ? A.peng(ctx, o, t) : A.plow(ctx, o, t); }
      A.shadow(ctx, { ...b, t: 'car', kind: G.L.car }, sun(), LK);
      const back = live && (input.gas < 0 || c.v < -.1), stop = live && (input.brake || (input.gas && c.v * input.gas < -.05) || (!input.gas && Math.abs(c.v) > .05));
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.a); A.car(ctx, G.L.car, TINTS[G.L.car], { mine: true, st: c.st, brake: stop || state === 'win', back, lit: LK.dark > .05 }); ctx.restore();
      for (const o of G.solid) if (o.alarm > 0 && Math.sin(o.alarm * 24) > 0) { ctx.fillStyle = '#ffb02e'; for (const [x, y] of P.corners(o)) { A.disc(ctx, x + (o.x - x) * .1, y + (o.y - y) * .1, .3); ctx.fill(); } }
      if (LK.dark) { drawDark(b); world(ctx, D); }
      if (live) drawRadar();
      for (const p of bits) { ctx.globalAlpha = clamp(p.life * 1.6, 0, 1); ctx.fillStyle = p.c; A.disc(ctx, p.x, p.y, p.r); ctx.fill(); } ctx.globalAlpha = 1;
      if (G.hold > .08 || state === 'win') { // 停稳读条
        const k = state === 'win' ? 1 : G.hold / P.HOLD, r = 1; ctx.lineCap = 'round'; ctx.lineWidth = .3; ctx.strokeStyle = 'rgba(16,28,52,.6)'; A.disc(ctx, b.x, b.y, r); ctx.stroke(); ctx.strokeStyle = '#4dea93'; ctx.beginPath(); const a0 = tall ? 0 : -Math.PI / 2; ctx.arc(b.x, b.y, r, a0, a0 + TAU * k); ctx.stroke();
      }
    }
    ctx.setTransform(D, 0, 0, D, 0, 0); ctx.fillStyle = '#fff';
    for (const f of flakes) { f.y += f.s * dt; f.d += dt; if (f.y > 1.02) { f.y = -.02; f.x = Math.random(); } ctx.globalAlpha = LK.fall; A.disc(ctx, (f.x + Math.sin(f.d) * .008) * W, f.y * H, f.r); ctx.fill(); } ctx.globalAlpha = 1;
    const text = state === 'win' ? '停好啦！' : state === 'play' && banner && banner.text;
    if (text && G) {
      const big = state === 'win', x = W / 2, y = big ? toScreen(G.L.w / 2, G.L.h / 2)[1] : tall ? OY + 14 : toScreen(0, G.L.h - 1)[1] - 10; ctx.font = `${big ? 44 : 20}px "ZCOOL KuaiLe","PingFang SC","Microsoft YaHei",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const w = ctx.measureText(text).width + (big ? 56 : 32), h = big ? 76 : 38;
      ctx.globalAlpha = big ? clamp(winT * 6, 0, 1) : clamp(banner.life * 3, 0, 1); ctx.fillStyle = 'rgba(18,26,54,.88)'; A.rr(ctx, x - w / 2, y - h / 2, w, h, 12); ctx.fill(); ctx.fillStyle = big ? '#ffd24a' : '#fff'; ctx.fillText(text, x, y + 1); ctx.globalAlpha = 1;
    }
    if (G) $('wheel').firstElementChild.style.transform = `rotate(${G.car.st / G.K.st * FULL}deg)`;
  }

  let was = performance.now(), clock = 0;
  function loop(now) {
    const dt = clamp((now - was) / 1000, 0, .05); was = now; clock += dt;
    if (G) update(dt); if (eng || state === 'play') engine();
    draw(clock, state === 'pause' ? 0 : dt); requestAnimationFrame(loop);
  }
  addEventListener('resize', layout); addEventListener('orientationchange', () => setTimeout(layout, 250));
  showMenu(); snd.open(6); requestAnimationFrame(loop);
}
