// 圣诞币：所有页面共用的钱包、每日任务、签到和商店。要在 kit.js 之后引入。
// 数值都在前面几张表里：PAY 每局给多少，TASKS 每日任务，SIGN 签到，GOODS 商品和价格。
(() => {
  'use strict';
  const { store, dayKey, rng } = Kit, KEY = 'xmas-coins';

  // ---------- 每局结算给多少币；r 是游戏报上来的成绩 ----------
  const PAY = {
    catch: r => Math.min(r.endless ? 80 : 40, r.score / 30) + (r.stars || 0) * 2,
    merge: r => Math.min(80, r.score / 60),
    tree: r => r.daily ? (r.first ? 30 + Math.min(r.streak, 7) * 3 : 0) : r.gain * 8 || 1, // 闯关按新拿到的星星给，重玩只给 1 个
    ski: r => Math.min(80, r.score / 60),
    kart: r => [40, 30, 22, 16, 12, 8][r.rank - 1],
    snow: r => Math.min(120, (r.t / 14 + r.kills / 110 + r.bosses * 6 + (r.win ? 12 : 0)) * (1 + r.cold * .1)), // 撑得越久越多，寒冷每级多一成
    gomoku: r => r.win ? [8, 16, 30][r.level] : r.len >= 20 ? 3 : 0,
    go: r => r.win ? [12, 25, 40][r.level] * { 9: 1, 13: 1.4, 19: 2 }[r.size] * (1 - r.give * .06) : r.done ? 5 : 0, // 棋盘越大越多，让子越多越少，认输不给
    park: r => r.gain * 8 || 1, // 按新拿到的星星给，重玩只给 1 个
    moto: r => r.out ? 3 : [36, 28, 20, 13, 10, 8, 6, 5][r.rank - 1] * (1 + r.level * .3) + Math.min(12, r.kos * 2), // 名次加上打翻的人，没到终点只给 3 个
    mahjong: r => Math.min(60, r.rounds * 3) + (r.win ? 20 : 0), // 过一局 3 个，打通六圈再加 20
    dinner: r => r.endless ? Math.min(60, r.served * 1.5) : r.gain * 8 || 1, // 流水席按上了几道菜
    cat: r => r.gain * 8 || 1,
    watch: r => (r.win ? [15, 20, 25, 30, 35][r.night] : 3) + Math.min(10, r.found), // 越往后的夜班越值钱
    lion: r => [3, 8, 14, 20][r.grade] * (1 + r.level * .25), // 没跳完 3 个
    duo: r => r.solo ? r.win ? 10 : 4 : 6,
    salt: r => r.win ? [14, 24, 36][r.level] : r.min >= 5 ? 4 : 0, // 输了也打满 5 分钟的给 4 个
    wonder: r => r.first ? 10 : 0,
  };

  // ---------- 每日任务：每天从不同的游戏里各抽一个，共 3 个，同一天大家都一样 ----------
  // stat 是成绩里的哪一项；max 为真时只看单局最好的一次，否则一天里累加
  const TASKS = [
    { id: 'catch-n', game: 'catch', t: '接住 80 个东西', stat: 'caught', goal: 80, pay: 30 },
    { id: 'catch-combo', game: 'catch', t: '一局里连击 20 次', stat: 'combo', goal: 20, max: true, pay: 35 },
    { id: 'catch-win', game: 'catch', t: '通过 2 关', stat: 'win', goal: 2, pay: 35 },
    { id: 'merge-snow', game: 'merge', t: '合出一个雪人', stat: 'top', goal: 8, max: true, pay: 35 },
    { id: 'merge-n', game: 'merge', t: '一共拿到 1500 分', stat: 'score', goal: 1500, pay: 30 },
    { id: 'tree-n', game: 'tree', t: '点亮 2 棵树', stat: 'win', goal: 2, pay: 30 },
    { id: 'tree-day', game: 'tree', t: '点亮今天的每日一棵', stat: 'first', goal: 1, pay: 30 },
    { id: 'tree-3', game: 'tree', t: '拿一次三颗星', stat: 'three', goal: 1, pay: 35 },
    { id: 'ski-d', game: 'ski', t: '一次滑到 1000 米', stat: 'dist', goal: 1000, max: true, pay: 35 },
    { id: 'ski-flip', game: 'ski', t: '空翻 5 圈', stat: 'flips', goal: 5, pay: 35 },
    { id: 'ski-gift', game: 'ski', t: '捡 30 个礼物', stat: 'gifts', goal: 30, pay: 30 },
    { id: 'kart-n', game: 'kart', t: '跑完 2 场比赛', stat: 'done', goal: 2, pay: 30 },
    { id: 'kart-3', game: 'kart', t: '跑进前三名', stat: 'top3', goal: 1, pay: 35 },
    { id: 'kart-gift', game: 'kart', t: '捡 20 个礼物', stat: 'gifts', goal: 20, pay: 30 },
    { id: 'snow-k', game: 'snow', t: '打倒 400 个捣蛋鬼', stat: 'kills', goal: 400, pay: 30 },
    { id: 'snow-t', game: 'snow', t: '一局撑过 4 分钟', stat: 'min', goal: 4, max: true, pay: 35 },
    { id: 'snow-b', game: 'snow', t: '打败 2 个首领', stat: 'bosses', goal: 2, pay: 35 },
    { id: 'gomoku-n', game: 'gomoku', t: '和电脑下完 3 盘', stat: 'done', goal: 3, pay: 30 },
    { id: 'gomoku-win', game: 'gomoku', t: '赢 2 盘', stat: 'win', goal: 2, pay: 30 },
    { id: 'gomoku-hard', game: 'gomoku', t: '赢课代表或数学老师一盘', stat: 'hard', goal: 1, pay: 35 },
    { id: 'go-n', game: 'go', t: '和电脑下完 1 盘', stat: 'done', goal: 1, pay: 35 },
    { id: 'go-cap', game: 'go', t: '提掉 10 颗子', stat: 'cap', goal: 10, pay: 30 },
    { id: 'park-n', game: 'park', t: '停好 3 次车', stat: 'win', goal: 3, pay: 30 },
    { id: 'park-clean', game: 'park', t: '一下不碰，停好 2 次', stat: 'clean', goal: 2, pay: 35 },
    { id: 'park-3', game: 'park', t: '停车拿一次三颗星', stat: 'three', goal: 1, pay: 35 },
    { id: 'moto-n', game: 'moto', t: '跑完 2 场', stat: 'done', goal: 2, pay: 30 },
    { id: 'moto-ko', game: 'moto', t: '打翻 5 个对手', stat: 'kos', goal: 5, pay: 35 },
    { id: 'moto-3', game: 'moto', t: '跑进前三名', stat: 'top3', goal: 1, pay: 35 },
    { id: 'mahjong-n', game: 'mahjong', t: '一盘里过 4 局', stat: 'rounds', goal: 4, max: true, pay: 35 },
    { id: 'mahjong-hu', game: 'mahjong', t: '胡 1 次牌', stat: 'hu', goal: 1, pay: 30 },
    { id: 'dinner-n', game: 'dinner', t: '上 20 道菜', stat: 'served', goal: 20, pay: 30 },
    { id: 'dinner-p', game: 'dinner', t: '做出 8 道火候正好的菜', stat: 'perfect', goal: 8, pay: 35 },
    { id: 'cat-n', game: 'cat', t: '推下去 25 样东西', stat: 'broke', goal: 25, pay: 30 },
    { id: 'cat-3', game: 'cat', t: '拿一次三颗星', stat: 'three', goal: 1, pay: 35 },
    { id: 'watch-n', game: 'watch', t: '上报 8 处不对劲', stat: 'found', goal: 8, pay: 30 },
    { id: 'watch-w', game: 'watch', t: '熬到一次天亮', stat: 'win', goal: 1, pay: 35 },
    { id: 'lion-n', game: 'lion', t: '跳完 2 首', stat: 'win', goal: 2, pay: 30 },
    { id: 'lion-c', game: 'lion', t: '一首里连续踩准 40 下', stat: 'combo', goal: 40, max: true, pay: 35 },
    { id: 'duo-n', game: 'duo', t: '比完 1 场', stat: 'done', goal: 1, pay: 30 },
    { id: 'salt-w', game: 'salt', t: '打赢 1 局', stat: 'win', goal: 1, pay: 35 },
    { id: 'salt-k', game: 'salt', t: '打掉 40 个敌人', stat: 'kills', goal: 40, pay: 30 },
    { id: 'salt-g', game: 'salt', t: '占下 5 次盐井或瞭望塔', stat: 'grabs', goal: 5, pay: 30 },
    { id: 'wonder', game: 'wonder', t: '在场景里待满 1 分钟', stat: 'visit', goal: 1, pay: 20 },
  ];
  const GAMES = {
    catch: { n: '圣诞接礼物', url: 'catch.html' }, merge: { n: '圣诞大合成', url: 'merge.html' }, tree: { n: '点亮圣诞树', url: 'tree.html' },
    ski: { n: '雪橇滑雪', url: 'ski.html' }, kart: { n: '抽象赛车', url: 'kart.html' }, snow: { n: '雪球大作战', url: 'snow.html' },
    gomoku: { n: '课间五子棋', url: 'gomoku.html' }, go: { n: '池边围棋', url: 'go.html' }, park: { n: '小镇停车场', url: 'park.html' }, moto: { n: '暴力摩托', url: 'moto.html' },
    mahjong: { n: '街坊麻将', url: 'mahjong.html' }, dinner: { n: '年夜饭保卫战', url: 'dinner.html' }, cat: { n: '本喵没有推', url: 'cat.html' }, watch: { n: '夜班监控室', url: 'watch.html' },
    lion: { n: '舞狮鼓点', url: 'lion.html' }, duo: { n: '一屏两人', url: 'duo.html' }, salt: { n: '盐原烽火', url: 'salt.html' }, wonder: { n: '指尖星河', url: 'wonderland.html' },
  };
  const ALL_PAY = 50;                              // 三个任务全做完再给一份
  const SIGN = [10, 15, 20, 25, 30, 35, 60];       // 连续签到第 1 到 7 天，之后从头再来

  // ---------- 商品 ----------
  // item 用一次少一个；sled 雪橇颜色（接礼物和滑雪通用）；car 赛车；deco 首页装饰
  const GOODS = [
    { id: 'shield', type: 'item', game: 'catch', e: '🛡️', n: '开局护盾', d: '接礼物：开局多一层护盾', price: 30 },
    { id: 'hammer', type: 'item', game: 'merge', e: '🔨', n: '备用锤子', d: '大合成：开局多一把锤子', price: 30 },
    { id: 'torch', type: 'item', game: 'tree', e: '🔦', n: '备用提示', d: '圣诞树：3 次提示用完后还能再用', price: 20 },
    { id: 'rocket', type: 'item', game: 'ski', e: '🚀', n: '起步火箭', d: '滑雪：一出发就极速冲刺', price: 30 },
    { id: 'nitro', type: 'item', game: 'kart', e: '⚡', n: '满格加速', d: '赛车：起步就有 3 次加速', price: 30 },
    { id: 'kit', type: 'item', game: 'snow', e: '🎁', n: '起步礼包', d: '雪球大作战：开局先升 3 级', price: 30 },
    { id: 'bat', type: 'item', game: 'moto', e: '🏏', n: '开局球棒', d: '暴力摩托：出发时手里就有球棒', price: 30 },
    { id: 'ice', type: 'sled', n: '冰晶雪橇', d: '接礼物和滑雪都会换上', price: 150, c: ['#a8e8ff', '#3b9fd8', '#14507c'] },
    { id: 'aurora', type: 'sled', n: '极光雪橇', d: '接礼物和滑雪都会换上', price: 300, c: ['#7df0c0', '#3f7fe0', '#6a2fb0'] },
    { id: 'gold', type: 'sled', n: '黄金雪橇', d: '接礼物和滑雪都会换上', price: 500, c: ['#fff0a8', '#e8a92c', '#8a5208'] },
    { id: 'hotpot', type: 'car', e: '🍲', n: '火锅', d: '抽象赛车的新车，越开越烫', price: 300 },
    { id: 'ingot', type: 'car', e: '💰', n: '金元宝', d: '抽象赛车的新车，沉，但是快', price: 500 },
    { id: 'goldsnow', type: 'deco', e: '✨', n: '金色雪花', d: '首页下金色的雪', price: 200 },
    { id: 'firework', type: 'deco', e: '🎆', n: '小镇烟花', d: '首页的夜空会放烟花', price: 350 },
  ];
  const good = id => GOODS.find(g => g.id === id), MAX_ITEM = 9;

  // ---------- 存档：每次都从 localStorage 重新读，同时开几个标签页也不会互相覆盖 ----------
  // n 余额，items 道具数量，keep 先留着不用的道具，own 买过的，on 正在用的，day/prog/done 今天的任务，sign 签到
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, arr = v => Array.isArray(v) ? v : [];
  function load() {
    const s = obj(store.get(KEY, null));
    s.n = Math.max(0, Math.floor(s.n) || 0);
    for (const k of ['items', 'keep', 'on', 'prog', 'sign']) s[k] = obj(s[k]);
    for (const k of ['own', 'done']) s[k] = arr(s[k]);
    if (s.day !== dayKey()) { s.day = dayKey(); s.prog = {}; s.done = []; }
    return s;
  }
  const subs = new Set();
  const tell = () => subs.forEach(f => f());
  const save = s => { store.set(KEY, s); tell(); };

  function today() {
    const r = rng(dayKey() * 7 + 3), pool = TASKS.slice(), out = [];
    while (out.length < 3) { const t = pool[Math.floor(r() * pool.length)]; out.push(t); for (let i = pool.length; i--;) if (pool[i].game === t.game) pool.splice(i, 1); }
    return out;
  }

  // ---------- 结算 ----------
  let using = new Set(); // 这一局已经拿出来用的道具；没打完就重开不会再扣一个
  function settle(game, r) {
    using = new Set();
    const s = load(), tasks = today(), done = [];
    let coins = Math.round(PAY[game](r)); if (!(coins > 0)) coins = 0;
    s.n += coins;
    for (const t of tasks) {
      if (t.game !== game || s.done.includes(t.id)) continue;
      const v = +r[t.stat] || 0, p = s.prog[t.id] || 0; s.prog[t.id] = Math.min(t.goal, t.max ? Math.max(p, v) : p + v);
      if (s.prog[t.id] < t.goal) continue;
      s.done.push(t.id); s.n += t.pay; done.push({ t: `每日任务：${t.t}`, pay: t.pay });
      if (tasks.every(x => s.done.includes(x.id))) { s.n += ALL_PAY; done.push({ t: '今天的任务全做完了', pay: ALL_PAY }); }
    }
    save(s);
    return { coins, done, n: s.n };
  }

  // ---------- 界面小块 ----------
  const icon = '<i class="coin" role="img" aria-label="圣诞币"></i>'; // 不用 🪙：Windows 10 显示不出来
  function finish(game, r) { // 放进结算面板的一段 html
    const e = settle(game, r), line = e.done.map(d => `<span class="earn-task">✅ ${d.t} <b>+${d.pay}</b></span>`).join('');
    return e.coins || line ? `<div class="earn"><span class="earn-n">${icon}<b>+${e.coins}</b> 圣诞币<small>现在有 ${e.n}</small></span>${line}</div>` : '';
  }
  const bagText = (g, s) => `${g.e} ${g.n} ×${s.items[g.id]}<small>${s.keep[g.id] ? '先留着' : '下一局用'}</small>`;
  function bag(game) { // 菜单和结算面板里的「下一局用不用道具」开关；没有道具时不显示
    const g = GOODS.find(x => x.type === 'item' && x.game === game), s = load();
    return s.items[g.id] > 0 ? `<button class="bag${s.keep[g.id] ? '' : ' on'}" data-bag="${g.id}" aria-pressed="${!s.keep[g.id]}">${bagText(g, s)}</button>` : '';
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-bag]'); if (!b) return;
    const g = good(b.dataset.bag), s = load(); s.keep[g.id] = !s.keep[g.id]; save(s);
    b.classList.toggle('on', !s.keep[g.id]); b.setAttribute('aria-pressed', !s.keep[g.id]); b.innerHTML = bagText(g, s);
  });
  function toast(html) {
    const d = document.createElement('div'); d.className = 'coin-toast'; d.setAttribute('role', 'status'); d.innerHTML = html;
    document.body.append(d); setTimeout(() => d.remove(), 4200);
  }

  window.Coins = {
    GOODS, GAMES, ALL_PAY, SIGN, icon, good, finish, bag, toast,
    get n() { return load().n; },
    on(f) { subs.add(f); f(); },

    // ---------- 道具 ----------
    count(id) { return load().items[id] || 0; },
    // 开局时调用：有这个道具、又没选「先留着」就用掉一个，返回真
    use(id) {
      if (using.has(id)) return true;
      const s = load(); if (!(s.items[id] > 0) || s.keep[id]) return false;
      s.items[id]--; using.add(id); save(s); return true;
    },
    take(id) { const s = load(); if (!(s.items[id] > 0)) return false; s.items[id]--; save(s); return true; }, // 用到时才扣，每次一个

    // ---------- 商店 ----------
    owned(id) { return load().own.includes(id); },
    active(id) { const g = good(id), s = load(); return s.own.includes(id) && (g.type === 'sled' ? s.on.sled === id : g.type === 'car' || !!s.on[id]); },
    get sled() { const s = load(), g = good(s.on.sled); return g && s.own.includes(g.id) ? g.c : null; }, // 正在用的雪橇颜色 [亮, 中, 暗]
    buy(id) {
      const g = good(id), s = load(); if (s.n < g.price) return false;
      if (g.type === 'item') { if ((s.items[id] || 0) >= MAX_ITEM) return false; s.items[id] = (s.items[id] || 0) + 1; }
      else { if (s.own.includes(id)) return false; s.own.push(id); if (g.type === 'sled') s.on.sled = id; else if (g.type === 'deco') s.on[id] = true; }
      s.n -= g.price; save(s); return true;
    },
    spend(n) { const s = load(); if (!(n > 0) || s.n < n) return false; s.n -= n; save(s); return true; }, // 游戏里自己的永久强化用
    full(id) { return (load().items[id] || 0) >= MAX_ITEM; },
    toggle(id) { const g = good(id), s = load(); if (g.type === 'sled') s.on.sled = s.on.sled === id ? '' : id; else s.on[id] = !s.on[id]; save(s); },

    // ---------- 任务和签到 ----------
    get tasks() { const s = load(); return today().map(t => ({ ...t, cur: s.prog[t.id] || 0, ok: s.done.includes(t.id) })); },
    get sign() { // day：今天是连续第几天（1 到 7）；ok：今天签过了
      const { sign } = load(), ok = sign.day === dayKey(), run = ok ? sign.run : sign.day === dayKey(-1) ? sign.run + 1 : 1;
      return { ok, run, day: (run - 1) % 7 + 1, pay: SIGN[(run - 1) % 7] };
    },
    signIn() { const x = window.Coins.sign; if (x.ok) return 0; const s = load(); s.sign = { day: dayKey(), run: x.run }; s.n += x.pay; save(s); return x.pay; },
  };
  addEventListener('storage', e => { if (!e.key || e.key === KEY) tell(); });
  addEventListener('pageshow', e => { if (e.persisted) tell(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tell(); }); // 放了一夜的页面回来时换成新一天的任务
})();
