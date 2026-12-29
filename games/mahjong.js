// 街坊麻将：牌桌、茶馆、结算和操作。规则在 mahjong-core.js。
{
  const { $, store, esc, HOME } = Kit, M = MJ, panel = $('panel');
  const KEY = 'xmas-mahjong', KEEP = { best: 0, ring: 0, wins: 0, run: null };
  const save = () => ({ ...KEEP, ...(store.get(KEY, null) || {}) }), put = o => store.set(KEY, { ...save(), ...o });
  let R = null, on = [], busy = false, skip = false, state = 'menu', fresh = new Set(); // state：menu / play / shop / panel

  // ---------- 声音 ----------
  const snd = Kit.sound(panel), { seq, slide, toggleHtml } = snd, SCALE = [262, 294, 330, 392, 440, 523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
  const clack = (v = .12, f = 1500) => { slide(f, f * .55, .05, 'triangle', v); slide(f * .5, f * .3, .04, 'square', v * .25); }; // 牌碰牌
  const sfx = {
    pick: () => clack(.09, 1700), drop: () => clack(.07, 1100), deal: n => { for (let i = 0; i < n; i++) slide(1300 + Math.random() * 500, 700, .045, 'triangle', .07, i * .045); },
    step: (i, x) => slide(SCALE[Math.min(i, SCALE.length - 1)], 0, x ? .22 : .11, x ? 'square' : 'triangle', x ? .06 : .12),
    slam: big => { slide(170, 60, .22, 'triangle', .28); seq(big ? [523, 659, 784, 1047] : [523, 784], .08, 'triangle', .13); },
    coin: () => seq([1319, 1760], .07, 'sine', .1), no: () => seq([220, 185], .09, 'square', .05), win: () => seq([392, 523, 659, 784, 659, 784, 1047], .1), lose: () => seq([330, 294, 262, 196], .18, 'triangle', .13),
  };

  // ---------- 画牌 ----------
  const DOT = { 1: [[30, 40, 17]], 2: [[30, 22, 10], [30, 58, 10]], 3: [[16, 18, 8.500], [30, 40, 8.500], [44, 62, 8.500]], 4: [[18, 22, 9], [42, 22, 9], [18, 58, 9], [42, 58, 9]], 5: [[16, 19, 8], [44, 19, 8], [30, 40, 8], [16, 61, 8], [44, 61, 8]], 6: [[19, 17, 8], [41, 17, 8], [19, 41, 8], [41, 41, 8], [19, 62, 8], [41, 62, 8]], 7: [[13, 13, 6.500], [30, 20, 6.500], [47, 27, 6.500], [19, 46, 7], [41, 46, 7], [19, 65, 7], [41, 65, 7]], 8: [14, 31, 48, 65].flatMap(y => [[19, y, 7], [41, y, 7]]), 9: [17, 40, 63].flatMap(y => [[13, y, 7.500], [30, y, 7.500], [47, y, 7.500]]) };
  const INKS = ['#1f6fb5', '#c9302a', '#1e8a55'];
  const DOTC = { 2: [2, 0], 3: [0, 1, 2], 4: [0, 2, 2, 0], 5: [0, 2, 1, 2, 0], 6: [2, 2, 1, 1, 1, 1], 7: [2, 2, 2, 1, 1, 1, 1], 8: [0, 0, 0, 0, 0, 0, 0, 0], 9: [0, 0, 0, 1, 1, 1, 2, 2, 2] };
  const BAR = { 2: [[30, 23], [30, 57]], 3: [[30, 23], [18, 57], [42, 57]], 4: [[18, 23], [42, 23], [18, 57], [42, 57]], 5: [[14, 23], [46, 23], [30, 40], [14, 57], [46, 57]], 6: [[14, 23], [30, 23], [46, 23], [14, 57], [30, 57], [46, 57]], 7: [[30, 14], [14, 40], [30, 40], [46, 40], [14, 65], [30, 65], [46, 65]], 8: [[12, 23], [24, 23], [36, 23], [48, 23], [12, 57], [24, 57], [36, 57], [48, 57]], 9: [15, 40, 65].flatMap(y => [[14, y], [30, y], [46, y]]) };
  const art = new Map();
  function face(k) {
    if (art.has(k)) return art.get(k); let s = ''; const n = M.num(k), T = (t, x, y, size, c) => `<text x="${x}" y="${y}" font-size="${size}" fill="${c}" text-anchor="middle" font-family="'ZCOOL KuaiLe','PingFang SC','Microsoft YaHei',sans-serif">${t}</text>`;
    if (M.honor(k)) s = k === 27 ? T('中', 30, 57, 46, '#d2281f') : k === 28 ? T('发', 30, 57, 46, '#16834d') : '<rect x="13" y="15" width="34" height="50" rx="4" fill="none" stroke="#1f6fb5" stroke-width="4.500"/><rect x="20" y="22" width="20" height="36" rx="2" fill="none" stroke="#1f6fb5" stroke-width="2"/>';
    else if (M.suit(k) === 0) s = T(M.NUM[n - 1], 30, 36, 31, '#20344f') + T('万', 30, 71, 31, '#d2281f');
    else if (M.suit(k) === 1) s = DOT[n].map(([x, y, r], i) => n === 1 ? `<circle cx="30" cy="40" r="22" fill="#1e8a55"/><circle cx="30" cy="40" r="16" fill="#fffaf0"/><circle cx="30" cy="40" r="12" fill="#c9302a"/><g fill="#fffaf0">${[0, 60, 120, 180, 240, 300].map(a => `<circle cx="${30 + 7 * Math.cos(a * Math.PI / 180)}" cy="${40 + 7 * Math.sin(a * Math.PI / 180)}" r="2.200"/>`).join('')}</g>` : `<circle cx="${x}" cy="${y}" r="${r}" fill="${INKS[DOTC[n][i]]}"/><circle cx="${x}" cy="${y}" r="${r * .55}" fill="none" stroke="#fffaf0" stroke-width="1.600"/><circle cx="${x}" cy="${y}" r="${r * .2}" fill="#fffaf0"/>`).join('');
    else if (n === 1) s = '<path d="M31 70q-2-12 0-20" stroke="#8a5a2a" stroke-width="3"/><path d="M14 68q8-4 14-18-10 2-16 10zM46 68q-6-6-14-18 12 2 18 12z" fill="#1f6fb5"/><path d="M17 44q-4-20 12-26 16 0 16 17 0 16-14 18-10 0-14-9z" fill="#1e8a55"/><path d="M22 41q9 8 19-6-1 14-11 15-7-1-8-9z" fill="#7fd0a0"/><circle cx="24" cy="21" r="8.500" fill="#c9302a"/><path d="M16 20l-8 4 9 3z" fill="#f2b632"/><circle cx="22" cy="19" r="1.800" fill="#fff"/><path d="M27 13q4-8 9-5-1 6-7 8z" fill="#f2b632"/>';
    else s = BAR[n].map(([x, y], i) => { const h = n >= 7 && n !== 8 ? 21 : 28, c = n === 5 && i === 2 || n === 7 && i === 0 || n === 9 && i % 3 === 1 ? '#c9302a' : '#1e8a55', a = n === 8 ? [0, -16, 16, 0, 0, 16, -16, 0][i] : 0; return `<g transform="rotate(${a} ${x} ${y})"><rect x="${x - 3.400}" y="${y - h / 2}" width="6.800" height="${h}" rx="3.400" fill="${c}"/><path d="M${x - 4.500} ${y}h9M${x} ${y - h / 2 + 3}v${h - 6}" stroke="#fffaf0" stroke-width="1.300" opacity=".8"/></g>`; }).join('');
    s = `<svg viewBox="0 0 60 80" aria-hidden="true">${s}</svg>`; art.set(k, s); return s;
  }
  const DOG = '<svg class="face" viewBox="0 0 100 100" aria-hidden="true"><path d="M16 100q2-26 34-26t34 26z" fill="#d99a4e"/><path d="M22 30Q8 34 12 60q8 6 14-4zM78 30q14 4 10 30-8 6-14-4z" fill="#9a6428"/><path d="M22 48q0-28 28-28t28 28q0 34-28 34T22 48z" fill="#e8ae62"/><ellipse cx="50" cy="64" rx="17" ry="14" fill="#fff1dc"/><path d="M42 56q8-4 16 0-2 8-8 8t-8-8z" fill="#33211f"/><path d="M50 64v5M41 69q5 5 9 0 4 5 9 0" fill="none" stroke="#33211f" stroke-width="2.500" stroke-linecap="round"/><path d="M45 72h10q0 11-5 11t-5-11z" fill="#ff7d86"/><circle cx="38" cy="46" r="3.800" fill="#33211f"/><circle cx="62" cy="46" r="3.800" fill="#33211f"/><path d="M32 84h36v7H32z" fill="#d6303a"/><circle cx="50" cy="91" r="5" fill="#ffd24a"/></svg>';
  const mug = (f, mood) => f.dog ? DOG : Faces.svg(f, mood);
  const CASH = '<i class="cash" role="img" aria-label="铜板"></i>', fmt = n => n >= 1e8 ? (n / 1e8).toFixed(2) + '亿' : n >= 1e6 ? (n / 1e4).toFixed(0) + '万' : n >= 1e5 ? (n / 1e4).toFixed(1) + '万' : String(Math.round(n));
  function tileHtml(u, i, cls = '') { const t = M.tile(R, u), d = (M.bossNow(R) || {}).dead, label = M.nameOf(t.k) + (t.m ? '，' + M.MARK[t.m].n + '，' + M.MARK[t.m].d : ''); return `<button class="tile ${cls}${d && d(t.k) && R.phase !== 'shop' ? ' dead' : ''}${M.isWild(R, t.k) ? ' wild' : ''}" data-u="${u}"${t.m ? ` data-m="${t.m}"` : ''} style="animation-delay:${i * 45}ms" title="${label}" aria-label="${label}">${face(t.k)}</button>`; }

  // ---------- 牌桌 ----------
  const RING = ['第一圈', '第二圈', '第三圈', '第四圈', '第五圈', '第六圈'], STEPS = ['头一局', '第二局', '庄家局'];
  const ringName = i => RING[i] || `加赛第 ${i - M.RINGS + 1} 圈`;
  function crew() {
    $('crew').innerHTML = Array.from({ length: M.MAX_FOLK }, (_, i) => { const me = R.folks[i]; if (!me) return '<div class="seat none">空位</div>'; const f = M.folk(me.id); return `<button class="seat" data-seat="${i}" aria-label="${f.n}，${f.d}">${mug(f.f, 'ok')}<b>${f.n}</b>${me.v ? `<i>+${me.v}</i>` : ''}</button>`; }).join('');
  }
  function top() {
    const b = M.bossNow(R); $('where').innerHTML = R.phase === 'shop' ? `茶馆<small class="purse">${CASH}${R.money} 铜板</small>` : `${ringName(R.ring)} · ${STEPS[R.step]}<small class="purse">${CASH}${R.money} 铜板</small>`;
    if (R.phase === 'shop') { $('goal').innerHTML = ''; return; }
    $('goal').innerHTML = `${b ? `<div class="boss">${mug(b.skin, 'angry')}<span>${b.n}：${b.d}</span></div>` : ''}<span>已得 <b id="got">${fmt(R.score)}</b></span><div class="bar"><i style="width:${Math.min(100, R.score / R.goal * 100)}%"></i></div><span class="to">目标 <b>${fmt(R.goal)}</b></span>`;
  }
  function hand() {
    $('hand').innerHTML = R.hand.map((u, i) => tileHtml(u, i, (on.includes(u) ? 'on ' : '') + (fresh.has(u) ? 'new' : ''))).join(''); fresh = new Set();
    $('acts').innerHTML = `<button id="swapB">换牌<small>还能换 ${R.swaps} 次</small></button><button id="playB">出牌<small>还能出 ${R.hands} 次</small></button><button id="helpB">帮我挑<small>找最大的</small></button>`;
    buttons();
  }
  function buttons() { if (!$('playB')) return; $('swapB').disabled = busy || !R.swaps || !on.length || on.length > 5; $('playB').disabled = busy || !on.length; $('helpB').disabled = busy; }
  let hint = '';
  function mid() { // 挑中的牌现在值多少
    if (!on.length) { $('mid').innerHTML = `<p class="say">${hint || '挑 1 到 8 张牌打出去。凑成顺子、刻子、对子，凑得越齐，番数越高。'}</p>`; return; }
    const s = M.best(R, on), T = M.TYPES[s.type]; $('mid').innerHTML = `<div class="kind">${T.n}<small>${s.lv ? `喝过 ${s.lv} 次茶` : T.eg}</small></div><div class="styles">${s.styles.map(x => `<span>${x}</span>`).join('')}</div><div class="sum"><span>${T.b + T.ub * s.lv}</span><i>×</i><span>${T.m + T.um * s.lv}</span></div><p class="say">${on.length > 5 && R.swaps ? '换牌一次最多 5 张' : on.length === 8 ? '挑满 8 张了' : '牌上的点数和街坊的本事，打出去再加'}</p>`;
  }
  function table() { state = 'play'; hideShop(); crew(); top(); hand(); mid(); }
  function hideShop() { const s = $('shop'); if (s) s.remove(); for (const id of ['mid', 'hand', 'goal']) $(id).classList.remove('hidden'); }
  const keep = () => put({ run: R });

  function toggle(u) {
    if (busy || state !== 'play') return; const i = on.indexOf(u);
    if (i >= 0) { on.splice(i, 1); sfx.drop(); } else { if (on.length >= 8) { sfx.no(); return; } on.push(u); sfx.pick(); }
    const el = $('hand').querySelector(`[data-u="${u}"]`); if (el) el.classList.toggle('on', i < 0); hint = ''; mid(); buttons();
  }
  function doSwap() {
    if (busy || !R.swaps || !on.length || on.length > 5) return; const got = M.swap(R, on); on = []; fresh = new Set(got); sfx.deal(got.length); hint = ''; keep(); crew(); hand(); mid();
  }
  function help() { if (busy) return; const a = M.advise(R); on = a.us.slice(); hint = ''; sfx.pick(); hand(); mid(); }

  // ---------- 出牌：把算分的每一步放给你看 ----------
  const wait = ms => new Promise(r => { if (skip) return r(); const t = setTimeout(r, ms); waker = () => { clearTimeout(t); r(); }; }); let waker = null;
  function fly(el, text, cls) { if (!el || skip) return; const r = el.getBoundingClientRect(), s = document.createElement('span'); s.className = 'fly ' + cls; s.textContent = text; s.style.left = Math.max(40, Math.min(innerWidth - 40, r.left + r.width / 2)) + 'px'; s.style.top = r.top + 'px'; document.body.append(s); setTimeout(() => s.remove(), 700); }
  const hop = el => { if (!el) return; el.classList.remove('hop'); void el.offsetWidth; el.classList.add('hop'); };
  async function doPlay() {
    if (busy || !on.length) return; busy = true; skip = false; const game = R, us = on.slice(), before = R.score, s = M.play(R, us); on = []; keep();
    const groups = s.groups.map(g => g.tiles.map(t => t.u)), used = new Set(s.used), rest = us.filter(u => !used.has(u)), T = M.TYPES[s.type];
    $('hand').classList.add('busy'); for (const u of us) { const e = $('hand').querySelector(`[data-u="${u}"]`); if (e) e.remove(); } buttons();
    const line = (groups.length ? groups : [s.used]).map(g => g.map((u, i) => tileHtml(u, i)).join('')).join('<span class="gap"></span>') + (rest.length ? '<span class="gap"></span>' + rest.map((u, i) => tileHtml(u, i, 'off')).join('') : '');
    $('mid').innerHTML = `<div class="kind">${T.n}</div><div id="out">${line}</div><div class="styles"></div><div class="sum"><span id="sb">${s.log[0].B}</span><i>×</i><span id="sm">${s.log[0].M}</span></div>`; clack(.16, 1200);
    await wait(380); let k = 0; const gap = Math.max(60, 210 - s.log.length * 4), bump = (id, v) => { const e = $(id); if (!e) return; const t = fmt(Math.round(v * 10) / 10); if (e.textContent === t) return; e.textContent = t; e.classList.remove('hit'); void e.offsetWidth; e.classList.add('hit'); };
    for (const e of s.log.slice(1)) {
      if (R !== game || state !== 'play') return; const el = e.u ? document.querySelector(`#out [data-u="${e.u}"]`) : null, who = e.who != null ? document.querySelector(`[data-seat="${e.who}"]`) : null;
      if (e.style) { const x = document.createElement('span'); x.textContent = `${e.style} ${e.x ? '×' + e.x : '+' + e.m}`; const box = document.querySelector('#mid .styles'); if (box) box.append(x); }
      if (e.dead) fly(el, '不算', 'd'); else if (e.x && e.x !== 1) fly(who || el, `×${e.x}`, 'm'); if (e.m) fly(who || el, `+${e.m} 番`, 'm'); if (e.b) fly(who || el, `+${e.b}`, ''); if (e.c) { fly(who || el, `+${e.c} 铜板`, 'c'); }
      hop(el); hop(who); bump('sb', e.B); bump('sm', e.M); if (!skip) sfx.step(k++, e.x); await wait(gap + (who || e.style ? 90 : 0));
    }
    await wait(260); if (R !== game || state !== 'play') return; const box = document.querySelector('#mid .sum'); if (box) { box.className = 'sum done'; box.textContent = fmt(s.total); } sfx.slam(s.total > R.goal * .5);
    $('got').textContent = fmt(R.score); document.querySelector('#goal .bar i').style.width = Math.min(100, R.score / R.goal * 100) + '%'; skip = false; await wait(850);
    if (R !== game || state !== 'play') return; busy = false; $('hand').classList.remove('busy'); put({ best: Math.max(save().best, R.best) });
    if (R.phase === 'won') return won(); if (R.phase === 'lost') return lost();
    fresh = new Set(s.got); sfx.deal(s.got.length); hint = R.hands === 1 ? '最后一次出牌了，先把能换的牌换掉。' : before === 0 && s.type === 'loose' ? '散牌分很少。先把没用的牌换掉，再出牌。' : ''; crew(); top(); hand(); mid();
  }

  // ---------- 一局结束 ----------
  const show = html => { closeTip(); Kit.shower(panel)(html); };
  const close = () => { panel.classList.add('hidden'); if (document.activeElement) document.activeElement.blur(); };
  const earn = (win = 0) => Coins.finish('mahjong', { ring: R.wins, win, hu: R.hu, best: R.best, rounds: R.wins });
  function won() {
    sfx.win(); state = 'panel'; const sum = R.pay.reduce((n, p) => n + p[1], 0), clear = R.passed === M.RINGS, b = M.bossNow(R);
    put({ ring: Math.max(save().ring, R.passed || 0), wins: save().wins + (clear ? 1 : 0), run: R });
    const coins = clear && !R.paid ? (R.paid = true, earn(1)) : ''; if (clear) keep();
    show(`${b ? `<div class="cast">${mug(b.skin, 'sad')}</div>` : ''}<h2>${clear ? '六圈打完，满堂彩！' : b ? `${b.n}服气了` : '这一局过了'}</h2>${clear ? '<p>整条街都来看你打牌了。想接着打，后面还有加赛，目标一圈比一圈高。</p>' : ''}
      <ul class="pay">${R.pay.map(([a, n]) => `<li><span>${a}</span><span>+${n}</span></li>`).join('')}<li><span>一共拿到</span><span>${sum} 铜板</span></li></ul>${coins}<div class="btns"><button class="btn" data-act="shop" data-primary>${clear ? '接着打加赛' : '去茶馆'}</button>${clear ? `<button class="btn alt" data-act="done">见好就收</button>` : ''}</div>`);
  }
  function lost() {
    sfx.lose(); state = 'panel'; const b = M.bossNow(R), coins = R.paid ? '' : earn(0), r = R; put({ run: null });
    show(`<div class="cast">${b ? mug(b.skin, 'sly') : r.folks.slice(0, 3).map(f => mug(M.folk(f.id).f, 'sad')).join('') || Faces.svg(M.folk('wang').f, 'sad')}</div><h2>还差 ${fmt(r.goal - r.score)} 分</h2><p>打到${ringName(r.ring)}${STEPS[r.step]}，过了 ${r.wins} 局，最大一手 ${fmt(r.best)} 分。${b ? `<br>${b.n}把茶钱收走了。` : '<br>牌有输赢，茶还得喝。'}</p>${coins}
      <div class="btns"><button class="btn" data-act="new" data-primary>再来一盘</button><button class="btn alt" data-act="menu">返回</button>${HOME}</div>`);
  }

  // ---------- 茶馆 ----------
  const ICON = {
    tea: '<svg class="ico" viewBox="0 0 66 66"><path d="M14 27h36v14q0 15-18 15T14 41z" fill="#2f7fd0"/><path d="M50 30h5q6 0 6 7t-8 8h-4" fill="none" stroke="#2f7fd0" stroke-width="4.500"/><ellipse cx="32" cy="27" rx="18" ry="5" fill="#c98a3a"/><path d="M24 18q-4-5 0-9M33 18q-4-5 0-10M42 18q-4-5 0-9" fill="none" stroke="#b9a68c" stroke-width="3" stroke-linecap="round"/><ellipse cx="32" cy="58" rx="22" ry="3.500" fill="#1d5ea0"/></svg>',
    gold: '<svg class="ico" viewBox="0 0 66 66"><path d="M48 6l8 8-26 28-9-9z" fill="#a8342c"/><path d="M21 33l9 9-7 7-10-2q-1-9 8-14z" fill="#e8b84a"/><path d="M13 47l10 2q-5 9-17 9 6-4 7-11z" fill="#ffd24a"/></svg>',
    red: '<svg class="ico" viewBox="0 0 66 66"><ellipse cx="33" cy="42" rx="26" ry="14" fill="#e9eef2"/><ellipse cx="33" cy="39" rx="21" ry="10" fill="#d2281f"/><path d="M26 37q8-5 15 0" stroke="#ff8b7c" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M40 8l7 4-9 22-5-2z" fill="#8a5a2a"/></svg>',
    jade: '<svg class="ico" viewBox="0 0 66 66"><path d="M33 8a25 25 0 1 1 0 50 25 25 0 0 1 0-50zm0 17a8 8 0 1 0 0 16 8 8 0 0 0 0-16z" fill="#58b98a"/><path d="M17 24q6-10 17-10" stroke="#d6ffe8" stroke-width="4" fill="none" stroke-linecap="round"/></svg>',
    coin: '<svg class="ico" viewBox="0 0 66 66"><path d="M33 4v12M33 50v12M28 62h10" stroke="#d2281f" stroke-width="4" stroke-linecap="round"/><path d="M33 14a19 19 0 1 1 0 38 19 19 0 0 1 0-38zm-6 13v12h12V27z" fill="#e8b02c"/><circle cx="33" cy="33" r="15.500" fill="none" stroke="#a86c10" stroke-width="2"/></svg>',
    copy: '<svg class="ico" viewBox="0 0 66 66"><rect x="10" y="8" width="30" height="40" rx="5" fill="#fff" stroke="#8a6a4a" stroke-width="3"/><rect x="25" y="18" width="30" height="40" rx="5" fill="#fff" stroke="#8a6a4a" stroke-width="3"/><path d="M33 30h14v10H33zM40 24v26" stroke="#d2281f" stroke-width="3" fill="none"/></svg>',
    drop: '<svg class="ico" viewBox="0 0 66 66"><path d="M6 60V26q27-22 54 0v34z" fill="#8a5a42"/><path d="M16 60V38q17-14 34 0v22z" fill="#3a2220"/><path d="M33 34q13 12 8 22-3 4-8 4t-8-4q-4-7 3-12 0 4 3 5 5-6 2-15z" fill="#ff8a2c"/><path d="M33 47q6 6 3 11h-6q-3-5 3-11z" fill="#ffe08a"/></svg>',
    dye: c => `<svg class="ico" viewBox="0 0 66 66"><path d="M8 28h50l-5 28q-20 6-40 0z" fill="#8a5a36"/><path d="M10 36h46M12 48h42" stroke="#6a4024" stroke-width="3"/><ellipse cx="33" cy="28" rx="25" ry="8" fill="${c}"/><path d="M22 27q8-4 16 0" stroke="#fff" stroke-width="2.500" fill="none" opacity=".6"/></svg>`,
  };
  const icon = g => g.dye != null ? ICON.dye(['#c9302a', '#1f6fb5', '#1e8a55'][g.dye]) : ICON[g.id];
  function ware(it, i) {
    let pic, n, d, tag; if (it.t === 'folk') { const f = M.folk(it.id); pic = mug(f.f, 'happy'); n = f.n; d = f.d; tag = '请街坊'; }
    else if (it.t === 'tea') { const T = M.TYPES[it.id]; pic = ICON.tea; n = `${T.n}茶`; d = `${T.n} +${T.ub} 底分，+${T.um} 番`; tag = '喝茶长本事'; } else { const g = M.GOODS.find(x => x.id === it.id); pic = icon(g); n = g.n; d = g.d; tag = '小物件'; }
    return `<button class="ware${R.money < it.p ? ' poor' : ''}" data-ware="${i}" ${it.sold ? 'disabled' : ''}>${pic}<span class="tag">${tag}</span><b>${n}</b><span>${d}</span><em>${it.sold ? '卖掉了' : it.p + ' 铜板'}</em></button>`;
  }
  function shop() {
    state = 'shop'; on = []; close(); let s = $('shop'); if (!s) { s = document.createElement('section'); s.id = 'shop'; $('acts').before(s); } for (const id of ['mid', 'hand', 'goal']) $(id).classList.add('hidden');
    crew(); top(); const b = M.bossNow(R), y = s.scrollTop;
    s.innerHTML = `<div class="shelf">${R.shop.map(ware).join('')}</div><div class="next">${b ? mug(b.skin, 'angry') : ''}<span>下一局：${ringName(R.ring)}${STEPS[R.step]}，目标 <b>${fmt(M.goal(R))}</b> 分${b ? `<br>${b.n}坐镇：${b.d}` : ''}</span></div>`; s.scrollTop = y;
    $('acts').innerHTML = `<button id="rollB" ${R.money < R.roll ? 'disabled' : ''} style="background:#2b6cb0;box-shadow:0 5px 0 #1a4675">换一批<small>${R.roll} 铜板</small></button><button id="goB" style="background:var(--red);box-shadow:0 5px 0 #8c1f17">开下一局<small>剩下的铜板会生利息</small></button><button id="bookB" style="background:#b0792a;box-shadow:0 5px 0 #74490f">看牌墙<small>${R.wall.length} 张</small></button>`;
  }
  let choosing = null;
  function buy(i, el) {
    const r = M.buy(R, i); if (!r.ok) { sfx.no(); el.classList.remove('no'); void el.offsetWidth; el.classList.add('no'); if (r.why) Coins.toast(`<div class="earn">${r.why}</div>`); return; }
    sfx.coin(); keep(); if (!r.pick) return shop();
    choosing = { good: r.good, us: r.pick, on: [] }; state = 'panel'; chooser();
  }
  function chooser() { const c = choosing; show(`<h2>${c.good.n}</h2><p>${c.good.d}</p><div class="six">${c.us.map((u, i) => tileHtml(u, 0, c.on.includes(u) ? 'on' : '')).join('')}</div><div class="btns"><button class="btn" data-act="apply" data-primary>${c.on.length ? `就这 ${c.on.length} 张` : '都不要'}</button></div>`); }

  // 点一下街坊：看本事、换位置、请回家
  function openTip(i) {
    const me = R.folks[i]; if (!me) return; const f = M.folk(me.id), el = document.querySelector(`[data-seat="${i}"]`), r = el.getBoundingClientRect(), t = $('tip'), at = f.copy ? M.real(R, i) : null;
    t.innerHTML = `<b>${f.n}</b><br>${f.d}${f.now ? `<br>${f.now(R, me)}` : ''}${f.copy ? `<br>${at ? `正在学${at.n}：${at.d}` : '左边没人，学不到东西'}` : ''}<div class="btns"><button data-tip="l" ${i ? '' : 'disabled'}>往左坐</button><button data-tip="r" ${i < R.folks.length - 1 ? '' : 'disabled'}>往右坐</button><button class="bad" data-tip="sell">请回家 +${M.sell(me)}</button></div>`;
    t.dataset.i = i; t.classList.remove('hidden'); const w = t.offsetWidth, h = t.offsetHeight, side = r.width > r.height * 1.5; t.style.left = Math.max(12, Math.min(innerWidth - w - 12, side ? r.right + 8 : r.left + r.width / 2 - w / 2)) + 'px'; t.style.top = Math.max(8, Math.min(innerHeight - h - 8, side ? r.top : r.bottom + 8)) + 'px'; sfx.pick();
  }
  const closeTip = () => $('tip').classList.add('hidden');
  $('tip').addEventListener('click', e => {
    const b = e.target.closest('[data-tip]'); if (!b || busy) return; const i = +$('tip').dataset.i, j = b.dataset.tip === 'l' ? i - 1 : i + 1;
    if (b.dataset.tip === 'sell') { R.money += M.sell(R.folks[i]); R.folks.splice(i, 1); sfx.coin(); } else { [R.folks[i], R.folks[j]] = [R.folks[j], R.folks[i]]; sfx.drop(); }
    closeTip(); keep(); if (state === 'shop') shop(); else { crew(); top(); hand(); mid(); }
  });

  // ---------- 面板 ----------
  const kinds = () => `<table class="kinds"><tbody>${M.ORDER.slice().reverse().map(id => { const T = M.TYPES[id], lv = R && R.lv[id] || 0; return `<tr><td>${T.n}${lv ? `　茶 ${lv}` : ''}<small>${T.eg}</small></td><td><i>${T.b + T.ub * lv}</i> × <u>${T.m + T.um * lv}</u></td></tr>`; }).join('')}</tbody></table><p>凑到两组以上，花样再加番：清一色 ×2，字一色 ×3，碰碰胡 +8，全带幺 +6，一般高（两副一样的顺子）+5，断幺（没有一、九和字牌）+3</p>`;
  function book() {
    if (!R || busy) return; const back = state; state = 'panel'; const left = {}, pool = R.phase === 'shop' ? R.wall.map(t => t.u) : R.pile; for (const u of pool) { const k = M.tile(R, u).k; left[k] = (left[k] || 0) + 1; }
    const cell = k => `<span class="${left[k] ? '' : 'zero'}"><span class="tile">${face(k)}</span>${left[k] ? `<i>${left[k]}</i>` : ''}</span>`;
    show(`<h2>小抄</h2>${kinds()}<p>${R.phase === 'shop' ? '牌墙' : '牌墙里还没摸到的'}：${pool.length} 张</p><div class="wall">${Array.from({ length: 30 }, (_, k) => cell(k)).join('')}</div><div class="btns"><button class="btn" data-act="back" data-to="${back}" data-primary>回去</button></div>`);
  }
  function pause() { if (busy || !R || state !== 'play' && state !== 'shop') return; const to = state; state = 'panel'; show(`<h2>歇一会儿</h2><p>牌局会自己记着，关掉网页下次也能接着打。</p>${toggleHtml()}<div class="btns"><button class="btn" data-act="back" data-to="${to}" data-primary>继续</button><button class="btn alt" data-act="menu">回菜单</button>${HOME}</div>`); }
  function menu() {
    state = 'menu'; busy = false; const s = save(), r = s.run;
    show(`<div class="cast">${['li', 'wang', 'match', 'kid'].map((id, i) => mug(M.folk(id).f, ['happy', 'ok', 'sly', 'happy'][i])).join('')}</div><h1>街坊麻将</h1><p>用麻将牌凑分数。请街坊坐到桌边，他们会改规则，番数越滚越大。</p>
      <div class="btns">${r ? `<button class="btn" data-act="load" data-primary>接着打 ${ringName(r.ring)}</button><button class="btn alt" data-act="new">重开一盘</button>` : '<button class="btn" data-act="new" data-primary>开始打</button>'}${HOME}</div>
      <ul class="rules"><li>🀄 手里 11 张牌，每次挑 1 到 8 张打出去</li><li>🎯 每局出 4 次，攒够目标分就过，一共六圈</li><li>🔁 牌不好就换，每次最多换 5 张</li><li>🍵 赢了去茶馆：请街坊、喝茶、改牌</li></ul>${toggleHtml()}
      <p class="hint">不会打麻将也没事，点「帮我挑」会选出分最高的一手<br>电脑：数字键和 - = 选牌，回车出牌，空格换牌，H 帮我挑，T 看小抄${s.best ? `<br>最大一手 ${fmt(s.best)} 分${s.ring ? ` · 最远打过第 ${s.ring} 圈` : ''}${s.wins ? ` · 打通 ${s.wins} 次` : ''}` : ''}</p>`);
  }
  function newRun() { R = M.create(); M.begin(R); begin(); }
  function begin() { on = []; busy = false; hint = R.wins === 0 && !save().ring ? '挑几张能凑到一起的牌。三张连着是顺子，两张一样是对子。拿不准就点「帮我挑」。' : ''; fresh = new Set(R.hand); close(); table(); sfx.deal(R.hand.length); keep(); }
  function resume(to) { if (to === 'shop' || R.phase === 'shop') { shop(); return; } close(); if (R.phase === 'won') return won(); if (R.phase === 'lost') return lost(); table(); }
  panel.addEventListener('click', e => {
    const t = e.target.closest('.six .tile'); if (t && choosing) { const u = +t.dataset.u, c = choosing, i = c.on.indexOf(u); if (i >= 0) c.on.splice(i, 1); else if (c.on.length < c.good.pick) c.on.push(u); else { sfx.no(); return; } sfx.pick(); return chooser(); }
    const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act;
    if (a === 'new') newRun(); else if (a === 'load') { R = save().run; on = []; resume(); } else if (a === 'menu') menu(); else if (a === 'back') resume(b.dataset.to);
    else if (a === 'shop') { M.toShop(R); keep(); shop(); } else if (a === 'done') { put({ run: null }); menu(); }
    else if (a === 'apply') { M.apply(R, choosing.good.id, choosing.on); if (choosing.on.length) sfx.coin(); choosing = null; keep(); shop(); } else snd.click(a);
  });
  $('table').addEventListener('click', e => {
    if (busy) { skip = true; if (waker) waker(); return; } const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.seat) return $('tip').classList.contains('hidden') || $('tip').dataset.i !== t.dataset.seat ? openTip(+t.dataset.seat) : closeTip(); closeTip();
    if (t.dataset.u && t.closest('#hand')) toggle(+t.dataset.u); else if (t.dataset.ware) buy(+t.dataset.ware, t);
    else if (t.id === 'playB') doPlay(); else if (t.id === 'swapB') doSwap(); else if (t.id === 'helpB') help();
    else if (t.id === 'rollB') { if (M.reroll(R)) { sfx.deal(4); keep(); shop(); } } else if (t.id === 'goB') { M.begin(R); begin(); } else if (t.id === 'bookB') book();
  });
  addEventListener('keydown', e => {
    const k = e.key.toLowerCase(); if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (k === 'm') return snd.toggleMusic(); if (k === 'escape' && !$('tip').classList.contains('hidden')) return closeTip();
    if (k === 'p' || k === 'escape' || k === 't') { const b = panel.querySelector('[data-act=back]'); if (!panel.classList.contains('hidden') && b) b.click(); else if (panel.classList.contains('hidden')) k === 't' ? book() : pause(); return; }
    if (state !== 'play') return; if (busy) { skip = true; if (waker) waker(); return; }
    const i = '1234567890-=\\'.indexOf(k); if (i >= 0 && R.hand[i] != null) return toggle(R.hand[i]);
    if (document.activeElement && document.activeElement.closest('#hand')) document.activeElement.blur();
    if (k === 'enter') { e.preventDefault(); doPlay(); } else if (k === ' ') { e.preventDefault(); doSwap(); } else if (k === 'h') help();
  });
  const btn = (id, f) => { $(id).onclick = e => { e.stopPropagation(); e.currentTarget.blur(); f(); }; };
  btn('pauseBtn', pause); btn('bookBtn', book); btn('musBtn', () => snd.toggleMusic()); btn('mute', () => snd.toggleSfx());
  document.addEventListener('contextmenu', e => e.preventDefault());
  menu(); snd.open(12);
}
