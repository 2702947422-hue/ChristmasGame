// 池边围棋：木棋盘放在池塘边，落子会荡开水波。规则和电脑棋手在 go-ai.js，棋盘的点选和后台算棋在 shared/board.js
{
  const { $, store, clamp, HOME } = Kit, { choice, coord } = Boards, KEY = 'xmas-go', calm = () => Boards.calm.matches;
  const cv = $('c'), panel = $('panel'), snd = Kit.sound(panel), rules = GoEngine(), brain = Boards.brain(GoEngine);

  // ---------- 对手：sims 最多推演多少盘，ms 最多想多久 ----------
  const FOES = [
    { e: '🐸', n: '小青蛙', d: '刚学会', sims: () => 70, ms: 1200, hi: '呱！我才学会，你可要让着我呀。', lose: '呱，你好厉害！', win: '呱呱！我居然赢了！' },
    { e: '🦆', n: '野鸭', d: '有模有样', sims: () => 1100, ms: 2500, hi: '嘎，先占角，再占边。', lose: '嘎，这盘是你下得好。', win: '嘎，多看看自己的棋还有几口气。' },
    { e: '🐢', n: '老乌龟', d: '看得很远', sims: () => 1e6, ms: { 9: 2500, 13: 3500, 19: 5000 }, hi: '不急，慢慢下。', lose: '好棋。老夫输得心服口服。', win: '承让。再下几盘，你就看出来了。' },
  ];
  const SIZES = [[9, '9 路', '十来分钟'], [13, '13 路', '半小时'], [19, '19 路', '标准棋盘']], GIVE = { 9: [0, 2, 3, 4], 13: [0, 2, 4, 5], 19: [0, 2, 4, 6, 9] };
  const NO = { full: '这里已经有子了', suicide: '下在这里自己就没气了，不能下', ko: '打劫：不能马上提回来，先去别处下一步' };

  // ---------- 存档 ----------
  const save = Object.assign({ win: {}, set: {}, game: null }, store.get(KEY, null));
  const cfg = save.set = Object.assign({ mode: 'ai', level: 0, size: 9, color: 1, give: 0 }, save.set);
  const only = () => store.set(KEY, save);
  const keep = () => { save.game = G && !G.over && G.moves.length ? { mode: G.mode, level: G.level, n: G.n, give: G.give, me: G.me, moves: G.moves, hints: G.hints } : null; only(); };

  let state = 'menu', G = null, now = null, note = '', mark = -1, timer = 0, C = [];
  // G：mode ai / two，n 路数，give 让几子，me 我执 1 黑还是 2 白，moves 每一步（-1 停一手），
  //    count 数子阶段 { dead, own, res }，own 形势。now 是规则模块摆出来的当前局面，C 是每个点的颜色
  const mine = () => G.mode === 'two' || now.turn === G.me, ready = () => state === 'play' && G && !G.over && (G.count ? !!G.count.res : mine());
  const game = () => ({ n: G.n, give: G.give, moves: G.moves }), foe = () => FOES[G.level], say = t => { note = t; hud(); };

  // ---------- 一盘棋 ----------
  function sync() { now = rules.replay(game()); C = rules.colors(now); }
  function begin(old) {
    brain.stop(); clearTimeout(timer);
    const give = cfg.mode === 'ai' && cfg.color === 1 || cfg.mode === 'two' ? cfg.give : 0;
    G = old ? { ...old, moves: old.moves.slice() } : { mode: cfg.mode, level: cfg.level, n: cfg.size, give, me: cfg.mode === 'ai' ? cfg.color : 1, moves: [], hints: 3 };
    G.over = G.count = G.own = null; drop = null; gone = []; mark = -1; sync(); S.resize();
    note = old ? '接着下。' : G.mode === 'ai' ? `${foe().n}：${foe().hi}` : give ? '让子棋，白先下。' : '黑先下，轮流来。';
    play(); keep(); const L = G.moves; if (L.length > 1 && L[L.length - 1] < 0 && L[L.length - 2] < 0) tally(); else next();
  }
  function move(m) {
    const who = now.turn, before = C; G.moves.push(m); mark = -1; G.own = null; sync(); pick.clear();
    const lost = []; if (m >= 0) before.forEach((c, i) => { if (c && !C[i]) lost.push({ i, c, t: 0 }); });
    if (m >= 0) { drop = { i: m, c: who, t: calm() ? 1 : 0, hit: false }; if (calm()) land(); gone = calm() ? [] : lost; if (lost.length) timerTake(lost.length); }
    const L = G.moves.length;
    if (m < 0) { tock(.5); if (L > 1 && G.moves[L - 2] < 0) { keep(); return tally(); } }
    keep(); return next();
  }
  const timerTake = n => setTimeout(() => rattle(Math.min(n, 8)), 170);
  function next() {
    paint(); hud(); if (G.over || G.count || mine()) return;
    const g = G, at = Date.now(), len = G.moves.length, f = foe();
    // 9 路上的小青蛙不认输，陪新手下到数子
    brain.ask('move', { ...game(), sims: f.sims(), ms: typeof f.ms === 'number' ? f.ms : f.ms[G.n], quit: G.level > 0 || G.n > 9 }).then(r => {
      timer = setTimeout(() => {
        if (G !== g || g.over || g.moves.length !== len) return;
        if (r.m === -2) return finish(g.me, `${f.n}认输`);
        note = r.m < 0 ? `${f.n}停了一手。你也停一手就开始数子。` : ''; const had = now.b.cap[3 - g.me]; move(r.m); if (g.count || g.over) return;
        const took = now.b.cap[3 - g.me] - had; warn(took ? `${f.n}提了你 ${took} 颗子。` : '');
      }, Math.max(0, 600 - (Date.now() - at)));
    }).catch(() => { if (G === g) say(`${f.n}没想出来，点悔棋再试一次。`); });
  }
  function warn(head) { // 自己有棋只剩一口气时提醒一声；老乌龟不提醒
    let bad = []; if (G.level < 2) { const seen = new Set(); C.forEach((c, i) => { if (c !== G.me || seen.has(i)) return; const ch = rules.chain(now, i); ch.forEach(m => seen.add(m)); if (rules.liberties(now, i).length === 1) bad = bad.concat(ch); }); }
    G.danger = bad; if (head || bad.length) note = head + (bad.length ? '小心，圈出来的棋只剩一口气了。' : ''); paint(); hud();
  }
  function put(i) {
    if (G.count) return flip(i);
    const no = rules.why(now, i); if (no) return say(NO[no]);
    note = ''; G.danger = null; move(i);
  }
  function pass() { if (!ready() || G.count) return; note = G.mode === 'two' ? '停了一手，换对方。' : ''; G.danger = null; move(-1); }
  function undo() {
    if (state !== 'play' || !G || G.over || !G.moves.length) return;
    brain.stop(); clearTimeout(timer);
    if (G.mode === 'two') G.moves.pop();
    else { const first = G.give ? 2 : 1, own = first === G.me ? 0 : 1; let k = G.moves.length - 1; while (k >= 0 && k % 2 !== own) k--; if (k < 0) return next(); G.moves.length = k; } // 退到我上一步之前
    G.count = G.own = G.danger = null; drop = null; gone = []; mark = -1; note = '退回来了，再想想。'; pick.clear(); sync(); keep(); next();
  }
  function hint() {
    if (!ready() || G.count || G.mode !== 'ai' || G.hints < 1 || brain.busy || mark >= 0) return;
    const g = G, len = G.moves.length; say('正在帮你看…');
    brain.ask('move', { ...game(), ms: 2200, quit: false }).then(r => { if (G !== g || g.moves.length !== len) return; g.hints--; if (r.m >= 0) { mark = r.m; note = `可以考虑 ${coord(r.m, G.n)}，已经圈出来了。`; } else note = '该占的都占完了，可以停一手。'; keep(); paint(); hud(); }).catch(() => {});
  }
  const lead = own => own.reduce((a, b) => a + b, -rules.komiOf(G.give)); // 黑领先多少（子数差，已扣贴子）
  function judge() { // 形势：每个点大概归谁，再点一次收起
    if (!ready() || G.count || brain.busy) return; if (G.own) { G.own = null; note = ''; paint(); return hud(); }
    const g = G, len = G.moves.length; say('正在数…');
    brain.ask('owners', { ...game() }).then(own => {
      if (G !== g || g.moves.length !== len) return; g.own = own; const d = lead(own) / 2, who = d > 0 ? 1 : 2, x = Math.round(Math.abs(d));
      note = x < 2 ? '差不多，谁都有机会。' : `${G.mode === 'ai' ? who === G.me ? '你' : foe().n : who === 1 ? '黑棋' : '白棋'}大约领先 ${x} 子。`; paint(); hud();
    }).catch(() => say('没数出来，再点一次试试。'));
  }

  // ---------- 终局数子 ----------
  function tally() { // 两边都停一手：先估出死子，再让人确认
    const g = G; G.own = G.danger = null; G.count = { dead: new Set(), res: null }; note = '正在数子…'; paint(); hud();
    brain.ask('owners', { ...game(), sims: 1200, ms: 2500 }).then(own => {
      if (G !== g || !g.count) return; const seen = new Set();
      C.forEach((c, i) => { if (!c || seen.has(i)) return; const ch = rules.chain(now, i); let s = 0; ch.forEach(m => { seen.add(m); s += own[m]; }); s /= ch.length; if (c === 1 ? s < -.35 : s > .35) ch.forEach(m => g.count.dead.add(m)); });
      recount();
    }).catch(() => { if (G === g && g.count) recount(); });
  }
  function recount() { G.count.res = rules.count({ ...game(), dead: [...G.count.dead] }); note = '变淡的是死子。不对的话点一下那块棋改过来。'; paint(); hud(); }
  function flip(i) { // 点一块棋：死活对调，同一片空里的同色棋一起变
    if (!C[i]) return; const D = G.count.dead, on = !D.has(i), n = G.n, c = C[i], zone = [i], seen = new Set(zone);
    for (const m of zone) { const x = m % n; for (const q of [x ? m - 1 : -1, x < n - 1 ? m + 1 : -1, m - n, m + n]) if (q >= 0 && q < n * n && !seen.has(q) && C[q] !== 3 - c) { seen.add(q); zone.push(q); } }
    for (const m of zone) if (C[m]) on ? D.add(m) : D.delete(m); tock(.4); recount();
  }
  function settle() {
    if (!G.count || !G.count.res) return; const { black, white } = G.count.res, k = rules.komiOf(G.give), d = black - white - k;
    const num = v => +v.toFixed(2);
    finish(d > 0 ? 1 : 2, '', `<table class="score"><tr><th></th><th>子加空</th><th>${G.give ? '' : '贴子以后'}</th></tr><tr><td>黑</td><td>${num(black)}</td><td>${G.give ? '' : num(black - k / 2)}</td></tr><tr><td>白</td><td>${num(white)}</td><td>${G.give ? '' : num(white + k / 2)}</td></tr></table>
      <p>${d > 0 ? '黑' : '白'}棋赢 ${G.give && black === white ? '（让子局，一样多算白赢）' : num(Math.abs(G.give ? black - white : d) / 2) + ' 子'}</p>`, true);
  }
  function finish(win, why, table = '', full = false) {
    G.over = { win }; const ai = G.mode === 'ai', ok = win === G.me, f = foe(); let coins = '';
    if (ai) {
      const k = `${G.n}-${G.level}`; if (ok) save.win[k] = (save.win[k] || 0) + 1;
      if (G.moves.length >= G.n * 2) coins = Coins.finish('go', { win: ok ? 1 : 0, level: G.level, size: G.n, give: G.give, done: full || ok ? 1 : 0, cap: now.b.cap[G.me] });
    }
    keep(); note = ai ? `${f.n}：${ok ? f.lose : f.win}` : why; paint(); hud(); if (ok || !ai) snd.seq([392, 523, 587, 784], .16, 'sine', .16); else snd.seq([392, 330, 294], .2, 'sine', .16);
    const g = G; G.html = `<h2>${ai ? ok ? '你赢了！' : '这盘输了' : win === 1 ? '黑棋赢了！' : '白棋赢了！'}</h2>${why ? `<p>${why}</p>` : ''}${ai ? `<p class="big">${f.e} ${ok ? f.lose : f.win}</p>` : ''}${table}${coins}
      <div class="btns"><button class="btn" data-act="new" data-primary>再来一盘</button><button class="btn alt" data-act="look">看看棋盘</button><button class="btn alt" data-act="menu">换个对手</button>${HOME}</div>`;
    setTimeout(() => { if (G === g && state === 'play') { state = 'over'; show(G.html); } }, 900);
  }
  function resign() { if (state === 'pause') play(); if (G && !G.over) { brain.stop(); clearTimeout(timer); G.count = null; finish(G.mode === 'ai' ? 3 - G.me : 3 - now.turn, G.mode === 'ai' ? '你认输了' : `${now.turn === 1 ? '黑' : '白'}棋认输`); } }

  // ---------- 界面 ----------
  function hud() {
    if (!G) return; const ai = G.mode === 'ai';
    for (const c of [1, 2]) {
      const me = !ai || c === G.me, el = $('seat' + c), on = !G.over && !G.count && now.turn === c, cap = now.b.cap[c];
      el.classList.toggle('on', on);
      el.innerHTML = `<span class="face">${ai ? me ? '🙂' : foe().e : c === 1 ? '🙂' : '😎'}<i class="stone ${c === 1 ? 'b' : 'w'}"></i></span><div><b>${ai ? me ? '我' : foe().n : c === 1 ? '黑棋' : '白棋'}</b><small>${on && !me ? '在想 · ' : on ? '该你了 · ' : ''}提子 ${cap}</small></div>`;
    }
    const w = pick.at && pick.at.kind === 'wait'; $('say').textContent = w && !G.count ? `${coord(pick.at.i, G.n)}，再点一下就落子` : note;
    const phase = G.over ? 'over' : G.count ? 'count' + !!G.count.res : ai ? 'ai' + G.hints : 'two';
    if ($('acts').dataset.k !== phase) { // 按钮没变就不重建，免得焦点丢了
      $('acts').dataset.k = phase;
      $('acts').innerHTML = G.over ? '<button class="main" data-act="new">再来一盘</button><button data-act="menu">菜单</button>'
        : G.count ? `<button class="main" data-act="settle"${G.count.res ? '' : ' disabled'}>就这样算</button><button data-act="undo">接着下</button>`
        : `<button data-act="pass">停一手</button><button data-act="undo">悔棋</button><button data-act="judge">形势</button>${ai ? `<button data-act="hint">提示 ${G.hints}</button>` : ''}`;
    }
    const q = a => $('acts').querySelector(`[data-act=${a}]`), t = !G.over && !G.count && mine();
    if (q('pass')) { q('pass').disabled = !t; q('judge').disabled = !t; q('judge').setAttribute('aria-pressed', !!G.own); q('undo').disabled = !G.moves.length; } if (q('hint')) q('hint').disabled = !t || !G.hints || mark >= 0;
  }
  const show = Kit.shower(panel);
  function play() { state = 'play'; panel.classList.add('hidden'); $('ui').classList.remove('hidden'); if (document.activeElement) document.activeElement.blur(); hud(); }
  function pause() {
    if (state !== 'play' || G.over) return; state = 'pause'; pick.clear();
    show(`<h2>歇一会儿</h2>${snd.toggleHtml()}<div class="btns"><button class="btn" data-act="resume" data-primary>继续</button><button class="btn alt" data-act="how">怎么下</button><button class="btn alt" data-act="resign">认输</button><button class="btn alt" data-act="menu">换个对手</button>${HOME}</div>`);
  }
  function menu() {
    state = 'menu'; brain.stop(); clearTimeout(timer); $('ui').classList.add('hidden'); G = null; pick.clear(); mark = -1; drop = null; gone = []; C = []; paint();
    const old = save.game, ai = cfg.mode === 'ai', w = save.win[`${cfg.size}-${cfg.level}`]; if (!GIVE[cfg.size].includes(cfg.give)) cfg.give = 0;
    show(`<h1>池边围棋</h1><p>把对方的子围到没有气就能提掉，最后谁占的地方大谁赢。</p>
      ${old ? `<div class="btns"><button class="btn" data-act="load" data-primary>接着上一盘（${old.n} 路，${old.moves.length} 手）</button></div>` : ''}
      ${choice('mode', '怎么玩', [['ai', '和电脑下'], ['two', '两个人下']], cfg.mode)}
      ${ai ? `<div class="foe">${choice('level', '对手', FOES.map((f, i) => [i, `<i>${f.e}</i>${f.n}`, f.d]), cfg.level)}</div>` : ''}
      ${choice('size', '棋盘', SIZES, cfg.size)}
      ${ai ? choice('color', '我执', [[1, '黑棋', '先下'], [2, '白棋', '后下']], cfg.color) : ''}
      ${!ai || cfg.color === 1 ? choice('give', ai ? '让我几子' : '黑棋先摆几子', GIVE[cfg.size].map(v => [v, v ? v + ' 子' : '不让']), cfg.give) : ''}
      <div class="btns"><button class="btn${old ? ' alt' : ''}" data-act="new"${old ? '' : ' data-primary'}>开始${old ? '新的一盘' : ''}</button><button class="btn alt" data-act="how">怎么下</button>${HOME}</div>
      ${ai && w ? `<p>${cfg.size} 路赢过${FOES[cfg.level].n} ${w} 盘</p>` : ''}${snd.toggleHtml()}
      <p class="hint">手机上格子小的时候：点一下出虚的子，再点一下落子<br>电脑：鼠标点击，或方向键选位置、空格落子；T 停一手，U 悔棋，J 形势，H 提示，P 暂停，M 开关音乐</p>`);
  }
  // 规则里的小图：X 黑、O 白、a 标出来的点；四周的线都通到图外面
  function pic(rows, name) {
    const s = 20, w = rows.length * s; let g = '';
    rows.forEach((r, y) => { g += `<path d="M0 ${y * s + 10}h${w}M${y * s + 10} 0v${w}"/>`; });
    let k = ''; rows.forEach((r, y) => [...r].forEach((c, x) => { const at = `cx="${x * s + 10}" cy="${y * s + 10}"`; if (c === 'X') k += `<circle ${at} r="9.300" fill="#171b20"/>`; else if (c === 'O') k += `<circle ${at} r="9.300" fill="#f6f5ee"/>`; else if (c === 'a') k += `<circle ${at} r="5" fill="#d5392f"/>`; }));
    return `<svg viewBox="0 0 ${w} ${w}" role="img" aria-label="${name}"><path fill="#dca95a" d="M0 0h${w}v${w}H0z"/><g stroke="#6b4517">${g}</g>${k}</svg>`;
  }
  let back = 'menu';
  function how() {
    back = state === 'pause' ? 'pause' : 'menu';
    show(`<h2>怎么下</h2><ul class="how">
      <li>${pic(['.....', '..a..', '.aXa.', '..a..', '.....'], '一颗子的四口气')}<div><b>气</b><span>棋子上下左右的空点叫气。连在一起的子，气也连在一起。</span></div></li>
      <li>${pic(['.....', '..X..', '.XOX.', '..a..', '.....'], '再下一步就能提掉')}<div><b>提子</b><span>最后一口气被堵上，整块棋就被拿走。图里黑下红点，就提掉白子。</span></div></li>
      <li>${pic(['.....', '..O..', '.OaO.', '..O..', '.....'], '黑棋不能下的点')}<div><b>不能下的地方</b><span>下了自己就没气的点不能下。能同时提掉对方的话，就可以下。</span></div></li>
      <li>${pic(['.....', '.XO..', 'XaXO.', '.XO..', '.....'], '打劫')}<div><b>打劫</b><span>白在红点提掉一子以后，黑不能马上提回来，要先去别处下一步。</span></div></li>
      <li>${pic(['OOOOO', 'OXXXO', 'XaXaX', 'XXXXX', '.....'], '有两只眼的活棋')}<div><b>活棋</b><span>围住两个分开的空点，也就是两只眼，对方就永远提不掉。</span></div></li>
      <li>${pic(['..XO.', '..XO.', '..XO.', '..XO.', '..XO.'], '划分地盘')}<div><b>输赢</b><span>两边都停一手就数子：子和围住的空都算。黑先下占便宜，要贴给白 3.75 子。</span></div></li>
      </ul><div class="btns"><button class="btn" data-act="back" data-primary>知道了</button></div>`);
  }
  function act(a) {
    if (a === 'new') begin(); else if (a === 'load') begin(save.game); else if (a === 'menu') menu(); else if (a === 'resume' || a === 'look') play(); else if (a === 'how') how();
    else if (a === 'back') { if (back === 'pause') { state = 'play'; pause(); } else menu(); }
    else if (a === 'pass') pass(); else if (a === 'undo') undo(); else if (a === 'hint') hint(); else if (a === 'judge') judge(); else if (a === 'settle') settle(); else if (a === 'resign') resign(); else snd.click(a);
  }
  panel.addEventListener('click', e => {
    const s = e.target.closest('[data-set]');
    if (s) { const { set, v } = s.dataset; cfg[set] = set === 'mode' ? v : +v; only(); const y = panel.scrollTop; menu(); panel.scrollTop = y; const b = panel.querySelector(`[data-set="${set}"][data-v="${v}"]`); if (b) b.focus({ preventScroll: true }); return; }
    const b = e.target.closest('[data-act]'); if (b) act(b.dataset.act);
  });
  $('acts').addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) act(b.dataset.act); });
  for (const [id, f] of [['pauseBtn', () => G && G.over ? menu() : pause()], ['musBtn', snd.toggleMusic], ['mute', snd.toggleSfx]]) $(id).onclick = e => { e.currentTarget.blur(); f(); };
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase();
    if (k === 'm') { if (!e.repeat) snd.toggleMusic(); return; }
    if (k === 'p' || k === 'escape') { if (!e.repeat) state === 'play' ? pause() : state === 'pause' && play(); return; }
    if (state !== 'play') return;
    const f = { u: undo, h: hint, j: judge, t: pass }[k]; if (f) { if (!e.repeat) f(); return; }
    if (e.target.closest('button') && (k === ' ' || k === 'enter')) return;
    if (ready() && pick.key(k)) { e.preventDefault(); if (document.activeElement) document.activeElement.blur(); }
  });

  // ---------- 声音：石子敲在木头上 ----------
  function tock(vol = 1) {
    if (!snd.on || !snd.audio()) return;
    try {
      const ac = snd.ac, t = ac.currentTime, n = Math.floor(ac.sampleRate * .05), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 6);
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = buf; f.type = 'bandpass'; f.frequency.value = 2400 + Math.random() * 500; f.Q.value = 1.4; g.gain.value = .9 * vol; s.connect(f).connect(g).connect(snd.out); s.start(t);
    } catch (e) {}
    snd.slide(330, 170, .09, 'sine', .3 * vol);
  }
  const rattle = n => { for (let i = 0; i < n; i++) setTimeout(() => tock(.22 + Math.random() * .15), i * 55 + Math.random() * 25); };

  // ---------- 画面 ----------
  let geo = { x: 0, y: 0, cell: 30, n: 9 }, dirty = true, drop = null, gone = [], bg = null, stones = {}; const still = document.createElement('canvas'), wood = document.createElement('canvas');
  function paint() { dirty = true; }
  const S = Boards.stage(cv, () => { layout(); }), ctx = S.ctx;
  const pick = Boards.pointer(cv, { geom: () => geo, ready, can: i => G.count ? !!C[i] : !C[i], direct: () => !!G.count, place: put, change: () => { if (G && state === 'play') hud(); } });
  const layer = (w, h, f) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * S.D)); c.height = Math.max(1, Math.round(h * S.D)); const g = c.getContext('2d'); g.scale(S.D, S.D); f(g); return c; };
  const box = (g, x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); };

  function layout() {
    const n = G ? G.n : cfg.size, b = S.box, s = Math.floor(b.s / (n + .25) * 4) / 4, w = s * (n - 1); geo = { x: Math.round(b.x + (b.s - w) / 2), y: Math.round(b.y + (b.s - w) / 2) - 3, cell: s, n };
    const { W, H } = S;
    bg = layer(W, H, g => { const q = g.createRadialGradient(W * .32, H * .2, 20, W * .45, H * .5, Math.max(W, H) * .8); q.addColorStop(0, '#23747a'); q.addColorStop(.5, '#12535a'); q.addColorStop(1, '#08343b'); g.fillStyle = q; g.fillRect(0, 0, W, H); const r = Kit.rng(3); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${r() < .5 ? '150,200,170' : '4,34,40'},.07)`; g.beginPath(); g.ellipse(r() * W, r() * H, 8 + r() * 26, 5 + r() * 14, r() * 3, 0, 6.283); g.fill(); } }); // 池底的石头
    pads = lilies(); drawWood(); stones = { 1: [stone(1, 0)], 2: [0, 1, 2, 3].map(k => stone(2, k)) }; dirty = true;
  }
  // 棋子：黑的是石头，白的是贝壳，带一点纹路
  function stone(c, k) {
    const s = geo.cell, r = s * .478, m = s / 2;
    return layer(s, s, g => {
      const q = g.createRadialGradient(m - r * .35, m - r * .42, r * .05, m, m, r); if (c === 1) { q.addColorStop(0, '#767f89'); q.addColorStop(.28, '#363d45'); q.addColorStop(.7, '#171b20'); q.addColorStop(1, '#08090b'); } else { q.addColorStop(0, '#ffffff'); q.addColorStop(.62, '#f3f2ea'); q.addColorStop(.9, '#dbd9cd'); q.addColorStop(1, '#bdbaab'); }
      g.fillStyle = q; g.beginPath(); g.arc(m, m, r, 0, 6.283); g.fill();
      if (c === 2 && s > 22) { g.clip(); g.translate(m, m); g.rotate(k * .9 + .3); g.strokeStyle = 'rgba(160,150,120,.16)'; g.lineWidth = 1; for (let i = -4; i <= 4; i++) { g.beginPath(); g.ellipse(i * r * .24, 0, r * 1.7, r * 1.35, 1.57, -.75, .75); g.stroke(); } }
    });
  }
  function drawWood() {
    const { x, y, cell: s, n } = geo, w = s * (n - 1), m = s * .6, p = { x: x - m, y: y - m, w: w + m * 2 }, d = Math.max(7, S.box.s * .018); wood.width = cv.width; wood.height = cv.height;
    const g = wood.getContext('2d'); g.setTransform(S.D, 0, 0, S.D, 0, 0);
    g.save(); g.shadowColor = 'rgba(0,22,26,.6)'; g.shadowBlur = 26 * S.D; g.shadowOffsetY = 12 * S.D; g.fillStyle = '#8d5c22'; box(g, p.x, p.y, p.w, p.w + d, 5); g.fill(); g.restore();
    g.fillStyle = '#a56f2c'; box(g, p.x, p.y + p.w - 6, p.w, d + 6, [0, 0, 5, 5]); g.fill();
    g.save(); box(g, p.x, p.y, p.w, p.w, 4); g.clip(); const q = g.createLinearGradient(p.x, p.y, p.x + p.w, p.y + p.w); q.addColorStop(0, '#edc47c'); q.addColorStop(.5, '#e2b264'); q.addColorStop(1, '#d6a150'); g.fillStyle = q; g.fillRect(p.x, p.y, p.w, p.w);
    const r = Kit.rng(41); for (let u = p.x - 10; u < p.x + p.w + 10; u += 3 + r() * 9) { const k = (r() - .5) * 10; g.strokeStyle = `rgba(128,78,24,${.05 + r() * .13})`; g.lineWidth = .6 + r() * 1.8; g.beginPath(); g.moveTo(u, p.y); g.bezierCurveTo(u + k, p.y + p.w * .3, u - k, p.y + p.w * .66, u + k * .5, p.y + p.w); g.stroke(); } g.restore(); // 木纹
    g.strokeStyle = '#4a2f10'; const px = v => Math.round(v * S.D) / S.D + .5 / S.D;
    for (let k = 0; k < n; k++) { g.lineWidth = k === 0 || k === n - 1 ? 1.8 : 1; const a = px(x + k * s), b = px(y + k * s); g.beginPath(); g.moveTo(a, y); g.lineTo(a, y + w); g.moveTo(x, b); g.lineTo(x + w, b); g.stroke(); }
    g.fillStyle = '#4a2f10'; const [a, z, mid] = rules.STARS[n]; for (const [u, v] of [[a, a], [z, a], [a, z], [z, z], [mid, mid]].concat(n === 19 ? [[a, mid], [z, mid], [mid, a], [mid, z]] : [])) { g.beginPath(); g.arc(x + u * s, y + v * s, Math.max(2.2, s * .085), 0, 6.283); g.fill(); }
  }
  const at = i => [geo.x + i % geo.n * geo.cell, geo.y + Math.floor(i / geo.n) * geo.cell], spr = (c, i) => stones[c][c === 1 ? 0 : i * 7 % 4];
  function putStone(g, c, i, k = 1, up = 0, a = 1) {
    const [x, y] = at(i), s = geo.cell * k; g.globalAlpha = a; if (a === 1 || up) { g.fillStyle = 'rgba(58,30,4,.38)'; g.beginPath(); g.arc(x + geo.cell * (.05 + up * .1), y + geo.cell * (.08 + up * .16), s * .47, 0, 6.283); g.fill(); }
    g.drawImage(spr(c, i), x - s / 2, y - s / 2 - up * geo.cell * .1, s, s); g.globalAlpha = 1;
  }
  function rebuild() {
    still.width = cv.width; still.height = cv.height; const g = still.getContext('2d'), s = geo.cell; g.drawImage(wood, 0, 0); g.setTransform(S.D, 0, 0, S.D, 0, 0); dirty = false; if (!G) return;
    const dead = G.count && G.count.dead, last = G.moves[G.moves.length - 1];
    C.forEach((c, i) => { if (c && !(drop && drop.i === i)) putStone(g, c, i, 1, 0, dead && dead.has(i) ? .38 : 1); });
    const own = G.count && G.count.res ? G.count.res.own.map(v => v === 1 ? 1 : v === 2 ? -1 : 0) : G.own;
    if (own) own.forEach((v, i) => { const same = C[i] === 1 ? v > .3 : C[i] === 2 ? v < -.3 : false; if (same || Math.abs(v) < .3) return; const [x, y] = at(i), k = s * .34 * (G.own ? .45 + Math.abs(v) * .55 : 1); g.fillStyle = v > 0 ? 'rgba(14,17,21,.9)' : 'rgba(255,255,250,.95)'; g.fillRect(x - k / 2, y - k / 2, k, k); g.strokeStyle = v > 0 ? 'rgba(255,255,255,.5)' : 'rgba(60,40,10,.55)'; g.lineWidth = 1; g.strokeRect(x - k / 2, y - k / 2, k, k); });
    if (last >= 0 && !own && !(drop && drop.i === last)) { const [x, y] = at(last); g.strokeStyle = C[last] === 1 ? '#ffd36b' : '#c2410c'; g.lineWidth = Math.max(1.8, s * .07); g.beginPath(); g.arc(x, y, s * .2, 0, 6.283); g.stroke(); }
  }

  // ---------- 池塘 ----------
  const rings = []; let pads = [];
  const ripple = (x, y, r, a) => { rings.push({ x, y, r, a, t: 0 }); if (rings.length > 14) rings.shift(); };
  function land() { // 子落到棋盘上：声音，水波从棋盘四周荡出去
    if (!drop || drop.hit) return; drop.hit = true; tock(); const w = geo.cell * geo.n, cx = geo.x + w / 2 - geo.cell / 2, cy = geo.y + w / 2 - geo.cell / 2; ripple(cx, cy, w * .5, .5); ripple(cx, cy, w * .42, .34);
  }
  const Z = Kit.rng(12), fish = Array.from({ length: 6 }, (_, i) => ({ x: Z(), y: Z(), a: Z() * 6.28, sp: 16 + Z() * 12, t: Z() * 9, L: 58 + Z() * 34, turn: 0, k: i % 3 }));
  function lilies() { // 荷叶放在棋盘外面的空地
    const { W, H } = S, b = geo, w = b.cell * b.n, r = Kit.rng(77), out = [];
    for (let i = 0; i < 90 && out.length < 9; i++) { const R = 22 + r() * 34, x = r() * W, y = r() * H, inside = x > b.x - b.cell - R * .55 && x < b.x + w + R * .55 && y > b.y - b.cell - R * .55 && y < b.y + w + R * .55; if (inside || out.some(p => Math.hypot(p.x - x, p.y - y) < (p.R + R) * .92)) continue; out.push({ x, y, R, a: r() * 6.28, f: out.length % 4 === 1, t: r() * 6 }); }
    return out;
  }
  const KOI = [['#f4f1e8', '#e8562a'], ['#ef7d2d', '#f9c48a'], ['#f4f1e8', '#262b30']];
  function drawFish(f, dt, t) {
    const { W, H } = S, m = 90; f.t += dt * (2.2 + f.sp * .05); f.turn += (Math.sin(t * .21 + f.L) * .32 - f.turn) * dt; f.a += f.turn * dt;
    let x = f.x * W, y = f.y * H; x += Math.cos(f.a) * f.sp * dt; y += Math.sin(f.a) * f.sp * dt; if (x < -m) x = W + m; if (x > W + m) x = -m; if (y < -m) y = H + m; if (y > H + m) y = -m; f.x = x / W; f.y = y / H;
    const [c1, c2] = KOI[f.k], L = f.L, P = []; for (let k = 0; k <= 10; k++) { const u = k / 10; P.push([L * (.5 - u), Math.sin(f.t - u * 3.4) * L * .085 * u * u * 2]); }
    const R = [.05, .095, .115, .12, .112, .098, .08, .06, .042, .028, .02];
    ctx.save(); ctx.translate(x, y); ctx.rotate(f.a);
    const body = () => { ctx.beginPath(); P.forEach(([u, v], k) => k ? ctx.lineTo(u, v - R[k] * L) : ctx.moveTo(u + L * .03, v)); for (let k = 10; k >= 0; k--) ctx.lineTo(P[k][0], P[k][1] + R[k] * L); ctx.closePath(); };
    ctx.save(); ctx.translate(7, 12); ctx.fillStyle = 'rgba(3,28,33,.3)'; body(); ctx.fill(); ctx.restore();
    const e = P[10], w = Math.sin(f.t - 4.1) * L * .09; ctx.fillStyle = c1; ctx.globalAlpha = .75; ctx.beginPath(); ctx.moveTo(e[0], e[1]); ctx.quadraticCurveTo(e[0] - L * .12, e[1] - L * .05 + w, e[0] - L * .24, e[1] - L * .11 + w); ctx.quadraticCurveTo(e[0] - L * .16, e[1] + w, e[0] - L * .24, e[1] + L * .1 + w); ctx.quadraticCurveTo(e[0] - L * .12, e[1] + L * .05 + w, e[0], e[1]); ctx.fill();
    for (const q of [1, -1]) { ctx.beginPath(); ctx.ellipse(L * .16, q * L * .15, L * .085, L * .04, q * (2.2 + Math.sin(f.t * .7) * .25), 0, 6.283); ctx.fill(); } ctx.globalAlpha = 1;
    body(); ctx.fill(); ctx.clip(); ctx.fillStyle = c2; for (const [u, r] of [[.34, .1], [.08, .12], [-.2, .08]]) { ctx.beginPath(); ctx.ellipse(L * u, L * .02 * (u > 0 ? 1 : -1), L * r, L * .1, .3, 0, 6.283); ctx.fill(); }
    ctx.fillStyle = '#14181c'; for (const q of [1, -1]) { ctx.beginPath(); ctx.arc(L * .43, q * L * .058, Math.max(1, L * .013), 0, 6.283); ctx.fill(); } ctx.restore();
  }
  function drawPad(p, t) {
    const { R } = p; ctx.save(); ctx.translate(p.x + Math.sin(t * .4 + p.t) * 2, p.y + Math.cos(t * .33 + p.t) * 2); ctx.rotate(p.a + Math.sin(t * .25 + p.t) * .05);
    const leaf = () => { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, .2, 6.08); ctx.closePath(); };
    ctx.save(); ctx.rotate(-p.a); ctx.translate(4, 8); ctx.rotate(p.a); ctx.fillStyle = 'rgba(3,28,33,.38)'; leaf(); ctx.fill(); ctx.restore();
    ctx.fillStyle = '#3f8f4f'; leaf(); ctx.fill(); ctx.strokeStyle = 'rgba(190,230,150,.4)'; ctx.lineWidth = 1.2; ctx.beginPath(); for (let k = 0; k < 9; k++) { const a = .55 + k * .64; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * R * .86, Math.sin(a) * R * .86); } ctx.stroke(); ctx.strokeStyle = '#2f7440'; ctx.lineWidth = 2; leaf(); ctx.stroke();
    if (p.f) { for (const [n, r, c] of [[8, .5, '#f0a3bd'], [6, .36, '#fbd5e0']]) for (let k = 0; k < n; k++) { ctx.save(); ctx.rotate(k / n * 6.283 + r); ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(R * r * .62, 0, R * r * .52, R * r * .24, 0, 0, 6.283); ctx.fill(); ctx.restore(); } ctx.fillStyle = '#ffd65c'; ctx.beginPath(); ctx.arc(0, 0, R * .1, 0, 6.283); ctx.fill(); }
    ctx.restore();
  }

  let last = performance.now(), T = 0, wait = 0, drip = 4;
  function loop(ts) {
    requestAnimationFrame(loop); const gap = (ts - last) / 1000, busy = drop || gone.length || pick.at && pick.at.kind === 'press'; wait += gap; last = ts;
    if (!busy && wait < .03 && !dirty) return; // 池塘慢慢动，每秒 30 帧就够
    const dt = clamp(wait, 0, .05); wait = 0; const move = calm() ? 0 : dt; T += move;
    if (drop) { drop.t = Math.min(1, drop.t + dt / .16); if (drop.t >= 1) { land(); drop = null; dirty = true; } }
    if (dirty) rebuild();
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bg, 0, 0, cv.width, cv.height); ctx.setTransform(S.D, 0, 0, S.D, 0, 0);
    for (const f of fish) drawFish(f, move, T);
    if (!calm() && (drip -= dt) < 0) { drip = 3 + Math.random() * 5; ripple(Math.random() * S.W, Math.random() * S.H, 4, .3); }
    for (const r of rings) { r.t += dt; const a = r.a * Math.max(0, 1 - r.t / 2.6); if (a <= 0 || calm()) continue; ctx.strokeStyle = `rgba(214,244,238,${a})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(r.x, r.y, r.r + r.t * 95, 0, 6.283); ctx.stroke(); }
    for (let i = rings.length; i--;) if (rings[i].t > 2.6) rings.splice(i, 1);
    for (const p of pads) drawPad(p, T);
    if (!G) return; // 菜单后面只有池塘
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(still, 0, 0); ctx.setTransform(S.D, 0, 0, S.D, 0, 0);
    const s = geo.cell, p = pick.at;
    for (const g of gone) { g.t += dt / .42; if (g.t < 1) putStone(ctx, g.c, g.i, 1 + g.t * .25, g.t * 3, 1 - g.t); } gone = gone.filter(g => g.t < 1);
    if (G.danger && G.danger.length && !G.over) { ctx.strokeStyle = '#e2342a'; ctx.globalAlpha = .65 + .35 * Math.sin(T * 5); ctx.lineWidth = Math.max(2, s * .07); for (const i of G.danger) { const [x, y] = at(i); ctx.beginPath(); ctx.arc(x, y, s * .43, 0, 6.283); ctx.stroke(); } ctx.globalAlpha = 1; }
    if (mark >= 0) { const [x, y] = at(mark); ctx.strokeStyle = '#1b7f4b'; ctx.lineWidth = Math.max(2.5, s * .09); ctx.beginPath(); ctx.arc(x, y, s * (.36 + .04 * Math.sin(T * 4)), 0, 6.283); ctx.stroke(); }
    if (p && ready()) {
      const [x, y] = at(p.i), w = s * (geo.n - 1);
      if (!G.count && p.kind !== 'hover') { ctx.strokeStyle = 'rgba(190,40,20,.75)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(geo.x, y); ctx.lineTo(geo.x + w, y); ctx.moveTo(x, geo.y); ctx.lineTo(x, geo.y + w); ctx.stroke(); }
      if (!G.count && !C[p.i]) putStone(ctx, now.turn, p.i, p.kind === 'press' ? 1.12 : 1, 0, .6);
      else if (C[p.i]) { ctx.strokeStyle = '#1b7f4b'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, s * .5, 0, 6.283); ctx.stroke(); }
    }
    if (drop) { const k = 1 - drop.t; putStone(ctx, drop.c, drop.i, 1 + k * .22, k, 1); }
  }
  S.resize(); menu(); snd.open(8, { loop: true });
  requestAnimationFrame(loop);
}
