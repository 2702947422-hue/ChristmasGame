// 夜班监控室：来回看几路监控，哪里和原来不一样，就点它报上去。没人看着的那几路，才会变。
// 画面和怪事在 watch-data.js，这里管怪事什么时候来、上报、警报和面板。
{
  'use strict';
  const { $, clamp, store, HOME } = Kit, { CAMS, ODD, NIGHTS, scene } = WatchData, KEY = 'xmas-watch', LONG = 200, QUIET = 22, FULL = 4, HOLD = 12, WRONG = 5; // 一夜多少秒、开头安静多久、同时几处就拉警报、警报撑多久、误报几次被辞
  const panel = $('panel'), snd = Kit.sound(panel), show = Kit.shower(panel), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, any = a => a[Math.random() * a.length | 0];
  const save = () => { const s = store.get(KEY, {}); return { n: s.n || 0, seen: s.seen || [], best: s.best || 0 }; }; // n：熬过了几晚；seen：见过的怪事；best：通宵班最多报对几处
  let G = null, state = 'menu';

  // ---------- 声音 ----------
  let buf = null; function hiss(dur, vol, f = 2400) { if (!snd.on || !snd.audio()) return; try { const ac = snd.ac; if (!buf) { buf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } const s = ac.createBufferSource(), b = ac.createBiquadFilter(), v = ac.createGain(), t = ac.currentTime; s.buffer = buf; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = .6; v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(b).connect(v).connect(snd.out); s.start(t, Math.random() * .5); s.stop(t + dur); } catch (e) {} }

  // ---------- 画面 ----------
  const nx = $('noise').getContext('2d'), nd = nx.createImageData(160, 120); let nt = 0;
  function snow() { const d = nd.data; for (let i = 0; i < d.length; i += 4) { const v = Math.random() * 255 | 0; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; } nx.putImageData(nd, 0, 0); }
  const on = c => Object.fromEntries(G.odd.filter(o => o.cam === c).map(o => [o.id, 1]));
  const paint = () => { $('pic').innerHTML = scene(G.cam, G.photo > 0 ? {} : on(G.cam)); $('cn').textContent = G.photo > 0 ? `${CAMS[G.cam].n} 原来的照片` : `${G.cam + 1} 路 ${CAMS[G.cam].n}`; };
  function cut(ms = 170) { snow(); $('screen').classList.add('cut'); clearTimeout(cut.t); cut.t = setTimeout(() => $('screen').classList.remove('cut'), ms); }
  function turn(c) { if (!G || state !== 'play' || c === G.cam || c >= G.N.cams) return; G.cam = c; G.photo = 0; cut(); hiss(.16, .2); snd.seq([180], .03, 'square', .06); paint(); cams(); ring(); }
  const cams = () => { [...$('cams').children].forEach((b, i) => { b.classList.toggle('on', i === G.cam); b.setAttribute('aria-pressed', i === G.cam); }); };
  const time = t => { const m = Math.min(359, Math.floor(t / LONG * 36) * 10); return `${m / 60 | 0}:${String(m % 60).padStart(2, '0')}`; };
  function hud() {
    $('where').textContent = G.end ? `通宵班 · 报对 ${G.found}` : `第 ${G.i + 1} 晚`; $('photo').textContent = G.photo > 0 ? '看照片中……' : `翻原来的照片（${G.photos}）`; $('photo').disabled = !G.photos || G.photo > 0; $('miss').innerHTML = '误报' + Array.from({ length: WRONG }, (_, i) => `<i class="${i < G.wrong ? 'x' : ''}"></i>`).join('');
  }
  function log(t, bad) { const p = document.createElement('p'); if (bad) p.className = 'bad'; p.innerHTML = `<b>${G.end ? '夜里' : time(G.t)}</b>${t}`; $('log').prepend(p); while ($('log').children.length > 12) $('log').lastChild.remove(); }
  function res(t, k = '', ms = 1700) { const e = $('res'); e.textContent = t; e.className = 'on ' + k; clearTimeout(res.t); res.t = setTimeout(() => e.classList.remove('on'), ms); }

  // ---------- 怪事 ----------
  function spawn() {
    const busy = c => G.odd.filter(o => o.cam === c).length, ok = o => o.cam < G.N.cams && o.cam !== G.cam && !(G.scan && G.scan.cam === o.cam) && o.lv <= G.lv && busy(o.cam) < 2 && !G.odd.some(p => p.id === o.id || p.cam === o.cam && p.z === o.z);
    let pool = ODD.filter(o => ok(o) && !G.used.has(o.id)); if (!pool.length) { G.used.clear(); pool = ODD.filter(ok); } if (!pool.length) return; const seen = save().seen, fresh = pool.filter(o => !seen.includes(o.id)); if (fresh.length && Math.random() < .5) pool = fresh; // 没见过的多来一点
    const o = any(pool); G.used.add(o.id); G.odd.push(o); if (Math.random() < .4) snd.slide(70, 45, .5, 'sine', .16);
  }
  function tap(e) {
    if (state !== 'play' || G.scan || G.photo > 0) return; const r = $('screen').getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 320, y = (e.clientY - r.top) / r.height * 240;
    G.scan = { x, y, cam: G.cam, t: 1.1 }; ring(); snd.seq([660, 0, 660], .12, 'sine', .07);
  }
  function ring() { const s = G.scan, e = $('ring'); e.classList.toggle('hidden', !s || s.cam !== G.cam); if (s) { e.style.left = s.x / 3.2 + '%'; e.style.top = s.y / 2.4 + '%'; } }
  function check() {
    const s = G.scan; G.scan = null; ring(); const hit = G.odd.filter(o => o.cam === s.cam && o.at.some(([x, y, w, h]) => Math.abs(s.x - x) <= w + 4 && Math.abs(s.y - y) <= h + 4)).sort((a, b) => a.at[0][2] * a.at[0][3] - b.at[0][2] * b.at[0][3])[0];
    if (hit) {
      G.odd.splice(G.odd.indexOf(hit), 1); G.found++; const v = save(), first = !v.seen.includes(hit.id); if (first) { v.seen.push(hit.id); store.set(KEY, v); } G.got.push(hit.n); log(hit.n); res((first ? '新的怪事：' : '已经处理：') + hit.n, '', 2200); snd.seq([523, 784, 1047], .08, 'triangle', .11); if (G.cam === s.cam) { cut(420); hiss(.4, .25); paint(); }
    } else { G.wrong++; log(`${CAMS[s.cam].n}，看错了`, true); res('这里没什么不对', 'bad'); snd.seq([220, 165], .13, 'square', .07); if (G.wrong >= WRONG) return over('fired'); if (G.wrong === WRONG - 1) log('经理：再看错一次，就别来了', true); }
    hud();
  }
  function update(dt) {
    G.t += dt; if ((nt -= dt) <= 0 && !calm) { nt = .08; snow(); } const c = G.end ? `已经 ${Math.floor(G.t)} 秒` : time(G.t); if (G.shown !== c) $('ct').textContent = G.shown = c;
    if (G.photo > 0 && (G.photo -= dt) <= 0) { G.photo = 0; cut(); hiss(.16, .2); paint(); hud(); } if (G.scan && (G.scan.t -= dt) <= 0) { check(); if (state !== 'play') return; }
    if (G.end) { G.lv = G.t > 60 ? 3 : 2; } if ((G.next -= dt) <= 0) { spawn(); const gap = G.end ? Math.max(5, 11 - G.t / 40) : G.N.gap; G.next = gap * (.75 + Math.random() * .5); }
    if (G.told < 1 && G.t > 1) { G.told = 1; log(G.i || G.end ? '先看一遍，记住原来的样子' : '先把每一路看一遍，记住原来的样子'); } if (G.told < 2 && G.t > QUIET) { G.told = 2; log('好了，从现在起，留心'); }
    const n = G.odd.length, full = n >= FULL; if (n === FULL - 1 && !G.hint) { G.hint = true; log(any(['灯闪了一下', '好像有好几处不对劲了', '走廊里有脚步声']), true); } else if (n < FULL - 1) G.hint = false;
    if (full) { if (!G.alarm) { G.alarm = HOLD; log('不对劲的地方太多了！快找！', true); $('booth').classList.add('alarm'); G.beat = 0; } G.alarm -= dt; if ((G.beat -= dt) <= 0) { G.beat = 1; snd.slide(80, 40, .18, 'sine', .3); snd.slide(75, 38, .2, 'sine', .25, .22); if (G.alarm < 8) res(`${Math.ceil(G.alarm)}`, 'bad', 700); } if (G.alarm <= 0) return over('lost'); } else if (G.alarm) { G.alarm = 0; $('booth').classList.remove('alarm'); log('安静下来了'); }
    if (!G.end && G.t >= LONG) over('dawn');
  }

  // ---------- 开始和结束 ----------
  function start(i) { // i 是第几晚；5 是通宵班
    const end = i >= NIGHTS.length, N = end ? { cams: 8, lv: 2, gap: 11 } : NIGHTS[i]; G = { i, end, N, lv: N.lv, t: 0, cam: 0, odd: [], used: new Set(), got: [], found: 0, wrong: 0, photos: 3, photo: 0, next: QUIET, told: 0, alarm: 0 };
    $('cams').innerHTML = CAMS.map((c, k) => `<button class="cam" data-cam="${k}" ${k < N.cams ? '' : 'disabled'}><small>${k + 1}</small><span>${k < N.cams ? c.n : '没接'}</span></button>`).join(''); $('log').innerHTML = ''; $('res').className = ''; $('booth').classList.remove('hidden', 'alarm'); snow(); paint(); cams(); ring(); hud(); $('ct').textContent = G.shown = end ? '已经 0 秒' : '0:00'; state = 'note';
    show(end ? `<h2>通宵班</h2><div class="slip"><p>天不会亮。</p><p>八路全开，越到后面来得越快。</p><p>看你能报对多少。</p><small>没有署名</small></div><div class="btns"><button class="btn" data-act="resume" data-primary>坐下</button></div>` : `<h2>第 ${i + 1} 晚</h2><div class="slip">${N.note.map(t => `<p>${t}</p>`).join('')}<small>经理</small></div>${i ? '' : `<p>同时有 ${FULL} 处不对劲没报，就危险了。拿不准，可以翻原来的照片。</p>`}<div class="btns"><button class="btn" data-act="resume" data-primary>${i ? '上班' : '知道了'}</button></div>`);
  }
  function play() { panel.classList.add('hidden'); state = 'play'; }
  function pause() { if (state !== 'play') return; state = 'pause'; show(`<h2>去倒了杯水</h2><p>趁你不在，它们也没有动。</p><div class="btns"><button class="btn" data-act="resume" data-primary>回来接着看</button><button class="btn alt" data-act="again">重新上班</button><button class="btn alt" data-act="menu">不干了</button>${HOME}</div>${snd.toggleHtml()}`); }
  function over(why) {
    state = 'over'; const win = why === 'dawn', s = save(), end = G.end, rec = end && G.found > s.best; if (win) s.n = Math.max(s.n, G.i + 1); if (end) s.best = Math.max(s.best, G.found); store.set(KEY, s); $('booth').classList.remove('alarm'); const coins = Coins.finish('watch', { win: win ? 1 : 0, night: Math.min(G.i, 4), found: G.found }), last = G.i === NIGHTS.length - 1;
    win ? snd.seq([392, 523, 659, 784, 1047], .13, 'triangle', .13) : why === 'lost' ? (hiss(.9, .6, 900), snd.slide(110, 40, 1, 'sawtooth', .1)) : snd.seq([330, 294, 262, 220], .16, 'triangle', .11); cut(500);
    const left = G.odd.map(o => `${CAMS[o.cam].n}：${o.n}`), h = win ? '天亮了' : why === 'fired' ? '经理让你回家休息' : '有人敲了三下门', t = win ? NIGHTS[G.i].end : why === 'fired' ? '一晚上报错五次，经理说你可能是太累了。' : any(['你问是谁。门外的人用你的声音说：「是我。」', '你看了一眼八号监控，门外没有人。', '你起身去开门。椅子还在转。']);
    setTimeout(() => show(`<h2>${h}</h2><p>${t}</p><div class="slip"><p>${end ? rec ? `报对 ${G.found} 处，是最多的一次` : `报对 ${G.found} 处，最多一次 ${s.best} 处` : `报对 ${G.found} 处，误报 ${G.wrong} 次`}</p>${left.length ? `<ul class="no">没看见的：${left.map(x => `<li>${x}</li>`).join('')}</ul>` : win ? '<ul class="no"><li>一处都没漏</li></ul>' : ''}</div>${coins}<div class="btns">${win && !last ? '<button class="btn" data-act="next" data-primary>下一晚</button>' : win ? '<button class="btn" data-act="endless" data-primary>再来个通宵班</button>' : '<button class="btn" data-act="again" data-primary>再上一次</button>'}<button class="btn alt" data-act="book">登记簿</button><button class="btn alt" data-act="menu">返回</button>${HOME}</div>`), 700);
  }

  // ---------- 面板 ----------
  function away() { G = null; state = 'menu'; $('booth').classList.add('hidden'); }
  function menu() {
    away(); const s = save(), n = s.n, all = n >= NIGHTS.length;
    show(`<div class="set">${scene(7, s.seen.length ? { twin: 1 } : {})}</div><h1>夜班监控室</h1><p>商场关门以后，你一个人看监控。东西会自己动，趁你没在看的时候。</p><div class="btns"><button class="btn" data-act="go" data-primary>${all ? '通宵班' : n ? `第 ${n + 1} 晚` : '去上班'}</button><button class="btn alt" data-act="book">登记簿</button>${HOME}</div>
      <div class="lvs">${NIGHTS.map((_, i) => `<button class="lv${i < n ? ' on' : ''}" data-act="lv" data-i="${i}" ${i > n ? 'disabled' : ''}><b>${i > n ? '🔒' : `第 ${i + 1} 晚`}</b><small>${i < n ? '熬过了' : `${NIGHTS[i].cams} 路`}</small></button>`).join('')}<button class="lv" data-act="endless" ${n >= 2 ? '' : 'disabled'}><b>通宵班</b><small>${n >= 2 ? s.best ? `最多 ${s.best} 处` : '天不会亮' : '熬过 2 晚'}</small></button></div>
      <ul class="rules"><li>📺 换着看每一路，记住原来的样子</li><li>👉 哪里变了，就点哪里</li><li>🚨 ${FULL} 处没报会拉警报，误报 ${WRONG} 次被辞退</li></ul>${snd.toggleHtml()}<p class="hint">电脑：数字键换台，空格看下一路，鼠标点不对劲的地方，F 翻照片；P 暂停，M 开关音乐<br>不吓人，没有突然跳出来的东西</p>`);
  }
  function book(c = 0) {
    away(); const s = save(), of = k => ODD.filter(o => o.cam === k), got = k => of(k).filter(o => s.seen.includes(o.id)).length;
    show(`<h2>登记簿</h2><p>见过 ${s.seen.length} / ${ODD.length} 种怪事</p><div class="lvs">${CAMS.map((m, k) => `<button class="lv${k === c ? ' on' : ''}" data-act="page" data-i="${k}"><b>${m.n}</b><small>${got(k)} / ${of(k).length}</small></button>`).join('')}</div><div class="odds">${of(c).map(o => s.seen.includes(o.id) ? `<div>${scene(c, { [o.id]: 1 })}${o.n}</div>` : `<div><i>？</i>${['好找', '要留心', '要记得牢'][o.lv - 1]}</div>`).join('')}</div><div class="btns"><button class="btn alt" data-act="menu" data-primary>返回</button>${HOME}</div>`);
  }
  panel.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act; if (a === 'go') start(Math.min(save().n, 5)); else if (a === 'lv') start(+b.dataset.i); else if (a === 'endless') start(5); else if (a === 'again') start(G.i); else if (a === 'next') start(G.i + 1); else if (a === 'menu') menu(); else if (a === 'book') book(); else if (a === 'page') { const y = panel.scrollTop; book(+b.dataset.i); panel.scrollTop = y; } else if (a === 'resume') play(); else snd.click(a); });
  $('screen').addEventListener('pointerdown', e => { if (e.button > 0) return; e.preventDefault(); tap(e); }); $('cams').addEventListener('pointerdown', e => { const b = e.target.closest('.cam'); if (b && !b.disabled) turn(+b.dataset.cam); }); $('cams').addEventListener('click', e => { const b = e.target.closest('.cam'); if (b && !b.disabled) turn(+b.dataset.cam); });
  function photo() { if (state !== 'play' || !G.photos || G.photo > 0) return; G.photos--; G.photo = 3; G.scan = null; ring(); cut(90); snd.seq([1200, 0, 700], .04, 'square', .05); paint(); hud(); }
  addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return; if (k === 'm') return snd.toggleMusic(); if (k === 'p' || k === 'escape') return state === 'play' ? pause() : (state === 'pause' || state === 'note') && play(); if (state !== 'play') return; if (k >= '1' && k <= '8') turn(+k - 1); else if (k === ' ' || k === 'arrowright') { e.preventDefault(); turn((G.cam + 1) % G.N.cams); } else if (k === 'arrowleft') turn((G.cam + G.N.cams - 1) % G.N.cams); else if (k === 'f') photo(); });
  const btn = (id, f) => { $(id).onclick = e => { e.currentTarget.blur(); f(); }; }; btn('pauseBtn', pause); btn('musBtn', () => snd.toggleMusic()); btn('mute', () => snd.toggleSfx()); btn('photo', photo);
  document.addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  let was = performance.now(); function loop(now) { const dt = clamp((now - was) / 1000, 0, .1); was = now; if (G && state === 'play') update(dt); requestAnimationFrame(loop); }
  menu(); snd.open(14); requestAnimationFrame(loop);
}
