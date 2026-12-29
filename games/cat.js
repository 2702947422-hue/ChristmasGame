// 本喵没有推：主人背对着你看电视，把柜子上的东西推下去；主人一回头，就装睡。
// 规则、物理和关卡在 cat-core.js，画在 cat-art.js，这里管操作、镜头、声音和面板。
{
  'use strict';
  const { $, clamp, store, HOME, XM } = Kit, { LEVELS, KINDS, LIVES, create, step, rate, taskText, taskNow } = CatCore, A = CatArt, KEY = 'xmas-cat';
  const cv = $('c'), g = cv.getContext('2d'), panel = $('panel'), snd = Kit.sound(panel), show = Kit.shower(panel), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, any = a => a[Math.random() * a.length | 0];
  const save = () => { const s = store.get(KEY, {}); return { st: s.st || [], sum: s.sum || 0 }; }; // st：每关拿到了哪几颗星（1、2、4 相加）；sum：一共推下去多少样
  const bits = n => [1, 2, 4].map(b => n & b ? 1 : 0), count = n => bits(n).reduce((a, b) => a + b, 0);
  const star = on => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 6.600 7 .8-5.200 4.800 1.500 7L12 17.600l-6.300 3.600 1.500-7L2 9.400l7-.8z" fill="${on ? '#ffc53a' : '#cbb595'}" stroke="${on ? '#a86a10' : '#a08a6c'}" stroke-width="1.500"/></svg>`;
  const pawSvg = '<svg viewBox="0 0 24 24" fill="#d9572f"><ellipse cx="12" cy="16" rx="6" ry="5"/><circle cx="4.500" cy="10" r="2.500"/><circle cx="9.500" cy="5.500" r="2.500"/><circle cx="15" cy="5.500" r="2.500"/><circle cx="19.700" cy="10" r="2.500"/></svg>';
  let G = null, state = 'menu', W = 0, H = 0, S = 50, dpr = 1, cam = 0, T = 0, quake = 0, bits2 = [], pops = [], slow = 0; const input = { x: 0, jump: false, paw: false }, held = { l: false, r: false, pad: 0 };

  // ---------- 声音 ----------
  let hiss = null; function noise(dur, f, vol, q = 1, delay = 0) { // 碎裂和落地都是一小段沙沙声
    if (!snd.on || !snd.audio()) return; try { const ac = snd.ac; if (!hiss) { hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = ac.createBufferSource(), b = ac.createBiquadFilter(), v = ac.createGain(), t = ac.currentTime + delay; s.buffer = hiss; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(b).connect(v).connect(snd.out); s.start(t, Math.random() * .5); s.stop(t + dur); } catch (e) {}
  }
  const meow = (up = 1) => { snd.slide(520 * up, 880 * up, .13, 'triangle', .13); snd.slide(880 * up, 430 * up, .25, 'triangle', .13, .13); };
  const crash = () => { noise(.35, 3800, .5, .7); noise(.18, 6500, .4, 2, .05); for (let i = 0; i < 4; i++) snd.slide(1800 + Math.random() * 2600, 1200, .07, 'sine', .05, .03 + i * .045); };

  // ---------- 镜头 ----------
  function size() {
    dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; const tall = H > W; S = tall ? Math.min((H - 330) / 6.2, W / 6.4) : H < 480 ? (H - 76) / 6.5 : Math.min((H - 110) / 7, W / 9.5);
  }
  const floorY = () => H > W ? H - Math.max(168, (H - 170 - S * 6.2) * .62) : H - (H < 480 ? 78 : S * 1.05);
  function look(dt) { const w = G.L.w, v = W / S, c = clamp(G.cat.x + G.cat.dir * .7, v / 2 - .4, w - v / 2 + .4), to = v >= w + .8 ? w / 2 : c; cam += (to - cam) * (dt ? Math.min(1, dt * 5) : 1); }

  // ---------- 画 ----------
  function draw() {
    g.setTransform(dpr, 0, 0, dpr, 0, 0); if (!G) { g.fillStyle = '#28414d'; g.fillRect(0, 0, W, H); return; }
    const L = G.L, fy = floorY(), q = quake > 0 && !calm ? quake * 14 : 0, ox = W / 2 - cam * S + (Math.random() - .5) * q, oy = fy + (Math.random() - .5) * q; g.setTransform(dpr * S, 0, 0, dpr * S, ox * dpr, oy * dpr);
    const x0 = -ox / S - .5, x1 = x0 + W / S + 1; A.room(g, L, x0, x1, -oy / S - .5); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x0, -9, Math.max(0, -x0), 16); g.fillRect(L.w, -9, x1 - L.w, 16);
    A.windowAt(g, G.win, -4.350, T); A.owner(g, L.seat, G.owner, T, G.cat.held > 0); if (L.tree) A.tree(g, L.tree, T);
    for (const p of G.plats) A.plat(g, p, T); if (G.fan) A.fan(g, G.fan, G.fanT > 0, T); if (G.robot) A.robot(g, G.robot, T);
    for (const b of G.things) if (b.on) A.thing(g, b); const c = G.cat, watched = G.owner.s === 'look' || G.owner.s === 'warn'; A.cat(g, c, T, c.held > 0, watched && c.idle > .1);
    for (const p of bits2) { g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.globalAlpha = Math.min(1, p.t * 2); g.fillStyle = p.c; g.beginPath(); g.moveTo(-p.r, -p.r * .6); g.lineTo(p.r, -p.r * .3); g.lineTo(p.r * .2, p.r); g.fill(); g.restore(); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.textAlign = 'center'; g.lineJoin = 'round'; for (const p of pops) { const x = clamp(ox + p.x * S, 70, W - 70), y = oy + p.y * S - (1 - p.t / p.d) * 34; g.globalAlpha = Math.min(1, p.t * 3); g.font = `${p.z}px "ZCOOL KuaiLe",sans-serif`; g.lineWidth = 6; g.strokeStyle = '#45281d'; g.strokeText(p.s, x, y); g.fillStyle = p.c; g.fillText(p.s, x, y); } g.globalAlpha = 1;
    if (G.owner.s === 'look' && c.held <= 0) { g.strokeStyle = 'rgba(255,90,60,.75)'; g.lineWidth = 8; g.strokeRect(4, 4, W - 8, H - 8); }
  }
  const pop = (s, x, y, c = '#fff', z = 24, d = 1.1) => { pops.push({ s, x, y, c, z, t: d, d }); if (pops.length > 6) pops.shift(); };
  function shards(b, n) { const c = A.T[b.kind]; for (let i = 0; i < n; i++) { const a = -Math.random() * Math.PI, v = 1.5 + Math.random() * 3.5; bits2.push({ x: b.x, y: b.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, a: Math.random() * 6, w: (Math.random() - .5) * 16, r: .05 + Math.random() * .08, c: c[Math.random() < .65 ? 0 : 1], t: 2.5 + Math.random() }); } if (bits2.length > 160) bits2.splice(0, bits2.length - 160); }

  // ---------- 上面那张卡片：主人在干嘛、这关要什么 ----------
  const BACK = '<svg viewBox="0 0 100 100"><rect width="100" height="100" fill="#8fb3b5"/><path d="M12 100q0-28 38-28t38 28z" fill="#5aa08c"/><circle cx="50" cy="17" r="12" fill="#4a2c26"/><ellipse cx="50" cy="48" rx="28" ry="30" fill="#4a2c26"/><path d="M41 25h18" stroke="#e5484d" stroke-width="5" stroke-linecap="round"/></svg>';
  const SAY = { busy: ['在看电视', '看得正入迷', '在笑，没注意你'], warn: ['好像听见了什么……', '咦？'], loud: ['什么声音？！', '谁！'], look: ['在看你！别动！'], fool: ['猫睡着呢。奇怪。', '大概是风吧。', '难道是地震？', '睡得真香，不是它。', '楼上又在搬家具。'], caught: ['抓到你了！', '我就知道是你！', '下去！'] };
  let shown = ''; function say(k, face) { const o = G.owner; $('say').textContent = any(SAY[k]); $('card').className = k === 'loud' ? 'warn' : k === 'caught' ? 'look' : k === 'fool' ? '' : k; $('who').innerHTML = face ? Faces.svg(A.WHO, face) : BACK; shown = o.s; }
  function hud() {
    const L = G.L, n = G.stat.n, [v, m] = taskNow(G), ok = n >= L.need; $('where').innerHTML = `第 ${G.i + 1} 间 ${L.n}`; $('goal').innerHTML = `<b class="${ok ? 'ok' : ''}">推下去 ${n} / ${L.need} 样</b><br><b class="${v >= m ? 'ok' : ''}">${taskText(L.task)}${m > 1 ? `（${Math.min(v, m)} / ${m}）` : v >= m ? '（好了）' : ''}</b>`;
    $('paws').innerHTML = Array.from({ length: LIVES }, (_, i) => pawSvg.replace('<svg', `<svg class="${i < G.lives ? '' : 'no'}"`)).join(''); $('paws').setAttribute('aria-label', `还能被抓 ${G.lives} 次`); $('done').classList.toggle('hidden', !ok);
  }
  const clock = () => { const s = Math.ceil(G.left), e = $('clock'); if (e.t !== s) { e.t = s; e.textContent = s; e.classList.toggle('low', s <= 15); if (s <= 5 && s > 0) snd.seq([880], .05, 'sine', .08); } };

  // ---------- 发生的事 ----------
  const COMBO = ['', '', '两连', '三连', '四连', '五连', '六连', '七连', '八连']; let tired = 0;
  function events() {
    for (const e of G.ev) {
      if (e.t === 'crash' || e.t === 'drop') {
        const k = KINDS[e.b.kind], c = G.combo; e.t === 'crash' ? (crash(), shards(e.b, 14), quake = .28) : (noise(.12, 260, .8, 1), quake = .12); if (navigator.vibrate) try { navigator.vibrate(e.t === 'crash' ? 35 : 15); } catch (x) {}
        pop(c > 1 ? `${COMBO[c] || c + ' 连'}！` : e.t === 'crash' ? `${k.n}碎了` : `${k.n}掉了`, e.x, Math.min(e.y, -.6), c > 4 ? '#ff9a5a' : c > 1 ? '#ffd15c' : '#fff', c > 1 ? 26 + Math.min(14, c * 2) : 22); if (c > 1) snd.seq([523, 659, 784, 880, 1047].slice(0, Math.min(5, c)), .05, 'triangle', .1); hud();
      } else if (e.t === 'thud') { if (T - tired > .06) { tired = T; noise(.06, 380 + Math.random() * 200, Math.min(.5, e.v * .09), 2); } }
      else if (e.t === 'paw') { noise(.07, 1500, .16, 1); if (e.got) snd.slide(300, 220, .06, 'triangle', .1); } else if (e.t === 'jump') snd.slide(300, 560, .1, 'sine', .07); else if (e.t === 'land') noise(.05, 200, .25, 1);
      else if (e.t === 'warn') { say('warn'); snd.seq([440, 0, 440], .1, 'square', .05); } else if (e.t === 'look') { say('look', e.loud ? 'shock' : 'sly'); snd.seq([330, 311], .12, 'sawtooth', .06); }
      else if (e.t === 'fooled') { say('fool'); snd.seq([659, 784], .09, 'triangle', .08); } else if (e.t === 'caught') { say('caught', 'angry'); meow(1.2); hud(); pop('喵！', G.cat.x, G.cat.y - 1.2, '#ffd15c', 34); quake = .2; held.pad = 0; }
      else if (e.t === 'mad') { pop('扫地机器人疯了！', e.x, -1.1, '#ff8a6a', 28, 1.6); snd.seq([220, 330, 220, 330, 220, 330], .07, 'square', .07); hud(); } else if (e.t === 'bang') { quake = .25; noise(.15, 140, 1, 1); } else if (e.t === 'fan') snd.slide(e.on ? 120 : 300, e.on ? 300 : 120, .4, 'sawtooth', .04);
    }
    G.ev.length = 0; const o = G.owner; if (o.s === 'warn' && shown === 'busy' || o.s === 'warn' && o.loud && !o.told) { say('loud'); o.told = true; } if (o.s === 'busy') { o.told = false; if (shown === 'busy') G.calm = (G.calm || 0) + 1; else G.calm = 0; if (shown === 'busy' && G.calm === 110) say('busy'); shown = 'busy'; } else G.calm = 0;
  }
  function update(dt) {
    input.x = held.pad || (held.r ? 1 : 0) - (held.l ? 1 : 0); step(G, input, dt); input.jump = input.paw = false; events(); clock(); move(dt); if (G.over) end();
  }
  function move(dt) { quake = Math.max(0, quake - dt); for (const p of G.plats) p.shake = Math.max(0, p.shake - dt); for (const p of bits2) { p.t -= dt; p.vy += 15 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.w * dt; if (p.y > -.04) { p.y = -.04; p.vy *= -.3; p.vx *= .6; p.w *= .5; } } bits2 = bits2.filter(p => p.t > 0); for (const p of pops) p.t -= dt; pops = pops.filter(p => p.t > 0); look(dt); }

  // ---------- 开始和结束 ----------
  const clear = () => { held.l = held.r = false; held.pad = 0; input.jump = input.paw = false; for (const e of document.querySelectorAll('#keys .on')) e.classList.remove('on'); };
  function start(i) {
    G = create(i); bits2 = []; pops = []; quake = 0; clear(); const L = G.L, busy = [...G.plats.filter(p => p.y < -3 || p.t === 'branch').map(p => [p.x, p.x + p.w]), [L.seat - 1.5, L.seat + 1.5]]; // 窗户挂在架子和电视之间最空的地方
    let best = -9; for (let x = 1.4; x < L.w - 1.3; x += .1) { const d = Math.min(...busy.map(([a, b]) => Math.max(a - x, x - b))); if (d > best) { best = d; G.win = x; } }
    size(); look(0); G.calm = 200; say('busy'); hud(); $('clock').t = null; clock(); $('hud').classList.remove('hidden'); state = 'play'; draw(); panel.classList.add('hidden'); snd.rate(1);
    if (!save().st[i]) { state = 'tip'; show(`<h2>第 ${i + 1} 间 ${L.n}</h2><p>${L.tip}</p><ul class="bill">${goals(L).map(t => `<li>${star(1)}<span>${t}</span></li>`).join('')}</ul><div class="btns"><button class="btn" data-act="resume" data-primary>喵</button></div>`); }
  }
  const goals = L => [`90 秒里推下去 ${L.need} 样`, taskText(L.task), '一次都没被抓到'];
  function play() { panel.classList.add('hidden'); state = 'play'; clear(); }
  function pause() { if (state !== 'play') return; state = 'pause'; clear(); show(`<h2>猫在打盹</h2><ul class="bill">${goals(G.L).map(t => `<li>${star(1)}<span>${t}</span></li>`).join('')}</ul><div class="btns"><button class="btn" data-act="resume" data-primary>接着玩</button><button class="btn alt" data-act="again">重来</button><button class="btn alt" data-act="levels">选房间</button>${HOME}</div>${snd.toggleHtml()}`); }
  function end() {
    state = 'over'; clear(); const s = save(), i = G.i, r = rate(G), now = r.reduce((a, b, k) => a + (b ? 1 << k : 0), 0), old = s.st[i] || 0, gain = count(now | old) - count(old), n = count(now), st = G.stat; s.st[i] = now | old; for (let k = 0; k < i; k++) s.st[k] = s.st[k] || 0; s.sum += st.n; store.set(KEY, s);
    const win = r[0], coins = Coins.finish('cat', { gain, broke: st.n, three: n === 3 ? 1 : 0 }), list = Object.entries(st.kind).map(([k, v]) => KINDS[k].n + (v > 1 ? ` ×${v}` : '')).join('、'), last = i === LEVELS.length - 1;
    win ? snd.seq([523, 659, 784, 1047, 784, 1047], .1, 'triangle', .13) : (snd.seq([392, 349, 311, 262], .16, 'triangle', .12), meow(.7));
    const head = win ? G.over === 'clear' ? '一样都没剩下' : '本喵没有推' : G.over === 'caught' ? '被关进卧室了' : '天黑了，没推够', talk = win ? any(['主人看着一地碎片，又看看你。你翻了个身。', '主人说，下次全换成塑料的。', '主人搜了一晚上「家里闹鬼怎么办」。', '主人怀疑是楼上装修。']) : G.over === 'caught' ? '三次都被看见，这回赖不掉了。' : `推下去 ${st.n} 样，还差 ${G.L.need - st.n} 样。`;
    setTimeout(() => show(`<h2>${head}</h2><p>${talk}</p><ul class="bill">${goals(G.L).map((t, k) => `<li class="${r[k] ? '' : 'no'}">${star(r[k])}<span>${t}</span></li>`).join('')}<li class="list">损失清单：${list || '无'}。${st.combo > 2 ? `最多一口气 ${st.combo} 样。` : ''}</li></ul>${coins}
      <div class="btns">${win && !last ? '<button class="btn" data-act="next" data-primary>下一间</button>' : ''}<button class="btn${win && !last ? ' alt' : ''}" data-act="again" ${win && !last ? '' : 'data-primary'}>再来一次</button><button class="btn alt" data-act="levels">选房间</button>${HOME}</div>`), 450);
  }

  // ---------- 面板 ----------
  function away() { G = null; $('hud').classList.add('hidden'); state = 'menu'; draw(); }
  function pic() { // 开头那张画：柜子边上的猫和一个快掉下去的杯子
    const c = panel.querySelector('canvas'); if (!c) return; const k = c.getContext('2d'); c.width = 660; c.height = 400; k.scale(92, 92); k.translate(3.500, 3.200); A.plat(k, { t: 'table', x: -2.600, y: 0, w: 4.700, shake: 0 }, 0); A.cat(k, { x: -.2, y: 0, vx: 0, vy: 0, dir: 1, on: true, paw: .1, land: 0, idle: 0, walk: .3 }, 1, false, false); A.thing(k, { kind: 'cup', x: 2.120, y: -.24, a: .5, id: 0 }); A.thing(k, { kind: 'vase', x: -1.900, y: -.46, a: 0, id: 1 });
  }
  function menu() {
    away(); const s = save(), n = LEVELS.findIndex((_, i) => !(s.st[i] & 1)), sum = s.st.reduce((a, b) => a + count(b || 0), 0), went = s.st.some(b => b);
    show(`<canvas aria-hidden="true"></canvas><h1>本喵没有推</h1><p>主人在看电视。桌上有个杯子，离边上只有一爪子远。</p><div class="btns"><button class="btn" data-act="go" data-primary>${n < 0 ? '选房间' : went ? `去第 ${n + 1} 间` : '伸个懒腰'}</button>${went && n >= 0 ? '<button class="btn alt" data-act="levels">选房间</button>' : ''}${HOME}</div>
      <ul class="rules"><li>🐾 走过去伸爪子，把东西推下去</li><li>👀 主人冒「？」就要回头了，松开所有按键装睡</li><li>💥 接连推下去算连击，东西还能砸东西</li><li>🙀 动的时候被看见三次，就关进卧室</li></ul>${snd.toggleHtml()}<p class="hint">电脑：← → 走，空格或 ↑ 跳，J 或回车伸爪子；P 暂停，M 开关音乐${sum ? `<br>⭐ ${sum} / ${LEVELS.length * 3} · 一共推下去 ${s.sum} 样` : ''}</p>`); pic();
  }
  function levels() { away(); const s = save(); show(`<h2>去哪间屋子</h2><div class="lvs">${LEVELS.map((L, i) => { const open = !i || s.st[i - 1] & 1 || s.st[i], b = s.st[i] || 0; return `<button class="lv" data-act="lv" data-i="${i}" ${open ? '' : 'disabled'} aria-label="第 ${i + 1} 间，${L.n}，${count(b)} 颗星"><b>${open ? i + 1 : '🔒'}</b><span>${L.n}</span><span class="st">${bits(b).map(star).join('')}</span></button>`; }).join('')}</div><div class="btns"><button class="btn alt" data-act="menu">返回</button>${HOME}</div>`); }
  panel.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act; if (a === 'go') { const s = save(), n = LEVELS.findIndex((_, i) => !(s.st[i] & 1)); n < 0 ? levels() : start(n); } else if (a === 'lv') start(+b.dataset.i); else if (a === 'levels') levels(); else if (a === 'menu') menu(); else if (a === 'again') start(G.i); else if (a === 'next') start(G.i + 1); else if (a === 'resume') play(); else snd.click(a); });

  // ---------- 操作 ----------
  const pad = $('pad'), side = e => { const r = pad.getBoundingClientRect(); held.pad = e.clientX < r.left + r.width / 2 ? -1 : 1; pad.children[0].classList.toggle('on', held.pad < 0); pad.children[1].classList.toggle('on', held.pad > 0); }, off = () => { held.pad = 0; for (const c of pad.children) c.classList.remove('on'); };
  pad.addEventListener('pointerdown', e => { e.preventDefault(); try { pad.setPointerCapture(e.pointerId); } catch (x) {} pad.id2 = e.pointerId; side(e); }); pad.addEventListener('pointermove', e => { if (held.pad && e.pointerId === pad.id2) side(e); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(t, off);
  for (const k of ['paw', 'jump']) { const b = $(k); b.addEventListener('pointerdown', e => { e.preventDefault(); input[k] = true; b.classList.add('on'); }); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, () => b.classList.remove('on')); }
  addEventListener('keydown', e => {
    const k = e.key.toLowerCase(); if (e.ctrlKey || e.metaKey || e.altKey) return; if (k === 'm' && !e.repeat) return snd.toggleMusic(); if ((k === 'p' || k === 'escape') && !e.repeat) return state === 'play' ? pause() : (state === 'pause' || state === 'tip') && play(); if (state !== 'play') return;
    if (k === 'arrowleft' || k === 'a') held.l = true; else if (k === 'arrowright' || k === 'd') held.r = true; else if (k === ' ' || k === 'arrowup' || k === 'w') { if (!e.repeat) input.jump = true; } else if (k === 'j' || k === 'k' || k === 'enter') { if (!e.repeat) input.paw = true; } else return; e.preventDefault();
  });
  addEventListener('keyup', e => { const k = e.key.toLowerCase(); if (k === 'arrowleft' || k === 'a') held.l = false; else if (k === 'arrowright' || k === 'd') held.r = false; });
  addEventListener('blur', clear);
  const btn = (id, f) => { $(id).onclick = e => { e.currentTarget.blur(); f(); }; }; btn('pauseBtn', pause); btn('musBtn', () => snd.toggleMusic()); btn('mute', () => snd.toggleSfx()); btn('done', () => { if (state === 'play') { G.over = 'done'; end(); } });
  document.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); }); addEventListener('resize', () => { size(); if (G) look(0); draw(); });
  let was = performance.now(); function loop(now) { const dt = clamp((now - was) / 1000, 0, .05); was = now; if (G && state !== 'pause' && state !== 'tip') { T += dt; state === 'play' ? update(dt) : move(dt); draw(); } requestAnimationFrame(loop); }
  size(); menu(); snd.open(13); requestAnimationFrame(loop);
}
