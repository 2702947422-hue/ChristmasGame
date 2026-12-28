// 课间五子棋：在方格纸上用圆珠笔下。规则和电脑棋手在 gomoku-ai.js，棋盘的点选和后台算棋在 shared/board.js
{
  const { $, store, clamp, HOME } = Kit, { choice, coord } = Boards, N = 15, KEY = 'xmas-gomoku';
  const cv = $('c'), panel = $('panel'), snd = Kit.sound(panel), rules = GomokuEngine(), brain = Boards.brain(GomokuEngine);
  const BLUE = '#2450b8', RED = '#d8343c', INK = '#22305c';

  // ---------- 对手 ----------
  const face = (hair, more, mouth) => `<svg viewBox="0 0 60 60" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 27c0-11 6-16 14-16s14 6 14 16c0 13-5 21-14 21S16 40 16 27z" fill="#ffe3cf"/>${hair}${more}<path d="${mouth}"/></svg>`;
  const eyes = `<path d="M24 29v2.500M36 29v2.500" stroke-width="3.600"/>`, glasses = `<circle cx="23.500" cy="30" r="5.500" fill="#fff"/><circle cx="36.500" cy="30" r="5.500" fill="#fff"/><path d="M29 30h2"/><path d="M23.500 29.500v1.500M36.500 29.500v1.500" stroke-width="3.200"/>`;
  const FACE = {
    me: face(`<path d="M15 25c1-10 7-15 16-14 8 0 13 5 14 14-4-1-7-4-8-7-5 5-13 7-22 7z" fill="#3c5fc4"/>`, eyes, 'M25 38c3 3 7 3 10 0'),
    pal: face(`<path d="M14 26c0-11 7-16 16-16s16 6 16 16l-5-5-5 4-6-5-6 5-5-4z" fill="#4a3428"/>`, eyes, 'M24 37c4 5 9 5 12 0-4 1-8 1-12 0z'),
    rep: face(`<path d="M15 27c1-12 7-16 15-16s14 4 15 16c-7-2-13-5-16-9-3 4-8 7-14 9z" fill="#2c2c3a"/><path d="M15 25c-7 0-9 5-7 12M45 25c7 0 9 5 7 12" stroke="#2c2c3a" stroke-width="5"/>`, eyes, 'M26 38h8'),
    sir: face(`<path d="M16 24c0-9 6-13 14-13s14 4 14 13c-3-3-5-5-6-7-6 2-13 2-17 0-1 3-3 5-5 7z" fill="#8b93a6"/>`, glasses, 'M25 40c3-2 7-2 10 0'),
  };
  const FOES = [
    { n: '同桌', d: '边下边走神', f: FACE.pal, hi: '来一盘，输的人擦黑板！', near: '嘿嘿，你看见我这步了吗？', win: '哈哈，今天黑板归你擦！', lose: '啊，刚才没看清，再来再来。' },
    { n: '课代表', d: '很少漏看', f: FACE.rep, hi: '先说好，写完作业再下的啊。', near: '这里你可要挡住了。', win: '下次多看一眼斜线。', lose: '下得真好，教教我这招。' },
    { n: '数学老师', d: '会往后算', f: FACE.sir, hi: '下棋也是算术，请。', near: '这一步，我在三步以前就想好了。', win: '思路不错，步骤少了一步。', lose: '满分。这盘棋我要拿到课上讲。' },
  ];

  // ---------- 存档 ----------
  const save = Object.assign({ win: [0, 0, 0], done: 0, set: {}, game: null }, store.get(KEY, null));
  const cfg = save.set = Object.assign({ mode: 'ai', level: 0, first: 'me' }, save.set);
  const keep = () => { save.game = G && !G.over && G.moves.length ? { mode: G.mode, level: G.level, me: G.me, moves: G.moves, undo: G.undo, hints: G.hints } : null; store.set(KEY, save); };

  let state = 'menu', G = null, note = '', mark = -1, timer = 0;
  // G：mode 对手是电脑（ai）还是两个人（two），me 我是先手 1 还是后手 2，moves 每一步的格子编号
  const turn = () => G.moves.length % 2 + 1, mine = () => G.mode === 'two' || turn() === G.me;
  const ready = () => state === 'play' && G && !G.over && mine();

  // ---------- 一盘棋 ----------
  function begin(old) {
    brain.stop(); clearTimeout(timer);
    G = old ? { ...old, moves: old.moves.slice(), over: null } : { mode: cfg.mode, level: cfg.level, me: cfg.first === 'me' ? 1 : 2, moves: [], undo: 0, hints: 3, over: null };
    note = G.mode === 'ai' ? `${FOES[G.level].n}：${old ? '轮到哪儿了？接着下。' : FOES[G.level].hi}` : old ? '接着下。' : '蓝笔先下，轮流来。';
    ink = null; mark = -1; look = 0; play(); keep(); next();
  }
  function put(i) {
    G.moves.push(i); mark = -1; pick.clear(); ink = { i, c: 2 - G.moves.length % 2, t: Boards.calm.matches ? 1 : 0 }; scratch(ink.c);
    const line = rules.won(G.moves);
    if (line) return finish(3 - turn(), line);
    if (G.moves.length === N * N) return finish(0, null);
    keep(); next();
  }
  function next() {
    paint(); hud();
    if (G.over || mine()) return;
    const g = G, at = Date.now(), len = G.moves.length;
    brain.ask('move', { moves: G.moves, level: G.level, ms: 1300 }).then(m => {
      timer = setTimeout(() => { if (G !== g || g.over || g.moves.length !== len) return; put(m); if (!g.over) { const a = rules.alarm(g.moves); note = a === 4 || a === 3 && g.moves.length > 6 ? `${FOES[g.level].n}：${FOES[g.level].near}` : ''; hud(); } }, Math.max(0, 520 - (Date.now() - at)));
    }).catch(() => { if (G === g) { note = '对手没想出来，点悔棋再试一次。'; hud(); } });
  }
  function undo() {
    if (state !== 'play' || !G || G.over || !G.moves.length) return;
    brain.stop(); clearTimeout(timer);
    if (G.mode === 'two') G.moves.pop();
    else { const n = G.moves.length, back = mine() ? 2 : 1; if (n < back) return next(); G.moves.length = n - back; } // 退到我上一步之前
    G.undo++; note = '擦掉了，重新想想。'; ink = null; mark = -1; pick.clear(); rub(); keep(); next();
  }
  function hint() {
    if (!ready() || G.mode !== 'ai' || G.hints < 1 || brain.busy || mark >= 0) return;
    const g = G, len = G.moves.length; note = '正在帮你想…'; hud();
    brain.ask('move', { moves: G.moves, level: 2, ms: 900 }).then(m => { if (G !== g || g.moves.length !== len) return; g.hints--; mark = m; note = '铅笔圈出来的地方可以试试。'; keep(); paint(); hud(); }).catch(() => {});
  }
  function finish(win, line) {
    G.over = { win, line }; look = 0; const ai = G.mode === 'ai', ok = win === G.me, foe = FOES[G.level]; let coins = '';
    if (ai) {
      save.done++; if (ok) save.win[G.level]++;
      coins = Coins.finish('gomoku', { win: ok ? 1 : 0, level: G.level, done: 1, len: G.moves.length, hard: ok && G.level > 0 ? 1 : 0 });
    }
    keep(); paint(); hud();
    note = ai && win ? `${foe.n}：${ok ? foe.lose : foe.win}` : ''; hud();
    setTimeout(() => { if (win) ok || !ai ? snd.seq([523, 659, 784, 1047], .11) : snd.seq([392, 330, 262], .16); }, 500);
    const g = G; G.html = `<h2>${!win ? '写满了，平局' : ai ? ok ? '你赢了！' : '这盘输了' : win === 1 ? '蓝笔赢了！' : '红笔赢了！'}</h2>
      ${ai ? `<p class="big">${foe.n}：${ok ? foe.lose : win ? foe.win : '难得一见，算打平。'}</p>` : ''}
      <p>一共下了 ${G.moves.length} 步${ai && save.win[G.level] ? `，已经赢过${foe.n} ${save.win[G.level]} 盘` : ''}</p>${coins}
      <div class="btns"><button class="btn" data-act="new" data-primary>再来一盘</button><button class="btn alt" data-act="look">看看棋盘</button><button class="btn alt" data-act="menu">换个对手</button>${HOME}</div>`;
    setTimeout(() => { if (G === g && state === 'play') { state = 'over'; show(G.html); } }, Boards.calm.matches ? 900 : 2100);
  }

  // ---------- 界面 ----------
  const pen = c => `<svg class="pen" viewBox="0 0 24 24" aria-hidden="true">${c === 1 ? `<circle cx="12" cy="12" r="9" fill="${BLUE}"/>` : `<circle cx="12" cy="12" r="8" fill="none" stroke="${RED}" stroke-width="3.500"/>`}</svg>`;
  function hud() {
    if (!G) return; const ai = G.mode === 'ai', t = turn();
    for (const c of [1, 2]) {
      const me = !ai || c === G.me, el = $('seat' + c), on = !G.over && t === c;
      el.classList.toggle('on', on);
      el.innerHTML = `<span class="face">${ai && !me ? FOES[G.level].f : FACE.me}</span><div><b>${ai ? me ? '我' : FOES[G.level].n : c === 1 ? '蓝笔' : '红笔'}</b><small>${G.over ? G.over.win === c ? '赢了' : '' : on ? me ? '该你了' : '在想…' : c === 1 ? '先手' : '后手'}</small></div>${pen(c)}`;
    }
    $('say').textContent = pick.at && pick.at.kind === 'wait' ? `${coord(pick.at.i, N)}，再点一下就落笔` : note;
    const key = G.over ? 'over' : ai + '|' + G.hints; // 按钮没变就不重建，免得焦点丢了
    if ($('acts').dataset.k !== key) { $('acts').dataset.k = key; $('acts').innerHTML = G.over ? '<button class="main" data-act="new">再来一盘</button><button data-act="menu">菜单</button>' : `<button data-act="undo">悔棋</button>${ai ? `<button data-act="hint">提示 ${G.hints}</button>` : ''}<button data-act="pause">菜单</button>`; }
    const u = $('acts').querySelector('[data-act=undo]'), h = $('acts').querySelector('[data-act=hint]');
    if (u) u.disabled = !G.moves.length || ai && G.me === 2 && G.moves.length < 2; if (h) h.disabled = !G.hints || !mine() || mark >= 0;
  }
  const show = Kit.shower(panel);
  function play() { state = 'play'; panel.classList.add('hidden'); $('ui').classList.remove('hidden'); if (document.activeElement) document.activeElement.blur(); hud(); }
  function pause() {
    if (state !== 'play' || G.over) return; state = 'pause'; pick.clear();
    show(`<h2>先放下笔</h2>${snd.toggleHtml()}<div class="btns"><button class="btn" data-act="resume" data-primary>继续</button><button class="btn alt" data-act="new">重新开始</button><button class="btn alt" data-act="menu">换个对手</button>${HOME}</div>`);
  }
  function menu() {
    state = 'menu'; brain.stop(); clearTimeout(timer); $('ui').classList.add('hidden'); G = null; pick.clear(); mark = -1; ink = null; paint();
    const old = save.game, w = save.win[cfg.level];
    show(`<h1>课间五子棋</h1><p>横、竖、斜，先连成五个就赢。</p>
      ${old ? `<div class="btns"><button class="btn" data-act="load" data-primary>接着上一盘（${old.moves.length} 步）</button></div>` : ''}
      ${choice('mode', '怎么玩', [['ai', '和电脑下'], ['two', '两个人下']], cfg.mode)}
      ${cfg.mode === 'ai' ? `<div class="foe">${choice('level', '对手', FOES.map((f, i) => [i, f.f + f.n, f.d]), cfg.level)}</div>${choice('first', '谁先下', [['me', '我先'], ['foe', '对手先']], cfg.first)}` : ''}
      <div class="btns"><button class="btn${old ? ' alt' : ''}" data-act="new"${old ? '' : ' data-primary'}>开始${old ? '新的一盘' : ''}</button>${HOME}</div>
      ${cfg.mode === 'ai' && w ? `<p>赢过${FOES[cfg.level].n} ${w} 盘</p>` : ''}${snd.toggleHtml()}
      <p class="hint">手机：点一下出虚线圈，再点一下落笔　电脑：鼠标点击，或方向键选格子、空格落笔<br>U 悔棋，H 提示，P 暂停，M 开关音乐</p>`);
  }
  function act(a) {
    if (a === 'new') begin(); else if (a === 'load') begin(save.game); else if (a === 'menu') menu(); else if (a === 'resume') play(); else if (a === 'pause') pause();
    else if (a === 'undo') undo(); else if (a === 'hint') hint(); else if (a === 'look') play(); else snd.click(a);
  }
  panel.addEventListener('click', e => {
    const s = e.target.closest('[data-set]');
    if (s) { const { set, v } = s.dataset; cfg[set] = set === 'level' ? +v : v; keep0(); const y = panel.scrollTop; menu(); panel.scrollTop = y; const b = panel.querySelector(`[data-set="${set}"][data-v="${v}"]`); if (b) b.focus({ preventScroll: true }); return; }
    const b = e.target.closest('[data-act]'); if (b) act(b.dataset.act);
  });
  const keep0 = () => store.set(KEY, save); // 只存设置，不动没下完的那盘
  $('acts').addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) act(b.dataset.act); });
  for (const [id, f] of [['pauseBtn', () => G && G.over ? menu() : pause()], ['musBtn', snd.toggleMusic], ['mute', snd.toggleSfx]]) $(id).onclick = e => { e.currentTarget.blur(); f(); };
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase();
    if (k === 'm') { if (!e.repeat) snd.toggleMusic(); return; }
    if (k === 'p' || k === 'escape') { if (!e.repeat) state === 'play' ? pause() : state === 'pause' && play(); return; }
    if (state !== 'play') return;
    if (k === 'u' && !e.repeat) return undo(); if (k === 'h' && !e.repeat) return hint();
    if (e.target.closest('button') && (k === ' ' || k === 'enter')) return;
    if (ready() && pick.key(k)) { e.preventDefault(); if (document.activeElement) document.activeElement.blur(); }
  });

  // ---------- 声音：笔尖划纸和橡皮 ----------
  function rustle(dur, freq, vol, beats) {
    if (!snd.on || !snd.audio()) return;
    try {
      const ac = snd.ac, n = Math.floor(ac.sampleRate * dur), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(Math.abs(Math.sin(i / n * Math.PI * beats)), .7);
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = .9; g.gain.value = vol; s.connect(f).connect(g).connect(snd.out); s.start();
    } catch (e) {}
  }
  const scratch = c => c === 1 ? rustle(.34, 3400, .2, 6) : rustle(.24, 2900, .2, 2), rub = () => rustle(.3, 1100, .26, 4);

  // ---------- 画面 ----------
  const S = Boards.stage(cv, () => { paint(); }), ctx = S.ctx; let geo = { x: 0, y: 0, cell: 20, n: N }, still = document.createElement('canvas'), dirty = true, ink = null, look = 0;
  function paint() { dirty = true; }
  const pick = Boards.pointer(cv, { geom: () => geo, ready, can: i => !G.moves.includes(i), place: i => { if (!G.moves.includes(i)) { note = ''; put(i); } }, change: () => { if (G && state === 'play') hud(); redraw = true; }, waiting: () => hud() });
  let redraw = true;

  // 每个位置的笔迹略有不同，但同一格每次画都一样
  const strokes = new Map();
  function stroke(i, c) {
    const id = i * 2 + c; if (strokes.has(id)) return strokes.get(id);
    const r = Kit.rng(id * 97 + 11), P = [], a0 = r() * 6.28, R = c === 1 ? .37 : .38, ex = 1 + (r() - .5) * .14, ey = 1 + (r() - .5) * .14, k = r() * 6;
    for (let t = 0; t <= 1.14; t += .035) { const a = a0 + t * 6.283, q = R * (1 + .045 * Math.sin(a * 2 + k) - (t > 1 ? (t - 1) * .35 : 0)); P.push([Math.cos(a) * q * ex, Math.sin(a) * q * ey]); }
    if (c === 1) { const b = a0 + .7 + r() * .4, cb = Math.cos(b), sb = Math.sin(b); let s = 1; for (let u = -.31; u <= .32; u += .055, s = -s) { const h = Math.sqrt(Math.max(0, .118 - u * u)) * .92, v = h * s; P.push([u * cb - v * sb, u * sb + v * cb], [(u + .025) * cb - v * sb, (u + .025) * sb + v * cb]); } }
    strokes.set(id, P); return P;
  }
  function drawInk(g, i, c, t, alpha = 1) {
    const P = stroke(i, c), s = geo.cell, x = geo.x + i % N * s, y = geo.y + Math.floor(i / N) * s, n = Math.max(2, Math.floor(P.length * t));
    g.save(); g.globalAlpha = alpha; g.strokeStyle = c === 1 ? BLUE : RED; g.lineCap = g.lineJoin = 'round'; g.lineWidth = Math.max(1.6, s * (c === 1 ? .085 : .1));
    g.beginPath(); for (let k = 0; k < n; k++) { const p = P[k]; k ? g.lineTo(x + p[0] * s, y + p[1] * s) : g.moveTo(x + p[0] * s, y + p[1] * s); } g.stroke(); g.restore();
  }
  // 手画的直线：不太直
  function rough(g, x1, y1, x2, y2, seed, t = 1) {
    const r = Kit.rng(seed), n = 12; g.beginPath(); g.moveTo(x1, y1);
    for (let k = 1; k <= n * t; k++) { const f = k / n, w = Math.sin(f * 3.14) * (r() - .5) * 1.6; g.lineTo(x1 + (x2 - x1) * f + w * (y2 - y1 ? 1 : 0), y1 + (y2 - y1) * f + w * (x2 - x1 ? 1 : 0)); } g.stroke();
  }
  const box = (g, x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); };

  function desk(g) {
    const { W, H } = S; g.fillStyle = '#5a9dc1'; g.fillRect(0, 0, W, H);
    const r = Kit.rng(7); g.lineCap = 'round'; // 桌面上的旧划痕
    for (let i = 0; i < 46; i++) { const x = r() * W, y = r() * H, l = 20 + r() * 90, a = r() * .5 - .25 + (r() < .2 ? 1.2 : 0); g.strokeStyle = r() < .5 ? 'rgba(255,255,255,.13)' : 'rgba(18,62,92,.14)'; g.lineWidth = .8 + r() * 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  }
  function props(g, p) { // 宽屏上棋盘旁边有空，放铅笔和橡皮
    if (p.x < 70) return; const x = p.x / 2;
    g.save(); g.translate(x, S.H * .36); g.rotate(-.12); const L = Math.min(230, S.H * .32), w = 15;
    g.shadowColor = 'rgba(12,42,66,.35)'; g.shadowBlur = 8; g.shadowOffsetY = 4; g.fillStyle = '#ffc93a'; g.fillRect(-w / 2, -L / 2, w, L); g.shadowColor = 'transparent';
    g.fillStyle = '#e8a91c'; g.fillRect(w / 6, -L / 2, w / 3, L); g.fillStyle = '#c9ced8'; g.fillRect(-w / 2, L / 2, w, 13); g.fillStyle = '#f08a94'; box(g, -w / 2, L / 2 + 13, w, 14, [0, 0, 5, 5]); g.fill();
    g.fillStyle = '#f5d9ad'; g.beginPath(); g.moveTo(-w / 2, -L / 2); g.lineTo(0, -L / 2 - 26); g.lineTo(w / 2, -L / 2); g.fill(); g.fillStyle = '#39404f'; g.beginPath(); g.moveTo(-2.6, -L / 2 - 17); g.lineTo(0, -L / 2 - 26); g.lineTo(2.6, -L / 2 - 17); g.fill(); g.restore();
    g.save(); g.translate(x + 2, S.H * .72); g.rotate(.3); g.shadowColor = 'rgba(12,42,66,.35)'; g.shadowBlur = 8; g.shadowOffsetY = 4; g.fillStyle = '#fdfefe'; box(g, -21, -31, 42, 62, 7); g.fill(); g.shadowColor = 'transparent'; g.fillStyle = '#3a9b6a'; g.fillRect(-21, -9, 42, 40); g.fillStyle = '#fff'; g.font = '15px "ZCOOL KuaiLe",sans-serif'; g.textAlign = 'center'; g.fillText('橡皮', 0, 16); g.restore();
  }
  function rebuild() {
    const b = S.box, s = Math.floor(b.s / (N + .3) * 2) / 2, w = s * (N - 1), x = Math.round(b.x + (b.s - w) / 2), y = Math.round(b.y + (b.s - w) / 2); geo = { x, y, cell: s, n: N };
    still.width = cv.width; still.height = cv.height; const g = still.getContext('2d'); g.setTransform(S.D, 0, 0, S.D, 0, 0);
    desk(g); const m = s * .66, p = { x: x - m, y: y - m, w: w + m * 2 }; props(g, p);
    g.save(); g.shadowColor = 'rgba(12,42,66,.4)'; g.shadowBlur = 14; g.shadowOffsetY = 5; g.fillStyle = '#fbfdfe'; g.fillRect(p.x, p.y, p.w, p.w); g.restore();
    g.strokeStyle = '#a4cfe8'; g.lineWidth = 1; // 印好的浅蓝格子，铺满整张纸
    for (let k = 0; k < N; k++) { const q = Math.round((k * s) * 2) / 2 + .5; g.beginPath(); g.moveTo(x + q, p.y); g.lineTo(x + q, p.y + p.w); g.moveTo(p.x, y + q); g.lineTo(p.x + p.w, y + q); g.stroke(); }
    g.strokeStyle = '#6fb0d4'; g.lineWidth = 1.7; rough(g, x, y, x + w, y, 1); rough(g, x + w, y, x + w, y + w, 2); rough(g, x + w, y + w, x, y + w, 3); rough(g, x, y + w, x, y, 4);
    g.fillStyle = '#6fb0d4'; for (const [u, v] of [[3, 3], [11, 3], [7, 7], [3, 11], [11, 11]]) { g.beginPath(); g.arc(x + u * s + .5, y + v * s + .5, Math.max(2, s * .085), 0, 6.283); g.fill(); }
    if (G) {
      const L = G.moves, last = L.length - 1;
      if (last >= 0) { g.fillStyle = 'rgba(255,222,50,.62)'; const i = L[last]; g.save(); g.translate(x + i % N * s, y + Math.floor(i / N) * s); g.rotate(-.08); box(g, -s * .5, -s * .43, s, s * .86, s * .16); g.fill(); g.restore(); } // 荧光笔标出最后一步
      L.forEach((i, k) => { if (!(ink && ink.i === i)) drawInk(g, i, k % 2 + 1, 1); });
    }
    dirty = false;
  }
  function overlay(dt) {
    const s = geo.cell, px = i => [geo.x + i % N * s, geo.y + Math.floor(i / N) * s];
    if (ink) { ink.t = Math.min(1, ink.t + dt / (ink.c === 1 ? .34 : .24)); drawInk(ctx, ink.i, ink.c, ink.t); if (ink.t >= 1) { ink = null; dirty = true; } }
    if (mark >= 0) { const [x, y] = px(mark); ctx.save(); ctx.strokeStyle = '#59606e'; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(x, y, s * .42, 0, 6.283); ctx.stroke(); ctx.restore(); }
    const p = pick.at;
    if (p && ready()) {
      const [x, y] = px(p.i), free = !G.moves.includes(p.i), c = turn();
      if (p.kind !== 'hover') { ctx.strokeStyle = 'rgba(36,80,184,.5)'; ctx.lineWidth = 1.5; const w = s * (N - 1); ctx.beginPath(); ctx.moveTo(geo.x, y); ctx.lineTo(geo.x + w, y); ctx.moveTo(x, geo.y); ctx.lineTo(x, geo.y + w); ctx.stroke(); }
      if (free) { drawInk(ctx, p.i, c, 1, .42); if (p.kind === 'wait' || p.kind === 'key') { ctx.strokeStyle = c === 1 ? BLUE : RED; ctx.lineWidth = 2; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.arc(x, y, s * .56, 0, 6.283); ctx.stroke(); ctx.setLineDash([]); } }
      else { ctx.strokeStyle = '#8a93a8'; ctx.lineWidth = 2; ctx.strokeRect(x - s * .48, y - s * .48, s * .96, s * .96); }
    }
    if (G && G.over && G.over.line && !ink) { // 画线连起来，再打个分
      look = Math.min(1, look + dt / (Boards.calm.matches ? .01 : 1.3)); const L = G.over.line, [x1, y1] = px(L[0]), [x2, y2] = px(L[L.length - 1]), ux = (x2 - x1) / (L.length - 1), uy = (y2 - y1) / (L.length - 1);
      ctx.strokeStyle = '#17a05a'; ctx.lineWidth = Math.max(3, s * .16); ctx.lineCap = 'round'; const t = clamp(look * 2.6, 0, 1); ctx.beginPath(); ctx.moveTo(x1 - ux * .5, y1 - uy * .5); ctx.lineTo(x1 - ux * .5 + (x2 - x1 + ux) * t, y1 - uy * .5 + (y2 - y1 + uy) * t); ctx.stroke();
      const q = clamp((look - .45) * 4, 0, 1);
      if (q > 0) { // 离连线远的那个角
        const text = G.mode === 'two' ? '赢' : G.over.win === G.me ? '100' : '59', w = s * (N - 1), my = Math.floor(L[2] / N), cy = my < 7 ? geo.y + w - s * 1.7 : geo.y + s * 1.7, cx = geo.x + w - s * 2.3;
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(-.16); ctx.scale(1.5 - q * .5, 1.5 - q * .5); ctx.globalAlpha = q; ctx.fillStyle = ctx.strokeStyle = RED; ctx.font = `${s * 2.5}px "ZCOOL KuaiLe",sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.lineWidth = 8; ctx.save(); ctx.strokeStyle = 'rgba(251,253,254,.92)'; ctx.strokeText(text, 0, 0); ctx.restore(); ctx.fillText(text, 0, 0); ctx.lineWidth = Math.max(2, s * .1);
        rough(ctx, -s * 1.7, s * 1.3, s * 1.8, s * 1.25, 21); rough(ctx, -s * 1.5, s * 1.56, s * 1.6, s * 1.5, 22); ctx.restore();
      }
      return look < 1;
    }
    return !!ink;
  }
  let last = performance.now();
  function loop(now) { // 没有变化就不画，省电
    const dt = clamp((now - last) / 1000, 0, .05); last = now;
    if (dirty || redraw) {
      if (dirty) rebuild(); redraw = false;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(still, 0, 0); ctx.setTransform(S.D, 0, 0, S.D, 0, 0);
      if (overlay(dt) || dirty) redraw = true;
    }
    requestAnimationFrame(loop);
  }
  if (document.fonts) document.fonts.ready.then(paint);
  S.resize(); menu(); snd.open(7, { loop: true });
  requestAnimationFrame(loop);
}
