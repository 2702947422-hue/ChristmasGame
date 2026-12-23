{
  const { $, clamp, store, rng, HOME } = Kit;
  const cv = $('c'), ctx = cv.getContext('2d'), panel = $('panel');
  let W, H, DPR, K = 1, SAFE_T = 0, SAFE_B = 0, GY, PY;
  const SPD = () => clamp(H / 800, .7, 1.15);

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const cs = getComputedStyle($('probe'));
    SAFE_T = parseFloat(cs.paddingTop) || 0; SAFE_B = parseFloat(cs.paddingBottom) || 0;
    K = clamp(Math.min(W, H) / 720, .72, 1);
    GY = H - 36 - SAFE_B; PY = GY - 32 * K;
    player.h = 46 * K;
    buildTree();
  }


  // ---------- 声音：开关和背景音乐在 shared/ 里，这里只写自己的音效 ----------
  const snd = Kit.sound(panel), { toggleHtml } = snd;
  function tone(freq, dur = 0.12, type = 'sine', vol = 0.15, delay = 0) {
    if (!snd.on || !freq || !snd.audio()) return;
    try {
      const actx = snd.ac, t = actx.currentTime + delay;
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(snd.out);
      o.start(t); o.stop(t + dur);
    } catch (e) {}
  }

  const seq = (notes, step, type = 'triangle', vol = .14) => notes.forEach((f, i) => tone(f, step * 1.1, type, vol, i * step));
  const sfx = {
    gift: c => tone(660 + Math.min(c, 12) * 35, 0.1, 'triangle'),
    star: () => seq([880, 1175], .08),
    gold: () => seq([784, 988, 1319, 1568], .06),
    turkey: () => seq([392, 523, 659, 784, 1047], .07),
    santa: () => seq([659, 659, 659, 0, 659, 659, 659], .1, 'triangle', .1),
    candy: () => seq([523, 784], .07, 'square', .07),
    power: () => seq([660, 880, 1100, 1320], .05, 'square', .07),
    shield: () => seq([1200, 900], .08, 'sine', .15),
    freeze: () => seq([1500, 1100, 800], .07, 'sine', .1),
    hurt: () => tone(110, .3, 'sawtooth', .18),
    throw: () => tone(220, .12, 'square', .06),
    goal: () => seq([784, 988, 1175, 1568], .08),
    fever: () => seq([523, 659, 784, 1047, 1319, 1568], .06),
    clear: () => seq([659, 659, 659, 0, 659, 659, 659, 0, 659, 784, 523, 587, 659], .15),
    over: () => seq([523, 440, 349, 262], .2),
  };
  $('mute').onclick = snd.toggleSfx;
  $('musBtn').onclick = snd.toggleMusic;

  // 煤块自己画：石头表情在 Windows 10 上完全不显示，在手机上又和夜空混在一起
  const COAL = [[-.42, -.88], [.3, -.96], [.86, -.46], [.98, .28], [.5, .9], [-.3, .96], [-.92, .46], [-.96, -.34]];
  const COAL_CRACKS = [[[-.42, -.88], [-.12, -.3], [.4, -.12], [.98, .28]], [[-.12, -.3], [-.38, .22], [-.92, .46]], [[-.38, .22], [.06, .52], [.5, .9]]];
  const coalPath = pts => pts.map(p => p.map(v => (v * 10).toFixed(1)).join(' ')).join('L');
  const COAL_ICON = `<svg viewBox="-13 -13 26 26" style="width:1.35em;height:1.35em;vertical-align:-.32em" aria-hidden="true"><circle r="12.5" fill="#ff3b30" opacity=".45"/><path d="M${coalPath(COAL)}Z" fill="#1c1a20" stroke="#ffd9c7" stroke-width="1.8" stroke-linejoin="round"/><path d="${COAL_CRACKS.map(l => 'M' + coalPath(l)).join('')}" fill="none" stroke="#ff7a2f" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  // ---------- 关卡 ----------
  const BASE_W = { gift: 62, star: 5, gold: 1.5, candy: 4, sock: 5, cookie: 5, turkey: 1.2, tree: 1, coal: 14, power: 6 };
  const LV = (name, desc, o) => ({ name, desc, time: 45, speed: 1, spawn: .8, goal: { type: 'score', n: 150 }, ...o, w: { ...BASE_W, ...(o.w || {}) } });
  const LEVELS = [
    LV('雪中小镇', `热身一下！接住礼物，躲开发红光的 ${COAL_ICON} 煤块。发绿光的是道具，记得去接。`, { goal: { type: 'score', n: 240 }, speed: 1.08, w: { coal: 17 } }),
    LV('姜饼工坊', '烤箱里的姜饼飞出来啦，快接住！', { goal: { type: 'collect', item: 'cookie', n: 7 }, w: { cookie: 35, coal: 20 }, speed: 1.15 }),
    LV('冰封湖面', '新危险：🧊 冰块会把雪橇冻住一会儿，冻住时动不了。', { goal: { type: 'score', n: 430 }, w: { ice: 12, coal: 20 }, speed: 1.22, spawn: 0.7 }),
    LV('滑溜溜冰场', '地面结冰了，雪橇会一直滑，要提前减速！', { goal: { type: 'score', n: 340 }, slippery: true, speed: 1.15, spawn: 0.7, w: { coal: 20 } }),
    LV('松林大风', '起风了！东西会被吹向一边，看风向提前站位。', { goal: { type: 'score', n: 440 }, wind: true, w: { ice: 9, coal: 19 }, speed: 1.22, spawn: 0.66 }),
    LV('圣诞袜之夜', '壁炉边的袜子都飞上天了，把它们接回来！', { goal: { type: 'collect', item: 'sock', n: 13 }, w: { sock: 35, ice: 9, coal: 19 }, speed: 1.2, spawn: 0.65 }),
    LV('礼物雨', '奖励关！天上只下好东西，没有任何危险，尽情冲分吧！', { goal: { type: 'score', n: 1200 }, rush: true, time: 30, spawn: .3, speed: 1.25 }),
    LV('熄灯之夜', '停电了！只有雪橇的灯笼照得亮周围，看准了再接。', { goal: { type: 'score', n: 460 }, dark: true, w: { ice: 9, coal: 19 }, speed: 1.2, spawn: 0.67 }),
    LV('弹跳雪花', '东西会左右弹来弹去，猜准落点！', { goal: { type: 'score', n: 520 }, zigzag: true, w: { ice: 11, coal: 22 }, speed: 1.28, spawn: 0.63 }),
    LV('雪怪来袭', '坏脾气的雪怪在天上朝你扔雪球！地上的红圈是雪球要落的位置，坚持到时间结束就算赢。开局送 1 层护盾。', { goal: { type: 'survive' }, boss: 1, time: 40, w: { coal: 9, ice: 5, candy: 0 }, speed: 1.2, spawn: .85 }),
    LV('暴风雪', '新危险：⚪ 大雪球又大又快。风雪让上方的视线也变差了。', { goal: { type: 'score', n: 680 }, blizzard: true, wind: true, w: { ice: 8, snowball: 10, coal: 19 }, speed: 1.32, spawn: 0.58, time: 50 }),
    LV('窄雪橇挑战', '雪橇被压扁了，只有平时的七成宽，考验手速！', { goal: { type: 'score', n: 600 }, small: true, w: { ice: 11, coal: 23 }, speed: 1.34, spawn: 0.58 }),
    LV('连击大赛', '一口气连续接住，中间不能漏接也不能碰坏东西。', { goal: { type: 'combo', n: 25 }, w: { ice: 7 }, speed: 1.2, spawn: .6, time: 50 }),
    LV('火鸡大餐', '圣诞晚餐时间到！烤火鸡从天上掉下来了。', { goal: { type: 'collect', item: 'turkey', n: 6 }, w: { turkey: 18, ice: 7, snowball: 7, coal: 18 }, speed: 1.32, spawn: 0.6, time: 50 }),
    LV('风雪夜路', '又黑又刮风，靠灯笼和风向一起判断。', { goal: { type: 'score', n: 720 }, dark: true, wind: true, w: { ice: 10, coal: 20 }, speed: 1.4, spawn: 0.56, time: 50 }),
    LV('冰湖暴风', '冰面打滑，再加上大雪球，稳住！', { goal: { type: 'score', n: 760 }, slippery: true, w: { ice: 10, snowball: 8, coal: 19 }, speed: 1.36, spawn: 0.56, time: 50 }),
    LV('圣诞老人忙翻天', '圣诞老人一趟一趟地飞过，跟着他接礼物！', { goal: { type: 'score', n: 1250 }, santa: 3, w: { ice: 10, snowball: 9, coal: 22 }, speed: 1.38, spawn: 0.58, time: 50 }),
    LV('迷雾森林', '风雪、弹跳、大风一起来，看你的反应了。', { goal: { type: 'score', n: 880 }, blizzard: true, zigzag: true, wind: true, w: { ice: 10, snowball: 8, coal: 21 }, speed: 1.45, spawn: 0.54, time: 50 }),
    LV('午夜冲刺', '决战前的最后一夜，速度全开！', { goal: { type: 'score', n: 1150 }, wind: true, w: { coal: 20, ice: 9, snowball: 10 }, speed: 1.56, spawn: 0.48, time: 55 }),
    LV('雪怪王决战', '雪怪王来了，它扔得又快又多！活下来，并且拿到 450 分。看准地上的红圈躲开！', { goal: { type: 'survive', n: 450 }, boss: 2, wind: true, w: { coal: 8, ice: 5, candy: 0 }, speed: 1.35, spawn: .7, time: 50 }),
  ];

  const DEF = {
    gift: { e: '🎁', good: 1, pts: 10, color: '#ffd54a' },
    star: { e: '⭐', good: 1, pts: 30, color: '#fff3a0' },
    gold: { e: '🎁', good: 1, pts: 50, color: '#ffc300' },
    sock: { e: '🧦', good: 1, pts: 20, color: '#ff8fab' },
    cookie: { e: '🍪', good: 1, pts: 15, color: '#e9b872' },
    turkey: { e: '🍗', good: 1, pts: 60, color: '#ffb703' },
    tree: { e: '🎄', good: 1 },
    candy: { e: '🍬', good: 1 },
    power: { good: 1 },
    coal: { bad: 1 },
    ice: { e: '🧊', bad: 1 },
    snowball: { bad: 1 },
  };
  const POW = {
    magnet: { e: '🧲', n: '磁铁', d: 8 },
    shield: { e: '🛡️', n: '护盾' },
    double: { e: '🔔', n: '双倍得分', d: 8 },
    slow: { e: '❄️', n: '时间变慢', d: 6 },
    wide: { e: '🛷', n: '大雪橇', d: 8 },
    heart: { e: '❤️', n: '+1 命' },
  };
  const PERKS = [
    { e: '🛷', n: '加宽雪橇', d: '雪橇宽度 +20%', ok: () => G.perk.width < 1.7, f: () => G.perk.width *= 1.2 },
    { e: '🦌', n: '驯鹿加速', d: '移动速度 +25%', ok: () => G.perk.speed < 1.9, f: () => G.perk.speed *= 1.25 },
    { e: '⏳', n: '持久魔法', d: '道具持续时间 +40%', ok: () => G.perk.dur < 2.4, f: () => G.perk.dur *= 1.4 },
    { e: '☕', n: '热可可', d: '立刻恢复 1 条命（上限 5）', ok: () => G.lives < 5, f: () => G.lives = Math.min(5, G.lives + 1) },
    { e: '🍀', n: '圣诞好运', d: '星星和金礼物更常出现', ok: () => G.perk.luck < 2.8, f: () => G.perk.luck += 0.7 },
    { e: '🧹', n: '扫烟囱', d: '煤块减少 30%', ok: () => G.perk.coal > .4, f: () => G.perk.coal *= 0.7 },
    { e: '🔥', n: '连击大师', d: '连击加成来得更快', ok: () => G.perk.comboStep > 2, f: () => G.perk.comboStep-- },
    { e: '🛡️', n: '铃铛护盾', d: '马上得 1 层护盾，之后每关开局再送 1 层', ok: () => G.perk.startShield < 2, f: () => { G.perk.startShield++; G.shields = Math.min(3, G.shields + 1); } },
    { e: '🧣', n: '厚围巾', d: '被冰块冻住的时间减半', ok: () => G.perk.freeze > .3, f: () => G.perk.freeze *= 0.5 },
    { e: '🎉', n: '派对达人', d: '狂欢槽涨得更快，狂欢时间更长', ok: () => G.perk.feverT < 6, f: () => { G.perk.fever *= 0.75; G.perk.feverT += 2; } },
    { e: '🕰️', n: '多一会儿', d: '之后每关时间 +8 秒', ok: () => G.mode === 'story' && G.perk.time < 24, f: () => G.perk.time += 8 },
  ];
  const FEVER_MAX = 20;

  // ---------- 状态 ----------
  let state = 'menu', G = null, pops = [], sparks = [], banner = null, shake = 0, offered = [];
  const player = { x: 0, h: 46, w: 110, targetX: null, vx: 0, v: 0 };
  const keys = {};
  const baseW = () => clamp(W * .17, 78, 125);
  const isBoss = i => !!LEVELS[i].boss;

  function newGame(mode, start = 0) {
    G = {
      mode, level: start, score: 0, levelScore: 0, lives: 3, time: 0, elapsed: 0, combo: 0, bestCombo: 0, items: [], spawnT: 0.5,
      fever: 0, feverT: 0, pw: { magnet: 0, double: 0, slow: 0, wide: 0 }, shields: 0, frozen: 0, wind: 0,
      stars: [], nextPerkAt: 40, caught: 0, lvCaught: 0, bagged: false, santa: null, santaT: 10, ornaments: 0, treeGlow: 0,
      lvCount: 0, lvBestCombo: 0, lostLv: 0, goalDone: false, boss: null,
      perk: { width: 1, speed: 1, dur: 1, luck: 0, coal: 1, comboStep: 5, startShield: 0, freeze: 1, time: 0, fever: 1, feverT: 0 },
    };
    player.x = W / 2; player.targetX = null; player.v = 0;
  }

  function cfg() {
    if (G.mode === 'story') return LEVELS[G.level];
    const e = G.elapsed;
    return {
      speed: 1 + e / 70, spawn: Math.max(0.3, 0.8 - e * 0.005), wind: e > 60, blizzard: e > 120, zigzag: e > 180,
      w: { ...BASE_W, coal: 14 + Math.min(10, e / 20), ice: e > 30 ? 7 : 0, snowball: e > 90 ? 7 : 0, power: 7 },
    };
  }

  function pick(w) {
    let total = 0; for (const k in w) total += w[k] || 0;
    let r = Math.random() * total;
    for (const k in w) { r -= w[k] || 0; if (r <= 0) return k; }
    return Object.keys(w)[0];
  }

  // ---------- 目标 ----------
  const lvTime = () => LEVELS[G.level].time + G.perk.time;
  function goalText(L) {
    const g = L.goal;
    if (g.type === 'score') return `🎯 拿到 ${g.n} 分`;
    if (g.type === 'collect') return `🎯 接住 ${g.n} 个 ${DEF[g.item].e}`;
    if (g.type === 'combo') return `🎯 连击达到 ${g.n}`;
    return g.n ? `🎯 活下来，并拿到 ${g.n} 分` : '🎯 坚持到时间结束';
  }
  function goalInfo() {
    const g = LEVELS[G.level].goal;
    if (g.type === 'score') return { cur: G.levelScore, n: g.n, txt: `${G.levelScore} / ${g.n} 分` };
    if (g.type === 'collect') return { cur: G.lvCount, n: g.n, txt: `${DEF[g.item].e} ${G.lvCount} / ${g.n}` };
    if (g.type === 'combo') return { cur: G.lvBestCombo, n: g.n, txt: `🔥 最高连击 ${G.lvBestCombo} / ${g.n}` };
    const T = lvTime();
    return { cur: T - G.time, n: T, txt: g.n ? `坚持住！${G.levelScore} / ${g.n} 分` : '坚持到时间结束！' };
  }
  function goalMet() {
    const g = LEVELS[G.level].goal;
    if (g.type === 'survive') return G.lives > 0 && (!g.n || G.levelScore >= g.n);
    const i = goalInfo(); return i.cur >= i.n;
  }
  function checkEarlyGoal() {
    if (G.mode !== 'story' || G.goalDone) return;
    const t = LEVELS[G.level].goal.type;
    if ((t === 'collect' || t === 'combo') && goalMet()) { G.goalDone = true; G.time = Math.min(G.time, 1.5); sfx.goal(); setBanner('🎯 目标达成！'); }
  }

  // ---------- 面板 ----------
  const show = Kit.shower(panel);
  function hide() { panel.classList.add('hidden'); }
  const starHtml = n => '<div class="stars">' + [1, 2, 3].map(i => i <= n ? '★' : '<span class="off">★</span>').join('') + '</div>';

  function showMenu() {
    state = 'menu'; G = null; $('hud').classList.add('hidden');
    const un = store.get('xmas-unlocked', 0);
    show(`<h1>🎄 圣诞接礼物 🎄</h1>
      <p>圣诞夜，礼物从天而降！左右移动雪橇，帮圣诞老人把礼物都接住，还有火鸡大餐等着你。</p>
      <div class="modes">
        <button class="mode main" data-act="levels" data-primary><span class="pe">🌙</span><b>闯关模式</b><small>20 个圣诞夜，每关玩法都不一样${un ? `<br>已解锁到第 ${un + 1} 关` : ''}</small></button>
        <button class="mode" data-act="endless"><span class="pe">♾️</span><b>无尽模式</b><small>没有时间限制，越来越难，看你能撑多久</small></button>
      </div>
      ${Coins.bag('catch')}
      <details><summary>怎么玩</summary><div class="legend">
        <span>🎁 礼物 +10</span><span>⭐ 星星 +30</span><span>✨🎁 金礼物 +50</span><span>🍗 烤火鸡 +60</span>
        <span>🧦 圣诞袜 +20</span><span>🍪 姜饼 +15</span><span>🍬 糖果 +5 秒</span><span>🎄 坏东西全变礼物</span>
        <span>${COAL_ICON} 煤块 扣 1 命</span><span>🧊 冰块 冻住雪橇</span><span>⚪ 大雪球 扣 1 命</span><span>🎅 圣诞老人飞过撒礼物</span>
        <span>🧲 磁铁 吸礼物</span><span>🛡️ 护盾 挡一次</span><span>🔔 双倍得分</span><span>❄️ 时间变慢</span>
        <span>🛷 大雪橇</span><span>❤️ 加 1 命</span><span>🔥 连击越多倍数越高</span><span>🎉 狂欢槽满：分数翻倍</span>
      </div></details>
      ${toggleHtml()}
      ${HOME}
      <p class="hint">手机：手指在屏幕任意位置左右拖动　电脑：← → / A D 或鼠标，P 暂停，M 开关音乐<br>最高分　闯关 ${store.get('xmas-best-story')} · 无尽 ${store.get('xmas-best-endless')}</p>`);
  }

  function showLevels() {
    state = 'menu'; G = null; $('hud').classList.add('hidden');
    const un = Math.min(store.get('xmas-unlocked', 0), LEVELS.length - 1), st = store.get('xmas-stars', []);
    const total = st.reduce((a, b) => a + (b || 0), 0);
    show(`<h2>选择关卡</h2><p>已获得 ★ ${total} / ${LEVELS.length * 3}　每过一关解锁下一关</p>
      <div class="grid">${LEVELS.map((L, i) => i > un
        ? `<button class="lv lock" disabled aria-label="第 ${i + 1} 关未解锁">🔒</button>`
        : `<button class="lv${isBoss(i) ? ' boss' : ''}" data-act="lv" data-i="${i}" ${i === un ? 'data-primary' : ''}><b>${isBoss(i) ? '👹' : i + 1}</b><small>${L.name}</small><span>${'★'.repeat(st[i] || 0)}${'☆'.repeat(3 - (st[i] || 0))}</span></button>`).join('')}</div>
      <div class="btns"><button class="btn alt" data-act="menu">返回</button>${HOME}</div>`);
  }

  function showIntro() {
    state = 'intro';
    const L = LEVELS[G.level];
    show(`<p>第 ${G.level + 1} / ${LEVELS.length} 关</p><h2>${L.name}</h2><p>${L.desc}</p>
      <div class="goal">${goalText(L)}</div>
      <p>时间 ${lvTime()} 秒 · 生命 ${'❤️'.repeat(G.lives)}</p>
      <button class="btn" data-act="go" data-primary>出发！</button>
      <div class="btns"><button class="btn alt" data-act="levels">选关</button>${HOME}</div>`);
  }

  function startLevel() {
    const L = LEVELS[G.level];
    G.levelScore = 0; G.time = lvTime(); G.items = []; G.combo = 0; G.fever = 0; G.feverT = 0; G.frozen = 0;
    G.lvCount = 0; G.lvBestCombo = 0; G.lostLv = 0; G.goalDone = false; G.boss = null;
    G.santa = null; G.santaT = (L.santa ? 3 : 8) + Math.random() * 5;
    for (const k in G.pw) G.pw[k] = 0;
    G.shields = Math.min(3, G.shields + G.perk.startShield + (L.boss ? 1 : 0));
    player.v = 0;
    play();
    setBanner(openBag() ? '🛡️ 护盾 +1' : L.boss ? '👹 ' + L.name : L.name);
  }

  // 商店买的开局护盾：每次新开一局用一个
  function openBag() {
    if (G.bagged) return false; G.bagged = true;
    if (!Coins.use('shield')) return false; G.shields = Math.min(3, G.shields + 1); return true;
  }
  // 结算圣诞币：闯关每关算一次，无尽模式结束时算
  function earn(stars) {
    const endless = G.mode === 'endless', html = Coins.finish('catch', { endless, score: endless ? G.score : G.levelScore, stars, win: stars ? 1 : 0, caught: G.lvCaught, combo: endless ? G.bestCombo : G.lvBestCombo });
    G.lvCaught = 0; return html;
  }

  function play() { state = 'play'; hide(); $('hud').classList.remove('hidden'); }

  function perkCards() {
    offered = PERKS.filter(p => p.ok()).sort(() => Math.random() - .5).slice(0, 3);
    return '<div class="perks">' + offered.map((p, i) =>
      `<button class="perk" data-act="perk" data-i="${i}" ${i === 0 ? 'data-primary' : ''}><kbd>${i + 1}</kbd><span class="pe">${p.e}</span><div><b>${p.n}</b><small>${p.d}</small></div></button>`).join('') + '</div>';
  }

  function endLevel() {
    const L = LEVELS[G.level];
    if (!goalMet()) {
      const i = goalInfo();
      return gameOver(L.goal.type === 'survive' ? `⏰ 还差 ${L.goal.n - G.levelScore} 分！` : `⏰ 时间到，${i.txt}`);
    }
    const s = L.goal.type === 'score'
      ? (G.levelScore >= L.goal.n * 2.2 ? 3 : G.levelScore >= L.goal.n * 1.5 ? 2 : 1)
      : (G.lostLv === 0 ? 3 : G.lostLv === 1 ? 2 : 1);
    G.stars.push(s); sfx.clear();
    const st = store.get('xmas-stars', []); st[G.level] = Math.max(st[G.level] || 0, s); store.set('xmas-stars', st);
    store.set('xmas-unlocked', Math.max(store.get('xmas-unlocked', 0), Math.min(G.level + 1, LEVELS.length - 1)));
    const coins = earn(s);
    if (G.level === LEVELS.length - 1) return victory(coins);
    state = 'perk';
    show(`<h2>第 ${G.level + 1} 关 完成！</h2>${starHtml(s)}
      <p>本关 ${G.levelScore} 分 · 总分 ${G.score} · 最高连击 ${G.bestCombo}</p>${coins}
      <p>选一份圣诞礼物带去下一关：</p>${perkCards()}${HOME}`);
  }

  function endlessPerk() {
    state = 'perk'; G.nextPerkAt += 40; sfx.clear();
    show(`<h2>撑过了 ${Math.floor(G.elapsed)} 秒！</h2><p>当前 ${G.score} 分。选一份圣诞礼物继续：</p>${perkCards()}${HOME}`);
  }

  function pickPerk(i) {
    const p = offered[i]; if (!p || state !== 'perk') return;
    p.f(); sfx.power();
    if (G.mode === 'story') { G.level++; showIntro(); }
    else { play(); setBanner(p.e + ' ' + p.n); }
  }

  function saveBest() {
    const k = 'xmas-best-' + G.mode, old = store.get(k);
    if (G.score > old) { store.set(k, G.score); return true; }
    return false;
  }

  function gameOver(reason) {
    state = 'over'; sfx.over();
    const isBest = saveBest(), coins = earn(0);
    const story = G.mode === 'story';
    const where = story ? `第 ${G.level + 1} 关 · ${LEVELS[G.level].name}` : `坚持了 ${Math.floor(G.elapsed)} 秒`;
    setTimeout(() => show(`<h2>${reason || '💥 生命用完了！'}</h2>
      <p>${where}<br>总分 <b style="color:#ffd54a;font-size:28px">${G.score}</b>　最高连击 ${G.bestCombo}　接住 ${G.caught} 个</p>
      ${isBest && G.score > 0 ? '<p>🎉 新纪录！</p>' : ''}${coins}${Coins.bag('catch')}
      <div class="btns">${story
        ? `<button class="btn" data-act="lv" data-i="${G.level}" data-primary>重试本关</button><button class="btn alt" data-act="levels">选关</button>`
        : `<button class="btn" data-act="endless" data-primary>再来一局</button>`}<button class="btn alt" data-act="menu">主菜单</button>${HOME}</div>`), 500);
  }

  function victory(coins) {
    state = 'over';
    const isBest = saveBest(), st = store.get('xmas-stars', []), total = st.reduce((a, b) => a + (b || 0), 0);
    setTimeout(() => show(`<h1>🎅 圣诞快乐！🎅</h1><p>你打败了雪怪王，陪圣诞老人走完了全部 ${LEVELS.length} 关，礼物都送到了！</p>
      <p>本次总分 <b style="color:#ffd54a;font-size:30px">${G.score}</b>　累计星星 ${total} / ${LEVELS.length * 3}</p>
      ${isBest ? '<p>🎉 新纪录！</p>' : ''}${coins}
      <div class="btns"><button class="btn" data-act="endless" data-primary>试试无尽模式</button><button class="btn alt" data-act="levels">选关刷星</button><button class="btn alt" data-act="menu">主菜单</button>${HOME}</div>`), 900);
  }

  function pause() {
    if (state !== 'play') return;
    state = 'pause';
    show(`<h2>⏸ 暂停</h2>${toggleHtml()}<div class="btns"><button class="btn" data-act="resume" data-primary>继续</button><button class="btn alt" data-act="${G.mode === 'story' ? 'levels' : 'menu'}">${G.mode === 'story' ? '选关' : '主菜单'}</button>${HOME}</div>`);
  }

  panel.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    const a = b.dataset.act;
    tone(1, .01, 'sine', .0001); // 手机上解锁音频
    if (a === 'levels') showLevels();
    else if (a === 'lv') { newGame('story', +b.dataset.i); showIntro(); }
    else if (a === 'endless') { newGame('endless'); play(); setBanner(openBag() ? '🛡️ 护盾 +1' : '无尽模式'); }
    else if (a === 'go') startLevel();
    else if (a === 'perk') pickPerk(+b.dataset.i);
    else if (a === 'resume') play();
    else if (a === 'menu') showMenu();
    else snd.click(a);
  });
  $('pauseBtn').onclick = () => state === 'play' ? pause() : state === 'pause' && play();

  // ---------- 输入 ----------
  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (k === 'm') { snd.toggleMusic(); return; }
    if (k === 'p' || k === 'escape') { state === 'play' ? pause() : state === 'pause' && play(); return; }
    if (state === 'perk' && ['1', '2', '3'].includes(k)) pickPerk(+k - 1);
  });
  window.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);
  window.addEventListener('blur', pause);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  cv.addEventListener('mousemove', e => { if (state === 'play') player.targetX = e.clientX; });
  // 手机：在屏幕任意位置拖动，雪橇跟着手指的移动量走，手指不会挡住雪橇
  let lastTX = null;
  cv.addEventListener('touchstart', e => { lastTX = e.touches[0].clientX; e.preventDefault(); }, { passive: false });
  cv.addEventListener('touchmove', e => {
    e.preventDefault();
    const x = e.touches[0].clientX;
    if (state === 'play' && lastTX != null) {
      const base = player.targetX == null ? player.x : player.targetX;
      player.targetX = clamp(base + (x - lastTX) * 1.35, player.w / 2, W - player.w / 2);
    }
    lastTX = x;
  }, { passive: false });
  cv.addEventListener('touchend', e => { if (!e.touches.length) lastTX = null; else lastTX = e.touches[0].clientX; });

  // ---------- 游戏逻辑 ----------
  function setBanner(text) { banner = { text, life: 1.8 }; }
  function pop(x, y, text, color) { pops.push({ x, y, text, color, life: 1 }); }
  function burst(x, y, color, n = 14) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, sp = (80 + Math.random() * 170) * K;
      sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, life: 1, color });
    }
    if (sparks.length > 400) sparks.splice(0, sparks.length - 400);
  }
  const mult = () => Math.min(3, 1 + Math.floor(G.combo / G.perk.comboStep) * 0.5) * (G.pw.double > 0 ? 2 : 1) * (G.feverT > 0 ? 2 : 1);
  function addScore(base, x, y, color) {
    const p = Math.round(base * mult());
    G.score += p; G.levelScore += p; pop(x, y, '+' + p, color);
  }
  const SIZE = { snowball: 58, gold: 46, turkey: 46, tree: 46 };
  function addItem(type, x, y, vy, extra) {
    const size = (SIZE[type] || 40) * K;
    G.items.push({ type, power: null, size, x, y, vy, vx: 0, rot: 0, vr: type === 'snowball' ? 2.5 : (Math.random() - .5) * 3, sway: Math.random() * 6, ...extra });
  }

  function spawn(c) {
    let type;
    if (G.feverT > 0) { const r = Math.random(); type = r < 0.05 ? 'gold' : r < 0.2 ? 'star' : r < 0.3 ? 'sock' : r < 0.4 ? 'cookie' : r < 0.43 ? 'turkey' : 'gift'; }
    else {
      const w = { ...c.w };
      w.star *= 1 + G.perk.luck; w.gold *= 1 + G.perk.luck; w.coal *= G.perk.coal;
      if (c.rush) { w.coal = 0; w.ice = 0; w.snowball = 0; w.tree = 0; }
      type = pick(w);
    }
    const power = type === 'power' ? pick({ magnet: 3, shield: 2, double: 3, slow: 2, wide: 2, heart: G.lives < 5 ? 1.5 : 0 }) : null;
    const m = (SIZE[type] || 40) * K;
    const vx = c.zigzag && type !== 'snowball' ? (Math.random() < .5 ? -1 : 1) * (90 + Math.random() * 70) * K : 0;
    addItem(type, m + Math.random() * (W - m * 2), -50, (120 + Math.random() * 70) * c.speed * SPD() * (type === 'snowball' ? 1.45 : 1), { power, vx });
  }

  function applyPower(p, x, y) {
    sfx.power();
    if (p === 'shield') G.shields = Math.min(3, G.shields + 1);
    else if (p === 'heart') G.lives = Math.min(5, G.lives + 1);
    else G.pw[p] = POW[p].d * G.perk.dur;
    pop(x, y, POW[p].e + ' ' + POW[p].n, '#c3f0ca');
    burst(x, y + 30, '#8ae6a2', 20);
  }

  function hit(it) {
    const x = it.x, y = PY - 40 * K, t = it.type;
    if (DEF[t].bad) {
      if (G.shields > 0) { G.shields--; sfx.shield(); pop(x, y, '护盾挡住了！', '#9ad1ff'); burst(x, y + 40, '#9ad1ff', 22); return; }
      G.combo = 0; G.fever = Math.max(0, G.fever - 6);
      if (t === 'ice') { G.frozen = 1.5 * G.perk.freeze; player.v = 0; sfx.freeze(); pop(x, y, '冻住了！', '#bde0fe'); burst(x, y + 40, '#bde0fe', 18); return; }
      G.lives--; G.lostLv++; shake = .35; sfx.hurt(); pop(x, y, '-1 ❤️', '#ff6b6b'); burst(x, y + 40, t === 'coal' ? '#ff7a2f' : '#fff', 18);
      if (navigator.vibrate) try { navigator.vibrate(120); } catch (e) {}
      if (G.lives <= 0) gameOver();
      return;
    }
    if (t === 'power') return applyPower(it.power, x, y);
    if (t === 'tree') {
      sfx.power(); burst(x, y + 40, '#2a9d8f', 26);
      let n = 0;
      for (const o of G.items) if (DEF[o.type].bad && !o.done) { o.type = 'gift'; o.size = 40 * K; o.vy = Math.min(o.vy, 220); o.vx = 0; burst(o.x, o.y, '#8ae6a2', 8); n++; }
      pop(x, y, '🎄 圣诞树魔法', '#8ae6a2');
      setBanner(n ? `🎄 ${n} 个坏东西变成了礼物！` : '🎄 圣诞树魔法！');
      G.treeGlow = 1.5;
      return;
    }
    if (t === 'candy') {
      sfx.candy(); burst(x, y + 40, '#ff8fab');
      if (G.mode === 'story') { G.time += 5; pop(x, y, '+5 秒', '#7ee8fa'); }
      else { addScore(15, x, y, '#ff8fab'); G.fever += 3; }
      return;
    }
    G.combo++; G.bestCombo = Math.max(G.bestCombo, G.combo); G.lvBestCombo = Math.max(G.lvBestCombo, G.combo); G.caught++; G.lvCaught++;
    if (G.mode === 'story' && LEVELS[G.level].goal.item === t) G.lvCount++;
    const d = DEF[t];
    addScore(d.pts, x, y, d.color);
    burst(x, y + 40, t === 'gift' ? '#e63946' : t === 'turkey' ? '#ffb703' : '#ffe066', t === 'gift' ? 14 : 24);
    (sfx[t] || sfx.gift)(G.combo);
    if (t === 'turkey') { setBanner('🍗 香喷喷的圣诞火鸡！'); G.fever += 5 / G.perk.fever; burst(x, y + 20, '#fff8e1', 16); }
    G.ornaments = Math.min(40, G.ornaments + 1);
    if (G.feverT <= 0) {
      G.fever += (t === 'gift' ? 1 : 2) / G.perk.fever;
      if (G.fever >= FEVER_MAX) { G.fever = 0; G.feverT = 6 + G.perk.feverT; sfx.fever(); setBanner('🎉 圣诞狂欢！分数翻倍'); }
    }
    checkEarlyGoal();
  }

  const bossY = () => SAFE_T + 100 + 50 * K;
  function update(dt) {
    const c = cfg();
    G.elapsed += dt;
    if (G.mode === 'story') { G.time -= dt; if (G.time <= 0) { G.time = 0; endLevel(); return; } }
    else if (G.elapsed >= G.nextPerkAt) { endlessPerk(); return; }

    for (const k in G.pw) G.pw[k] = Math.max(0, G.pw[k] - dt);
    G.feverT = Math.max(0, G.feverT - dt);
    G.frozen = Math.max(0, G.frozen - dt);
    G.treeGlow = Math.max(0, G.treeGlow - dt);
    G.wind = c.wind ? Math.sin(G.elapsed * 0.35) * 150 * K : 0;

    // 雪橇
    player.w = baseW() * G.perk.width * (G.pw.wide > 0 ? 1.6 : 1) * (c.small ? .7 : 1);
    const prev = player.x;
    let dir = 0;
    if (keys['arrowleft'] || keys['a']) dir -= 1;
    if (keys['arrowright'] || keys['d']) dir += 1;
    if (dir) player.targetX = null;
    if (!G.frozen) {
      const sp = 600 * G.perk.speed * clamp(W / 900, .65, 1);
      if (c.slippery) {
        let want = 0;
        if (dir) want = dir * sp;
        else if (player.targetX != null) want = clamp((player.targetX - player.x) * 6, -sp, sp);
        player.v += (want - player.v) * Math.min(1, dt * 1.7);
        player.x += player.v * dt;
      } else if (dir) player.x += dir * sp * dt;
      else if (player.targetX != null) player.x += (player.targetX - player.x) * Math.min(1, dt * 13 * G.perk.speed);
    }
    const nx = clamp(player.x, player.w / 2, W - player.w / 2);
    if (nx !== player.x) player.v = 0;
    player.x = nx;
    player.vx = (player.x - prev) / Math.max(dt, 1e-3);

    // 圣诞老人飞过
    if (!G.santa) {
      G.santaT -= dt;
      if (G.santaT <= 0) {
        const d = Math.random() < .5 ? 1 : -1;
        G.santa = { dir: d, x: d > 0 ? -160 : W + 160, y: SAFE_T + H * (0.17 + Math.random() * 0.07), dropT: 0.6 };
        sfx.santa(); if (!c.santa) setBanner('🎅 圣诞老人来撒礼物啦！');
      }
    } else {
      const S = G.santa;
      S.x += S.dir * 230 * dt * clamp(W / 900, .7, 1);
      S.dropT -= dt;
      if (S.dropT <= 0 && S.x > 30 && S.x < W - 30) {
        S.dropT = 0.32;
        const r = Math.random(), type = r < 0.12 ? 'star' : r < 0.2 ? 'sock' : r < 0.24 ? 'gold' : r < .27 ? 'turkey' : 'gift';
        addItem(type, S.x, S.y + 20, (150 + Math.random() * 60) * SPD());
      }
      if (S.x < -220 || S.x > W + 220) { G.santa = null; G.santaT = c.santa ? 5 + Math.random() * 3 : 18 + Math.random() * 8; }
    }

    // 雪怪
    if (c.boss) {
      const B = G.boss || (G.boss = { x: W / 2, t: 0, throwT: 2, mouth: 0 });
      B.t += dt; B.mouth = Math.max(0, B.mouth - dt);
      B.x = W / 2 + Math.sin(B.t * 0.7) * (W / 2 - 70 * K);
      B.throwT -= dt;
      if (B.throwT <= 0) {
        B.throwT = (c.boss === 2 ? 1.6 : 2) * (0.85 + Math.random() * .3);
        const n = c.boss === 2 && Math.random() < .3 ? 2 : 1;
        for (let i = 0; i < n; i++) {
          const tx = clamp(player.x + (i ? (Math.random() < .5 ? -1 : 1) * (90 + Math.random() * 80) * K : 0), 30, W - 30);
          const vy = (210 + Math.random() * 50) * c.speed * SPD(), by = bossY() + 30 * K;
          addItem('snowball', B.x, by, vy, { vx: (tx - B.x) / ((PY - by) / vy), boss: 1 });
        }
        B.mouth = .35; sfx.throw();
      }
    }

    // 生成
    G.spawnT -= dt * (G.feverT > 0 ? 2.2 : 1);
    if (G.spawnT <= 0) { spawn(c); G.spawnT = c.spawn * (0.75 + Math.random() * 0.5); }

    // 下落与碰撞
    const fall = G.pw.slow > 0 ? 0.5 : 1, top = PY - player.h / 2;
    for (const it of G.items) {
      it.y += it.vy * dt * fall;
      it.sway += dt * 2;
      it.x += (it.vx + G.wind * (it.type === 'snowball' ? 0.4 : 1) * (it.boss ? 0 : 1)) * dt * fall + Math.sin(it.sway) * 0.6 * K * (it.boss ? 0 : 1);
      it.rot += it.vr * dt;
      if (G.pw.magnet > 0 && DEF[it.type].good && it.y > H * 0.3) it.x += (player.x - it.x) * Math.min(1, dt * 5);
      if (it.vx && !it.boss && (it.x < 22 || it.x > W - 22)) it.vx = -it.vx;
      it.x = clamp(it.x, 20, W - 20);
      const r = it.size * 0.4;
      if (it.y + r > top && it.y - r < PY + player.h / 2 && Math.abs(it.x - player.x) < player.w / 2 + r * (DEF[it.type].bad ? (it.boss ? 0 : 0.3) : 0.6)) {
        it.done = true; hit(it);
        if (state !== 'play') break;
      } else if (it.y - r > H) {
        it.done = true;
        if (DEF[it.type].pts) G.combo = 0;
      }
    }
    G.items = G.items.filter(i => !i.done);
  }

  // ---------- 背景：写实圣诞树 ----------
  let treeCv = null, TREE = null;
  const ornR = rng(5), ORN = Array.from({ length: 46 }, (_, i) => ({ v: .12 + Math.sqrt(ornR()) * .8, u: (ornR() * 2 - 1) * .85, c: ['#c1121f', '#e9c46a', '#2b6cb0', '#9b2c8f', '#e5e5e5'][i % 5] }));
  function buildTree() {
    const th = Math.round(Math.min(clamp(H * .42, 150, 330), W * .6)), tw = th * .76;
    const cw = Math.ceil(tw + 70), ch = Math.ceil(th + 40), cx = cw / 2, base = ch - 12;
    treeCv = document.createElement('canvas');
    treeCv.width = Math.round(cw * DPR); treeCv.height = Math.round(ch * DPR);
    const c = treeCv.getContext('2d'); c.scale(DPR, DPR);
    const R = rng(11);
    const apex = base - th * .98, bot = base - th * .1;
    TREE = { th, tw, cw, ch, cx, base, apex, bot };
    // 地上的影子
    c.fillStyle = 'rgba(30,50,90,.35)'; c.beginPath(); c.ellipse(cx, base, tw * .58, 9, 0, 0, Math.PI * 2); c.fill();
    // 树干
    const tg = c.createLinearGradient(cx - th * .04, 0, cx + th * .04, 0);
    tg.addColorStop(0, '#2e1b0f'); tg.addColorStop(.45, '#6b4226'); tg.addColorStop(1, '#24150b');
    c.fillStyle = tg; c.fillRect(cx - th * .04, base - th * .16, th * .08, th * .16);
    // 一层层的枝叶，从下往上画
    const tiers = 6;
    for (let i = 0; i < tiers; i++) {
      const f = i / (tiers - 1);
      const yBot = bot - f * th * .64, half = tw / 2 * (1 - f * .8), yTop = yBot - th * (.3 - f * .08);
      const seg = Math.max(8, Math.round(half / 6));
      c.beginPath(); c.moveTo(cx, yTop);
      c.quadraticCurveTo(cx - half * .4, yTop + (yBot - yTop) * .55, cx - half, yBot + 3);
      for (let s = 1; s <= seg; s++) {
        const x = cx - half + 2 * half * s / seg, q = (x - cx) / half, droop = (1 - q * q) * -5;
        c.lineTo(x - half / seg, yBot + droop - 5 - R() * 5);
        c.lineTo(x, yBot + droop + 2 + R() * 4);
      }
      c.quadraticCurveTo(cx + half * .4, yTop + (yBot - yTop) * .55, cx, yTop);
      c.closePath();
      const g = c.createLinearGradient(cx - half, yTop, cx + half, yBot);
      g.addColorStop(0, '#2a7a48'); g.addColorStop(.45, '#1b6036'); g.addColorStop(1, '#0b3520');
      c.fillStyle = g; c.fill();
      c.save(); c.clip();
      // 下缘阴影，让每层有厚度
      const sg = c.createLinearGradient(0, yTop, 0, yBot + 8);
      sg.addColorStop(0, 'rgba(0,0,0,0)'); sg.addColorStop(.65, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,18,8,.5)');
      c.fillStyle = sg; c.fillRect(cx - half - 10, yTop, half * 2 + 20, yBot - yTop + 14);
      // 一根根松针
      const cols = ['#3f9e62', '#2e8550', '#246f42', '#145230', '#4bb070'];
      for (let n = 0; n < half * 4; n++) {
        const vy = Math.sqrt(R()), y = yTop + (yBot - yTop) * vy, x = cx + (R() * 2 - 1) * half * vy * .95;
        const side = x < cx ? -1 : 1, ang = Math.PI / 2 - side * (0.55 + R() * 0.6), len = (4 + R() * 7) * (0.7 + vy * .5);
        c.strokeStyle = cols[(n + (x < cx ? 0 : 2)) % 5]; c.lineWidth = 1.1;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); c.stroke();
      }
      // 月光从右上照过来，右侧稍亮
      const lg = c.createLinearGradient(cx - half, 0, cx + half, 0);
      lg.addColorStop(0, 'rgba(0,10,20,.25)'); lg.addColorStop(.6, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(200,230,255,.08)');
      c.fillStyle = lg; c.fillRect(cx - half, yTop, half * 2, yBot - yTop + 10);
      c.restore();
      // 枝头积雪
      for (let s = 0; s < seg * .9; s++) {
        const x = cx - half * .95 + R() * half * 1.9, q = (x - cx) / half, y = yBot - 4 - (1 - q * q) * 5 + R() * 2;
        c.fillStyle = `rgba(240,247,255,${.6 + R() * .35})`;
        c.beginPath(); c.ellipse(x, y, 1.8 + R() * 3, 1.2 + R() * 1.3, (R() - .5) * .6, 0, Math.PI * 2); c.fill();
      }
      for (let s = 0; s < 3 + i; s++) {
        const v = .25 + R() * .55, side = R() < .5 ? -1 : 1, x = cx + side * half * .42 * v * (0.6 + R() * .4), y = yTop + (yBot - yTop) * v * .9;
        c.fillStyle = 'rgba(235,244,255,.75)'; c.beginPath(); c.ellipse(x, y, 2 + R() * 2.5, 1 + R(), side * .5, 0, Math.PI * 2); c.fill();
      }
    }
    // 树下的礼物
    const box = (x, w, h, col, rib) => {
      const y = base - h;
      c.fillStyle = col; c.fillRect(x, y, w, h);
      c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x + w * .7, y, w * .3, h);
      c.fillStyle = rib; c.fillRect(x + w * .42, y, w * .16, h); c.fillRect(x, y + h * .35, w, h * .14);
      c.beginPath(); c.ellipse(x + w * .38, y - 3, 6, 3.5, -.5, 0, Math.PI * 2); c.ellipse(x + w * .62, y - 3, 6, 3.5, .5, 0, Math.PI * 2); c.fill();
    };
    const u = th / 260;
    box(cx - tw * .42, 30 * u, 24 * u, '#b5121b', '#f4d35e');
    box(cx + tw * .12, 26 * u, 30 * u, '#1d4e89', '#e5e5e5');
    box(cx - tw * .12, 22 * u, 16 * u, '#2d6a4f', '#e63946');
    box(cx + tw * .32, 18 * u, 14 * u, '#f4d35e', '#b5121b');
  }

  const GLOW = {};
  function glowSprite(col) {
    if (GLOW[col]) return GLOW[col];
    const s = document.createElement('canvas'); s.width = s.height = 32;
    const c = s.getContext('2d'), g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, '#fff'); g.addColorStop(.18, col); g.addColorStop(.45, col + '66'); g.addColorStop(1, col + '00');
    c.fillStyle = g; c.fillRect(0, 0, 32, 32);
    return GLOW[col] = s;
  }
  function starPath(c, x, y, R, r) {
    c.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    c.closePath();
  }
  function drawTree(t) {
    if (!treeCv) return;
    const T = TREE, ox = Math.min(W * .8, W - T.tw / 2 - 12) - T.cx, oy = GY + 4 - T.base;
    ctx.drawImage(treeCv, ox, oy, T.cw, T.ch);
    const glow = G ? G.treeGlow : 0, apex = oy + T.apex, bot = oy + T.bot, cx = ox + T.cx;
    const halfAt = y => (y - apex) / (bot - apex) * T.tw / 2 * .82;
    // 彩灯串
    const lights = ['#ffd166', '#ff6b6b', '#4cc9f0', '#80ed99', '#ffd166'];
    for (let s = 0; s < 3; s++) {
      ctx.strokeStyle = 'rgba(40,30,10,.55)'; ctx.lineWidth = 1;
      ctx.beginPath();
      const pts = [];
      const dir = s % 2 ? -1 : 1;
      for (let j = 0; j <= 26; j++) {
        const p = j / 26, y = apex + (bot - apex) * (.2 + s * .26 + p * .16), x = cx + dir * (p * 2 - 1) * halfAt(y) * .92;
        const yy = y + Math.sin(p * Math.PI) * 7 * K;
        j ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy); if (j % 2 === 0) pts.push([x, yy, j]);
      }
      ctx.stroke();
      for (const [x, y, j] of pts) {
        const tw = .45 + .55 * Math.abs(Math.sin(t * 2.2 + j * 1.7 + s)), sz = (12 + (glow > 0 ? 6 : 0)) * K;
        ctx.globalAlpha = tw; ctx.drawImage(glowSprite(lights[(j / 2 + s) % 5]), x - sz / 2, y - sz / 2, sz, sz);
      }
    }
    ctx.globalAlpha = 1;
    // 挂球：接到的礼物越多挂得越多
    const n = Math.min(ORN.length, 8 + (G ? G.ornaments : 0));
    for (let i = 0; i < n; i++) {
      const o = ORN[i], y = apex + (bot - apex) * o.v, x = cx + o.u * halfAt(y), r = (3 + (i % 3) * 1.2) * K * (T.th / 260);
      const g = ctx.createRadialGradient(x - r * .35, y - r * .35, r * .1, x, y, r);
      g.addColorStop(0, '#fff'); g.addColorStop(.3, o.c); g.addColorStop(1, '#111');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c9a227'; ctx.fillRect(x - r * .3, y - r - 1.5, r * .6, 2);
    }
    // 树顶星星
    const R = (13 + (glow > 0 ? 4 : 0)) * (T.th / 260), sy = apex - R * .55;
    ctx.save();
    ctx.shadowColor = '#ffe066'; ctx.shadowBlur = 16 + 10 * Math.sin(t * 3);
    const sg = ctx.createLinearGradient(cx, sy - R, cx, sy + R);
    sg.addColorStop(0, '#fff6c2'); sg.addColorStop(1, '#e0a800');
    ctx.fillStyle = sg; starPath(ctx, cx, sy, R, R * .45); ctx.fill();
    ctx.restore();
  }

  // ---------- 绘制 ----------
  const mk = (n, r0, r1, s0, s1) => Array.from({ length: n }, () => ({ x: Math.random(), y: Math.random(), r: r0 + Math.random() * (r1 - r0), s: s0 + Math.random() * (s1 - s0), d: Math.random() * 6, rot: Math.random() * 6 }));
  const snowBack = mk(260, .6, 1.8, .12, .25), snowFront = mk(70, 2, 4.2, .3, .5), snowBig = mk(16, 9, 16, .08, .16);
  const skyStars = Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random() * .5, t: Math.random() * 6 }));
  const hills = Array.from({ length: 12 }, (_, i) => ({ x: (i + .5) / 12, h: 60 + (i * 37 % 55) }));

  function drawBackground(t) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0b1730'); g.addColorStop(1, '#1d3b6a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    for (const s of skyStars) {
      ctx.globalAlpha = .4 + .4 * Math.sin(t * 2 + s.t);
      ctx.fillStyle = '#fff'; ctx.fillRect(s.x * W, s.y * H, 2, 2);
    }
    ctx.globalAlpha = 1;
    const mx = W * .86, my = SAFE_T + H * .13;
    ctx.fillStyle = '#fdf6d8'; ctx.beginPath(); ctx.arc(mx, my, 30 * K, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f1f3d'; ctx.beginPath(); ctx.arc(mx + 13 * K, my - 7 * K, 27 * K, 0, Math.PI * 2); ctx.fill();
    const sway = G ? G.wind * 0.04 : 0;
    for (const tr of hills) {
      const x = tr.x * W, h = tr.h * K;
      ctx.fillStyle = '#123a2c';
      ctx.beginPath(); ctx.moveTo(x + sway, GY - h); ctx.lineTo(x - h * .35, GY); ctx.lineTo(x + h * .35, GY); ctx.fill();
    }
    ctx.fillStyle = '#e9f2ff';
    ctx.beginPath(); ctx.moveTo(0, GY);
    for (let x = 0; x <= W + 40; x += 40) ctx.lineTo(x, GY - Math.sin(x * .02) * 6);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    // 小屋
    const hx = Math.max(W * .16, 56 * K), s = K;
    ctx.fillStyle = '#5a3825'; ctx.fillRect(hx - 40 * s, GY - 50 * s, 80 * s, 50 * s);
    ctx.fillStyle = '#e9f2ff'; ctx.beginPath(); ctx.moveTo(hx - 52 * s, GY - 48 * s); ctx.lineTo(hx, GY - 88 * s); ctx.lineTo(hx + 52 * s, GY - 48 * s); ctx.fill();
    ctx.fillStyle = '#ffd166'; ctx.fillRect(hx - 25 * s, GY - 38 * s, 18 * s, 16 * s); ctx.fillRect(hx + 8 * s, GY - 38 * s, 18 * s, 16 * s);
    // 雪人
    const sx = hx + 78 * s;
    ctx.fillStyle = '#f4f8ff';
    ctx.beginPath(); ctx.arc(sx, GY - 22 * s, 24 * s, 0, Math.PI * 2); ctx.arc(sx, GY - 60 * s, 16 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(sx - 5 * s, GY - 63 * s, 2 * s, 0, Math.PI * 2); ctx.arc(sx + 5 * s, GY - 63 * s, 2 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f77f00'; ctx.beginPath(); ctx.moveTo(sx, GY - 59 * s); ctx.lineTo(sx + 12 * s, GY - 57 * s); ctx.lineTo(sx, GY - 55 * s); ctx.fill();
    ctx.fillStyle = '#d62828'; ctx.fillRect(sx - 15 * s, GY - 47 * s, 30 * s, 6 * s);
    ctx.fillStyle = '#222'; ctx.fillRect(sx - 12 * s, GY - 80 * s, 24 * s, 6 * s); ctx.fillRect(sx - 8 * s, GY - 94 * s, 16 * s, 14 * s);
    drawTree(t);
  }

  function moveFlake(f, dt, heavy, wind) {
    f.y += f.s * dt * (heavy ? 2.4 : 1); f.d += dt; f.rot += dt * .6;
    f.x += Math.sin(f.d) * 0.0006 * (dt ? 1 : 0) + wind * dt / W * (heavy ? 1.5 : 0.6) * (f.r / 3);
    if (f.y > 1.03) { f.y = -0.03; f.x = Math.random(); }
    if (f.x > 1.03) f.x = -0.03; else if (f.x < -0.03) f.x = 1.03;
  }
  function drawSnow(dt, c, front) {
    const heavy = c && c.blizzard, wind = G ? G.wind : 0;
    if (front) {
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      const n = heavy ? snowFront.length : 40;
      for (let i = 0; i < n; i++) { const f = snowFront[i]; moveFlake(f, dt, heavy, wind); ctx.beginPath(); ctx.arc(f.x * W, f.y * H, f.r * K, 0, Math.PI * 2); ctx.fill(); }
      return;
    }
    ctx.fillStyle = 'rgba(255,255,255,.6)';
    const n = heavy ? snowBack.length : 180;
    for (let i = 0; i < n; i++) { const f = snowBack[i]; moveFlake(f, dt, heavy, wind); ctx.beginPath(); ctx.arc(f.x * W, f.y * H, f.r, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineCap = 'round';
    for (const f of snowBig) {
      moveFlake(f, dt, heavy, wind);
      const r = f.r * K;
      ctx.save(); ctx.translate(f.x * W, f.y * H); ctx.rotate(f.rot); ctx.lineWidth = 1.6;
      for (let k = 0; k < 6; k++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, r);
        ctx.moveTo(0, r * .55); ctx.lineTo(r * .25, r * .8); ctx.moveTo(0, r * .55); ctx.lineTo(-r * .25, r * .8);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  let sledColor = null; // 商店里换的雪橇颜色
  Coins.on(() => { sledColor = Coins.sled; });
  function sledPaint(w) {
    if (!sledColor) return '#d62828';
    const g = ctx.createLinearGradient(-w / 2, 0, w / 2, 0); sledColor.forEach((c, i) => g.addColorStop(i / 2, c)); return g;
  }
  function drawSled(t) {
    const x = player.x, y = PY, w = player.w, h = player.h;
    if (G.pw.magnet > 0) {
      ctx.fillStyle = 'rgba(255,80,120,.10)';
      ctx.beginPath(); ctx.moveTo(x - w / 2, y - h / 2); ctx.lineTo(x - w * 1.4, H * .3); ctx.lineTo(x + w * 1.4, H * .3); ctx.lineTo(x + w / 2, y - h / 2); ctx.fill();
    }
    ctx.save(); ctx.translate(x, y); ctx.rotate(clamp(player.vx * 0.0004, -.15, .15));
    ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 5 * K; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-w / 2 - 6, h / 2 + 8 * K); ctx.lineTo(w / 2, h / 2 + 8 * K);
    ctx.quadraticCurveTo(w / 2 + 18 * K, h / 2 + 8 * K, w / 2 + 14 * K, h / 2 - 6 * K); ctx.stroke();
    ctx.fillStyle = G.frozen > 0 ? '#7fb8e6' : G.feverT > 0 ? `hsl(${(t * 200) % 360},75%,50%)` : sledPaint(w);
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-w / 2, -h / 2, w, h, 12 * K); else ctx.rect(-w / 2, -h / 2, w, h);
    ctx.fill();
    ctx.fillStyle = '#ffd54a'; ctx.fillRect(-w / 2, -h / 2 + 6 * K, w, 5 * K);
    ctx.font = `${24 * K}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(G.frozen > 0 ? '🥶' : '🎅', 0, 6 * K);
    if (G.frozen > 0) { ctx.fillStyle = 'rgba(200,230,255,.45)'; ctx.fillRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8); }
    ctx.restore();
    if (G.shields > 0) {
      ctx.strokeStyle = `rgba(120,200,255,${.5 + .25 * Math.sin(t * 6)})`; ctx.lineWidth = 3;
      for (let i = 0; i < G.shields; i++) { ctx.beginPath(); ctx.ellipse(x, y, w / 2 + 16 * K + i * 7, h / 2 + 22 * K + i * 7, 0, 0, Math.PI * 2); ctx.stroke(); }
    }
  }

  function drawSanta(t) {
    const S = G.santa; if (!S) return;
    ctx.save(); ctx.translate(S.x, S.y + Math.sin(t * 4) * 6); ctx.scale(K, K);
    if (S.dir > 0) ctx.scale(-1, 1);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(200,160,90,.8)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-70, 4); ctx.lineTo(10, 10); ctx.stroke();
    ctx.font = '34px serif'; ctx.fillStyle = '#fff';
    ctx.fillText('🦌', -100, Math.sin(t * 8) * 3); ctx.fillText('🦌', -62, Math.sin(t * 8 + 1) * 3);
    ctx.fillStyle = '#b5121b'; ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(0, -6, 64, 30, 10); else ctx.rect(0, -6, 64, 30);
    ctx.fill();
    ctx.strokeStyle = '#ffd54a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-4, 30); ctx.lineTo(68, 30); ctx.quadraticCurveTo(76, 30, 74, 20); ctx.stroke();
    ctx.font = '30px serif'; ctx.fillText('🎅', 30, -12); ctx.font = '22px serif'; ctx.fillText('🎁', 54, -8);
    ctx.restore();
    if (Math.random() < .6) sparks.push({ x: S.x - S.dir * 70 * K, y: S.y + 20, vx: -S.dir * 30, vy: 20, life: .8, color: '#ffe066' });
  }

  function drawBoss(t, c) {
    const B = G.boss; if (!B) return;
    const y = bossY(), r = 40 * K * (c.boss === 2 ? 1.2 : 1);
    ctx.save(); ctx.translate(B.x, y + Math.sin(t * 2) * 4);
    // 手臂
    ctx.strokeStyle = '#5a3825'; ctx.lineWidth = 4 * K; ctx.lineCap = 'round';
    const up = B.mouth > 0 ? -1 : 0;
    ctx.beginPath(); ctx.moveTo(-r * .8, 0); ctx.lineTo(-r * 1.6, -r * (.5 - up * .5)); ctx.moveTo(r * .8, 0); ctx.lineTo(r * 1.6, -r * (.5 - up * .5)); ctx.stroke();
    const g = ctx.createRadialGradient(-r * .3, -r * .4, r * .1, 0, 0, r * 1.1);
    g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#9fb8d8');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, r * .55, r * 1.05, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -r * .35, r * .75, 0, Math.PI * 2); ctx.fill();
    // 生气的眉毛和眼睛
    ctx.fillStyle = '#e63946';
    ctx.beginPath(); ctx.arc(-r * .28, -r * .42, r * .11, 0, Math.PI * 2); ctx.arc(r * .28, -r * .42, r * .11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#1b263b'; ctx.lineWidth = 3.5 * K;
    ctx.beginPath(); ctx.moveTo(-r * .5, -r * .7); ctx.lineTo(-r * .12, -r * .55); ctx.moveTo(r * .5, -r * .7); ctx.lineTo(r * .12, -r * .55); ctx.stroke();
    ctx.fillStyle = '#1b263b';
    if (B.mouth > 0) { ctx.beginPath(); ctx.ellipse(0, -r * .08, r * .26, r * .17, 0, 0, Math.PI * 2); ctx.fill(); }
    else { ctx.beginPath(); ctx.moveTo(-r * .28, -r * .02); ctx.quadraticCurveTo(0, -r * .2, r * .28, -r * .02); ctx.stroke(); }
    ctx.fillStyle = '#f77f00'; ctx.beginPath(); ctx.moveTo(0, -r * .32); ctx.lineTo(r * .32, -r * .24); ctx.lineTo(0, -r * .18); ctx.fill();
    if (c.boss === 2) { ctx.font = `${r * .8}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('👑', 0, -r * 1.25); }
    ctx.restore();
  }

  function drawTurkey(s, t) {
    ctx.save(); ctx.scale(s / 46, s / 46);
    ctx.shadowColor = 'rgba(255,183,3,.75)'; ctx.shadowBlur = 20;
    ctx.fillStyle = '#f1f5f9'; ctx.beginPath(); ctx.ellipse(0, 13, 31, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(0, 13, 25, 6.5, 0, 0, Math.PI * 2); ctx.stroke();
    for (const d of [-1, 1]) {
      ctx.save(); ctx.scale(d, 1);
      ctx.fillStyle = '#9c4f1c'; ctx.beginPath(); ctx.ellipse(16, 2, 9, 7, -0.6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#f5e6c8'; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(21, -3); ctx.lineTo(27, -10); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(28, -11, 3.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2d6a4f'; ctx.beginPath(); ctx.ellipse(25, 14, 5, 2.4, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d62828'; ctx.beginPath(); ctx.arc(21, 15, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    const g = ctx.createRadialGradient(-7, -8, 2, 0, 0, 22);
    g.addColorStop(0, '#f7c873'); g.addColorStop(.55, '#cf7a2c'); g.addColorStop(1, '#8a4513');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 3, 20, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(120,55,15,.45)'; ctx.lineWidth = 1.5;
    for (const o of [-8, 0, 8]) { ctx.beginPath(); ctx.moveTo(o - 3, -8); ctx.quadraticCurveTo(o, 3, o - 2, 14); ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(-8, -5, 5, 2.5, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const ph = (t * 0.7 + i / 3) % 1, x0 = (i - 1) * 9, y0 = -14 - ph * 16;
      ctx.globalAlpha = (1 - ph) * .75;
      ctx.beginPath(); ctx.moveTo(x0, y0 + 8); ctx.bezierCurveTo(x0 - 5, y0 + 4, x0 + 5, y0, x0, y0 - 5); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawCoal(it, t) {
    const r = it.size * .56, halo = r * (4.2 + Math.sin(t * 7 + it.sway) * .5);
    ctx.drawImage(glowSprite('#ff3b30'), -halo / 2, -halo / 2, halo, halo);
    ctx.rotate(it.rot); ctx.lineJoin = ctx.lineCap = 'round';
    const line = pts => pts.forEach(([x, y], i) => i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r));
    const g = ctx.createLinearGradient(-r, -r, r, r);
    g.addColorStop(0, '#4a4450'); g.addColorStop(.5, '#1c1a20'); g.addColorStop(1, '#0c0b0f');
    ctx.beginPath(); line(COAL); ctx.closePath();
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = '#ffd9c7'; ctx.lineWidth = 3 * K; ctx.stroke();
    ctx.beginPath(); COAL_CRACKS.forEach(line);
    ctx.strokeStyle = '#ff5a1f'; ctx.lineWidth = 3.4 * K; ctx.stroke();
    ctx.strokeStyle = '#ffd08a'; ctx.lineWidth = 1.2 * K; ctx.stroke();
  }

  function drawItems(t) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const it of G.items) {
      if (it.boss) {
        const lx = clamp(it.x + it.vx * (PY - it.y) / it.vy, 20, W - 20), a = clamp(1 - (PY - it.y) / 500, .15, .7);
        ctx.fillStyle = `rgba(230,57,70,${a})`; ctx.beginPath(); ctx.ellipse(lx, PY + player.h / 2 + 8 * K, it.size * .55, 5 * K, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.save(); ctx.translate(it.x, it.y);
      ctx.fillStyle = '#fff'; // 表情会沿用画笔的透明度，不重设就会变成半透明
      if (it.type === 'snowball') {
        ctx.rotate(it.rot);
        const r = it.size / 2, g = ctx.createRadialGradient(-r * .3, -r * .3, r * .15, 0, 0, r);
        g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#a9c4e6');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(120,150,190,.5)'; ctx.beginPath(); ctx.arc(r * .28, r * .2, r * .17, 0, Math.PI * 2); ctx.arc(-r * .2, r * .35, r * .1, 0, Math.PI * 2); ctx.fill();
      } else if (it.type === 'coal') {
        drawCoal(it, t);
      } else if (it.type === 'power') {
        const r = (26 + Math.sin(t * 6 + it.sway) * 2) * K;
        ctx.fillStyle = 'rgba(138,230,162,.22)'; ctx.strokeStyle = '#8ae6a2'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = `${28 * K}px serif`; ctx.fillText(POW[it.power].e, 0, 2);
      } else if (it.type === 'turkey') {
        ctx.rotate(Math.sin(t * 3 + it.sway) * 0.12);
        drawTurkey(it.size * 1.15, t);
      } else {
        ctx.rotate(it.rot);
        if (it.type === 'star' || it.type === 'gold') { ctx.shadowColor = it.type === 'gold' ? '#ffc300' : '#ffe066'; ctx.shadowBlur = 22; }
        ctx.font = it.size + 'px serif'; ctx.fillText(DEF[it.type].e, 0, 0);
        if (it.type === 'gold') { ctx.shadowBlur = 0; ctx.font = `${18 * K}px serif`; ctx.fillText('✨', it.size * .4, -it.size * .4); }
      }
      ctx.restore();
    }
  }

  function drawFx(dt) {
    for (const s of sparks) {
      s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 400 * dt; s.life -= dt * 1.6;
      ctx.globalAlpha = Math.max(0, s.life); ctx.fillStyle = s.color; ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
    }
    sparks = sparks.filter(s => s.life > 0);
    ctx.font = `${Math.round(22 * K)}px "ZCOOL KuaiLe",sans-serif`; ctx.textAlign = 'center';
    for (const p of pops) {
      p.y -= 50 * dt; p.life -= dt * 1.1;
      ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.color; ctx.fillText(p.text, p.x, p.y);
    }
    pops = pops.filter(p => p.life > 0);
    if (banner && dt) { // 画面停住时（面板打开）不画，免得和面板标题叠在一起
      banner.life -= dt;
      ctx.globalAlpha = clamp(banner.life, 0, 1);
      ctx.font = `${clamp(W * .065, 22, 44)}px "ZCOOL KuaiLe",sans-serif`; ctx.fillStyle = '#ffd54a';
      ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 10;
      ctx.fillText(banner.text, W / 2, H * .4, W - 24);
      ctx.shadowBlur = 0;
      if (banner.life <= 0) banner = null;
    }
    ctx.globalAlpha = 1;
  }

  function drawOverlays(t, c) {
    if (G.feverT > 0) { ctx.fillStyle = `hsla(${(t * 120) % 360},80%,60%,.12)`; ctx.fillRect(0, 0, W, H); }
    if (G.pw.slow > 0) { ctx.fillStyle = 'rgba(120,180,255,.10)'; ctx.fillRect(0, 0, W, H); }
    if (c.blizzard) {
      const g = ctx.createLinearGradient(0, 0, 0, H * .55);
      g.addColorStop(0, 'rgba(215,228,250,.72)'); g.addColorStop(1, 'rgba(215,228,250,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * .55);
    }
    if (c.dark) {
      const r = clamp(Math.min(W, H) * .32, 140, 230) * (G.pw.wide > 0 ? 1.25 : 1), ly = PY - 50 * K;
      const g = ctx.createRadialGradient(player.x, ly, r * .35, player.x, ly, r * 1.5);
      g.addColorStop(0, 'rgba(2,6,20,0)'); g.addColorStop(1, 'rgba(2,6,20,.94)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.font = `${20 * K}px serif`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText('🏮', player.x, PY - player.h / 2 - 14 * K);
    }
  }

  // ---------- HUD ----------
  const hud = { lvl: $('lvl'), lives: $('lives'), time: $('time'), prog: $('prog'), progTxt: $('progTxt'), fev: $('fev'), chips: $('chips'), combo: $('combo') };
  let lastChips = '', lastProg = '';
  function drawHud() {
    if (!G) return;
    let prog, txt;
    if (G.mode === 'story') {
      const i = goalInfo();
      hud.lvl.textContent = `第 ${G.level + 1} 关`;
      hud.time.textContent = '⏱ ' + Math.ceil(G.time);
      prog = Math.min(100, i.cur / i.n * 100);
      txt = i.txt + (G.goalDone || (LEVELS[G.level].goal.type === 'score' && i.cur >= i.n) ? ' ✓' : '');
    } else {
      hud.lvl.textContent = '♾️ 无尽';
      const s = Math.floor(G.elapsed), best = store.get('xmas-best-endless');
      hud.time.textContent = '⏱ ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
      prog = Math.min(100, G.score / Math.max(best, 1) * 100);
      txt = `${G.score} 分 · 最高 ${best}`;
    }
    if (txt !== lastProg) { hud.progTxt.textContent = txt; lastProg = txt; }
    hud.prog.style.width = prog + '%';
    hud.lives.textContent = '❤️'.repeat(Math.max(0, G.lives));
    hud.fev.style.width = (G.feverT > 0 ? G.feverT / (6 + G.perk.feverT) : G.fever / FEVER_MAX) * 100 + '%';
    const chips = [];
    if (G.feverT > 0) chips.push('🎉 狂欢 ' + Math.ceil(G.feverT));
    for (const k in G.pw) if (G.pw[k] > 0) chips.push(POW[k].e + ' ' + Math.ceil(G.pw[k]));
    if (G.shields) chips.push('🛡️×' + G.shields);
    if (G.frozen > 0) chips.push('🥶 冻住');
    if (Math.abs(G.wind) > 30 * K) chips.push('🌬️ ' + (G.wind > 0 ? '→' : '←').repeat(Math.abs(G.wind) > 100 * K ? 2 : 1));
    const html = chips.map(s => `<span class="chip">${s}</span>`).join('');
    if (html !== lastChips) { hud.chips.innerHTML = html; lastChips = html; }
    hud.combo.textContent = G.combo >= 3 ? `🔥 ${G.combo} 连击 · x${mult()}` : '';
  }

  // ---------- 主循环 ----------
  let last = performance.now(), t = 0;
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    if (state === 'play') update(dt);
    const still = state === 'pause' || state === 'perk' || state === 'intro';
    const c = G ? cfg() : null;
    ctx.save();
    if (shake > 0) { shake -= dt; ctx.translate((Math.random() - .5) * 12, (Math.random() - .5) * 12); }
    drawBackground(t);
    drawSnow(still ? 0 : dt, c);
    if (G) { drawSanta(t); if (c.boss) drawBoss(t, c); drawItems(t); drawSled(t); drawOverlays(t, c); }
    drawSnow(still ? 0 : dt, c, true);
    drawFx(still ? 0 : dt);
    ctx.restore();
    drawHud();
    requestAnimationFrame(loop);
  }

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 250));
  resize();
  showMenu();
  snd.open(0);
  requestAnimationFrame(loop);
}
