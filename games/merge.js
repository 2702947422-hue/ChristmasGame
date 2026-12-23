{
  const { $, clamp, store, HOME } = Kit;
  const cv = $('c'), ctx = cv.getContext('2d'), panel = $('panel');

  // ---------- 挂件：从小到大，两个相同的合成下一个 ----------
  const TIERS = [
    { e: '❄️', n: '雪花', r: 16, c: '#4a90c2' },
    { e: '🍬', n: '糖果', r: 21, c: '#f29cb7' },
    { e: '🍪', n: '姜饼', r: 27, c: '#f3dfb8' },
    { e: '🔔', n: '铃铛', r: 34, c: '#7b4fa8' },
    { e: '🧦', n: '圣诞袜', r: 42, c: '#dff1e4' },
    { e: '⭐', n: '星星', r: 51, c: '#23407a' },
    { e: '🎁', n: '礼物', r: 61, c: '#ffb84d' },
    { e: '⛄', n: '雪人', r: 72, c: '#2b9fb5' },
    { e: '🦌', n: '驯鹿', r: 84, c: '#f5c9a0' },
    { e: '🎅', n: '圣诞老人', r: 97, c: '#2f8f57' },
    { e: '🎄', n: '圣诞树', r: 112, c: '#c62f3b' },
  ];
  const LAST = TIERS.length - 1;
  // 随机发放的概率：放得越多越难，小挂件变少、大挂件变多
  const SPAWN = [
    [.27, .26, .22, .16, .09],
    [.23, .24, .22, .19, .12],
    [.20, .21, .22, .21, .16],
    [.17, .19, .21, .22, .18, .03],
    [.15, .17, .20, .22, .20, .06],
  ];
  const STAGE = 40; // 每放下这么多个，难度升一级
  const stage = () => Math.min(SPAWN.length - 1, Math.floor(G.drops / STAGE));

  // ---------- 盒子（逻辑坐标，绘制时按屏幕缩放） ----------
  const BW = 400, BH = 600, LINE = 100, DROP_Y = 48;
  const GRAV = 1800, STEP = 1 / 240, ITER = 4;
  const COOL = .45, OVER_T = 1.5, MAX_TOOL = 3;

  let W, H, DPR, S = 1, OX = 0, OY = 0, sprites = [];
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    const hid = $('top').classList.contains('hidden');
    $('top').classList.remove('hidden'); $('chain').classList.remove('hidden');
    const side = matchMedia('(orientation: landscape) and (max-height: 480px)').matches;
    const top = side ? 4 : $('top').offsetHeight + 6, bot = side ? 10 : $('chain').offsetHeight + 8;
    if (hid) { $('top').classList.add('hidden'); $('chain').classList.add('hidden'); }
    S = Math.max(.2, Math.min((W - 28) / BW, (H - top - bot) / BH, 1.25));
    OX = (W - BW * S) / 2; OY = top + (H - top - bot - BH * S) / 2;
    sprites = TIERS.map(makeSprite);
  }

  const shade = (hex, k) => '#' + [1, 3, 5].map(i => {
    const v = parseInt(hex.slice(i, i + 2), 16);
    return Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)).toString(16).padStart(2, '0');
  }).join('');
  const EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",serif';

  function makeSprite(T) {
    const px = T.r * S * DPR, size = Math.ceil(px * 2 + 4), s = document.createElement('canvas');
    s.width = s.height = size;
    const c = s.getContext('2d'); c.translate(size / 2, size / 2);
    const g = c.createRadialGradient(-px * .3, -px * .35, px * .1, 0, 0, px);
    g.addColorStop(0, shade(T.c, .45)); g.addColorStop(.6, T.c); g.addColorStop(1, shade(T.c, -.35));
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, px, 0, Math.PI * 2); c.fill();
    c.font = `${px * 1.15}px ${EMOJI}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    const m = c.measureText(T.e);
    c.fillText(T.e, (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    return s;
  }

  // ---------- 声音：开关和背景音乐在 shared/ 里，这里只写自己的音效 ----------
  const snd = Kit.sound(panel), { seq, toggleHtml } = snd;
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const SCALE = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84];
  const sfx = {
    drop: () => seq([330], .05, 'sine', .1),
    merge: (k, combo) => { const m = SCALE[k] + Math.min(combo - 1, 5) * 2; seq([hz(m), hz(m + 7)], .06); },
    tree: () => seq([523, 659, 784, 1047, 1319, 1568, 2093], .09),
    tool: () => seq([660, 880, 1100], .05, 'square', .06),
    hammer: () => seq([180, 120], .06, 'square', .12),
    shake: () => seq([140, 170, 140, 170, 140], .05, 'sawtooth', .08),
    over: () => seq([523, 440, 349, 262], .2),
  };


  // ---------- 状态 ----------
  let state = 'menu', G = null, pops = [], sparks = [], banner = null, acc = 0;
  const keys = {};

  function randTier() {
    const w = G.drops < 6 ? SPAWN[0].slice(0, 3) : SPAWN[stage()];
    let r = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return i; }
    return 0;
  }
  function newGame() {
    G = { balls: [], score: 0, drops: 0, cur: 0, next: 0, aim: BW / 2, cool: 0, combo: 0, comboT: 0, top: 0, trees: 0, hammer: 2, shake: 1, tool: false, best: store.get('xmas-merge-best'), danger: 0 };
    G.cur = randTier(); G.next = randTier();
    pops = []; sparks = []; acc = 0; banner = null;
    const extra = Coins.use('hammer'); if (extra) G.hammer++;
    play(); syncHud(); setBanner(extra ? '🔨 锤子 +1' : '两个一样的碰到一起就合成');
  }

  // ---------- 物理：位置约束法 ----------
  const mk = (k, x, y) => ({ k, x, y, px: x, py: y, vx: 0, vy: 0, r: TIERS[k].r, a: 0, age: 0, over: 0, pop: 0, dead: false });

  // 球有多容易被推开：越大越难；已经贴地还被往下压的更难，否则小球会被大球压扁在下面
  const give = (b, ny) => (ny > 0 && b.y > BH - b.r - .05 ? .1 : 1) / b.r;
  function physics(h) {
    const B = G.balls, n = B.length;
    for (const b of B) {
      const full = TIERS[b.k].r;
      if (b.r < full) b.r = Math.min(full, b.r + full * h * 5); // 新合成的球慢慢长大，避免把别的球弹飞
      b.age += h; b.vy += GRAV * h;
      b.px = b.x; b.py = b.y; b.x += b.vx * h; b.y += b.vy * h;
    }
    const hits = [];
    for (let it = 0; it < ITER; it++) {
      for (let i = 0; i < n; i++) {
        const a = B[i];
        for (let j = i + 1; j < n; j++) {
          const b = B[j], R = a.r + b.r, dy = b.y - a.y;
          if (dy > R + 1 || dy < -R - 1) continue;
          let dx = b.x - a.x; const d2 = dx * dx + dy * dy;
          if (d2 > (R + .6) * (R + .6)) continue;
          if (it === 0 && a.k === b.k) hits.push([a, b]);
          if (d2 >= R * R) continue;
          let d = Math.sqrt(d2); if (d < .01) { d = .01; dx = .01; }
          const nx = dx / d, ny = dy / d;
          const ia = give(a, -ny), ib = give(b, ny), wa = ia / (ia + ib), wb = 1 - wa;
          const push = Math.min((R - d) * .6, 1.4);
          a.x -= nx * push * wa; a.y -= ny * push * wa; b.x += nx * push * wb; b.y += ny * push * wb;
          // 摩擦：抵消一部分切向滑动
          const tv = ((b.x - b.px) - (a.x - a.px)) * -ny + ((b.y - b.py) - (a.y - a.py)) * nx, f = clamp(tv * .06, -.1, .1);
          a.x += -ny * f * wa; a.y += nx * f * wa; b.x -= -ny * f * wb; b.y -= nx * f * wb;
        }
      }
      for (const b of B) {
        if (b.x < b.r) b.x = b.r; else if (b.x > BW - b.r) b.x = BW - b.r;
        if (b.y > BH - b.r) { b.y = BH - b.r; b.x -= (b.x - b.px) * .02; }
      }
    }
    for (const b of B) {
      // 挤压最多产生 300 的速度，否则贴墙合成时会把球弹飞
      const lim = Math.max(300, Math.abs(b.vx));
      b.vx = clamp((b.x - b.px) / h, -lim, lim) * .998; b.vy = clamp((b.y - b.py) / h, Math.min(-300, b.vy), 1500);
      if (b.vx * b.vx + b.vy * b.vy < 60) { b.vx *= .9; }
      b.a += b.vx * h / b.r * .7;
    }
    for (const [a, b] of hits) if (!a.dead && !b.dead && a.age > .1 && b.age > .1) merge(a, b);
    if (B.some(b => b.dead)) G.balls = B.filter(b => !b.dead);
  }

  function merge(a, b) {
    a.dead = b.dead = true;
    const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, k = a.k + 1;
    G.combo = G.comboT > 0 ? G.combo + 1 : 1; G.comboT = 1;
    const p = Math.round((a.k === LAST ? 300 : k * (k + 1)) * (1 + (G.combo - 1) * .5));
    G.score += p;
    pops.push({ x, y, text: '+' + p + (G.combo > 1 ? `  连击 ${G.combo}` : ''), life: 1 });
    burst(x, y, TIERS[a.k].c, 8 + a.k * 2);
    if (a.k === LAST) { setBanner('🎄🎄 双树合璧！+' + p); sfx.tree(); syncHud(); return; }
    const c = mk(k, x, y); c.r = a.r; c.vx = (a.vx + b.vx) / 2; c.vy = (a.vy + b.vy) / 2; c.a = (a.a + b.a) / 2; c.pop = 1;
    G.balls.push(c);
    if (k === LAST) { G.trees++; setBanner('🎄 合成圣诞树啦！'); sfx.tree(); burst(x, y, '#ffd54a', 60); }
    else sfx.merge(k, G.combo);
    if (k > G.top) G.top = k;
    if (k >= 7) { // 合成雪人或更大的，奖励一个道具
      const t = G.hammer <= G.shake ? 'hammer' : 'shake';
      if (G[t] < MAX_TOOL) { G[t]++; if (k !== LAST) setBanner(`${TIERS[k].e} 奖励道具 ${t === 'hammer' ? '🔨' : '🌪️'} +1`); }
    }
    syncHud();
  }

  // ---------- 操作 ----------
  const setAim = x => { G.aim = clamp(x, TIERS[G.cur].r + 1, BW - TIERS[G.cur].r - 1); };
  function drop() {
    if (state !== 'play' || G.cool > 0) return;
    setAim(G.aim);
    G.balls.push(mk(G.cur, G.aim + (Math.random() - .5) * .4, DROP_Y));
    const lv = stage(); G.drops++; if (stage() > lv) setBanner(`🔥 难度 ${stage() + 1}：大挂件变多了`);
    G.cur = G.next; G.next = randTier(); G.cool = COOL;
    setAim(G.aim); sfx.drop(); syncHud();
  }
  function toggleHammer() {
    if (state !== 'play' || (!G.hammer && !G.tool)) return;
    G.tool = !G.tool; if (G.tool) setBanner('🔨 点一个要敲掉的挂件'); syncHud();
  }
  function smash(b) {
    G.tool = false;
    if (b) { b.dead = true; G.balls = G.balls.filter(o => o !== b); G.hammer--; burst(b.x, b.y, TIERS[b.k].c, 24); sfx.hammer(); }
    syncHud();
  }
  function shakeBox() {
    if (state !== 'play' || !G.shake || !G.balls.length) return;
    G.shake--; G.tool = false; sfx.shake();
    for (const b of G.balls) { b.vx += (Math.random() - .5) * 900; b.vy -= 250 + Math.random() * 350; b.over = -1.5; }
    setBanner('🌪️ 摇一摇！'); syncHud();
  }
  const toBox = e => ({ x: (e.clientX - OX) / S, y: (e.clientY - OY) / S });
  const ballAt = p => G.balls.reduce((m, b) => { const d = Math.hypot(b.x - p.x, b.y - p.y) - b.r; return d < 8 && (!m || d < m.d) ? { b, d } : m; }, null);

  let aiming = false;
  cv.addEventListener('pointerdown', e => {
    if (state !== 'play' || e.button > 0 || !e.isPrimary) return;
    const p = toBox(e);
    if (G.tool) { const h = ballAt(p); smash(h && h.b); return; }
    aiming = true; setAim(p.x);
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  });
  cv.addEventListener('pointermove', e => { if (state === 'play' && e.isPrimary && (aiming || e.pointerType === 'mouse')) setAim(toBox(e).x); });
  cv.addEventListener('pointerup', e => { if (!aiming || !e.isPrimary) return; aiming = false; if (state === 'play') { setAim(toBox(e).x); drop(); } });
  cv.addEventListener('pointercancel', () => { aiming = false; });
  cv.addEventListener('contextmenu', e => e.preventDefault());

  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase(); keys[k] = true;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === 'm') { if (!e.repeat) snd.toggleMusic(); return; }
    if (k === 'p' || k === 'escape') { if (!e.repeat) state === 'play' ? pause() : state === 'pause' && play(); return; }
    if (state !== 'play') return;
    if (k === ' ' || k === 'arrowdown' || k === 's') {
      e.preventDefault(); if (e.repeat) return;
      if (G.tool) smash(G.balls.filter(b => Math.abs(b.x - G.aim) < b.r).sort((a, b) => a.y - a.r - b.y + b.r)[0]);
      else drop();
    } else if (k === '1') toggleHammer();
    else if (k === '2') shakeBox();
  });
  window.addEventListener('keyup', e => {
    keys[e.key.toLowerCase()] = false;
    if (e.key === ' ' && state === 'play') e.preventDefault();
  });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  const hudBtn = (id, f) => { $(id).onclick = e => { e.currentTarget.blur(); f(); }; };
  hudBtn('pauseBtn', () => pause()); hudBtn('musBtn', () => snd.toggleMusic()); hudBtn('mute', () => snd.toggleSfx());
  hudBtn('hammer', toggleHammer); hudBtn('shakeBtn', shakeBox);

  // ---------- 面板 ----------
  const show = Kit.shower(panel);
  const hudShow = on => { $('top').classList.toggle('hidden', !on); $('chain').classList.toggle('hidden', !on); };
  function play() { state = 'play'; aiming = false; panel.classList.add('hidden'); if (document.activeElement) document.activeElement.blur(); hudShow(true); }
  function pause() {
    if (state !== 'play') return;
    state = 'pause';
    show(`<h2>⏸ 暂停</h2>${toggleHtml()}<div class="btns"><button class="btn" data-act="resume" data-primary>继续</button><button class="btn alt" data-act="new">重新开始</button>${HOME}</div>`);
  }
  function showMenu() {
    state = 'menu'; G = null; hudShow(false);
    const best = store.get('xmas-merge-best'), top = store.get('xmas-merge-top', -1);
    show(`<h1>🎁 圣诞大合成 🎁</h1>
      <p>两个一样的挂件碰到一起，就会变成更大的一个。从小雪花开始，看你能不能合出圣诞树！</p>
      <div class="steps">${TIERS.map(T => `<span title="${T.n}">${T.e}</span>`).join('<i>›</i>')}</div>
      <div class="btns"><button class="btn" data-act="new" data-primary>开始</button>${HOME}</div>${Coins.bag('merge')}
      <ul class="rules"><li>👇 左右移动对准位置，松手放下</li><li>🔥 连续合成有连击加分</li><li>🔨 敲掉一个挂件　🌪️ 摇一摇盒子</li><li>⛄ 合成雪人或更大的，奖励一个道具</li><li>📈 放得越多，大挂件越常出现</li><li>🚨 堆过红线太久就结束</li></ul>
      ${toggleHtml()}
      <p class="hint">电脑：鼠标点击，或 ← → 移动、空格放下，1 / 2 用道具，P 暂停，M 开关音乐${best ? `<br>最高分 ${best} · 最大合成过 ${TIERS[top] ? TIERS[top].e + ' ' + TIERS[top].n : '—'}` : ''}</p>`);
  }
  function gameOver() {
    state = 'over'; G.tool = false; sfx.over();
    const isBest = G.score > G.best;
    if (isBest) store.set('xmas-merge-best', G.score);
    store.set('xmas-merge-top', Math.max(store.get('xmas-merge-top', -1), G.top));
    const T = TIERS[G.top], end = G, coins = Coins.finish('merge', { score: G.score, top: G.top + 1 });
    setTimeout(() => { if (state === 'over' && G === end) show(`<h2>盒子装满啦！</h2>
      <p class="big">${G.score} 分</p>
      <p>${isBest ? '🎉 新纪录！' : `最高分 ${G.best}`}<br>最大合成到 ${T.e} ${T.n}${G.trees ? `，共 ${G.trees} 棵圣诞树` : ''}</p>${coins}${Coins.bag('merge')}
      <div class="btns"><button class="btn" data-act="new" data-primary>再来一局</button>${HOME}</div>`); }, 900);
  }
  panel.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'new') newGame();
    else if (a === 'resume') play();
    else snd.click(a);
  });

  $('chain').innerHTML = TIERS.map(T => `<span>${T.e}</span>`).join('');
  function syncHud() {
    $('score').textContent = G.score; $('best').textContent = '最高 ' + Math.max(G.best, G.score);
    const T = TIERS[G.next]; $('nextBall').textContent = T.e; $('nextBall').style.background = T.c;
    $('hammer').textContent = '🔨 ' + G.hammer; $('hammer').disabled = !G.hammer && !G.tool; $('hammer').classList.toggle('on', G.tool);
    $('shakeBtn').textContent = '🌪️ ' + G.shake; $('shakeBtn').disabled = !G.shake;
    [...$('chain').children].forEach((el, i) => { el.classList.toggle('got', i <= G.top); el.classList.toggle('top', i === G.top); });
  }

  // ---------- 更新 ----------
  function setBanner(text) { banner = { text, life: 1.9 }; }
  function burst(x, y, color, n) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, sp = 60 + Math.random() * 220; sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, life: 1, color }); }
    if (sparks.length > 300) sparks.splice(0, sparks.length - 300);
  }
  function update(dt) {
    const dir = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0);
    if (dir) setAim(G.aim + dir * 330 * dt);
    G.cool = Math.max(0, G.cool - dt); G.comboT = Math.max(0, G.comboT - dt);
    acc += dt; while (acc >= STEP) { physics(STEP); acc -= STEP; }
    G.danger = 0;
    for (const b of G.balls) {
      b.pop = Math.max(0, b.pop - dt * 5);
      if (b.age > 1 && b.y - b.r < LINE && Math.abs(b.vy) < 250) b.over += dt; else b.over = Math.min(b.over, 0);
      G.danger = Math.max(G.danger, b.over);
    }
    if (G.danger > OVER_T) gameOver();
  }

  // ---------- 绘制 ----------
  const bokeh = Array.from({ length: 26 }, (_, i) => ({ x: Math.random(), y: Math.random(), r: 14 + Math.random() * 40, t: Math.random() * 6, c: ['#ffb84d', '#ff6b6b', '#7ddf9a', '#ffd9a0'][i % 4] }));
  const snow = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 1.8, s: .03 + Math.random() * .05, d: Math.random() * 6 }));
  const LIGHTS = ['#ffd166', '#ff6b6b', '#4cc9f0', '#80ed99'];
  const rr = (x, y, w, h, r) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); };

  function drawBack(t, dt) {
    const g = ctx.createRadialGradient(W / 2, H * .62, 40, W / 2, H * .62, Math.max(W, H) * .75);
    g.addColorStop(0, '#6b2a2f'); g.addColorStop(.55, '#421826'); g.addColorStop(1, '#210b16');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    for (const b of bokeh) {
      ctx.globalAlpha = .07 + .05 * Math.sin(t * .8 + b.t); ctx.fillStyle = b.c;
      ctx.beginPath(); ctx.arc(b.x * W, b.y * H, b.r, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = .5; ctx.fillStyle = '#fff';
    for (const f of snow) {
      f.y += f.s * dt; f.d += dt; if (f.y > 1.02) { f.y = -.02; f.x = Math.random(); }
      ctx.beginPath(); ctx.arc(f.x * W + Math.sin(f.d) * 8, f.y * H, f.r, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function drawBox(t) {
    ctx.fillStyle = 'rgba(12,20,44,.62)'; rr(-6, LINE - 40, BW + 12, BH - LINE + 46, 18); ctx.fill();
    // 盒底积雪
    ctx.fillStyle = 'rgba(233,242,255,.16)'; ctx.beginPath(); ctx.moveTo(0, BH);
    for (let x = 0; x <= BW; x += 20) ctx.lineTo(x, BH - 16 - Math.sin(x * .035) * 7);
    ctx.lineTo(BW, BH); ctx.fill();
  }
  function drawFrame(t) {
    ctx.strokeStyle = '#e8c06a'; ctx.lineWidth = 6; ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(-4, LINE - 40); ctx.lineTo(-4, BH - 8); ctx.quadraticCurveTo(-4, BH + 4, 8, BH + 4); ctx.lineTo(BW - 8, BH + 4); ctx.quadraticCurveTo(BW + 4, BH + 4, BW + 4, BH - 8); ctx.lineTo(BW + 4, LINE - 40); ctx.stroke();
    let i = 0;
    for (let y = LINE - 30; y < BH; y += 44) for (const x of [-4, BW + 4]) {
      ctx.globalAlpha = .55 + .45 * Math.sin(t * 2.4 + i * 1.9); ctx.fillStyle = LIGHTS[i++ % 4];
      ctx.beginPath(); ctx.arc(x, y, 4.5, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function drawBall(k, x, y, a, r) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.drawImage(sprites[k], -r, -r, r * 2, r * 2); ctx.restore(); }
  function drawAim() {
    if (state !== 'play' || G.cool > 0 || G.tool) return;
    const r = TIERS[G.cur].r, x = G.aim; let y = BH - r;
    for (const b of G.balls) { const dx = b.x - x, R = r + b.r; if (Math.abs(dx) < R) y = Math.min(y, b.y - Math.sqrt(R * R - dx * dx)); }
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.setLineDash([5, 8]);
    ctx.beginPath(); ctx.moveTo(x, DROP_Y + r); ctx.lineTo(x, Math.max(DROP_Y + r, y + r)); ctx.stroke(); ctx.setLineDash([]);
    if (y > DROP_Y + r * 2) { ctx.globalAlpha = .22; drawBall(G.cur, x, y, 0, r); ctx.globalAlpha = 1; }
    drawBall(G.cur, x, DROP_Y, 0, r);
  }
  function drawGame(t, dt) {
    ctx.save(); ctx.translate(OX, OY); ctx.scale(S, S);
    drawBox(t);
    if (G) {
      const hot = G.danger > .2;
      ctx.strokeStyle = hot ? `rgba(255,90,90,${.6 + .4 * Math.sin(t * 14)})` : 'rgba(255,120,120,.4)'; ctx.lineWidth = hot ? 4 : 2; ctx.setLineDash([10, 8]);
      ctx.beginPath(); ctx.moveTo(2, LINE); ctx.lineTo(BW - 2, LINE); ctx.stroke(); ctx.setLineDash([]);
      for (const b of G.balls) {
        const r = b.r * (1 + Math.sin(b.pop * Math.PI) * .08);
        drawBall(b.k, b.x, b.y, b.a, r);
        if (b.over > .2 && Math.sin(t * 14) > 0) { ctx.strokeStyle = '#ff5a5a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, 6.283); ctx.stroke(); }
        else if (G.tool) { ctx.strokeStyle = 'rgba(255,213,74,.85)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(b.x, b.y, r - 1, 0, 6.283); ctx.stroke(); }
      }
      drawAim();
    }
    drawFrame(t);
    for (const s of sparks) {
      s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 500 * dt; s.life -= dt * 1.7;
      ctx.globalAlpha = Math.max(0, s.life); ctx.fillStyle = s.color; ctx.fillRect(s.x - 2.5, s.y - 2.5, 5, 5);
    }
    sparks = sparks.filter(s => s.life > 0);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(30,8,18,.75)';
    ctx.font = '24px "ZCOOL KuaiLe",sans-serif';
    for (const p of pops) {
      p.y -= 46 * dt; p.life -= dt * 1.1; ctx.globalAlpha = Math.max(0, p.life);
      const x = clamp(p.x, 70, BW - 70); ctx.strokeText(p.text, x, p.y); ctx.fillStyle = '#ffd54a'; ctx.fillText(p.text, x, p.y);
    }
    pops = pops.filter(p => p.life > 0);
    if (banner) {
      banner.life -= dt; ctx.globalAlpha = clamp(banner.life * 2, 0, 1); ctx.font = '28px "ZCOOL KuaiLe",sans-serif'; ctx.lineWidth = 6;
      ctx.strokeText(banner.text, BW / 2, 200, BW - 20); ctx.fillStyle = '#fff'; ctx.fillText(banner.text, BW / 2, 200, BW - 20);
      if (banner.life <= 0) banner = null;
    }
    ctx.globalAlpha = 1; ctx.restore();
  }

  let last = performance.now(), t = 0;
  function loop(now) {
    const dt = clamp((now - last) / 1000, 0, .05); last = now; t += dt;
    if (state === 'play') update(dt);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    drawBack(t, dt);
    if (state !== 'menu') drawGame(t, state === 'pause' ? 0 : dt);
    requestAnimationFrame(loop);
  }

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 250));
  resize(); showMenu(); snd.open(2);
  requestAnimationFrame(loop);
}
