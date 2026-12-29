// 盐原烽火：操作、镜头、界面、声音和面板。规则在 salt-core.js，画在 salt-art.js。
{
  const { $, clamp, store, HOME } = Kit, C = SaltCore, A = SaltArt, { N, UNITS, BLDS, PERKS, SKILLS, LEVELS, MAPS } = C, hyp = Math.hypot, TAU = Math.PI * 2;
  const cv = $('c'), ctx = cv.getContext('2d'), mini = $('mini'), mx = mini.getContext('2d'), panel = $('panel'), show = html => { panel.className = 'overlay'; Kit.shower(panel)(html); };
  const ME = 0, perkOf = id => PERKS.find(p => p.id === id);
  const FACE = { plate: '🛡️', drill: '🏃', quick: '⚡', salt: '🧂', deep: '💧', line: '🏭', cheap: '🤝', long: '🔭', nap: '🧰', vet: '🎖️', scrap: '🔩', wall: '🧱', more: '⛺', radio: '📻', storm: '😎', gift: '🚚' };
  const SKF = { flare: '🔦', fix: '🔧', drop: '📦', rain: '💥' };
  const SHELF = { build: ['mill', 'camp', 'shop', 'gun', 'cannon', 'lab'], train: ['harv', 'rifle', 'rocket', 'fixer', 'buggy', 'tank', 'arty', 'kite'], skill: ['flare', 'fix', 'drop', 'rain'] };
  const KEYS = { mill: 'Z', camp: 'X', shop: 'C', gun: 'V', cannon: 'B', lab: 'N', harv: 'Q', rifle: 'W', rocket: 'E', fixer: 'R', buggy: 'A', tank: 'S', arty: 'D', kite: 'F', flare: 'G', fix: 'H', drop: 'J', rain: 'K' };
  const NEEDS = k => { const K = BLDS[k] || SKILLS[k]; if (K) return [K.need].filter(Boolean); return [UNITS[k].from, UNITS[k].need].filter(Boolean); };
  const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

  // ---------- 声音 ----------
  const snd = Kit.sound(panel), { seq, slide, toggleHtml } = snd, lastS = {};
  let hush = null;
  function noise(len, vol, f0, f1) { // 一阵噪声，从亮到闷，当爆炸
    if (!snd.on || !snd.audio()) return; const ac = snd.ac; if (!hush) { hush = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = hush.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime; s.buffer = hush; q.type = 'lowpass'; q.frequency.setValueAtTime(f0, t); q.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + len); s.connect(q); q.connect(g); g.connect(snd.out); s.start(t, Math.random() * .4, len + .05);
  }
  const every = (k, gap, f) => { const n = performance.now(); if (n - (lastS[k] || 0) < gap) return; lastS[k] = n; f(); }; // 同一种声音别挤在一起
  const near = (x, y) => { const [a, b] = toScr(x, y); const d = Math.max(0, -a, a - W, -b, b - H); return clamp(1 - d / 500, 0, 1); }; // 屏幕外的声音小
  const sfx = {
    fire: (k, v) => every(k, k === 'bullet' ? 75 : 110, () => { if (k === 'bullet') noise(.05, .11 * v, 5200, 1400); else if (k === 'rocket') noise(.32, .1 * v, 1200, 3000); else if (k === 'bomb') slide(900, 260, .22, 'triangle', .05 * v); else { noise(.2, .22 * v, 1500, 140); slide(k === 'boom' ? 100 : 150, 42, .2, 'sine', .2 * v); } }),
    boom: (r, v) => every('boom' + (r > 1), 90, () => { noise(r > 1 ? .7 : .25, (r > 1 ? .34 : .13) * v, r > 1 ? 1100 : 1900, 70); if (r > 1) slide(92, 30, .5, 'sine', .26 * v); }),
    tap: () => slide(620, 760, .05, 'triangle', .07), no: () => seq([210, 170], .08, 'square', .04), place: () => { noise(.16, .16, 700, 120); slide(180, 90, .14, 'triangle', .14); },
    built: () => seq([523, 659, 784], .08, 'triangle', .1), made: () => seq([659, 880], .06, 'sine', .07), pay: () => every('pay', 260, () => seq([1320, 1760], .04, 'sine', .022)), grab: () => seq([440, 554, 659, 880], .08, 'triangle', .11), lost: () => seq([440, 370, 311], .12, 'triangle', .1),
    alert: () => seq([740, 0, 740, 0, 740], .09, 'square', .035), up: () => seq([523, 659, 784, 1047], .07, 'sine', .1), storm: () => noise(2.6, .1, 300, 1500), go: () => every('go', 90, () => slide(420, 560, .06, 'triangle', .07)), win: () => seq([392, 523, 659, 784, 0, 659, 784, 1047], .13, 'triangle', .13), lose: () => seq([392, 370, 330, 294, 0, 220], .18, 'triangle', .12),
  };

  // ---------- 状态 ----------
  let G = null, state = 'menu', W = 0, H = 0, D = 1, land = null, set = { map: 'lake', lv: 0, ...(store.get('xmas-salt', null) || {}).last }, speed = 1, acc = 0, alpha = 1, clock = 0, endT = 0;
  const cam = { x: 10, y: 46, z: 40, tx: null, ty: null }, sel = new Set(), groups = {}; let tool = null, ghost = null, tab = 'build', touch = matchMedia('(pointer: coarse)').matches, boxing = null, boxMode = false, hover = null, fx = [], pings = [], news = [], fired = new Map(), says = [], shake = 0, step = 0;
  const saved = () => { const s = store.get('xmas-salt', null) || {}; return { w: s.w && typeof s.w === 'object' ? s.w : {}, n: s.n || 0, last: s.last }; };
  if (!MAPS.some(m => m.id === set.map)) set.map = 'lake'; if (!LEVELS[set.lv]) set.lv = 0;
  const S = () => G.sides[ME], mine = () => G.units.filter(u => u.side === ME), chosen = () => [...sel].map(i => G.by.get(i)).filter(Boolean);
  const toScr = (x, y) => [(x - cam.x) * cam.z + W / 2, (y - cam.y) * cam.z + midY()], toWorld = (x, y) => [(x - W / 2) / cam.z + cam.x, (y - midY()) / cam.z + cam.y];
  let dockH = 0; const midY = () => (H - dockH) / 2 + 10;

  function start() {
    store.set('xmas-salt', { ...saved(), last: { map: set.map, lv: set.lv } });
    G = C.create({ map: set.map, ai: [null, set.lv] }); land = A.ground(G); state = 'play'; speed = 1; acc = 0; endT = 0; tool = ghost = null; tab = 'build'; sel.clear(); for (const k in groups) delete groups[k]; fx = []; pings = []; news = []; says = []; fired = new Map(); fogA.fill(1); step = 0; stormBits.length = 0; lastShelf = lastSel = '';
    const hq = G.by.get(S().hq); $('hud').classList.remove('hidden'); panel.classList.add('hidden'); layout(); cam.x = hq.cx + 2; cam.y = hq.cy; cam.z = W < 700 ? 34 : 44; cam.tx = null; $('speedBtn').textContent = '1×'; miniBase(); tabs(); refresh(true); say(`${MAPS.find(m => m.id === set.map).n}　对手：${LEVELS[set.lv].n}`);
    if (document.activeElement) document.activeElement.blur();
  }
  function say(t, bad) { if (news.length && news[0].t === t) { news[0].life = 3.2; return; } news.unshift({ t, bad, life: 3.6 }); news.length = Math.min(news.length, 3); drawNews(); }
  const drawNews = () => { $('news').innerHTML = news.map(n => `<div class="${n.bad ? 'bad' : ''}">${n.t}</div>`).join(''); };
  const ping = (x, y, c) => pings.push({ x, y, c, t: 0 });

  // ---------- 新手目标：一条一条往下走，赢过一次就不再出现 ----------
  const GOALS = [
    { t: '造一座兵营', ok: () => C.count(G, ME, 'camp'), tip: '点下面的「兵营」，再点指挥所旁边的空地。' },
    { t: '造 4 个盐哨', ok: () => mine().filter(u => u.k === 'rifle').length >= 6 || G.t > 240, tip: () => touch ? '在「造兵」里点盐哨，点一下排一个；按住不放是连着造。' : '点盐哨，点一下排一个；按住 Shift 点是连着造。' },
    { t: '占一口盐井', ok: () => C.wells(G, ME) > 0, tip: () => touch ? '点「全军」，再点地图上的盐井。站 4 秒就归你，一直有收入。' : '拖个框选中兵，右键点地图上的盐井。站 4 秒就归你，一直有收入。' },
    { t: '造一座车厂', ok: () => C.count(G, ME, 'shop'), tip: '有了车厂才能造战车，受伤的兵也会回这里修。' },
    { t: '攒 12 个兵', ok: () => C.pop(G, ME) >= 12, tip: '看对面出什么：战车多就造扛筒手，步兵多就造跳鼠。' },
    { t: '拆掉对面的指挥所', ok: () => false, tip: '在对角。长臂拆楼最快，一个人别去。' },
  ];

  // ---------- 界面：下面的架子 ----------
  let lastShelf = '', lastSel = '';
  const wide = () => W >= 1120;
  function tabs() { $('tabs').innerHTML = wide() ? '' : [['build', '建造'], ['train', '造兵'], ['skill', '指挥']].map(([k, n]) => `<button role="tab" data-tab="${k}" aria-selected="${k === tab}">${n}</button>`).join('') + (touch ? `<button data-do="army">全军</button><button data-do="box" id="boxBtn" aria-pressed="${boxMode}">框选</button>` : ''); $('tabs').classList.toggle('hidden', wide()); lastShelf = ''; }
  function refresh(all) {
    const me = S(), pop = C.pop(G, ME), cp = C.cap(G, ME); $('money').innerHTML = `<i class="salt"></i>${Math.floor(me.money)}<small>+${me.inc ? me.inc.toFixed(1) : 1.5}</small>`; $('pop').textContent = `兵 ${pop}/${cp}`; $('pop').classList.toggle('full', pop >= cp); $('clock').textContent = mmss(G.t);
    const keys = wide() ? ['build', 'train', 'skill'] : [tab], sig = keys.join() + wide();
    if (sig !== lastShelf) { lastShelf = sig; $('shelf').innerHTML = keys.map(t => `<div class="grp ${t}">${SHELF[t].map(k => { const K = BLDS[k] || UNITS[k] || SKILLS[k]; return `<button class="it" data-k="${k}" title="${K.n}（${KEYS[k]}）${K.d}">${t === 'skill' ? `<b class="em">${SKF[k]}</b>` : `<img src="${A.icon(k)}" alt="" draggable="false">`}<span class="nm">${K.n}</span><span class="pr"></span><kbd>${KEYS[k]}</kbd><i class="bar"></i><em class="q hidden" title="点一下取消一个"></em></button>`; }).join('')}</div>`).join(''); }
    for (const b of $('shelf').querySelectorAll('.it')) {
      const k = b.dataset.k, miss = NEEDS(k).find(n => !C.has(G, ME, n)), pr = b.querySelector('.pr'), bar = b.querySelector('.bar'), q = b.querySelector('.q'); let p = 0, txt, off = !!miss, qn = '';
      if (SKILLS[k]) { const cd = me.cd[k]; txt = miss ? `要${BLDS[miss].n}` : cd > 0 ? `${Math.ceil(cd)}秒` : '好了'; off = off || cd > 0; p = cd > 0 && !miss ? clamp(1 - cd / SKILLS[k].cd, 0, 1) : 0; b.classList.toggle('ready', !off); }
      else { const c = C.price(G, ME, k); txt = miss ? `要${BLDS[miss].n}` : c; b.classList.toggle('poor', !miss && me.money < c); if (UNITS[k]) { const l = me.q[UNITS[k].from], n = l.filter(x => x.k === k).length, f = l[0]; if (f && f.k === k) { p = f.p; if (f.wait === 'cap') txt = '兵满了'; } qn = me.rep[k] ? '∞' : n ? `×${n}` : ''; } else { const s = G.blds.find(x => x.side === ME && x.k === k && x.up < 1); if (s) p = s.up; } }
      if (pr.textContent !== String(txt)) pr.textContent = txt; b.classList.toggle('off', off); b.classList.toggle('on', !!tool && tool.k === k); bar.style.width = `${p * 100}%`; q.classList.toggle('hidden', !qn); if (q.textContent !== qn) q.textContent = qn;
    }
    // 选中了什么
    const us = chosen(), b = us.length === 1 && us[0].b ? us[0] : null, by = {}; for (const u of us) if (!u.b) by[u.k] = (by[u.k] || 0) + 1; let h = '';
    if (tool && !ghost) h = `<span class="tip">${tool.t === 'place' ? `${BLDS[tool.k].n}：${touch ? '点' : '左键点'}一块空地` : tool.t === 'skill' ? `${SKILLS[tool.k].n}：${SKILLS[tool.k].d}` : tool.t === 'rally' ? '点一下新兵集合的地方' : '点一下要去的地方，路上不停'}</span><button data-do="cancel">取消</button>`;
    else if (b) h = `<span class="tip"><b>${BLDS[b.k].n}</b>　${b.up < 1 ? `盖了 ${Math.floor(b.up * 100)}%` : `${Math.ceil(b.hp / b.max * 100)}% 完好`}</span>${b.side === ME ? `${['hq', 'camp', 'shop'].includes(b.k) ? '<button data-do="rally">集合点</button>' : ''}${b.k !== 'hq' ? '<button data-do="sell">卖掉</button>' : ''}` : ''}`;
    else if (us.length) h = Object.keys(by).map(k => `<button class="chip" data-chip="${k}" title="只选${UNITS[k].n}"><img src="${A.icon(k)}" alt="">${UNITS[k].n} ${by[k]}</button>`).join('') + `<button data-do="run" title="只赶路，不停下来打（T）">快走</button><button data-do="stop" title="停下（Y）">停下</button><button data-do="fix" title="回去修（U）">回修</button>`;
    else h = `${touch ? '' : '<button data-do="army" title="选中所有兵（Tab）">全军</button>'}<button data-do="rally" title="新兵在哪儿集合（L）">集合点</button><button data-do="auto" class="${me.autofix ? 'on' : ''}" title="血少于三成时自己回去修">残血回修：${me.autofix ? '开' : '关'}</button>${touch ? '' : '<span class="tip dim">左键拖框选兵，右键下命令</span>'}`;
    if (h !== lastSel) { lastSel = h; $('sel').innerHTML = h; }
    const up = me.offer; $('up').classList.toggle('hidden', !up || state !== 'play'); if (up) $('up').innerHTML = '⬆ 可以升级了，三选一'; else { const need = C.XP(me.lv); $('dock').style.setProperty('--xp', `${clamp(me.xp / need, 0, 1) * 100}%`); } if (up) $('dock').style.setProperty('--xp', '100%');
    const rookie = !Object.keys(saved().w).length; while (step < GOALS.length - 1 && GOALS[step].ok()) { step++; if (rookie && !all) sfx.built(); } $('goal').classList.toggle('hidden', !rookie); if (rookie) { const g = GOALS[step], t = `<b>${step + 1}. ${g.t}</b><span>${typeof g.tip === 'function' ? g.tip() : g.tip}</span>`; if ($('goal').dataset.s !== t) { $('goal').dataset.s = t; $('goal').innerHTML = t; } }
  }

  // ---------- 命令 ----------
  const cancel = () => { tool = ghost = null; $('ok').classList.add('hidden'); };
  function press(k, o = {}) { // 点了架子上的东西
    const miss = NEEDS(k).find(n => !C.has(G, ME, n)); if (miss) { sfx.no(); return say(`先要有${BLDS[miss].n}`, 1); }
    if (UNITS[k]) { const e = o.rep ? C.toggleRep(G, ME, k) : C.train(G, ME, k); if (e) { sfx.no(); say(e, 1); } else { sfx.tap(); if (o.rep) say(S().rep[k] ? `${UNITS[k].n}：连着造` : `${UNITS[k].n}：不连着造了`); } return refresh(); }
    if (tool && tool.k === k) return cancel(), refresh();
    if (BLDS[k]) { if (S().money < BLDS[k].c) { sfx.no(); return say('盐不够', 1); } if (C.busy(G, ME) >= 2) { sfx.no(); return say('同时只能盖两处', 1); } cancel(); tool = { t: 'place', k }; }
    else { if (S().cd[k] > 0) { sfx.no(); return say(`${SKILLS[k].n}还要 ${Math.ceil(S().cd[k])} 秒`, 1); } cancel(); tool = { t: 'skill', k }; } sfx.tap(); refresh();
  }
  const spot = (k, x, y) => ({ x: Math.round(x - BLDS[k].w / 2), y: Math.round(y - BLDS[k].h / 2) });
  function useTool(x, y, sure) {
    if (tool.t === 'place') { const p = spot(tool.k, x, y); if (touch && !sure) { ghost = p; $('ok').classList.remove('hidden'); return refresh(); } const e = C.build(G, ME, tool.k, p.x, p.y); if (e) { sfx.no(); return say(e, 1); } sfx.place(); return cancel(), refresh(); }
    if (tool.t === 'skill') { const e = C.skill(G, ME, tool.k, x, y); if (e) { sfx.no(); return say(e, 1); } }
    if (tool.t === 'rally') { if (!C.free(G, x, y)) { sfx.no(); return say('集合点要在平地上', 1); } S().rally = { x, y }; ping(x, y, '#7db2f5'); sfx.go(); say('新兵会到这里集合'); }
    if (tool.t === 'run') command(x, y, 'run'); cancel(); refresh();
  }
  function at(x, y, pad = .25) { // 点到了谁
    let b = null, bd = 1e9; for (const u of G.units) if (C.sees(G, ME, u)) { const K = UNITS[u.k], d = hyp(u.x - x, u.y - (K.fly ? .48 : 0) - y); if (d < K.r + pad && d < bd) { bd = d; b = u; } } if (b) return b;
    return G.blds.find(o => (o.side === ME || o.seen[ME]) && x >= o.x && x <= o.x + o.w && y >= o.y - .5 && y <= o.y + o.h) || null;
  }
  function command(x, y, how) {
    const ids = chosen().filter(u => !u.b && u.side === ME).map(u => u.id), b = chosen()[0]; if (!ids.length) { if (b && b.b && b.side === ME && ['hq', 'camp', 'shop'].includes(b.k) && C.free(G, x, y)) { S().rally = { x, y }; ping(x, y, '#7db2f5'); sfx.go(); } return; }
    const e = how ? null : at(x, y); if (e && e.side !== ME) { C.order(G, ME, ids, { t: 'atk', id: e.id }); ping(e.b ? e.cx : e.x, e.b ? e.cy : e.y, '#ff5a45'); }
    else { const p = !how && G.points.find(p => hyp(p.cx - x, p.cy - y) < 1.6), q = p ? { x: p.cx, y: p.cy + 1.5 } : { x: clamp(x, .5, N - .5), y: clamp(y, .5, N - .5) }; C.order(G, ME, ids, { t: how || 'go', ...q }); ping(q.x, q.y, how ? '#f1c53a' : '#6fe08a'); }
    sfx.go(); const u = G.by.get(ids[Math.floor(Math.random() * ids.length)]); if (Math.random() < .3) talk(u, how ? ['跑起来！', '别停！'] : e && e.side !== ME ? ['交给我', '看我的', '打它！'] : ['走着', '这就去', '收到', '好嘞']);
  }
  const talk = (u, l) => { if (u && !says.some(s => s.id === u.id)) says.push({ id: u.id, s: l[Math.floor(Math.random() * l.length)], t: 0 }); };
  const HELLO = { harv: ['满载，稳当', '盐还没装完呢'], rifle: ['在！', '帽子别吹跑了', '站岗呢'], rocket: ['筒子有点沉', '哪辆车不服？'], fixer: ['哪儿坏了？', '扳手带着呢'], buggy: ['快上车', '油门焊死了'], tank: ['稳', '皮厚，放心'], arty: ['离我远点，震耳朵', '报个位置'], kite: ['风不错', '上面看得清楚'] };
  function pickAt(x, y, add) {
    const e = at(x, y, touch ? .5 : .25); if (!add) sel.clear(); if (!e || e.side !== ME && !e.b) { lastPick = null; return refresh(), false; }
    const now = performance.now(), twice = !e.b && lastPick && lastPick.k === e.k && now - lastPick.t < 420; if (twice) { for (const u of mine()) if (u.k === e.k) { const [a, b] = toScr(u.x, u.y); if (a > 0 && b > 0 && a < W && b < H - dockH) sel.add(u.id); } } else if (add && sel.has(e.id)) sel.delete(e.id); else { if (e.b) sel.clear(); sel.add(e.id); if (!e.b && Math.random() < .45) talk(e, HELLO[e.k]); }
    lastPick = { k: e.k, t: now }; sfx.tap(); refresh(); return true;
  }
  let lastPick = null;
  function boxPick(a, b, add) { const [x0, y0] = toWorld(Math.min(a[0], b[0]), Math.min(a[1], b[1])), [x1, y1] = toWorld(Math.max(a[0], b[0]), Math.max(a[1], b[1])); if (!add) sel.clear(); const l = mine().filter(u => u.x > x0 - .2 && u.x < x1 + .2 && u.y > y0 - .2 && u.y < y1 + .4), f = l.filter(u => u.k !== 'harv'); for (const u of f.length ? f : l) sel.add(u.id); for (const i of sel) { const u = G.by.get(i); if (u && u.b) sel.delete(i); } if (l.length) sfx.tap(); refresh(); }
  function act(d) {
    if (d === 'army') { cancel(); sel.clear(); for (const u of mine()) if (u.k !== 'harv') sel.add(u.id); sfx.tap(); if (!sel.size) say('还没有兵', 1); }
    if (d === 'box') { boxMode = !boxMode; tabs(); } if (d === 'cancel') cancel(); if (d === 'rally') { cancel(); tool = { t: 'rally' }; } if (d === 'run') { cancel(); tool = { t: 'run' }; }
    if (d === 'stop' || d === 'fix') { C.order(G, ME, [...sel], { t: d }); sfx.go(); } if (d === 'auto') S().autofix = !S().autofix;
    if (d === 'sell') { const b = chosen()[0]; if (b && C.sell(G, ME, b.id)) { sel.clear(); sfx.pay(); say(`${BLDS[b.k].n}卖掉了`); } } refresh();
  }

  // ---------- 鼠标和手指 ----------
  const ptr = new Map(); let pinch = null, dragged = false, hold = 0;
  const live = () => state === 'play' && G;
  cv.addEventListener('pointerdown', e => {
    if (!live()) return; e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x) {} const isT = e.pointerType !== 'mouse'; if (isT !== touch) { touch = isT; tabs(); refresh(); } cam.tx = null;
    ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, b: e.button }); dragged = false;
    if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = { d: hyp(a.x - b.x, a.y - b.y), z: cam.z }; boxing = null; dragged = true; return; }
    if (e.button === 0 && !tool && (!isT || boxMode)) boxing = { a: [e.clientX, e.clientY], b: [e.clientX, e.clientY] };
  });
  cv.addEventListener('pointermove', e => {
    hover = e.pointerType === 'mouse' ? [e.clientX, e.clientY] : null; if (!live()) return; const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (hyp(p.x - p.x0, p.y - p.y0) > 9) dragged = true;
    if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = hyp(a.x - b.x, a.y - b.y); zoom(pinch.z * d / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2); cam.x -= dx / 2 / cam.z; cam.y -= dy / 2 / cam.z; bound(); return; }
    if (!dragged) return; if (boxing) boxing.b = [p.x, p.y]; else if (e.pointerType !== 'mouse' || p.b === 1 || p.b === 0 && tool) { cam.x -= dx / cam.z; cam.y -= dy / cam.z; bound(); }
  });
  const lift = e => {
    const p = ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId); const multi = pinch; if (!ptr.size) pinch = null; if (!live() || e.type === 'pointercancel') { boxing = null; return; }
    if (boxing) { const b = boxing; boxing = null; if (dragged) { boxPick(b.a, b.b, e.shiftKey); if (boxMode) { boxMode = false; tabs(); refresh(); } return; } } if (dragged || multi) return;
    const [x, y] = toWorld(e.clientX, e.clientY), t = e.pointerType !== 'mouse';
    if (p.b === 2) { if (tool) cancel(); else command(x, y); return refresh(); } if (p.b !== 0) return;
    if (tool) return useTool(x, y); if (!t) return void pickAt(x, y, e.shiftKey || e.ctrlKey);
    const o = at(x, y, .5), have = chosen().some(u => !u.b); if (o && o.side === ME && (!have || !o.b)) return void pickAt(x, y); if (have) return command(x, y); if (!pickAt(x, y) && G.points.some(q => hyp(q.cx - x, q.cy - y) < 1.6)) say('先选中兵，再点这里去占');
  };
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift); cv.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('mouseleave', () => { hover = null; });
  cv.addEventListener('wheel', e => { if (!live()) return; e.preventDefault(); zoom(cam.z * Math.exp(-clamp(e.deltaY, -120, 120) * .0016), e.clientX, e.clientY); }, { passive: false });
  const minZ = () => Math.max(16, Math.min(28, Math.min(W, H) / 24));
  function zoom(z, x, y) { const [a, b] = toWorld(x, y); cam.z = clamp(z, minZ(), 84); const [c, d] = toWorld(x, y); cam.x += a - c; cam.y += b - d; bound(); }
  function bound() { cam.x = clamp(cam.x, 2, N - 2); cam.y = clamp(cam.y, 2, N - 2); }
  const miniGo = e => { const r = mini.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * N, y = (e.clientY - r.top) / r.height * N; return [clamp(x, 0, N), clamp(y, 0, N)]; };
  mini.addEventListener('pointerdown', e => { if (!live()) return; e.preventDefault(); mini.setPointerCapture(e.pointerId); const [x, y] = miniGo(e); if (e.button === 2) return command(x, y); if (tool && tool.t === 'skill') return useTool(x, y); cam.x = x; cam.y = y; cam.tx = null; bound(); }); mini.addEventListener('pointermove', e => { if (live() && e.buttons & 1) { [cam.x, cam.y] = miniGo(e); bound(); } }); mini.addEventListener('contextmenu', e => e.preventDefault());

  // 架子：点一下造一个，按住（或 Shift）连着造，点角标或右键取消
  let holdT = 0, held = false;
  $('shelf').addEventListener('pointerdown', e => { const b = e.target.closest('.it'); held = false; clearTimeout(holdT); if (b && UNITS[b.dataset.k] && e.button === 0 && !e.target.closest('.q')) holdT = setTimeout(() => { if (!live()) return; held = true; press(b.dataset.k, { rep: 1 }); }, 480); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) $('shelf').addEventListener(ev, () => clearTimeout(holdT)); $('shelf').addEventListener('scroll', () => clearTimeout(holdT), true);
  $('shelf').addEventListener('contextmenu', e => { e.preventDefault(); const b = e.target.closest('.it'); if (b && !held && live()) drop1(b.dataset.k); });
  const drop1 = k => { if (UNITS[k]) { C.untrain(G, ME, k); sfx.tap(); refresh(); } else cancel(); };
  $('shelf').addEventListener('click', e => { const b = e.target.closest('.it'); if (!b || !live()) return; b.blur(); if (held) { held = false; return; } if (e.target.closest('.q')) return drop1(b.dataset.k); press(b.dataset.k, { rep: e.shiftKey }); });
  $('tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !live()) return; if (b.dataset.tab) { tab = b.dataset.tab; sfx.tap(); tabs(); refresh(); } else act(b.dataset.do); });
  $('sel').addEventListener('pointerup', e => { const b = e.target.closest('button'); if (!b || !live()) return; if (b.dataset.chip) { for (const u of chosen()) if (u.k !== b.dataset.chip) sel.delete(u.id); sfx.tap(); refresh(); } else act(b.dataset.do); });
  $('okYes').onclick = () => { if (ghost && tool) { const K = BLDS[tool.k]; useTool(ghost.x + K.w / 2, ghost.y + K.h / 2, true); } }; $('okNo').onclick = () => { cancel(); refresh(); };
  $('goal').onclick = () => $('goal').classList.toggle('small'); $('up').onclick = () => offer();
  $('speedBtn').onclick = () => { speed = speed === 1 ? 1.5 : speed === 1.5 ? 2 : 1; $('speedBtn').textContent = `${speed}×`; $('speedBtn').blur(); };
  $('pauseBtn').onclick = () => pause(); $('musBtn').onclick = () => { snd.toggleMusic(); $('musBtn').blur(); }; $('mute').onclick = () => { snd.toggleSfx(); $('mute').blur(); };

  const keys = new Set();
  addEventListener('keydown', e => {
    const k = e.key.length === 1 ? e.key.toUpperCase() : e.key; if (k === 'M' && !e.ctrlKey) return snd.toggleMusic(); if (k === 'P' || k === 'Escape') { if (state === 'play') { if (tool && k === 'Escape') { cancel(); refresh(); } else pause(); } else if (state === 'pause') resume(); return; }
    if (state === 'pick' && '123'.includes(k)) { const b = panel.querySelectorAll('.perk')[+k - 1]; if (b) b.click(); return; } if (!live()) return; if (k.startsWith('Arrow')) { keys.add(k); e.preventDefault(); return; } if (e.repeat) return;
    if (/^[1-9]$/.test(k)) { e.preventDefault(); if (e.ctrlKey || e.altKey) { groups[k] = [...sel]; say(`编成 ${k} 队`); } else if (groups[k]) { const l = groups[k].map(i => G.by.get(i)).filter(u => u && !u.b); if (l.length && l.every(u => sel.has(u.id)) && l.length === sel.size) { cam.tx = l[0].x; cam.ty = l[0].y; } sel.clear(); l.forEach(u => sel.add(u.id)); refresh(); } return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return; if (k === 'Tab') { e.preventDefault(); return act('army'); } if (k === ' ') { e.preventDefault(); const a = S().alert, h = G.by.get(S().hq), t = a && G.t - a.t < 20 ? a : { x: h.cx, y: h.cy }; cam.tx = t.x; cam.ty = t.y; return; }
    if (k === 'Enter' && S().offer) { e.preventDefault(); return offer(); } if (k === 'T' && sel.size) return act('run'); if (k === 'Y') return act('stop'); if (k === 'U') return act('fix'); if (k === 'L') return act('rally'); if (k === '=') return $('speedBtn').click();
    const it = Object.keys(KEYS).find(i => KEYS[i] === k); if (it) press(it, { rep: e.shiftKey });
  });
  addEventListener('keyup', e => keys.delete(e.key)); addEventListener('blur', () => { keys.clear(); hover = null; }); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  // ---------- 面板 ----------
  function menu() {
    state = 'menu'; $('hud').classList.add('hidden'); const w = saved().w;
    show(`<h1>盐原烽火</h1><p>两支队伍争一片白盐地。盐车自动采盐，你来造基地、占盐井、攒兵，拆掉对面的指挥所。</p>
      <div class="maps">${MAPS.map(m => `<button class="map" data-map="${m.id}" aria-pressed="${m.id === set.map}"><canvas width="112" height="112" data-pv="${m.id}"></canvas><b>${m.n}</b><small>${m.d}</small><span class="won">${LEVELS.map((l, i) => `<i class="${w[m.id + i] ? 'ok' : ''}" title="${l.n}"></i>`).join('')}</span></button>`).join('')}</div>
      <div class="foes">${LEVELS.map((l, i) => `<button class="foe" data-lv="${i}" aria-pressed="${i === set.lv}"><b>${l.n}</b><small>${l.d}</small></button>`).join('')}</div>
      <div class="btns"><button class="btn" data-act="start" data-primary>开战</button><button class="btn alt" data-act="how">怎么玩</button>${HOME}</div>${toggleHtml()}`);
    for (const c of panel.querySelectorAll('[data-pv]')) preview(c, c.dataset.pv);
  }
  const pvs = {}; function preview(c, id) { const g = pvs[id] || (pvs[id] = C.create({ map: id, seed: 11 })), x = c.getContext('2d'), z = c.width / N; for (let i = 0; i < N * N; i++) { x.fillStyle = g.ter[i] === C.BRINE ? '#d57f98' : g.ter[i] === C.ROCK ? '#544c60' : g.cry[i] > 0 ? A.ORE : '#efe9dc'; x.fillRect(i % N * z, Math.floor(i / N) * z, z + .5, z + .5); } for (const p of g.points) { x.fillStyle = '#2b2836'; x.beginPath(); x.arc(p.cx * z, p.cy * z, 4.5, 0, TAU); x.fill(); x.fillStyle = p.k === 'tower' ? '#ffd873' : '#fff'; x.beginPath(); x.arc(p.cx * z, p.cy * z, 2.8, 0, TAU); x.fill(); } for (const b of g.blds) if (b.k === 'hq') { x.fillStyle = A.TEAM[b.side].m; x.strokeStyle = '#2b2836'; x.lineWidth = 2; x.fillRect(b.x * z - 1, b.y * z - 1, 9, 9); x.strokeRect(b.x * z - 1, b.y * z - 1, 9, 9); } }
  function how() {
    const row = (k, a, b) => `<li><img src="${A.icon(k)}" alt=""><b>${UNITS[k].n}</b><span>克 ${a}<br>怕 ${b}</span></li>`;
    show(`<h2>怎么玩</h2><ul class="rules"><li>盐车自己采盐，不用管。盐井占下来一直给钱，还能多带 3 个兵</li><li>瞭望塔占下来，能看到很大一片</li><li>建筑要挨着自己的建筑，或者挨着占下的盐井</li><li>打掉敌人、占点攒战功，满了三选一</li><li>盐暴刮过来，里面的人看不远也打不远，正好偷袭；刮过以后晶盐会长回来一些</li><li>兵只剩三成血会自己回去修</li><li>拆掉对面的指挥所就赢</li></ul>
      <h3>谁克谁</h3><ul class="beat">${row('rifle', '扛筒手', '跳鼠、长臂')}${row('rocket', '犀甲、鹞子', '盐哨、跳鼠')}${row('buggy', '步兵', '犀甲、炮台')}${row('tank', '跳鼠、长臂', '扛筒手、鹞子')}${row('arty', '哨塔、建筑', '近身的、天上的')}${row('kite', '战车、盐车', '扛筒手、机枪哨')}</ul>
      <ul class="rules">${touch ? '<li>单指拖动看地图，双指放大缩小</li><li>点兵选中，再点一次选同一种；点「框选」后拖个框</li><li>选中以后，点地面走过去打，点敌人就打它</li><li>按住造兵的按钮，会连着造</li>' : '<li>左键点选、拖框，双击选同一种；右键走过去打、打某个目标</li><li>方向键、中键拖动或鼠标靠边看地图，滚轮放大缩小</li><li>Ctrl + 数字编队，数字选队；Tab 选全军，空格看哪儿挨打了</li><li>Shift + 点造兵按钮是连着造，右键取消</li><li>T 快走，Y 停下，U 回修，L 集合点，回车升级，= 加快，P / Esc 暂停，M 音乐</li>'}</ul><div class="btns"><button class="btn" data-act="menu" data-primary>知道了</button></div>`);
  }
  function pause() { if (state !== 'play') return; state = 'pause'; keys.clear(); boxing = null; ptr.clear(); pinch = null; const p = Object.keys(S().perks); show(`<h2>暂停</h2>${p.length ? `<div class="have">${p.map(i => `<span title="${perkOf(i).d}">${FACE[i]} ${perkOf(i).n}${S().perks[i] > 1 ? ` ×${S().perks[i]}` : ''}</span>`).join('')}</div>` : ''}${toggleHtml()}<div class="btns"><button class="btn" data-act="resume" data-primary>继续</button><button class="btn alt" data-act="quit">认输</button>${HOME}</div>`); }
  function resume() { state = 'play'; panel.classList.add('hidden'); last = performance.now(); refresh(); }
  function offer() { const o = S().offer; if (!o || state !== 'play') return; state = 'pick'; keys.clear(); ptr.clear(); boxing = null; sfx.up(); show(`<h2>挑一样</h2><div class="perks">${o.map((id, i) => { const p = perkOf(id); return `<button class="perk" data-perk="${id}"${i ? '' : ' data-primary'}><i>${FACE[id]}</i><b>${p.n}</b><span>${p.d}</span></button>`; }).join('')}</div><p class="hint">挑的时候战场是停着的</p>`); }
  function finish(win) {
    state = 'done'; $('hud').classList.add('hidden'); const s = saved(), a = S().st, b = G.sides[1].st, key = set.map + set.lv, t = Math.floor(G.t), best = s.w[key], rec = win && (!best || t < best); if (rec) s.w[key] = t; s.n++; store.set('xmas-salt', s); (win ? sfx.win : sfx.lose)();
    const coins = window.Coins ? Coins.finish('salt', { win: win ? 1 : 0, level: set.lv, min: G.t / 60, kills: a.kills, grabs: a.grabs, hard: win && set.lv > 0 ? 1 : 0 }) : '', row = (n, k) => `<tr><td>${Math.round(a[k])}</td><th>${n}</th><td>${Math.round(b[k])}</td></tr>`;
    show(`<h2>${win ? '赢了！' : '指挥所没了'}</h2><p>${win ? `${mmss(t)} 拿下${LEVELS[set.lv].n}${rec && best ? '，比上次快' : ''}。` : `撑了 ${mmss(t)}。${a.wells < b.wells * .6 ? '对面的盐井比你多，下次早点派兵去占。' : a.made < b.made * .75 ? '对面的兵比你多。盐别攒着，按住按钮连着造。' : a.kills < b.kills * .7 ? '兵换得不划算。看对面出什么，造克它的。' : '就差一点，家门口多放两座哨塔试试。'}`}</p><table class="sum"><tr><th class="b">你</th><td></td><th class="o">对面</th></tr>${row('采到的盐', 'mined')}${row('盐井给的', 'wells')}${row('造了多少兵', 'made')}${row('打掉多少', 'kills')}${row('拆了几座', 'razed')}${row('占了几次点', 'grabs')}</table>${coins}<div class="btns"><button class="btn" data-act="start" data-primary>再来一局</button><button class="btn alt" data-act="menu">换地图</button>${HOME}</div>`);
  }
  panel.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (d.perk) { if (C.choose(G, ME, d.perk)) { say(`${FACE[d.perk]} ${perkOf(d.perk).n}：${perkOf(d.perk).d}`); sfx.built(); } return resume(); }
    if (d.map || d.lv) { if (d.map) set.map = d.map; else set.lv = +d.lv; sfx.tap(); for (const x of panel.querySelectorAll('[data-map]')) x.setAttribute('aria-pressed', x.dataset.map === set.map); for (const x of panel.querySelectorAll('[data-lv]')) x.setAttribute('aria-pressed', +x.dataset.lv === set.lv); return; }
    if (d.act === 'start') start(); else if (d.act === 'how') how(); else if (d.act === 'menu') menu(); else if (d.act === 'resume') resume(); else if (d.act === 'quit') finish(false); else snd.click(d.act);
  });

  // ---------- 战场上发生的事 → 画面和声音 ----------
  function events() {
    for (const e of G.ev) {
      const vis = e.x == null || G.sides[ME].vis[C.cell(e.x, e.y)] === 2, v = e.x == null ? 1 : near(e.x, e.y);
      if (e.t === 'fire') { if (!vis) continue; const m = e.from === 'tank' || e.from === 'cannon' ? .85 : e.from === 'arty' ? 1.1 : e.from === 'hq' ? .75 : .42, up = e.from === 'kite' ? .48 : 0; fx.push({ t: 'flash', x: e.x + Math.cos(e.a) * m, y: e.y - up + Math.sin(e.a) * m, a: e.a, r: e.k === 'bullet' ? .16 : .34, life: .08, max: .08 }); if (e.k === 'bullet') fx.push({ t: 'line', x: e.x + Math.cos(e.a) * m, y: e.y + Math.sin(e.a) * m, x2: e.tx + (Math.random() - .5) * .3, y2: e.ty + (Math.random() - .5) * .3, life: .07, max: .07 }); if (v) sfx.fire(e.k, v); }
      else if (e.t === 'boom') { if (!vis) continue; blast(e.x, e.y, e.r); if (v) sfx.boom(e.r, v); if (e.r > 1.2) shake = Math.max(shake, .25 * v); }
      else if (e.t === 'die') { if (e.seen[ME] || vis) { blast(e.x, e.y, e.b ? 2 : UNITS[e.k].arm === 'inf' ? .3 : .9); if (e.b || UNITS[e.k].arm !== 'inf') { for (let i = 0; i < (e.b ? 14 : 6); i++) fx.push({ t: 'bit', x: e.x, y: e.y, vx: (Math.random() - .5) * 6, vy: (Math.random() - .5) * 6 - 2, z: 0, c: i % 2 ? A.TEAM[e.side].m : '#4a4450', life: .9, max: .9, r: .1 }); fx.unshift({ t: 'scar', x: e.x, y: e.y, r: e.b ? e.w * .6 : .6, life: 25, max: 25 }); } if (v) sfx.boom(e.b ? 2 : .8, v); if (e.b) shake = Math.max(shake, .4 * v); } if (e.b && e.side === ME) say(`${BLDS[e.k].n}被拆了`, 1); if (e.b && e.side !== ME && e.seen[ME]) say(`拆掉了对面的${BLDS[e.k].n}`); }
      else if (e.t === 'grab') { const n = C.POINTS[e.k].n; if (e.side === ME) { say(`${n}归你了${e.k === 'tower' ? '' : '，一直有收入'}`); sfx.grab(); ping(e.x, e.y, '#7db2f5'); } else if (e.was === ME) { say(`${n}被抢走了`, 1); sfx.lost(); ping(e.x, e.y, '#ff5a45'); } }
      else if (e.t === 'storm') { say('盐暴要来了，十秒后刮过来'); sfx.storm(); }
      else if (e.side !== ME) { if (e.t === 'skill' && vis) { fx.push({ t: 'ring', x: e.x, y: e.y, r: e.r, c: e.k === 'rain' ? '#ff5a45' : '#ffab7a', life: 1.8, max: 1.8 }); if (e.k === 'rain') say('对面要炮击这里，快散开', 1); } }
      else if (e.t === 'built') { say(`${BLDS[e.k].n}造好了`); sfx.built(); lastSel = ''; } else if (e.t === 'made') sfx.made(); else if (e.t === 'pay') { if (vis) fx.push({ t: 'num', x: e.x, y: e.y - .5, s: `+${e.n}`, life: 1, max: 1 }); if (v) sfx.pay(); }
      else if (e.t === 'alert') { say(e.b ? `${BLDS[e.k].n}挨打了` : e.k === 'harv' ? '盐车挨打了' : '队伍交上火了', e.b || e.k === 'harv'); if (e.b || e.k === 'harv') sfx.alert(); ping(e.x, e.y, '#ff5a45'); }
      else if (e.t === 'offer') { sfx.up(); say('战功攒满了，可以升级'); } else if (e.t === 'rank') { fx.push({ t: 'num', x: e.x, y: e.y - .6, s: '升级！', life: 1.2, max: 1.2 }); } else if (e.t === 'skill') { fx.push({ t: 'ring', x: e.x, y: e.y, r: e.r, c: e.k === 'rain' ? '#ff5a45' : e.k === 'fix' ? '#6fe08a' : '#ffd873', life: 1.4, max: 1.4 }); sfx.grab(); }
    }
    G.ev.length = 0; if (fx.length > 420) fx.splice(0, fx.length - 420);
  }
  function blast(x, y, r) { fx.push({ t: 'blast', x, y, r, life: .32, max: .32 }); const n = Math.ceil(3 + r * 4); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, d = Math.random() * r; fx.push({ t: 'puff', x: x + Math.cos(a) * d * .5, y: y + Math.sin(a) * d * .5, vx: Math.cos(a) * r * .9, vy: Math.sin(a) * r * .7 - .5, r: .12 + r * .16 * Math.random(), life: .5 + Math.random() * .5, max: 1, c: i % 3 ? '#efe9dc' : '#6d6474' }); } }

  // ---------- 画 ----------
  const fog = A.cvs(N, N), fg = fog.getContext('2d'), fi = fg.createImageData(N, N), fogA = new Float32Array(N * N).fill(1), stormBits = [];
  function drawFog(dt) { const v = S().vis; for (let i = 0; i < N * N; i++) { const t = v[i] === 2 ? 0 : v[i] ? .42 : 1; fogA[i] += (t - fogA[i]) * Math.min(1, dt * 7); const o = i * 4; fi.data[o] = 58; fi.data[o + 1] = 52; fi.data[o + 2] = 78; fi.data[o + 3] = fogA[i] * 255; } fg.putImageData(fi, 0, 0); }
  const bar = (x, y, w, k, c) => { ctx.fillStyle = 'rgba(30,26,40,.8)'; ctx.fillRect(x - w / 2 - .03, y - .03, w + .06, .16); ctx.fillStyle = c || (k > .6 ? '#5fd07a' : k > .3 ? '#f1c53a' : '#ff5a45'); ctx.fillRect(x - w / 2, y, w * k, .1); };
  function draw(dt) {
    ctx.setTransform(D, 0, 0, D, 0, 0); ctx.fillStyle = '#3a344e'; ctx.fillRect(0, 0, W, H); if (!G || !land) return;
    const z = cam.z, sx = shake ? (Math.random() - .5) * shake * 14 : 0, sy = shake ? (Math.random() - .5) * shake * 14 : 0; ctx.setTransform(D * z, 0, 0, D * z, D * (W / 2 - cam.x * z + sx), D * (midY() - cam.y * z + sy));
    const [x0, y0] = toWorld(0, 0), [x1, y1] = toWorld(W, H), inV = (x, y, r) => x > x0 - r && x < x1 + r && y > y0 - r && y < y1 + r; ctx.imageSmoothingQuality = 'medium';
    { const a = Math.max(0, x0), b = Math.max(0, y0), c = Math.min(N, x1), d = Math.min(N, y1), q = land.width / N; if (c > a && d > b) ctx.drawImage(land, a * q, b * q, (c - a) * q, (d - b) * q, a, b, c - a, d - b); }
    const t = clock, v = S().vis;
    for (const f of fx) if (f.t === 'scar') { ctx.globalAlpha = .4 * Math.min(1, f.life / 6); A.O(ctx, f.x, f.y, f.r, '#4a4258', null, 0, f.r * .8); } ctx.globalAlpha = 1;
    for (let j = Math.max(0, Math.floor(y0)); j < Math.min(N, y1 + 1); j++) for (let i = Math.max(0, Math.floor(x0)); i < Math.min(N, x1 + 1); i++) { const c = j * N + i; if (G.cry[c] > 0 && v[c]) A.ore(ctx, c, G.cry[c] / 520); }
    if (tool && tool.t === 'place') { ctx.fillStyle = 'rgba(42,111,208,.13)'; ctx.strokeStyle = 'rgba(42,111,208,.6)'; ctx.lineWidth = .06; ctx.beginPath(); for (const b of G.blds) if (b.side === ME && b.up >= 1) { const r = 7.5 + (b.k === 'hq' ? 2.5 : 0); ctx.moveTo(b.cx + r, b.cy); ctx.arc(b.cx, b.cy, r, 0, TAU); } for (const p of G.points) if (p.side === ME) { ctx.moveTo(p.cx + 5.5, p.cy); ctx.arc(p.cx, p.cy, 5.5, 0, TAU); } ctx.fill('nonzero'); }
    const my = chosen(); if (my.length || tool && tool.t === 'rally') { const r = S().rally; if (tool && tool.t === 'rally' || my[0] && my[0].b && my[0].side === ME) { A.L(ctx, [[r.x, r.y], [r.x, r.y - .9]], A.INK, .07); A.P(ctx, [[r.x, r.y - .9], [r.x + .55, r.y - .7], [r.x, r.y - .5]], A.TEAM[ME].m); } }
    for (const u of my) { if (u.b) { ctx.strokeStyle = u.side === ME ? '#fff' : '#ff5a45'; ctx.lineWidth = .07; A.rr(ctx, u.x - .1, u.y - .1, u.w + .2, u.h + .2, .15); ctx.stroke(); const w = BLDS[u.k].w1; if (w) { ctx.setLineDash([.25, .2]); A.O(ctx, u.cx, u.cy, C.range(G, u, w), null, 'rgba(255,255,255,.7)', .05); ctx.setLineDash([]); } } else { const p = pos(u); A.O(ctx, p[0], p[1] + .06, UNITS[u.k].r + .13, 'rgba(255,255,255,.16)', '#fff', .06, (UNITS[u.k].r + .13) * .82); } }
    // 按上下位置排好，下面的盖住上面的
    const list = []; for (const p of G.points) if (inV(p.cx, p.cy, 3)) list.push([p.y + 1.6, 0, p]); for (const b of G.blds) if ((b.side === ME || b.seen[ME]) && inV(b.cx, b.cy, 4)) list.push([b.y + b.h - .2, 1, b]); const air = [];
    for (const u of G.units) { if (u.side !== ME && !C.sees(G, ME, u)) continue; const p = pos(u); if (!inV(p[0], p[1], 2)) continue; UNITS[u.k].fly ? air.push([p[1], 2, u, p]) : list.push([p[1], 2, u, p]); } list.sort((a, b) => a[0] - b[0]);
    for (const [, k, e, p] of list.concat(air)) { if (k === 0) A.point(ctx, e, t); else if (k === 1) A.building(ctx, e, t, { fired: shot(e) }); else { A.unit(ctx, e, p[0], p[1], t, { fired: shot(e) }); if (e.k === 'harv' && G.t - (e.dig || -9) < .2 && Math.random() < .3) fx.push({ t: 'bit', x: e.x, y: e.y, vx: (Math.random() - .5) * 2.4, vy: -1.6 - Math.random(), z: 0, c: A.ORE_L, life: .5, max: .5, r: .05 }); if (e.k === 'fixer' && G.t - (e.fix || -9) < .2 && Math.random() < .2) fx.push({ t: 'num', x: e.x + (Math.random() - .5), y: e.y - .4, s: '+', life: .7, max: .7 }); if (e.mv > 1 && !UNITS[e.k].fly && UNITS[e.k].arm !== 'inf' && Math.random() < .1) fx.push({ t: 'puff', x: p[0] - Math.cos(e.a) * .5, y: p[1] - Math.sin(e.a) * .5, vx: 0, vy: -.2, r: .14, life: .5, max: 1, c: '#fffaf0' }); } }
    // 血条、军衔、占点进度
    for (const [, k, e, p] of list.concat(air)) { if (k === 0) { if (e.prog > 0) { const c = A.TEAM[e.who].m; ctx.strokeStyle = 'rgba(30,26,40,.7)'; ctx.lineWidth = .24; A.O(ctx, e.cx, e.cy, C.GRAB, null, 'rgba(30,26,40,.35)', .16); ctx.strokeStyle = c; ctx.lineWidth = .16; ctx.beginPath(); ctx.arc(e.cx, e.cy, C.GRAB, -Math.PI / 2, -Math.PI / 2 + TAU * e.prog); ctx.stroke(); } continue; } if (k === 1) { if (e.up < 1) bar(e.cx, e.y - .75, e.w * .8, e.up, '#7db2f5'); else if (e.hp < e.max * .995 || sel.has(e.id)) bar(e.cx, e.y - .75, e.w * .8, e.hp / e.max); continue; } const r = UNITS[e.k].r, y = p[1] - r - .42 - (UNITS[e.k].fly ? .5 : 0); if (e.hp < e.max * .995 || sel.has(e.id)) bar(p[0], y, Math.max(.6, r * 1.8), e.hp / e.max); for (let i = 0; i < e.rank; i++) A.P(ctx, [[p[0] - .14 * (e.rank - 1) + i * .28 - .12, y - .08], [p[0] - .14 * (e.rank - 1) + i * .28, y - .24], [p[0] - .14 * (e.rank - 1) + i * .28 + .12, y - .08]], '#ffd23e', A.INK, .03); }
    for (const s of G.shots) { if (v[C.cell(s.x, s.y)] !== 2) continue; const x = s.px + (s.x - s.px) * alpha, q = clamp((s.t + (alpha - 1) * C.DT) / s.T, 0, 1), arc = s.k === 'boom' ? Math.sin(q * Math.PI) * 3.2 : s.k === 'rocket' ? Math.sin(q * Math.PI) * .3 : 0, y = s.py + (s.y - s.py) * alpha - arc; if (s.k === 'rocket') { ctx.save(); ctx.translate(x, y); ctx.rotate(s.a); A.R(ctx, -.18, -.06, .34, .12, .04, '#e8c23c', A.INK, .03); ctx.restore(); if (Math.random() < .6) fx.push({ t: 'puff', x, y, vx: 0, vy: 0, r: .09, life: .4, max: 1, c: '#fff' }); } else { if (arc) A.O(ctx, x, y + arc, .12, 'rgba(52,44,66,.3)', null); A.O(ctx, x, y, s.k === 'boom' ? .15 : .1, s.k === 'bomb' ? '#ff8a3c' : A.INK, '#ffd873', .03); } }
    for (const r of G.rains) if (r.side === ME || v[C.cell(r.x, r.y)] === 2) { A.O(ctx, r.x, r.y, .5 + .3 * Math.sin(t * 12), null, 'rgba(255,60,45,.8)', .06); if (r.t < .35) A.L(ctx, [[r.x - r.t * 5, r.y - r.t * 26], [r.x - r.t * 5 - .2, r.y - r.t * 26 - 1.1]], '#3a3342', .16); }
    for (const f of fx) { const k = f.life / f.max; ctx.globalAlpha = 1; if (f.t === 'flash') { ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.a); A.P(ctx, [[-.05, -f.r * .4], [f.r * 1.6, 0], [-.05, f.r * .4], [f.r * .2, 0]], '#fff3b0', '#ff9a2e', .04); ctx.restore(); } else if (f.t === 'line') { ctx.globalAlpha = .85; A.L(ctx, [[f.x, f.y], [f.x2, f.y2]], '#ffcf4d', .045); } else if (f.t === 'blast') { ctx.globalAlpha = k; A.O(ctx, f.x, f.y, f.r * (1.15 - k * .6), '#ffd873', '#ff7a2e', .12 * k + .02); A.O(ctx, f.x, f.y, f.r * .5 * k, '#fff', null); } else if (f.t === 'puff') { ctx.globalAlpha = Math.min(.8, k); A.O(ctx, f.x, f.y, f.r * (1.6 - k * .6), f.c, null); } else if (f.t === 'bit') { ctx.globalAlpha = Math.min(1, k * 2); ctx.fillStyle = f.c; ctx.fillRect(f.x - f.r, f.y - f.r, f.r * 2, f.r * 2); } else if (f.t === 'ring') { ctx.globalAlpha = Math.min(1, k * 1.6); A.O(ctx, f.x, f.y, f.r, null, f.c, .1); } }
    ctx.globalAlpha = 1; for (const p of pings) { ctx.globalAlpha = 1 - p.t; A.O(ctx, p.x, p.y, .3 + p.t * .7, null, p.c, .1, .24 + p.t * .56); } ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = true; ctx.drawImage(fog, 0, 0, N, N, 0, 0, N, N); ctx.strokeStyle = '#2b2836'; ctx.lineWidth = .3; ctx.strokeRect(-.15, -.15, N + .3, N + .3);
    if (G.storm) storm(dt, inV);
    // 要放的建筑、技能圈
    const m = hover && !touch ? toWorld(...hover) : null;
    if (tool && tool.t === 'place' && (ghost || m)) { const p = ghost || spot(tool.k, m[0], m[1]), K = BLDS[tool.k], e = place(p); ctx.fillStyle = e ? 'rgba(255,70,55,.4)' : 'rgba(80,210,120,.4)'; ctx.fillRect(p.x, p.y, K.w, K.h); ctx.globalAlpha = .75; ctx.save(); ctx.translate(p.x, p.y); A.put(ctx, A.house(tool.k, ME)); ctx.restore(); ctx.globalAlpha = 1; if (K.w1) { ctx.setLineDash([.25, .2]); A.O(ctx, p.x + .5, p.y + .5, K.w1.rng, null, '#fff', .06); ctx.setLineDash([]); } if (e) txt(e, p.x + K.w / 2, p.y - 1, '#ffb3a8', 15); }
    if (tool && tool.t === 'skill' && m) A.O(ctx, m[0], m[1], SKILLS[tool.k].r, 'rgba(255,216,115,.16)', '#ffd873', .08);
    for (const f of fx) if (f.t === 'num') { ctx.globalAlpha = Math.min(1, f.life / f.max * 2); txt(f.s, f.x, f.y - (1 - f.life / f.max) * .7, f.s === '+' ? '#8af0a4' : '#fff3b0', 14); } ctx.globalAlpha = 1;
    for (const s of says) { const u = G.by.get(s.id); if (u) { const p = pos(u); ctx.globalAlpha = clamp((1.6 - s.t) * 3, 0, 1); txt(s.s, p[0], p[1] - 1.1, '#fff', 14); } } ctx.globalAlpha = 1;
    if (boxing && dragged) { ctx.setTransform(D, 0, 0, D, 0, 0); const [a, b] = [boxing.a, boxing.b]; ctx.fillStyle = 'rgba(125,178,245,.2)'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); ctx.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); }
  }
  let plc = { k: '', e: '' }; const place = p => { const k = `${tool.k},${p.x},${p.y},${Math.floor(G.t * 3)}`; if (plc.k !== k) plc = { k, e: C.canPlace(G, ME, tool.k, p.x, p.y) }; return plc.e; };
  function txt(s, x, y, c, px) { ctx.save(); ctx.translate(x, y); ctx.scale(1 / cam.z, 1 / cam.z); ctx.font = `${px}px "ZCOOL KuaiLe","PingFang SC","Microsoft YaHei",sans-serif`; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(43,40,54,.9)'; ctx.strokeText(s, 0, 0); ctx.fillStyle = c; ctx.fillText(s, 0, 0); ctx.restore(); }
  const pos = u => [u.px + (u.x - u.px) * alpha, u.py + (u.y - u.py) * alpha], shot = e => { const f = e.fired; if (f == null) return -9; let s = fired.get(e.id); if (!s || s[0] !== f) { s = [f, clock]; fired.set(e.id, s); } return s[1]; };
  function storm(dt, inV) {
    const s = G.storm, p = s.p; ctx.save(); if (s.warn > 0) { ctx.globalAlpha = .5 + .3 * Math.sin(clock * 6); ctx.translate(N / 2, N / 2); ctx.rotate(s.a); const e = N / 2 * (Math.abs(s.dx) + Math.abs(s.dy)); ctx.fillStyle = '#fff'; for (let i = -3; i <= 3; i++) A.P(ctx, [[-e + 1, i * 6 - .8], [-e + 2.4, i * 6], [-e + 1, i * 6 + .8]], '#fff', null); ctx.restore(); return; }
    ctx.beginPath(); ctx.rect(0, 0, N, N); ctx.clip(); ctx.rotate(s.a); const g = ctx.createLinearGradient(p - s.w, 0, p, 0); g.addColorStop(0, 'rgba(255,250,240,0)'); g.addColorStop(.25, 'rgba(250,240,228,.5)'); g.addColorStop(.85, 'rgba(255,250,242,.62)'); g.addColorStop(1, 'rgba(255,252,246,0)'); ctx.fillStyle = g; ctx.fillRect(p - s.w, -N * 1.5, s.w, N * 3);
    while (stormBits.length < 150) stormBits.push({ u: Math.random() * s.w, v: (Math.random() - .5) * N * 2.9, l: .6 + Math.random() * 1.8, s: 5 + Math.random() * 8 }); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = .05; ctx.beginPath(); for (const b of stormBits) { b.u += b.s * dt; if (b.u > s.w) { b.u = 0; b.v = (Math.random() - .5) * N * 2.9; } const x = p - s.w + b.u, y = b.v + Math.sin(b.u + b.v) * .3; ctx.moveTo(x, y); ctx.lineTo(x - b.l, y - .05); } ctx.stroke(); ctx.restore();
  }

  // 小地图
  const base = A.cvs(N, N); function miniBase() { const g = base.getContext('2d'); for (let i = 0; i < N * N; i++) { g.fillStyle = G.ter[i] === C.BRINE ? '#d57f98' : G.ter[i] === C.ROCK ? '#544c60' : '#e9e2d3'; g.fillRect(i % N, Math.floor(i / N), 1, 1); } }
  function drawMini() {
    const w = mini.width, z = w / N, g = mx; g.setTransform(z, 0, 0, z, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(base, 0, 0); g.fillStyle = A.ORE; for (let i = 0; i < N * N; i++) if (G.cry[i] > 0) g.fillRect(i % N, Math.floor(i / N), 1, 1); g.imageSmoothingEnabled = true; g.globalAlpha = .9; g.drawImage(fog, 0, 0); g.globalAlpha = 1;
    for (const p of G.points) { g.fillStyle = '#2b2836'; g.beginPath(); g.arc(p.cx, p.cy, 1.9, 0, TAU); g.fill(); g.fillStyle = p.side < 0 ? '#fff' : A.TEAM[p.side].m; g.beginPath(); g.arc(p.cx, p.cy, 1.2, 0, TAU); g.fill(); }
    for (const b of G.blds) if (b.side === ME || b.seen[ME]) { g.fillStyle = A.TEAM[b.side].m; g.fillRect(b.x, b.y, b.w, b.h); } for (const u of G.units) if (u.side === ME || C.sees(G, ME, u)) { g.fillStyle = sel.has(u.id) ? '#fff' : u.side ? '#ff7a35' : '#2f86ff'; g.fillRect(u.x - .6, u.y - .6, 1.2, 1.2); }
    if (G.storm) { const s = G.storm; g.save(); g.beginPath(); g.rect(0, 0, N, N); g.clip(); g.rotate(s.a); g.fillStyle = 'rgba(255,255,255,.6)'; if (s.warn <= 0) g.fillRect(s.p - s.w, -N * 1.5, s.w, N * 3); g.restore(); }
    for (const p of pings) { g.strokeStyle = p.c; g.lineWidth = .7; g.globalAlpha = 1 - p.t; g.beginPath(); g.arc(p.x, p.y, 6 - p.t * 4, 0, TAU); g.stroke(); } g.globalAlpha = 1; const [a, b] = toWorld(0, 0), [c, d] = toWorld(W, H - dockH); g.strokeStyle = '#fff'; g.lineWidth = .7; g.strokeRect(a, b, c - a, d - b);
  }

  // ---------- 循环 ----------
  let last = performance.now(), ui = 0;
  function loop(now) {
    const dt = clamp((now - last) / 1000, 0, .1); last = now; requestAnimationFrame(loop); if (!G) return; const run = state === 'play' || state === 'ending';
    if (run) {
      clock += dt;
      if (state === 'play') { acc += dt * speed; let n = 0; while (acc >= C.DT && n++ < 8) { acc -= C.DT; C.step(G); if (G.over) break; } if (n >= 8) acc = 0; alpha = acc / C.DT; events();
        const e = 14, v = 20 * 34 / cam.z * dt; let dx = keys.has('ArrowRight') - keys.has('ArrowLeft'), dy = keys.has('ArrowDown') - keys.has('ArrowUp'); if (hover && !ptr.size && document.hasFocus()) { if (hover[0] < e) dx = -1; if (hover[0] > W - e) dx = 1; if (hover[1] < 4) dy = -1; if (hover[1] > H - 4) dy = 1; } if (dx || dy) { cam.x += dx * v; cam.y += dy * v; cam.tx = null; bound(); }
        for (const i of sel) if (!G.by.has(i)) sel.delete(i);
        if (G.over) { state = 'ending'; endT = 0; cancel(); const l = G.over.win === ME ? 1 : 0, hx = l ? N - 10 : 10; cam.tx = hx; cam.ty = N - hx; shake = .8; }
      } else { endT += dt; alpha = 1; if (Math.random() < dt * 14) { const [x, y] = [cam.x + (Math.random() - .5) * 4, cam.y + (Math.random() - .5) * 4]; blast(x, y, 1.2); sfx.boom(2, .7); } if (endT > 2.6) finish(G.over.win === ME); }
      if (cam.tx != null) { const k = 1 - Math.exp(-dt * 7); cam.x += (cam.tx - cam.x) * k; cam.y += (cam.ty - cam.y) * k; bound(); if (hyp(cam.tx - cam.x, cam.ty - cam.y) < .1) cam.tx = null; }
      for (const f of fx) { f.life -= dt; if (f.vx != null) { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 1 - dt * 3; f.vy = f.t === 'bit' ? f.vy + 9 * dt : f.vy * (1 - dt * 2); } } fx = fx.filter(f => f.life > 0); for (const p of pings) p.t += dt * 1.3; pings = pings.filter(p => p.t < 1); for (const s of says) s.t += dt; says = says.filter(s => s.t < 1.6); shake = Math.max(0, shake - dt * 1.4);
      let ch = false; for (const n of news) if ((n.life -= dt) <= 0) ch = true; if (ch) { news = news.filter(n => n.life > 0); drawNews(); } ui -= dt; drawFog(dt);
    }
    if (state === 'done' || state === 'menu') return; draw(run ? dt : 0); if (run && ui <= 0) { ui = .12; if (state === 'play') refresh(); drawMini(); }
  }
  function layout() { W = innerWidth; H = innerHeight; D = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(W * D); cv.height = Math.round(H * D); if (G) { tabs(); if (!$('hud').classList.contains('hidden')) { refresh(); dockH = $('dock').offsetHeight; $('hud').style.setProperty('--dock', `${dockH}px`); } const s = Math.round(mini.clientWidth * D) || 150; if (mini.width !== s) { mini.width = mini.height = s; } bound(); cam.z = clamp(cam.z, minZ(), 84); if (state === 'pause' || state === 'pick') draw(0); } }
  addEventListener('resize', layout); addEventListener('orientationchange', () => setTimeout(layout, 250));
  layout(); menu(); snd.open(16); requestAnimationFrame(loop);
}
