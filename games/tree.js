{
  const { $, clamp, store, dayKey, rng, HOME } = Kit;
  const cv = $('c'), ctx = cv.getContext('2d'), panel = $('panel');

  // ---------- 关卡 ----------
  // 每行的格子数，从上到下，拼起来就是树的形状
  const SHAPES = [
    [1, 3, 3],
    [1, 3, 5],
    [1, 3, 3, 5],
    [1, 3, 5, 3, 5],
    [1, 3, 5, 3, 5, 7],
    [1, 3, 5, 5, 7, 5, 7],
    [1, 3, 5, 3, 5, 7, 5, 7],
    [1, 3, 5, 5, 7, 5, 7, 7],
    [1, 3, 5, 5, 7, 5, 7, 7, 5, 7],
    [1, 3, 5, 5, 7, 5, 7, 7, 5, 7, 7],
  ];
  // s 形状，gap 挂件（空格），ice 冰冻格，link 丝带对数，tip 新机关的说明
  const LEVELS = [
    { s: 0, tip: '点一下格子，灯串就转 90°。把电从树顶的星星一路接下来，灯泡全亮就过关。' },
    { s: 1 }, { s: 2 },
    { s: 3 }, { s: 3, gap: 2, tip: '树上挂了圣诞挂件，挂件的位置没有灯串，要绕着走。' }, { s: 4 },
    { s: 3, ice: 3, tip: '🧊 冻住的格子转不动。先点亮它旁边的格子，冰就会化掉。' },
    { s: 4, gap: 2 }, { s: 4, ice: 4 }, { s: 4, gap: 2, ice: 4 }, { s: 5 },
    { s: 3, link: 1, tip: '🎀 系着同色丝带的两个格子会一起转，要两边都对上才行。' },
    { s: 4, link: 2 }, { s: 5, gap: 3 }, { s: 5, ice: 6 }, { s: 5, link: 2 },
    { s: 6, gap: 3, ice: 5 }, { s: 6, link: 3 }, { s: 7, gap: 3 }, { s: 7, ice: 7, link: 1 },
    { s: 7, gap: 4, ice: 5, link: 2 }, { s: 8, gap: 4, ice: 6 }, { s: 8, gap: 4, ice: 5, link: 3 },
    { s: 9, gap: 5, ice: 8, link: 3, tip: '最后一棵，也是镇上最大的一棵。点亮它，圣诞节就开始啦！' },
  ];
  const HINTS = 3, BULBS = ['#ff5a5f', '#ffd166', '#4cc9f0', '#80ed99', '#ff9f1c', '#c77dff'];
  const RIBBON = ['#ff5a8a', '#4cc9f0', '#ffd54a'];
  const DECOS = ['🎁', '🔔', '🧦', '🍬', '⛄', '🍪'];

  // 方向：上 右 下 左 = 1 2 4 8，顺时针转一次就是左移一位
  const DR = [-1, 0, 1, 0], DC = [0, 1, 0, -1];
  const turn = (m, k) => { k = ((k % 4) + 4) % 4; return ((m << k) | (m >> (4 - k))) & 15; };
  const bits = m => (m & 1) + (m >> 1 & 1) + (m >> 2 & 1) + (m >> 3 & 1);

  function build(cfg, seed) {
    const R = rng(seed), pick = a => a[Math.floor(R() * a.length)];
    const shape = SHAPES[cfg.s], max = Math.max(...shape), mid = (max - 1) / 2;
    for (;;) {
      const grid = new Map(), key = (r, c) => r * 100 + c;
      shape.forEach((w, r) => { for (let i = 0; i < w; i++) { const c = mid - (w - 1) / 2 + i; grid.set(key(r, c), { r, c, sol: 0, rot: 0, ang: 0, glow: 0, on: false, from: null, ice: 0, melt: 0, link: -1, pin: false, nudge: 0 }); } });
      const near = o => DR.map((dr, d) => grid.get(key(o.r + dr, o.c + DC[d])));
      const root = grid.get(key(0, mid)); root.root = root.pin = true;
      // 挖掉几格放挂件，剩下的必须还连在一起
      const decos = [];
      for (let g = 0, tries = 0; g < (cfg.gap || 0) && tries < 80; tries++) {
        const o = pick([...grid.values()].filter(o => o.r > 1)); grid.delete(key(o.r, o.c));
        const seen = new Set([root]), q = [root];
        for (const a of q) for (const b of near(a)) if (b && !seen.has(b)) { seen.add(b); q.push(b); }
        if (seen.size === grid.size) { g++; decos.push({ r: o.r, c: o.c, e: pick(DECOS) }); } else grid.set(key(o.r, o.c), o);
      }
      // 随机生成树：每格最多三个接口，答案保证能连通所有格子
      const seen = new Set([root]), open = [root];
      while (open.length) {
        const i = R() < .55 ? open.length - 1 : Math.floor(R() * open.length), o = open[i];
        const opts = bits(o.sol) > 2 || (o.root && o.sol) ? [] : near(o).map((n, d) => n && !seen.has(n) ? d : -1).filter(d => d >= 0);
        if (!opts.length) { open.splice(i, 1); continue; }
        const d = pick(opts), n = near(o)[d];
        o.sol |= 1 << d; n.sol |= 1 << (d + 2) % 4; seen.add(n); open.push(n);
      }
      if (seen.size !== grid.size) continue;

      const cells = [...grid.values()], groups = [];
      const pool = cells.filter(o => !o.root);
      for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      const free = pool.slice();
      for (let i = 0; i < (cfg.link || 0); i++) {
        const a = free.pop(), j = free.findIndex(b => Math.abs(a.r - b.r) + Math.abs(a.c - b.c) > 2 && a.sol !== b.sol);
        if (j < 0) break;
        const b = free.splice(j, 1)[0]; a.link = b.link = i; groups.push([a, b]);
      }
      for (let i = 0; i < (cfg.ice || 0) && free.length; i++) {
        const j = free.findIndex(o => o.r > 1); if (j < 0) break;
        const o = free.splice(j, 1)[0]; o.ice = 1; groups.push([o]);
      }
      for (const o of free) groups.push([o]);
      let par = 0;
      for (const g of groups) {
        const k = R() < .08 ? 0 : 1 + Math.floor(R() * 3);
        for (const o of g) { o.rot = (4 - k) % 4; o.ang = o.rot; o.group = g; }
        par += need(g);
      }
      if (par < cells.length * .7) continue; // 打乱得不够，重来
      let b = 0; for (const o of cells) { o.near = near(o); if (!o.root && bits(o.sol) === 1) o.bulb = BULBS[b++ % BULBS.length]; }
      return { cells, grid, key, root, decos, shape, max, mid, par, bulbs: b };
    }
  }
  // 这一组还要顺时针转几下才对
  function need(g) { for (let k = 0; k < 4; k++) if (g.every(o => turn(o.sol, o.rot + k) === o.sol)) return k; return 0; }

  // ---------- 画布 ----------
  let W, H, DPR, S = 40, OX = 0, OY = 0;
  function layout() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    if (!G) return;
    const side = matchMedia('(orientation: landscape) and (max-height: 480px)').matches;
    const hid = $('top').classList.contains('hidden'); $('top').classList.remove('hidden');
    const top = side ? 8 : $('top').offsetHeight + 8, bot = 14; if (hid) $('top').classList.add('hidden');
    const rows = G.T.shape.length;
    S = Math.min((W - 12) / (G.T.max + 1.5), (H - top - bot) / (rows + 1.75), 68);
    OX = W / 2 - G.T.max * S / 2; OY = top + (H - top - bot - (rows + 1.75) * S) / 2 + .45 * S;
  }

  const shade = (hex, k) => '#' + [1, 3, 5].map(i => {
    const v = parseInt(hex.slice(i, i + 2), 16);
    return Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)).toString(16).padStart(2, '0');
  }).join('');
  const EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",serif';

  // ---------- 声音：开关和背景音乐在 shared/ 里，这里只写自己的音效 ----------
  const snd = Kit.sound(panel), { seq, toggleHtml } = snd;
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const SCALE = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88];
  const sfx = {
    turn: () => seq([420], .03, 'sine', .1),
    lit: p => { const m = SCALE[Math.round(p * (SCALE.length - 1))]; seq([hz(m), hz(m + 7)], .06); },
    stuck: () => seq([170, 140], .05, 'square', .05),
    melt: () => seq([1319, 1568, 2093], .04, 'sine', .08),
    hint: () => seq([660, 880, 1100], .05, 'square', .05),
    win: () => seq([523, 659, 784, 1047, 784, 1047, 1319, 1568], .1),
  };


  // ---------- 状态 ----------
  // menu 菜单 / intro 关卡说明 / play / pause / win 庆祝动画 / done 结算
  let state = 'menu', G = null, sparks = [], banner = null, cursor = null;
  const starsOf = () => { const s = store.get('xmas-tree-stars', []); return Array.isArray(s) ? s : []; };
  const daily = () => store.get('xmas-tree-daily', null) || { day: 0, steps: 0, streak: 0 };

  function start(mode, i) {
    let cfg, seed;
    if (mode === 'daily') {
      seed = dayKey(); const r = rng(seed);
      cfg = { s: 5 + Math.floor(r() * 3), gap: 2 + Math.floor(r() * 3), ice: 3 + Math.floor(r() * 4), link: 1 + Math.floor(r() * 2) };
    } else { cfg = LEVELS[i]; seed = 7100 + i * 131; }
    G = { mode, i, cfg, day: seed, T: build(cfg, seed), steps: 0, hints: HINTS, used: 0, lit: 0, winT: 0 };
    sparks = []; banner = null; cursor = null;
    layout(); power(true); play();
    if (cfg.tip) {
      state = 'intro';
      show(`<h2>第 ${i + 1} 关</h2><p>${cfg.tip}</p><div class="btns"><button class="btn" data-act="resume" data-primary>开始</button><button class="btn alt" data-act="levels">选关</button>${HOME}</div>`);
    }
  }

  // 从星星出发，看电能走到哪些格子
  function power(quiet) {
    const T = G.T, was = G.lit; for (const o of T.cells) { o.on = false; o.from = null; }
    T.root.on = true; T.order = [T.root];
    for (const o of T.order) {
      const m = turn(o.sol, o.rot);
      for (let d = 0; d < 4; d++) {
        const n = o.near[d]; if (!(m >> d & 1) || !n || n.on || !(turn(n.sol, n.rot) >> (d + 2) % 4 & 1)) continue;
        n.on = true; n.from = o; T.order.push(n);
      }
    }
    let melted = 0;
    for (const o of T.cells) if (o.ice && o.near.some(n => n && n.on)) { o.ice = 0; o.melt = 1; melted++; if (!quiet) burst(o, '#bfe9ff', 10); }
    G.lit = T.cells.filter(o => o.bulb && o.on).length;
    if (!quiet) { if (G.lit > was) sfx.lit(G.lit / T.bulbs); else if (melted) sfx.melt(); else sfx.turn(); }
    syncHud();
  }
  function rotate(o) {
    if (state !== 'play' || !o || o.root) return;
    if (o.ice || o.pin) { o.nudge = 1; sfx.stuck(); setBanner(o.ice ? '🧊 先点亮它旁边的格子' : '📌 这格已经转对了'); return; }
    for (const g of o.group) g.rot++;
    G.steps++; power(); check();
  }
  function hint() {
    if (state !== 'play' || !G.hints && !Coins.count('torch')) return;
    const bad = G.T.cells.filter(o => !o.root && !o.ice && !o.pin && need(o.group));
    if (!bad.length) return;
    const o = bad.find(o => o.near.some((n, d) => n && n.on && o.sol >> d & 1)) || bad[0], k = need(o.group);
    for (const g of o.group) { g.rot += k; g.pin = true; burst(g, '#ffd54a', 14); }
    if (G.hints) G.hints--; else Coins.take('torch'); // 自带的用完了，用商店买的
    G.used++; power(true); sfx.hint(); check();
  }
  function check() {
    if (!G.T.cells.every(o => o.on)) return;
    state = 'win'; G.winT = 0; cursor = null;
  }
  // 用过提示最多两颗星
  function rate() { const p = G.T.par, n = G.steps; return Math.min(G.used ? 2 : 3, n <= p * 1.35 + 3 ? 3 : n <= p * 2 + 6 ? 2 : 1); }
  function finish() {
    state = 'done';
    const st = rate(), stars = `<div class="stars">${[1, 2, 3].map(i => `<i class="${i > st ? 'no' : ''}">⭐</i>`).join('')}</div>`;
    const line = `用了 ${G.steps} 步${G.used ? `，${G.used} 次提示` : ''}`;
    if (G.mode === 'daily') {
      const d = daily(), first = d.day !== G.day;
      const n = first ? { day: G.day, steps: G.steps, streak: d.day === dayKey(-1) ? d.streak + 1 : 1 } : { ...d, steps: Math.min(d.steps, G.steps) };
      store.set('xmas-tree-daily', n);
      const coins = Coins.finish('tree', { daily: true, first: first ? 1 : 0, streak: n.streak, win: 1, three: st === 3 ? 1 : 0 });
      show(`<h2>🎄 今天的树点亮啦！</h2>${stars}<p>${line}　·　今天最少 ${n.steps} 步<br>🔥 已经连续点亮 ${n.streak} 天，明天会有一棵新的</p>${coins}
        <div class="btns"><button class="btn" data-act="daily" data-primary>再试一次</button><button class="btn alt" data-act="menu">返回</button>${HOME}</div>`);
      return;
    }
    const s = starsOf(), coins = Coins.finish('tree', { gain: Math.max(0, st - (s[G.i] || 0)), win: 1, three: st === 3 ? 1 : 0 }); s[G.i] = Math.max(s[G.i] || 0, st); store.set('xmas-tree-stars', s);
    const last = G.i === LEVELS.length - 1, tip = st < 3 ? `<p class="hint">${G.used ? '不用提示' : `${Math.floor(G.T.par * 1.35 + 3)} 步以内`}可以拿三颗星</p>` : '';
    show(`<h2>${last ? '🎉 全镇的圣诞树都亮了！' : '🎄 点亮啦！'}</h2>${stars}<p>${line}</p>${coins}${tip}
      <div class="btns">${last ? '' : `<button class="btn" data-act="next" data-primary>下一关</button>`}<button class="btn alt" data-act="again">再玩一次</button><button class="btn alt" data-act="${last ? 'menu' : 'levels'}">${last ? '返回' : '选关'}</button>${HOME}</div>`);
  }

  // ---------- 操作 ----------
  const cellAt = e => G && G.T.grid.get(G.T.key(Math.floor((e.clientY - OY) / S), Math.floor((e.clientX - OX) / S)));
  cv.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    if (state === 'win' && G.winT > .8) { finish(); return; }
    cursor = null; rotate(cellAt(e));
  });
  cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { const o = state === 'play' && cellAt(e); cv.style.cursor = o && !o.root ? 'pointer' : ''; } });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  const ARROW = { arrowup: [-1, 0], w: [-1, 0], arrowdown: [1, 0], s: [1, 0], arrowleft: [0, -1], a: [0, -1], arrowright: [0, 1], d: [0, 1] };
  function moveCursor([dr, dc]) {
    const T = G.T; if (!cursor) { cursor = T.root.near[2]; return; }
    // 往这个方向找最近的格子，可以跨过挂件和树的缺口
    let best = null, bd = 1e9;
    for (const o of T.cells) {
      if (o.root) continue;
      const a = (o.r - cursor.r) * dr + (o.c - cursor.c) * dc, b = Math.abs((o.r - cursor.r) * dc) + Math.abs((o.c - cursor.c) * dr);
      if (a <= 0 || (dc && b)) continue;
      if (a + b * 1.5 < bd) { bd = a + b * 1.5; best = o; }
    }
    if (best) cursor = best;
  }
  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === 'm') { if (!e.repeat) snd.toggleMusic(); return; }
    if (k === 'p' || k === 'escape') { if (!e.repeat) state === 'play' ? pause() : state === 'pause' && play(); return; }
    if (state === 'win' && (k === ' ' || k === 'enter')) { e.preventDefault(); if (G.winT > .8) finish(); return; }
    if (state !== 'play') return;
    if (ARROW[k]) { e.preventDefault(); moveCursor(ARROW[k]); }
    else if (k === ' ' || k === 'enter') { e.preventDefault(); if (!e.repeat) cursor ? rotate(cursor) : moveCursor([0, 0]); }
    else if (k === 'h') { if (!e.repeat) hint(); }
    else if (k === 'r') { if (!e.repeat) start(G.mode, G.i); }
  });
  window.addEventListener('keyup', e => { if (e.key === ' ' && state === 'play') e.preventDefault(); });
  const hudBtn = (id, f) => { $(id).onclick = e => { e.currentTarget.blur(); f(); }; };
  hudBtn('pauseBtn', () => pause()); hudBtn('musBtn', () => snd.toggleMusic()); hudBtn('mute', () => snd.toggleSfx());
  hudBtn('hintBtn', hint); hudBtn('againBtn', () => { if (state === 'play') start(G.mode, G.i); });

  // ---------- 面板 ----------
  const show = Kit.shower(panel);
  function play() { state = 'play'; panel.classList.add('hidden'); if (document.activeElement) document.activeElement.blur(); $('top').classList.remove('hidden'); }
  function pause() {
    if (state !== 'play') return;
    state = 'pause';
    show(`<h2>⏸ 暂停</h2>${toggleHtml()}<div class="btns"><button class="btn" data-act="resume" data-primary>继续</button><button class="btn alt" data-act="again">重新开始</button><button class="btn alt" data-act="menu">返回</button>${HOME}</div>`);
  }
  const reach = () => Math.min(starsOf().length, LEVELS.length - 1);
  function showMenu() {
    state = 'menu'; G = null; $('top').classList.add('hidden');
    const s = starsOf(), d = daily(), done = d.day === dayKey(), sum = s.reduce((a, b) => a + (b || 0), 0);
    show(`<h1>🎄 点亮圣诞树 🎄</h1>
      <p>灯串都接乱了！转一转格子，把电从树顶的星星送到每一个灯泡。</p>
      <div class="btns"><button class="btn" data-act="go" data-primary>${s.length >= LEVELS.length ? '闯关' : s.length ? `继续第 ${s.length + 1} 关` : '开始闯关'}</button><button class="btn day" data-act="daily">📅 每日一棵${done ? ' ✓' : ''}</button></div>
      <div class="btns"><button class="btn alt" data-act="levels">选关</button>${HOME}</div>
      <ul class="rules"><li>👆 点一下格子，灯串顺时针转 90°</li><li>💡 全部灯泡亮起来就过关</li><li>⭐ 步数越少，星星越多</li><li>🧊 冻住的格子，点亮旁边才会化</li><li>🎀 同色丝带的两格会一起转</li></ul>
      ${toggleHtml()}
      <p class="hint">电脑：鼠标点击，或方向键选格子、空格转动，H 提示，R 重来，P 暂停，M 开关音乐${s.length ? `<br>已点亮 ${s.length} / ${LEVELS.length} 关 · ⭐ ${sum} / ${LEVELS.length * 3}` : ''}${d.streak && d.day >= dayKey(-1) ? ` · 每日连续 ${d.streak} 天` : ''}</p>`);
  }
  function showLevels() {
    state = 'menu'; G = null; $('top').classList.add('hidden');
    const s = starsOf(), r = reach();
    show(`<h2>选关</h2><div class="lvs">${LEVELS.map((_, i) => `<button class="lv${i === r && !s[i] ? ' now' : ''}" data-act="lv" data-i="${i}" ${i > r ? 'disabled' : ''} aria-label="第 ${i + 1} 关，${s[i] || 0} 颗星">${i > r ? '🔒' : i + 1}<small>${'⭐'.repeat(s[i] || 0)}</small></button>`).join('')}</div>
      <div class="btns"><button class="btn alt" data-act="menu">返回</button>${HOME}</div>`);
  }
  panel.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'go') starsOf().length >= LEVELS.length ? showLevels() : start('story', reach());
    else if (a === 'daily') start('daily');
    else if (a === 'levels') showLevels();
    else if (a === 'lv') start('story', +b.dataset.i);
    else if (a === 'next') start('story', G.i + 1);
    else if (a === 'again') start(G.mode, G.i);
    else if (a === 'menu') showMenu();
    else if (a === 'resume') play();
    else snd.click(a);
  });
  function syncHud() {
    $('name').textContent = G.mode === 'daily' ? '📅 每日一棵' : `第 ${G.i + 1} 关`;
    $('lit').textContent = `💡 ${G.lit} / ${G.T.bulbs}`; $('steps').textContent = `👣 ${G.steps} 步`;
    const spare = G.hints ? 0 : Coins.count('torch');
    $('hintBtn').textContent = '🔦 提示 ' + (spare ? '备用 ' + spare : G.hints); $('hintBtn').disabled = !G.hints && !spare;
  }

  // ---------- 更新 ----------
  function setBanner(text) { banner = { text, life: 1.6 }; }
  function burst(o, color, n) { // 坐标用格子单位，窗口缩放也不会错位
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, sp = 1 + Math.random() * 4; sparks.push({ x: o.c + .5, y: o.r + .5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, life: 1, color }); }
    if (sparks.length > 360) sparks.splice(0, sparks.length - 360);
  }
  function update(dt) {
    const T = G.T;
    for (const o of T.cells) {
      o.ang += (o.rot - o.ang) * Math.min(1, dt * 20); if (Math.abs(o.rot - o.ang) < .004) o.ang = o.rot;
      o.nudge = Math.max(0, o.nudge - dt * 4); o.melt = Math.max(0, o.melt - dt * 2.5);
      if (!o.on) o.glow = Math.max(0, o.glow - dt * 6);
    }
    // 光从星星开始一格一格传下去
    for (const o of T.order) if (!o.from || o.from.glow > .45) o.glow = Math.min(1, o.glow + dt * 11);
    if (state === 'win' && T.cells.every(o => o.glow > .98)) {
      if (!G.winT) { sfx.win(); for (const o of T.cells) if (o.bulb) burst(o, o.bulb, 9); burst(T.root, '#ffd54a', 40); }
      G.winT += dt;
      if (Math.random() < dt * 7) { const o = T.cells[Math.floor(Math.random() * T.cells.length)]; burst(o, BULBS[Math.floor(Math.random() * 6)], 10); }
      if (G.winT > 2.4) finish();
    }
  }

  // ---------- 绘制 ----------
  const sky = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random() * .6, r: .5 + Math.random() * 1.1, t: Math.random() * 6 }));
  const snow = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2, s: .03 + Math.random() * .06, d: Math.random() * 6 }));
  const rr = (x, y, w, h, r) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); };

  function drawBack(t, dt) {
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#071425'); g.addColorStop(.65, '#173a5e'); g.addColorStop(1, '#2d5c7f');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff';
    for (const s of sky) { ctx.globalAlpha = .35 + .3 * Math.sin(t * 1.4 + s.t); ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r, 0, 6.283); ctx.fill(); }
    ctx.globalAlpha = 1;
    const p = G ? G.T.order.length / G.T.cells.length : .3; // 点亮得越多，周围越暖
    const w = ctx.createRadialGradient(W / 2, H * .55, 20, W / 2, H * .55, Math.max(W, H) * .55);
    w.addColorStop(0, `rgba(255,190,90,${.05 + .27 * p})`); w.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = w; ctx.fillRect(0, 0, W, H);
    for (const [y, a, c] of [[.86, 16, '#8fb2d1'], [.92, 11, '#dbe8f6']]) {
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x <= W + 24; x += 24) ctx.lineTo(x, H * y + Math.sin(x * .008 + y * 40) * a);
      ctx.lineTo(W, H); ctx.fill();
    }
    ctx.fillStyle = '#fff'; ctx.globalAlpha = .7;
    for (const f of snow) {
      f.y += f.s * dt; f.d += dt; if (f.y > 1.02) { f.y = -.02; f.x = Math.random(); }
      ctx.beginPath(); ctx.arc(f.x * W + Math.sin(f.d) * 8, f.y * H, f.r, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // 以下都用格子单位绘制，一格 = 1
  function drawTree() {
    const { shape, max } = G.T, cx = max / 2, n = shape.length;
    ctx.fillStyle = 'rgba(20,50,80,.35)'; ctx.beginPath(); ctx.ellipse(cx, n + 1.05, max * .42, .22, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = '#5b3a22'; ctx.fillRect(cx - .36, n, .72, .8);
    ctx.fillStyle = '#c8323c'; ctx.beginPath(); ctx.moveTo(cx - .8, n + .42); ctx.lineTo(cx + .8, n + .42); ctx.lineTo(cx + .6, n + 1.12); ctx.lineTo(cx - .6, n + 1.12); ctx.fill();
    ctx.fillStyle = '#ffd54a'; ctx.fillRect(cx - .8, n + .42, 1.6, .15);
    // 按宽度变窄的地方分层，从下往上画，上层压住下层
    const tiers = []; let a = 0;
    for (let r = 1; r <= n; r++) if (r === n || shape[r] < shape[r - 1]) { tiers.push([a, r - 1]); a = r; }
    for (let i = tiers.length - 1; i >= 0; i--) {
      const [p, q] = tiers[i], pts = [[.18, p - .3]];
      if (i) pts[0][0] = shape[p] / 2 - .3;
      for (let r = p; r <= q; r++) pts.push([shape[r] / 2 + .1, r + .02]);
      const end = shape[q] / 2 + .6, by = q + 1.16;
      const g = ctx.createLinearGradient(0, p, 0, by); g.addColorStop(0, '#2c7a52'); g.addColorStop(1, '#174a34');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(cx - pts[0][0], pts[0][1]);
      for (const [x, y] of pts) ctx.lineTo(cx + x, y);
      ctx.lineTo(cx + end, by - .1);
      const k = Math.round(end * 2 / .8), st = end * 2 / k;
      for (let j = 0; j < k; j++) ctx.quadraticCurveTo(cx + end - (j + .5) * st, by + .28, cx + end - (j + 1) * st, by - .1);
      for (let j = pts.length - 1; j >= 0; j--) ctx.lineTo(cx - pts[j][0], pts[j][1]);
      ctx.fill();
      ctx.strokeStyle = 'rgba(240,248,255,.8)'; ctx.lineWidth = .09; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx + end, by - .1);
      for (let j = 0; j < k; j++) ctx.quadraticCurveTo(cx + end - (j + .5) * st, by + .28, cx + end - (j + 1) * st, by - .1);
      ctx.stroke();
    }
  }
  function star(x, y, r, rot) { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = rot - Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .46 : r; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.closePath(); }
  function glow(x, y, r, color, alpha) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, color + '00');
    ctx.globalAlpha = alpha; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill(); ctx.globalAlpha = 1;
  }
  function wire(m) { ctx.beginPath(); for (let d = 0; d < 4; d++) if (m >> d & 1) { ctx.moveTo(0, 0); ctx.lineTo(DC[d] * .5, DR[d] * .5); } }

  function drawCell(o, t) {
    ctx.save(); ctx.translate(o.c + .5 + Math.sin(o.nudge * 18) * .06 * o.nudge, o.r + .5);
    if (!o.root) {
      ctx.fillStyle = o.on ? 'rgba(10,46,34,.72)' : 'rgba(6,28,24,.72)'; rr(-.46, -.46, .92, .92, .16); ctx.fill();
      if (o.link >= 0 || o.pin) { ctx.strokeStyle = o.pin ? 'rgba(255,213,74,.55)' : RIBBON[o.link]; ctx.lineWidth = o.pin ? .035 : .06; rr(-.44, -.44, .88, .88, .15); ctx.stroke(); }
    }
    ctx.save(); ctx.rotate(o.ang * Math.PI / 2);
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = '#6f8b80'; ctx.lineWidth = .15; wire(o.sol); ctx.stroke();
    if (o.glow > 0) {
      ctx.globalAlpha = o.glow * .28; ctx.strokeStyle = '#ffc24a'; ctx.lineWidth = .36; ctx.stroke();
      ctx.globalAlpha = o.glow; ctx.lineWidth = .15; ctx.stroke();
      ctx.strokeStyle = '#fff6d0'; ctx.lineWidth = .055; ctx.stroke(); ctx.globalAlpha = 1;
    }
    ctx.restore();
    if (o.bulb) {
      let c = o.bulb, k = o.glow;
      if (G.winT) { c = BULBS[(Math.floor(t * 5) + o.r + o.c) % 6]; k = .75 + .25 * Math.sin(t * 12 + o.c * 2); }
      if (k > 0) glow(0, 0, .85, c, .75 * k);
      const g = ctx.createRadialGradient(-.08, -.1, .02, 0, 0, .29), off = shade(c, -.62);
      g.addColorStop(0, k > .5 ? '#ffffff' : shade(off, .3)); g.addColorStop(.55, k > .5 ? c : off); g.addColorStop(1, k > .5 ? shade(c, -.2) : shade(off, -.3));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, .28, 0, 6.283); ctx.fill();
      ctx.strokeStyle = k > .5 ? 'rgba(255,255,255,.7)' : 'rgba(255,255,255,.28)'; ctx.lineWidth = .03; ctx.stroke();
    } else if (!o.root) { ctx.fillStyle = o.glow > .5 ? '#fff6d0' : '#8aa59a'; ctx.beginPath(); ctx.arc(0, 0, .1, 0, 6.283); ctx.fill(); }
    const ice = o.ice || o.melt;
    if (ice) {
      ctx.globalAlpha = ice; ctx.fillStyle = 'rgba(170,222,255,.5)'; rr(-.46, -.46, .92, .92, .16); ctx.fill();
      ctx.strokeStyle = 'rgba(240,250,255,.95)'; ctx.lineWidth = .05; ctx.stroke();
      ctx.lineWidth = .035; ctx.beginPath(); ctx.moveTo(-.36, -.12); ctx.lineTo(-.12, -.36); ctx.moveTo(-.34, .08); ctx.lineTo(-.24, -.02); ctx.moveTo(.14, .36); ctx.lineTo(.36, .14); ctx.stroke(); ctx.globalAlpha = 1;
    }
    if (o.link >= 0) { // 右上角的蝴蝶结
      ctx.fillStyle = RIBBON[o.link]; ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = .025;
      ctx.beginPath(); ctx.moveTo(.3, -.34); ctx.lineTo(.13, -.46); ctx.lineTo(.13, -.22); ctx.closePath(); ctx.moveTo(.3, -.34); ctx.lineTo(.47, -.46); ctx.lineTo(.47, -.22); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(.3, -.34, .065, 0, 6.283); ctx.fill(); ctx.stroke();
    }
    if (o === cursor) { ctx.strokeStyle = '#fff'; ctx.lineWidth = .07; rr(-.49, -.49, .98, .98, .18); ctx.stroke(); }
    ctx.restore();
  }
  function drawGame(t, dt) {
    const T = G.T;
    ctx.save(); ctx.translate(OX, OY); ctx.scale(S, S);
    drawTree();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // 小数字号在部分浏览器里会被取整，所以挂件按像素画
    for (const d of T.decos) { ctx.save(); ctx.translate(d.c + .5, d.r + .53); ctx.scale(1 / S, 1 / S); ctx.font = `${S * .56}px ${EMOJI}`; ctx.fillStyle = '#fff'; ctx.fillText(d.e, 0, 0); ctx.restore(); }
    for (const o of T.cells) drawCell(o, t);
    const x = T.root.c + .5, y = .3, big = G.winT ? 1 + .12 * Math.sin(t * 8) : 1;
    glow(x, y, 1.5 * big, '#ffd54a', .5 + .1 * Math.sin(t * 3));
    ctx.fillStyle = '#ffd54a'; ctx.strokeStyle = '#fff3bf'; ctx.lineWidth = .05; ctx.lineJoin = 'round'; star(x, y, .62 * big, Math.sin(t * 1.5) * .06); ctx.fill(); ctx.stroke();
    for (const s of sparks) {
      s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 7 * dt; s.life -= dt * 1.5;
      ctx.globalAlpha = Math.max(0, s.life); ctx.fillStyle = s.color; ctx.fillRect(s.x - .05, s.y - .05, .1, .1);
    }
    sparks = sparks.filter(s => s.life > 0); ctx.globalAlpha = 1; ctx.restore();
    const text = state === 'win' && G.winT ? '🎄 点亮啦！' : state === 'play' && banner && banner.text;
    if (text) {
      ctx.globalAlpha = G.winT ? clamp(G.winT * 3, 0, 1) : clamp(banner.life * 2.5, 0, 1);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      ctx.font = `${G.winT ? 38 : 20}px "ZCOOL KuaiLe","PingFang SC","Microsoft YaHei",sans-serif`; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(4,16,28,.85)';
      const y = G.winT ? OY + S * T.shape.length * .45 : H - 30;
      ctx.strokeText(text, W / 2, y, W - 24); ctx.fillStyle = '#fff'; ctx.fillText(text, W / 2, y, W - 24); ctx.globalAlpha = 1;
      if (banner && (banner.life -= dt) <= 0) banner = null;
    }
  }

  let last = performance.now(), t = 0;
  function loop(now) {
    const dt = clamp((now - last) / 1000, 0, .05); last = now; t += dt;
    if (G && state !== 'pause') update(dt);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    drawBack(t, dt);
    if (G) drawGame(t, state === 'pause' ? 0 : dt);
    requestAnimationFrame(loop);
  }
  window.addEventListener('resize', layout);
  window.addEventListener('orientationchange', () => setTimeout(layout, 250));
  layout(); showMenu(); snd.open(5);
  requestAnimationFrame(loop);
}
