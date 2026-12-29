// 年夜饭保卫战：灶台、菜单、亲戚和面板。菜、台词和关卡在 dinner-data.js。
{
  const { $, clamp, store, HOME } = Kit, { DISHES, KIN, LEVELS, ENDLESS, plate } = DinnerData, panel = $('panel'), KEY = 'xmas-dinner';
  const FACE = 5, ACT = 2.600, BURN = 2.800; // 几次面子；动手的提示等几秒；过了火几秒变黑
  const save = () => { const s = store.get(KEY, null) || {}; return { st: Array.isArray(s.st) ? s.st : [], best: s.best || 0 }; };
  const any = a => a[Math.floor(Math.random() * a.length)], shuffle = a => { for (let i = a.length; i-- > 1;) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // ---------- 声音 ----------
  const snd = Kit.sound(panel), { seq, slide, toggleHtml } = snd;
  const sfx = {
    order: () => seq([1047, 1319], .08, 'sine', .08), drop: () => { slide(300, 120, .12, 'triangle', .16); hiss(.35, .1); }, act: () => { slide(500, 900, .1, 'triangle', .14); hiss(.3, .12); }, cue: () => seq([880, 880], .09, 'square', .035),
    ready: () => seq([784, 1047], .07, 'triangle', .1), best: () => seq([784, 988, 1175, 1568], .06, 'triangle', .13), good: () => seq([659, 880], .08, 'triangle', .12), poor: () => seq([440, 392], .1, 'triangle', .11),
    burn: () => { hiss(.7, .16); seq([220, 196, 165], .12, 'square', .05); }, no: () => slide(200, 150, .12, 'square', .05), knock: () => { slide(180, 90, .07, 'triangle', .25); slide(180, 90, .07, 'triangle', .25, .16); }, sweet: () => seq([523, 659, 784], .07, 'sine', .13), hurt: () => seq([392, 311], .16, 'sawtooth', .05),
    kid: () => seq([988, 1175, 988], .06, 'sine', .07), shoo: () => slide(1200, 500, .16, 'triangle', .12), out: () => hiss(.5, .1), win: () => seq([523, 659, 784, 1047, 784, 1047, 1319], .1), lose: () => seq([392, 349, 311, 262], .18, 'triangle', .13),
  };
  let noise = null, fry = null;
  function buf() { if (!noise) { const ac = snd.ac; noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return noise; }
  function hiss(len, vol) { if (!snd.on || !snd.audio()) return; const ac = snd.ac, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = buf(); f.type = 'highpass'; f.frequency.value = 2600; g.gain.setValueAtTime(vol, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + len); s.connect(f).connect(g).connect(snd.out); s.start(); s.stop(ac.currentTime + len); }
  function sizzle(n) { // 锅里滋滋响，开的锅越多越响
    if (!fry) { if (!n || !snd.audio()) return; const ac = snd.ac, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = buf(); s.loop = true; f.type = 'bandpass'; f.frequency.value = 4200; f.Q.value = .5; g.gain.value = 0; s.connect(f).connect(g).connect(snd.out); s.start(); fry = g; }
    fry.gain.setTargetAtTime(n ? .008 + n * .006 : 0, snd.ac.currentTime, .15);
  }

  // ---------- 状态 ----------
  // menu / intro / play / pause / done
  let state = 'menu', G = null, last = -1;
  const label = L => L.endless ? `${L.n} · ${L.day}` : `第 ${LEVELS.indexOf(L) + 1} 桌 · ${L.n}`;
  function setup(L) {
    G = { L, t: 0, face: FACE, pots: Array.from({ length: L.pots }, () => null), orders: [], made: 0, next: .4, served: 0, perfect: 0, lost: 0, score: 0, kin: L.kin.length ? (L.kinGap || 14) * .7 : Infinity, kid: L.kid ? L.kid * .8 : Infinity, out: L.out || Infinity, talk: null, bag: [], asked: new Set(), id: 0, plates: [], endT: 0 };
    $('kitchen').classList.remove('hidden'); $('orders').innerHTML = ''; $('desk').innerHTML = '<div class="round"></div>'; $('talk').classList.add('hidden'); deco(); build(); hud(true); say('');
  }
  function start(L) {
    setup(L); const i = LEVELS.indexOf(L);
    if (L.tip && last !== L) { state = 'intro'; show(`<h2>第 ${i + 1} 桌　${L.n}</h2><p>${L.day}　一共 ${L.count} 道菜</p><div class="feast">${[...new Set(L.dishes)].map(plate).join('')}</div><div class="cook">${Faces.svg(KIN.mom.f, 'happy')}<p>${L.tip}</p></div><div class="btns"><button class="btn" data-act="resume" data-primary>开火</button><button class="btn alt" data-act="levels">选一桌</button>${HOME}</div>`); }
    else play();
    last = L;
  }
  function play() { state = 'play'; panel.classList.add('hidden'); if (document.activeElement) document.activeElement.blur(); }
  function pause() { if (state !== 'play') return; state = 'pause'; sizzle(0); show(`<h2>先关个小火</h2>${toggleHtml()}<div class="btns"><button class="btn" data-act="resume" data-primary>继续</button><button class="btn alt" data-act="again">重新开始</button><button class="btn alt" data-act="levels">选一桌</button>${HOME}</div>`); }

  // ---------- 画 ----------
  const LAMP = '<svg viewBox="0 0 40 52" aria-hidden="true"><path d="M20 0v8" stroke="#ffd15c" stroke-width="3"/><path d="M12 8h16v5H12zM12 36h16v5H12z" fill="#ffd15c"/><ellipse cx="20" cy="24" rx="17" ry="13" fill="#ff4b36"/><path d="M20 11v26M11 13q-5 11 0 22M29 13q5 11 0 22" stroke="#ffb657" stroke-width="1.600" fill="none"/><path d="M16 41v10M20 41v11M24 41v10" stroke="#ffd15c" stroke-width="2"/></svg>';
  const STAR = '<svg viewBox="0 0 60 60" aria-hidden="true"><path d="M30 4l8 17 18 2-13 13 3 19-16-9-16 9 3-19L4 23l18-2z" fill="#ffd15c" stroke="#b57d1c" stroke-width="3" stroke-linejoin="round"/></svg>';
  function deco() { // 客厅的墙：窗户、福字、灯笼
    const lamp = (x, s) => `<g transform="translate(${x} 0) scale(${s})">${LAMP.replace(/<\/?svg[^>]*>/g, '')}</g>`;
    $('deco').innerHTML = `<svg viewBox="0 0 400 220" preserveAspectRatio="xMidYMin slice"><path d="M0 0h400v220H0z" fill="#b53a30"/><g fill="#a5312a">${Array.from({ length: 10 }, (_, i) => `<path d="M${i * 40} 0h20v220h-20z"/>`).join('')}</g><path d="M0 172h400v48H0z" fill="#7a3a26"/><path d="M0 172h400v6H0z" fill="#e0a04a"/>
      <g transform="translate(200 78)"><rect x="-66" y="-52" width="132" height="98" rx="5" fill="#e0a04a"/><rect x="-58" y="-44" width="116" height="82" fill="#1d2a5c"/><g fill="#fff"><circle cx="-40" cy="-28" r="1.500"/><circle cx="22" cy="-32" r="1.500"/><circle cx="44" cy="-10" r="1.500"/><circle cx="-14" cy="-6" r="1.500"/></g><g stroke-linecap="round" stroke-width="2.500" fill="none"><path d="M-26 6v-12M-26 6l-10-7M-26 6l10-7M-26 6l-11 5M-26 6l11 5" stroke="#ffd15c"/><path d="M28-6v-11M28-6l-9-6M28-6l9-6M28-6l-10 5M28-6l10 5" stroke="#ff8a9a"/></g><path d="M-58 38V20h20v-8h16v14h22V8h14v18h20V16h24v22z" fill="#0f1838"/><path d="M-30 18h4v5h-4zM6 14h4v5H6zM40 22h4v5h-4z" fill="#ffd15c"/><path d="M0-44v82M-58-4H58" stroke="#e0a04a" stroke-width="4"/></g>
      ${[[62, 90], [338, 90]].map(([x, y]) => `<g transform="translate(${x} ${y}) rotate(45)"><rect x="-26" y="-26" width="52" height="52" fill="#e8382c"/><rect x="-22" y="-22" width="44" height="44" fill="none" stroke="#ffd15c" stroke-width="2"/></g><text x="${x}" y="${y + 13}" font-size="36" text-anchor="middle" fill="#ffd15c" font-family="'ZCOOL KuaiLe',sans-serif" transform="rotate(180 ${x} ${y})">福</text>`).join('')}${lamp(4, 1.1)}${lamp(108, .75)}${lamp(262, .75)}${lamp(352, 1.1)}</svg>`;
  }
  const ARC = 2 * Math.PI * 44;
  function build() {
    $('stoves').style.setProperty('--n', G.L.pots);
    $('stoves').innerHTML = G.pots.map((_, i) => `<button class="stove empty" data-pot="${i}" aria-label="第 ${i + 1} 口锅"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="#a9b8b2"/><g class="fire"><path d="M20 88q-4-9 3-15 1 5 4 4 5 6 1 11zM40 95q-5-9 2-16 1 6 4 5 5 5 1 11zM55 95q-4-9 2-16 1 6 4 5 5 5 1 11zM74 88q-4-9 3-15 1 5 4 4 5 6 1 11z" fill="#ff8a1f"/></g><circle cx="50" cy="50" r="38" fill="#1f1e26"/><path d="M83 27l14-14" stroke="#7a4a2a" stroke-width="8" stroke-linecap="round"/><circle cx="50" cy="50" r="35" fill="#3b3a46"/><circle class="soup" cx="50" cy="50" r="31" fill="#4a4955"/><path d="M24 36q8-14 24-15" stroke="#fff" stroke-width="2.500" fill="none" stroke-linecap="round" opacity=".3"/></svg>
      <svg class="food" viewBox="0 0 100 100" aria-hidden="true"></svg><svg class="steam" viewBox="0 0 100 100" aria-hidden="true" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M36 26q-6-7 0-13t0-12"/><path d="M50 22q-6-7 0-13t0-12"/><path d="M64 26q-6-7 0-13t0-12"/></svg>
      <svg class="ring" viewBox="0 0 100 100" aria-hidden="true" fill="none" stroke-width="7" style="transform:rotate(-90deg)"><circle cx="50" cy="50" r="44" stroke="rgba(43,42,51,.35)"/><circle class="zone" cx="50" cy="50" r="44" stroke="#37b25d"/><circle class="core" cx="50" cy="50" r="44" stroke="#ffd15c"/><circle class="hot" cx="50" cy="50" r="44" stroke="#e33b2e"/><circle class="pin" cx="50" cy="50" r="44" stroke="#fff" stroke-width="13"/></svg><span class="cue"></span></button>`).join('');
    G.els = [...$('stoves').children].map(b => ({ b, food: b.querySelector('.food'), soup: b.querySelector('.soup'), ring: b.querySelector('.ring'), zone: b.querySelector('.zone'), core: b.querySelector('.core'), hot: b.querySelector('.hot'), pin: b.querySelector('.pin'), cue: b.querySelector('.cue'), key: '' }));
    G.els.forEach(e => e.ring.style.opacity = 0);
  }
  const arc = (c, a, b) => { c.setAttribute('stroke-dasharray', `${Math.max(0, b - a) * ARC} ${ARC}`); c.setAttribute('stroke-dashoffset', -a * ARC); };
  function hud(all) {
    if (all) $('faceN').innerHTML = LAMP.repeat(FACE); [...$('faceN').children].forEach((e, i) => e.classList.toggle('no', i >= G.face)); $('faceN').setAttribute('aria-label', `还有 ${G.face} 个面子`);
    $('where').innerHTML = `${G.L.n}<small>${G.L.endless ? `上了 ${G.served} 道` : `上菜 ${G.served} / ${G.L.count}`}</small>`;
  }
  let noteT = 0; function say(t, s = 1.6) { $('note').textContent = t; $('note').classList.toggle('on', !!t); noteT = s; }
  function pop(i, text, cls) { const s = document.createElement('span'); s.className = 'got ' + cls; s.textContent = text; G.els[i].b.append(s); setTimeout(() => s.remove(), 800); }

  // ---------- 菜单 ----------
  function newOrder() {
    const L = G.L; if (!G.bag.length) G.bag = shuffle(L.dishes.slice()); const id = G.bag.pop(), o = { id: ++G.id, dish: id, wait: L.wait, max: L.wait, el: document.createElement('button') };
    o.el.className = 'order'; o.el.dataset.o = o.id; o.el.innerHTML = `${plate(id)}<span>${DISHES[id].n}</span><span class="left"><i></i></span>`; $('orders').append(o.el); G.orders.push(o); G.made++; sfx.order();
  }
  const drop = o => { G.orders = G.orders.filter(x => x !== o); o.el.remove(); };
  function cook(o) {
    const i = G.pots.findIndex((p, k) => !p && !(G.talk && G.talk.at === k)); if (i < 0) { sfx.no(); o.el.classList.remove('no'); void o.el.offsetWidth; o.el.classList.add('no'); say(G.talk && G.pots.some((p, k) => !p && G.talk.at === k) ? '空的那口锅被挡住了' : '没有空锅了'); return; }
    drop(o); const d = DISHES[o.dish]; G.pots[i] = { o, d, t: 0, k: 0, act: 0, bad: 0, kid: 0, out: false, burnt: false }; const e = G.els[i]; e.food.innerHTML = `<g transform="translate(15 15) scale(.7)"><g class="f">${d.art}</g></g>`; e.soup.setAttribute('fill', d.soup || '#4a4955');
    const all = d.t + d.z + BURN; arc(e.zone, d.t / all, (d.t + d.z) / all); arc(e.core, (d.t + d.z * .22) / all, (d.t + d.z * .62) / all); arc(e.hot, (d.t + d.z) / all, 1); e.ring.style.opacity = 1; sfx.drop();
  }
  function empty(i) { G.pots[i] = null; const e = G.els[i]; e.food.innerHTML = ''; e.soup.setAttribute('fill', '#4a4955'); e.ring.style.opacity = 0; e.b.querySelectorAll('.kid').forEach(x => x.remove()); }
  function lose(n, why) { G.face = Math.max(0, G.face - n); hud(); $('faceN').classList.remove('shake'); void $('faceN').offsetWidth; $('faceN').classList.add('shake'); if (why) say(why, 2); if (navigator.vibrate) try { navigator.vibrate(60); } catch (e) {} }

  function tap(i) { // 点锅：轰小孩、打火、动手、出锅、倒掉
    const p = G.pots[i], e = G.els[i]; if (G.talk && G.talk.at === i) { sfx.no(); say(`${KIN[G.talk.who].n}挡在前面，先回话`); return; } if (!p) { const o = G.orders[0]; if (o) say('先点上面的菜单'); return; }
    if (p.kid > 0) { p.kid = 0; e.b.querySelectorAll('.kid').forEach(x => x.remove()); sfx.shoo(); pop(i, '去去去！', ''); return; }
    if (p.burnt) { hiss(.4, .1); const o = p.o; empty(i); o.wait = o.max * .7; $('orders').append(o.el); G.orders.push(o); return; }
    if (p.out) { p.out = false; sfx.act(); pop(i, '点着了', ''); return; }
    if (p.act > 0) { p.act = 0; p.k++; sfx.act(); e.b.classList.remove('flip'); void e.b.offsetWidth; e.b.classList.add('flip'); setTimeout(() => e.b.classList.remove('flip'), 420); return; }
    const d = p.d; if (p.t < d.t) { sfx.no(); e.b.classList.remove('shake'); void e.b.offsetWidth; e.b.classList.add('shake'); say('还没熟'); return; }
    const k = (p.t - d.t) / d.z, core = k >= .22 && k <= .62; let q = core ? 3 : k <= 1 ? 2 : 1; q = Math.max(1, q - p.bad); // 3 正好，2 不错，1 凑合
    G.served++; G.score += q; if (q === 3) G.perfect++; pop(i, q === 3 ? '火候正好！' : q === 2 ? '不错' : '凑合吃', q === 3 ? 'best' : q === 2 ? '' : 'bad'); sfx[['', 'poor', 'good', 'best'][q]](); dish(p.o.dish); empty(i); hud();
  }
  function dish(id) { // 端上桌：外圈 7 盘，里圈 1 盘，满了换掉最早的
    const r = $('desk').firstElementChild, k = G.plates.length % 8, a = k * Math.PI * 2 / 7 - Math.PI / 2, s = document.createElement('span'); s.style.left = (k === 7 ? 50 : 50 + 36 * Math.cos(a)) + '%'; s.style.top = (k === 7 ? 50 : 50 + 30 * Math.sin(a)) + '%'; s.style.zIndex = Math.round(50 + 30 * Math.sin(a)); s.innerHTML = plate(id); r.append(s); G.plates.push(s); if (G.plates.length > 8) G.plates[G.plates.length - 9].remove();
  }

  // ---------- 亲戚 ----------
  function visit() {
    const L = G.L, busy = G.pots.map((p, i) => p && !p.burnt ? i : -1).filter(i => i >= 0), at = busy.length ? any(busy) : Math.floor(Math.random() * L.pots); let pool = L.kin.flatMap(w => KIN[w].q.map((q, i) => [w, i])).filter(([w, i]) => !G.asked.has(w + i)); if (!pool.length) { G.asked.clear(); pool = L.kin.map(w => [w, 0]); }
    const [who, i] = any(pool); G.asked.add(who + i); G.talk = { who, at, q: KIN[who].q[i], left: 14, wait: 0 }; const e = document.createElement('span'); e.className = 'stand'; e.innerHTML = Faces.svg(KIN[who].f, 'ok'); G.els[at].b.append(e); sfx.knock(); ask(G.talk.q);
  }
  function ask(q, line) {
    const T = G.talk, k = KIN[T.who]; T.q = q; T.opts = shuffle(q.a.slice()); T.wait = 0;
    $('talk').innerHTML = `${Faces.svg(k.f, line ? 'sly' : 'ok')}<div class="q"><b>${k.n}</b>${line || q.say}</div><div class="as">${T.opts.map((a, i) => `<button data-ans="${i}"><i>${i + 1}</i>${a[0]}</button>`).join('')}</div>`; $('talk').classList.remove('hidden');
  }
  function answer(i) {
    const T = G && G.talk; if (!T || T.wait || state !== 'play' || !T.opts[i]) return; const [, r, back] = T.opts[i], k = KIN[T.who];
    if (r === 'more') { sfx.knock(); T.left = Math.max(T.left, 10); return ask(T.q.next); } if (r === 'more2') { sfx.knock(); return ask(T.q, back); }
    if (r === 'ok') sfx.sweet(); else { sfx.hurt(); lose(1, '伤了和气'); }
    T.wait = 1.1; $('talk').innerHTML = `${Faces.svg(k.f, r === 'ok' ? 'happy' : 'angry')}<div class="q"><b>${k.n}</b>${back}</div>`; G.els[T.at].b.querySelectorAll('.stand').forEach(x => x.remove()); T.at = -1;
  }
  function leave() { $('talk').classList.add('hidden'); $('stoves').querySelectorAll('.stand').forEach(x => x.remove()); G.talk = null; G.kin = G.L.kinGap * (.75 + Math.random() * .5); }

  // ---------- 每一帧 ----------
  const MOUTH = Faces.svg(KIN.bro.f, 'sly', 'kid');
  function update(dt) {
    const L = G.L; G.t += dt; if (noteT > 0 && (noteT -= dt) <= 0) $('note').classList.remove('on');
    const speed = L.endless ? 1 + Math.min(1.1, G.served / 60) : 1;
    G.next -= dt * speed; if (G.made < L.count && G.orders.length < 4 && (G.next <= 0 || !G.orders.length && G.pots.every(p => !p))) { newOrder(); G.next = L.gap * (.8 + Math.random() * .4); }
    for (const o of G.orders.slice()) {
      o.wait -= dt * (L.endless ? Math.min(1.5, speed) : 1); const k = clamp(o.wait / o.max, 0, 1); o.el.querySelector('i').style.width = k * 100 + '%'; o.el.classList.toggle('hurry', k < .28);
      if (o.wait <= 0) { drop(o); G.lost++; if (!L.endless) { G.served++; } lose(1, `${DISHES[o.dish].n}没等到，客人不高兴了`); sfx.hurt(); hud(); }
    }
    let on = 0;
    G.pots.forEach((p, i) => {
      const e = G.els[i], block = G.talk && G.talk.at === i; let cls = 'empty', cue = '';
      if (p) {
        const d = p.d, all = d.t + d.z + BURN; if (!p.out && !p.burnt) { p.t += dt; on++; }
        if (p.act > 0) { if (!p.out && !block) p.act -= dt; if (p.act <= 0) { p.act = 0; p.k++; p.bad++; pop(i, '晚了一步', 'bad'); } } else if (!p.burnt && p.k < d.acts.length && p.t >= d.acts[p.k][0] * d.t) { p.act = ACT; sfx.cue(); }
        if (p.kid > 0) { p.kid -= dt; if (p.kid <= 0) { p.kid = 0; p.bad++; e.b.querySelectorAll('.kid').forEach(x => x.remove()); pop(i, '被偷吃了一口', 'bad'); } }
        if (!p.rang && p.t >= d.t) { p.rang = true; sfx.ready(); } if (!p.burnt && p.t >= all) { p.burnt = true; sfx.burn(); lose(1, `${d.n}糊了`); }
        const f = p.burnt ? 'brightness(.22) saturate(.3)' : p.t > d.t + d.z ? `brightness(${1 - .5 * (p.t - d.t - d.z) / BURN})` : p.t < d.t ? `saturate(${.45 + .55 * p.t / d.t}) brightness(${1.25 - .25 * p.t / d.t})` : ''; if (e.f !== f) { e.food.style.filter = f; e.f = f; }
        const at = Math.min(1, p.t / all); arc(e.pin, clamp(at - .012, 0, 1), clamp(at + .012, .024, 1)); cls = p.burnt ? 'burnt' : p.out ? 'out' : p.act > 0 ? 'go act' : p.t > d.t ? p.t > d.t + d.z ? 'go burnt' : 'go ready' : 'go';
        cue = p.kid > 0 ? '轰走他！' : p.burnt ? '倒掉重做' : p.out ? '火灭了，点火' : p.act > 0 ? d.acts[p.k][1] + '！' : p.t > d.t + d.z ? '快出锅！' : p.t > d.t ? '出锅！' : '';
      }
      if (block) cue = ''; const key = cls + '|' + cue; if (key !== e.key) { e.key = key; const keepFlip = e.b.classList.contains('flip') ? ' flip' : ''; e.b.className = 'stove ' + cls + keepFlip; e.cue.textContent = cue; e.b.setAttribute('aria-label', `第 ${i + 1} 口锅${p ? '，' + p.d.n : '，空着'}${cue ? '，' + cue : ''}`); }
    });
    sizzle(on);
    const busy = G.pots.map((p, i) => p && !p.burnt && !p.out && !p.kid && !(G.talk && G.talk.at === i) ? i : -1).filter(i => i >= 0);
    if ((G.kid -= dt) <= 0) { const i = busy.length ? any(busy) : -1; if (i >= 0) { G.pots[i].kid = 3.4; G.els[i].b.insertAdjacentHTML('beforeend', MOUTH); G.kid = L.kid * (.7 + Math.random() * .6); sfx.kid(); } else G.kid = 1; }
    if ((G.out -= dt) <= 0) { const i = busy.length ? any(busy) : -1; if (i >= 0 && !G.pots[i].kid) { G.pots[i].out = true; G.out = L.out * (.7 + Math.random() * .6); sfx.out(); } else G.out = 1; }
    if (G.talk) { const T = G.talk; if (T.wait) { if ((T.wait -= dt) <= 0) leave(); } else if ((T.left -= dt) <= 0) { say(`${KIN[T.who].n}等不到你回话，走了`); leave(); } } else if ((G.kin -= dt) <= 0 && (L.endless || G.made < L.count || busy.length)) visit();
    if (G.face <= 0) return over(false);
    if (!L.endless && G.served >= L.count && G.pots.every(p => !p)) { G.endT += dt; if (G.endT > .9) over(true); }
  }

  // ---------- 结算 ----------
  function over(win) {
    state = 'done'; sizzle(0); const L = G.L, i = LEVELS.indexOf(L), s = save(); $('talk').classList.add('hidden');
    if (L.endless) {
      const rec = G.served > s.best; s.best = Math.max(s.best, G.served); store.set(KEY, s); (rec ? sfx.win : sfx.lose)(); const coins = Coins.finish('dinner', { endless: 1, served: G.served, perfect: G.perfect });
      return show(`<h2>${rec ? '新纪录！' : '收摊了'}</h2><div class="cook">${Faces.svg(KIN.mom.f, rec ? 'happy' : 'ok')}<p>${G.served >= 60 ? '这手艺，能包下整条街的酒席了。' : G.served >= 25 ? '累坏了吧？坐下，给你留了一碗热的。' : '头一回办流水席都这样，下回就顺了。'}</p></div><ul class="tally"><li><span>上了</span><span>${G.served} 道</span></li><li><span>火候正好</span><span>${G.perfect} 道</span></li><li><span>最多一次</span><span>${s.best} 道</span></li></ul>${coins}<div class="btns"><button class="btn" data-act="again" data-primary>再开一席</button><button class="btn alt" data-act="levels">选一桌</button>${HOME}</div>`);
    }
    if (!win) { sfx.lose(); return show(`<h2>面子都丢光了</h2><div class="cook">${Faces.svg(KIN.aunt.f, 'sad')}<p>${any(['要不……咱们点外卖吧？', '没事没事，大家先吃点瓜子垫垫。', '我就说让你妈来嘛。'])}</p></div><p>上了 ${G.served - G.lost} 道菜。慢的菜先下锅，同时别开太多。</p><div class="btns"><button class="btn" data-act="again" data-primary>重新来</button><button class="btn alt" data-act="levels">选一桌</button>${HOME}</div>`); }
    const k = G.score / (L.count * 3), n = k >= .84 && G.face >= 4 ? 3 : k >= .62 ? 2 : 1, was = s.st[i] || 0; s.st[i] = Math.max(was, n); store.set(KEY, s); sfx.win();
    const coins = Coins.finish('dinner', { gain: Math.max(0, n - was), served: G.served - G.lost, perfect: G.perfect }), end = i === LEVELS.length - 1;
    show(`<h2>${end ? '年过完了，团团圆圆！' : '这桌菜齐了！'}</h2><div class="stars">${[1, 2, 3].map(x => x <= n ? STAR : STAR.replace('<svg', '<svg class="no"')).join('')}</div><div class="cook">${Faces.svg(KIN[L.kin[0] || 'mom'].f, 'happy')}<p>${n === 3 ? any(['全光盘！连汤都拌饭了。', '这鱼，比饭店的还好！', '明年还来你家吃。']) : n === 2 ? any(['好吃！就是有一盘老了点。', '不错不错，明年继续努力。']) : any(['能吃饱，挺好。', '……我们家口味清淡，正好。'])}</p></div>
      <ul class="tally"><li><span>火候正好</span><span>${G.perfect} / ${L.count} 道</span></li><li><span>没等到的</span><span>${G.lost} 道</span></li><li><span>剩下的面子</span><span>${G.face} / ${FACE}</span></li></ul>${n < 3 ? '<p class="hint">指针走到金色那一段出锅，就是火候正好</p>' : ''}${coins}<div class="btns">${end ? '<button class="btn" data-act="endless" data-primary>去开流水席</button>' : '<button class="btn" data-act="next" data-primary>下一桌</button>'}<button class="btn alt" data-act="again">再做一次</button><button class="btn alt" data-act="levels">选一桌</button>${HOME}</div>`);
  }

  // ---------- 面板 ----------
  const show = Kit.shower(panel);
  const away = () => { G = null; $('kitchen').classList.add('hidden'); sizzle(0); };
  function menu() {
    away(); state = 'menu'; const s = save(), n = s.st.length, sum = s.st.reduce((a, b) => a + (b || 0), 0);
    show(`<div class="feast">${['fish', 'dump', 'pork', 'roll'].map(plate).join('')}</div><h1>年夜饭保卫战</h1><p>锅要盯，火要看，亲戚还要哄。一个人掌勺，把这个年吃圆满了。</p>
      <div class="btns"><button class="btn" data-act="go" data-primary>${n >= LEVELS.length ? '选一桌' : n ? `继续第 ${n + 1} 桌` : '下厨'}</button>${n && n < LEVELS.length ? '<button class="btn alt" data-act="levels">选一桌</button>' : ''}${HOME}</div>
      <ul class="rules"><li>🍳 点菜单下锅，走到绿色再点锅，就出锅</li><li>🥢 锅上喊你翻面、点凉水，就点它</li><li>🧧 亲戚挡住灶台，挑一句好听的把人哄走</li><li>🏮 菜糊了、客人等急了都丢面子，一共 5 次</li></ul>${toggleHtml()}
      <p class="hint">电脑：Q W E R 点菜单，A S D F 点锅，1 2 3 回话；P 暂停，M 开关音乐${n ? `<br>做好了 ${n} / ${LEVELS.length} 桌 · ⭐ ${sum} / ${LEVELS.length * 3}` : ''}${s.best ? ` · 流水席最多 ${s.best} 道` : ''}</p>`);
  }
  function levels() {
    away(); state = 'menu'; const s = save(), r = Math.min(s.st.length, LEVELS.length - 1), open = s.st.length >= 3;
    show(`<h2>哪一桌</h2><div class="lvs">${LEVELS.map((L, i) => `<button class="lv" data-act="lv" data-i="${i}" ${i > r ? 'disabled' : ''} aria-label="第 ${i + 1} 桌，${L.n}，${s.st[i] || 0} 颗星"><b>${i > r ? '🔒' : i + 1}</b><span>${L.n}</span><small>${s.st[i] ? '⭐'.repeat(s.st[i]) : L.day}</small></button>`).join('')}<button class="lv wide" data-act="endless" ${open ? '' : 'disabled'}><b>∞</b><span>流水席</span><small>${open ? s.best ? `最多上过 ${s.best} 道` : '菜单没有头，看你能撑多久' : '做好 3 桌以后开'}</small></button></div><div class="btns"><button class="btn alt" data-act="menu">返回</button>${HOME}</div>`);
  }
  panel.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act;
    if (a === 'go') { const n = save().st.length; n >= LEVELS.length ? levels() : start(LEVELS[n]); } else if (a === 'levels') levels(); else if (a === 'lv') start(LEVELS[+b.dataset.i]); else if (a === 'endless') start(ENDLESS); else if (a === 'next') start(LEVELS[LEVELS.indexOf(G.L) + 1]); else if (a === 'again') start(G.L); else if (a === 'menu') menu(); else if (a === 'resume') play(); else snd.click(a);
  });
  // 一按下就算，不等抬手，节奏才跟得上
  $('kitchen').addEventListener('pointerdown', e => {
    if (state !== 'play' || e.button > 0) return; const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.o) { e.preventDefault(); const o = G.orders.find(x => x.id === +b.dataset.o); if (o) cook(o); } else if (b.dataset.pot) { e.preventDefault(); tap(+b.dataset.pot); } else if (b.dataset.ans) { e.preventDefault(); answer(+b.dataset.ans); }
  });
  addEventListener('keydown', e => {
    const k = e.key.toLowerCase(); if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (k === 'm') return snd.toggleMusic(); if (k === 'p' || k === 'escape') return state === 'play' ? pause() : state === 'pause' && play(); if (state !== 'play') return;
    const o = 'qwer'.indexOf(k), s = 'asdf'.indexOf(k), a = '123'.indexOf(k); if (o >= 0 && G.orders[o]) cook(G.orders[o]); else if (s >= 0 && s < G.pots.length) tap(s); else if (a >= 0) answer(a);
  });
  const btn = (id, f) => { $(id).onclick = e => { e.currentTarget.blur(); f(); }; };
  btn('pauseBtn', pause); btn('musBtn', () => snd.toggleMusic()); btn('mute', () => snd.toggleSfx());
  document.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  let was = performance.now(); function loop(now) { const dt = clamp((now - was) / 1000, 0, .1); was = now; if (G && state === 'play') update(dt); requestAnimationFrame(loop); }
  menu(); snd.open(11); requestAnimationFrame(loop);
}
