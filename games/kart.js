(() => {
  'use strict';
  const { $, clamp, store, esc, HOME } = Kit;
  const cv = $('c'), ctx0 = cv.getContext('2d'), panel = $('panel');
  let g = ctx0; // 当前画在哪块画布上（选车时的小图也用同一套画法）
  const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t;
  const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
  const fmt = s => { s = Math.max(0, s); const m = Math.floor(s / 60), r = s - m * 60; return `${m}:${r < 10 ? '0' : ''}${r.toFixed(1)}`; };

  // ---------- 声音：开关和背景音乐在 shared/ 里，这里只写自己的音效 ----------
  const snd = Kit.sound(panel), { seq, slide, toggleHtml } = snd;
  let eng = null;
  const sfx = {
    beep: hi => seq([hi ? 988 : 494], .14, 'square', .07),
    gift: n => seq([440 * Math.pow(2, ([72, 74, 76, 79, 81, 84][Math.min(n, 5)] - 69) / 12)], .07), // 连着吃，音一个比一个高（和雪橇滑雪一样）
    bump: () => slide(160, 70, .18, 'square', .1),
    crash: () => { seq([260, 196, 147, 110], .06, 'square', .1); slide(900, 120, .4, 'sawtooth', .05); },
    boost: () => { seq([330, 440, 587, 784, 1047], .04, 'sawtooth', .06); slide(200, 1200, .6, 'sine', .08); },
    boing: () => { slide(180, 720, .22, 'sine', .2); slide(720, 260, .3, 'sine', .14, .2); },
    quack: () => { slide(620, 380, .14, 'square', .07); slide(600, 360, .14, 'square', .07, .18); },
    q: () => seq([523, 659, 784, 1047, 784, 1047], .05, 'square', .06),
    lap: () => seq([523, 659, 784, 1047], .08),
    win: () => seq([523, 659, 784, 1047, 0, 784, 1047, 1319], .1),
    lose: () => seq([392, 370, 349, 330, 0, 262], .16, 'sawtooth', .07),
  };
  function engine(on, pct = 0, boost = 0) { // 引擎声：转速跟着车速走
    const actx = snd.ac; if (!actx || !snd.on) { if (eng) eng.v.gain.setTargetAtTime(0, actx.currentTime, .05); return; }
    try {
      if (!eng) { const o = actx.createOscillator(), o2 = actx.createOscillator(), f = actx.createBiquadFilter(), v = actx.createGain(); o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 700; v.gain.value = 0; o.connect(f); o2.connect(f); f.connect(v).connect(snd.out); o.start(); o2.start(); eng = { o, o2, v, f }; }
      const t = actx.currentTime, hz = 46 + pct * 120 + boost * 40;
      eng.o.frequency.setTargetAtTime(hz, t, .06); eng.o2.frequency.setTargetAtTime(hz * .503, t, .06); eng.f.frequency.setTargetAtTime(500 + pct * 900, t, .1);
      eng.v.gain.setTargetAtTime(on ? .028 + pct * .018 : 0, t, .08);
    } catch (e) {}
  }

  // ---------- 车、选手和各种抽象事件 ----------
  const CARS = [
    { id: 'tub', n: '浴缸', d: '稳，泡泡多', acc: .5, top: 1, steer: 1, gift: 1, bt: 1 },
    { id: 'cart', n: '购物车', d: '起步快、转得灵，跑不太快', acc: .78, top: .94, steer: 1.28, gift: 1, bt: 1 },
    { id: 'sofa', n: '沙发', d: '很快，转弯像搬家', acc: .42, top: 1.07, steer: .8, gift: 1, bt: 1 },
    { id: 'tree', n: '圣诞树', d: '礼物攒得快，加速更久', acc: .5, top: .97, steer: 1, gift: 1.5, bt: 1.4 },
    { id: 'toilet', n: '马桶', d: '加速就是冲水，一冲冲很久', acc: .55, top: .99, steer: 1.02, gift: 1.05, bt: 1.35 },
    { id: 'fish', n: '咸鱼', d: '横着开，翻身全靠捡礼物', acc: .6, top: .95, steer: 1.12, gift: 1.4, bt: 1.1 },
    { id: 'chair', n: '电竞椅', d: '转得最灵，带滚轮', acc: .66, top: .96, steer: 1.32, gift: 1, bt: 1 },
    { id: 'melon', n: '半个西瓜', d: '滚起来很快，就是不好拐', acc: .46, top: 1.05, steer: .84, gift: 1, bt: 1.05 },
    { id: 'cooker', n: '电饭煲', d: '起步要先煮一会儿，熟了最快', acc: .34, top: 1.08, steer: .9, gift: 1, bt: 1 },
    { id: 'case', n: '行李箱', d: '起步快，说走就走', acc: .76, top: .95, steer: 1.15, gift: 1.1, bt: 1 },
    { id: 'bed', n: '床', d: '躺着开，加速也躺着', acc: .48, top: 1, steer: .95, gift: 1.2, bt: 1.3 },
    { id: 'goose', n: '大白鹅', d: '各项都不错，就是爱叫', acc: .62, top: 1.01, steer: 1.08, gift: .95, bt: 1 },
    { id: 'santa', n: '圣诞老人', d: '他抱着你跑，礼物管够', acc: .58, top: 1.02, steer: 1, gift: 1.3, bt: 1.1 },
    { id: 'snowman', n: '雪人', d: '你就是雪人的头，滚着走', acc: .5, top: 1, steer: .95, gift: 1, bt: 1.25 },
    { id: 'turkey', n: '烤火鸡', d: '刚出炉，还冒着热气', acc: .52, top: 1.04, steer: .92, gift: 1.1, bt: 1 },
    { id: 'reindeer', n: '驯鹿', d: '倒着跑也很快', acc: .7, top: 1.02, steer: 1.1, gift: .9, bt: .95 },
    { id: 'house', n: '姜饼屋', d: '整栋房子开走，从烟囱探头', acc: .4, top: 1, steer: .88, gift: 1.45, bt: 1.25 },
    { id: 'sock', n: '圣诞袜', d: '袜子里塞满了礼物', acc: .64, top: .97, steer: 1.18, gift: 1.35, bt: 1 },
    { id: 'hotpot', n: '火锅', d: '越开越烫，加速冲得久', acc: .6, top: 1.02, steer: .98, gift: 1.1, bt: 1.35, shop: 1 }, // shop：要用圣诞币解锁
    { id: 'ingot', n: '金元宝', d: '沉，起步慢，跑起来很快', acc: .42, top: 1.08, steer: .94, gift: 1.2, bt: 1.05, shop: 1 },
  ];
  const RIVALS = [
    { n: '雪人', who: 'snowman', car: 'fridge', col: '#dff3ff', f: .8 },
    { n: '企鹅', who: 'penguin', car: 'slipper', col: '#ffb3c7', f: .83 },
    { n: '姜饼人', who: 'ginger', car: 'cart', col: '#ffcf3d', f: .86 },
    { n: '驯鹿', who: 'deer', car: 'sofa', col: '#7b5cff', f: .885 },
    { n: '圣诞老人', who: 'santa', car: 'gift', col: '#e8394a', f: .91 },
  ];
  const FX = {
    flip: { n: '方向盘装反了', d: '左就是右，右就是左', ic: '🙃' },
    roll: { n: '世界开始转圈', d: '别晕，晕了也没用', ic: '🌀' },
    upside: { n: '天地颠倒', d: '倒过来了，方向键也跟着倒了', ic: '🔄' },
    cube: { n: '万物皆方块', d: '显卡说它尽力了', ic: '🟪' },
    noodle: { n: '路变成了面条', d: '它自己在扭', ic: '🍜' },
    duck: { n: '巨型鸭子过马路', d: '嘎', ic: '🦆' },
    gray: { n: '默片时代', d: '连音乐都慢了', ic: '🎞️' },
    rocket: { n: '全员起飞', d: '所有人速度 ×1.4', ic: '🚀' },
    reverse: { n: '对手开始倒车', d: '他们也不知道为什么', ic: '⏪' },
    wire: { n: '贴图加载失败', d: '只剩线框了', ic: '📐' },
    giant: { n: '你的车变大了', d: '很大，非常大', ic: '🐘' },
    tiny: { n: '你的车缩小了', d: '能从缝里钻过去', ic: '🐜' },
    gifts: { n: '天降礼物', d: '前面全是礼物，快捡', ic: '🎁' },
    moon: { n: '重力请假了', d: '一蹦一蹦的，蹦起来能躲开障碍', ic: '🌙' },
  };
  const FXK = Object.keys(FX), FX_T = 7.5;
  // 弹幕文案：{n} 换成对手的名字，{c} 换成你开的车
  const DM = {
    start: ['来了来了', '前排', '开始了开始了', '{c}也能上赛道？', '我压{c}赢', '我压雪人赢', '系好安全带（没有）', '这起跑我给满分', '坐稳了家人们', '驾照呢？', '主播今天开{c}', '赛前检查：没检查'],
    pass: ['超！', '这波超车很抽象', '对手：？', '不讲武德', '666', '让一让让一让', '超了，但没完全超', '泰裤辣', '过去了过去了', '{c}超车，建议载入史册', '对手陷入沉思', '后视镜里见', '就这？', '借过一下谢谢', '名次 +1，头发 -1', '有点东西'],
    passed: ['被超了家人们', '急了急了', '稳住别急', '这都能被超？', '不急，下一圈', '让他先跑一会儿', '他是不是开挂', '战术性落后', '礼让行人（车）', '主播：我故意的', '后面的别挤', '追啊！', '没事，风景不错'],
    crash: ['人没事，车也没事，路有事', '这是战术碰撞', '啊？', '刚才发生了什么', '物理引擎下班了', '雪人：我站着也有错？', '保险公司已读不回', '{c}：疼', '这也能撞上', '刹车是摆设吗', '精准命中', '交警正在赶来', '眼睛：我看见了 手：我没有', '哈哈哈哈哈', '路障：又是你', '碰瓷现场'],
    boost: ['起飞', '芜湖', '油门焊死', '冲冲冲', '这就是{c}的速度吗', '风好大', '发型没了', '别眨眼', '推背感来了', '{c}：我也不想这么快', '超速了超速了', '尾气都追不上'],
    gift: ['礼物 +1', '谢谢老板', '拆开是加速', '圣诞老人发的', '又白嫖一个', '里面是袜子吧', '见者有份', '全都要', '快递签收'],
    steal: ['礼物被{n}抢了', '手慢无', '{n}：谢谢你的礼物', '那是我的！', '{n}你礼貌吗', '{n}连吃带拿', '报警了，{n}抢东西', '{n}：先到先得'],
    rboost: ['{n}开加速了', '{n}也会加速？', '后面有车起飞了', '{n}：芜湖', '{n}急了', '小心{n}', '{n}踩的是火箭吧'],
    lap: ['才第二圈？', '天怎么换颜色了', '第二圈了，方向感还在吗', '刚才那棵树我见过', '绕回来了', '熟悉的弯道，熟悉的撞', '进度条过半（大概）'],
    last: ['最后一圈！！！', '冲啊！！！', '决战时刻', '加速别省了', '我不敢看了', '心跳比车快', '快到了，这次没骗你', '全体起立'],
    win: ['冠军！！！', '{c}夺冠，合理吗', '泪目', '名场面', '恭喜恭喜', '已截图', '奖杯是空气', '这也能赢？'],
    fin: ['到了到了', '重在参与', '下次一定', '虽败犹荣', '辛苦了{c}', '再来一局', '完赛就是胜利', '至少开回来了'],
    first: ['第一！别回头', '前面没人了，好安静', '领跑的感觉如何', '主播别飘', '后面五个在骂你', '稳住，我们能赢', '第一名压力好大'],
    tail: ['倒数第一也是第一', '后面没人，很安全', '主播在压轴', '慢慢开，不赶时间', '给对手一点面子', '从这里看风景最好', '逆袭剧本已就位'],
    fx: ['？？？', '又来？', '这很抽象', '策划出来挨打', '我愿称之为艺术', '好好好', '经典抽象', '合理，非常合理', '谁写的代码', '我就眨了下眼', '这是正经比赛吗', '见怪不怪了', '救命哈哈哈哈'],
    idle: ['我是谁我在哪', '赛车，但不完全是赛车', '圣诞老人表示看不懂', '这游戏有规则吗', '方向盘呢', '雪人在开冰箱？', '打卡', '前排围观', '好家伙', '弹幕护体', '主播开慢点', '这是什么车', '画面很高级（大概）',
      '开{c}上路要驾照吗', '{c}百公里几个油', '{c}：我只是路过', '同款{c}哪里买', '{c}年检过了吗', '企鹅开的是拖鞋', '驯鹿坐沙发上了', '姜饼人别掉渣', '驯鹿不拉雪橇来赛车？', '圣诞老人今天不上班吗', '冰箱里有吃的吗',
      '圣诞快乐！', '下雪了吗', '有人在看吗', '我妈问我在看什么', '路过，点个赞', '那棵树在看我', '那只眼睛什么意思', '广告牌说得对', '导航：请掉头', '导航已放弃治疗', '左转，不对，右转', '这弯是人修的？', '建议反复观看',
      '主播手法很迷', '学会了，下次不学了', '看困了，又看醒了', '哈哈哈哈哈哈', '笑死', '绷不住了', '有一说一，挺快', '不懂就问，这是哪', '科学解释不了', '牛顿：别叫我', '遥遥领先（指弹幕）', '弹幕比车快', '前面的弹幕等等我', '我是弹幕，我也在赛车', '高能预警（骗你的）', '下次还来', '谁在按喇叭', '外卖到哪了', '电量 1%，坚持看完', '已经看了三遍'],
  };
  // 每种抽象事件自己的弹幕
  const DM_FX = {
    flip: ['左是右，右是左', '手和脑子打起来了', '我分不清左右了', '反着开就对了'],
    roll: ['晕了晕了', '洗衣机模式', '扶我一下', '早饭要出来了'],
    upside: ['血液冲上头', '澳大利亚赛道', '把手机倒过来看', '蝙蝠视角'],
    cube: ['像素级还原', '显卡冒烟了', '回到 1995', '积木成精了'],
    noodle: ['加个蛋', '这路煮过头了', '老板，不要香菜', '路：我扭一下'],
    duck: ['嘎', '嘎嘎嘎', '鸭子先行', '好大一只鸭', '鸭：看什么看'],
    gray: ['百年老片', '颜色欠费了', '梦回默片', '电视坏了？'],
    rocket: ['起飞起飞起飞', '交警追不上', '地球再见', '集体超速'],
    reverse: ['他们忘拿东西了？', '倒车，请注意', '对手：我回家了', '逆行扣几分'],
    wire: ['贴图还在路上', '皇帝的新赛道', '网速不行啊', '省流版画面'],
    giant: ['让开，大车来了', '{c}吃胖了', '巨型{c}降临', '车道：我装不下'],
    tiny: ['车呢？', '蚂蚁视角', '洗缩水了', '迷你{c}好可爱'],
    gifts: ['发财了！', '全都要全都要', '圣诞老人清仓', '捡不过来了'],
    moon: ['一蹦一蹦', '牛顿请假了', '月球赛道', '我也想跳'],
  };
  const BOARDS = ['别急', '前方弯道（大概）', '请勿抽象驾驶', '你超速了 但没关系', '这里本来有广告', '左转是右', '加油 不是那个油', '圣诞快乐？', '路是直的 是你歪了', '注意 鸭子', '已读不回', '赢了也没奖', '真的有终点吗', '快到了（骗你的）'];
  const TITLES = ['抽象之王 👑', '抽象大师', '有点抽象', '略懂抽象', '还挺具象', '具象本象'];
  const THEMES = [
    { sky: ['#6a5cff', '#ffb3c1'], sun: ['#fff3a0', '#ff6fa3'], mtn: '#9b86ff', cap: '#ffffff', grass: ['#f7f3ff', '#ebe4ff'], road: ['#5d5a8a', '#56537f'], rumble: ['#ff5d8f', '#ffffff'], lane: '#ffffff', fog: '#ffc4d2', tree: ['#2fbf8f', '#22a37a'] },
    { sky: ['#1fb5c9', '#fff1b0'], sun: ['#ffe08a', '#ff7a59'], mtn: '#3fa0b0', cap: '#ffffff', grass: ['#fffdf7', '#eef8f6'], road: ['#4b5a6a', '#455364'], rumble: ['#ffb703', '#2a7fd4'], lane: '#ffffff', fog: '#fff1b0', tree: ['#ff6f91', '#e2557a'] },
    { sky: ['#07061c', '#5b1a8a'], sun: ['#ffd23f', '#ff2e93'], mtn: '#24105a', cap: '#00f5d4', grass: ['#16133a', '#1d1948'], road: ['#2c2758', '#27224f'], rumble: ['#00f5d4', '#f15bb5'], lane: '#fee440', fog: '#4a1a72', tree: ['#00d9b8', '#00b39a'] },
  ];
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  for (const T of THEMES) T.c = { grass: T.grass.map(hex), road: T.road.map(hex), rumble: T.rumble.map(hex), lane: hex(T.lane), fog: hex(T.fog) };
  const mix = (a, b, f) => `rgb(${a[0] + (b[0] - a[0]) * f | 0},${a[1] + (b[1] - a[1]) * f | 0},${a[2] + (b[2] - a[2]) * f | 0})`;

  // ---------- 赛道：一段一段拼起来，每段有弯度和高度 ----------
  const RESPAWN = { cone: 20, snow: 20 }; // 撞飞的路障过多少秒回来；礼物和问号箱被拿走后空一圈（见 nextPass）
  const SEG = 200, RW = 2000, LAPS = 3, MAXV = SEG * 60, CW = .4, LN = [-.62, 0, .62];
  let segs = [], N = 0, L = 0, DRAW = 220;
  const lastY = () => segs.length ? segs[segs.length - 1].p2.world.y : 0;
  const pt = (y, z) => ({ world: { y, z }, camera: {}, screen: {} });
  function addSeg(curve, y) { const n = segs.length; segs.push({ i: n, p1: pt(lastY(), n * SEG), p2: pt(y, (n + 1) * SEG), curve, band: Math.floor(n / 3) % 2, sprites: [], items: [], cars: [], clip: 0 }); }
  const easeIn = (a, b, p) => a + (b - a) * p * p, easeIO = (a, b, p) => a + (b - a) * (-Math.cos(p * Math.PI) / 2 + .5);
  function road(enter, hold, leave, curve, hill) {
    const y0 = lastY(), y1 = y0 + hill * SEG, tot = enter + hold + leave;
    for (let n = 0; n < enter; n++) addSeg(easeIn(0, curve, n / enter), easeIO(y0, y1, n / tot));
    for (let n = 0; n < hold; n++) addSeg(curve, easeIO(y0, y1, (enter + n) / tot));
    for (let n = 0; n < leave; n++) addSeg(easeIO(curve, 0, n / leave), easeIO(y0, y1, (enter + hold + n) / tot));
  }
  function build() {
    segs = [];
    road(0, 70, 0, 0, 0);
    road(30, 40, 30, 0, 18);
    road(25, 50, 25, -3, 0);
    road(25, 25, 25, 4, -14);
    road(25, 25, 25, -4, 8);
    road(50, 80, 50, 2.5, 26);
    road(20, 20, 20, 0, -26);
    for (let k = 0; k < 6; k++) road(10, 10, 10, 0, k % 2 ? -5 : 5);
    road(25, 60, 25, -5, 0);
    road(25, 25, 25, 5, 18);
    road(25, 25, 25, -5, -18);
    road(40, 90, 40, 0, 0);
    road(50, 50, 50, 3.5, -22);
    road(25, 25, 25, -6, 0);
    road(25, 25, 25, 6, 0);
    road(40, 50, 40, 0, 34);
    road(100, 100, 100, -2, -lastY() / SEG);
    N = segs.length; L = N * SEG;
    // 路边：三角形的树、糖果杖、广告牌、抽象雕塑、会看着你的大眼睛
    const side = () => Math.random() < .5 ? -1 : 1;
    for (let n = 8; n < N; n += 2 + (Math.random() * 4 | 0)) segs[n].sprites.push({ t: 'tree', o: side() * rnd(1.3, 3.6), s: rnd(.8, 1.4), k: Math.random() * 2 | 0 });
    for (let n = 20; n < N; n += 9 + (Math.random() * 8 | 0)) segs[n].sprites.push({ t: 'candy', o: side() * rnd(1.15, 1.3), s: 1 });
    let b = 0; for (let n = 45; n < N - 10; n += 70 + (Math.random() * 40 | 0)) segs[n].sprites.push({ t: 'board', o: (b++ % 2 ? 1 : -1) * 1.45, s: 1, txt: pick(BOARDS), c: pick(['#ff4d8d', '#4b3a9a', '#00b39a', '#ff9f1c']) });
    for (let n = 30; n < N; n += 40 + (Math.random() * 40 | 0)) segs[n].sprites.push({ t: 'art', o: side() * rnd(1.6, 2.8), s: rnd(.9, 1.3), parts: Array.from({ length: 2 + (Math.random() * 3 | 0) }, () => ({ k: pick(['cube', 'ball', 'cone', 'ring']), c: pick(['#ff7ab6', '#5ef0d8', '#ffd54a', '#b69cff', '#ff9f1c']), s: rnd(.5, .9) })) });
    for (let n = 160; n < N; n += 260 + (Math.random() * 120 | 0)) segs[n].sprites.push({ t: 'eye', o: side() * 1.7, s: 1, seed: Math.random() * 9 });
    segs[0].sprites.push({ t: 'gate', o: 0, s: 1 });
    // 路上：礼物（攒加速）、路锥、雪人、问号箱（触发抽象事件）
    for (let n = 110; n < N - 20; n += 16 + (Math.random() * 16 | 0)) {
      const r = Math.random(), ln = pick(LN);
      if (r < .36) { for (let k = 0; k < 3; k++) segs[n + k * 6].items.push({ t: 'gift', o: ln, w: .24 }); n += 12; }
      else if (r < .58) segs[n].items.push({ t: 'cone', o: ln, w: .22, bad: 1 });
      else if (r < .74) segs[n].items.push({ t: 'snow', o: ln, w: .34, bad: 2 });
      else if (r < .87) segs[n].items.push({ t: 'q', o: ln, w: .3 });
      else { const open = pick(LN); for (const l of LN) if (l !== open) segs[n].items.push({ t: 'cone', o: l, w: .22, bad: 1 }); }
    }
  }
  const idxAt = z => Math.floor((((z % L) + L) % L) / SEG) % N, segAt = z => segs[idxAt(z)];
  const wrapDz = dz => (((dz % L) + L * 1.5) % L) - L / 2;

  // ---------- 投影 ----------
  let W = 0, H = 0, DPR = 1, Y0 = 0, K = 1, camH = 1000, pZ = 800; const depth = 1 / Math.tan(50 * Math.PI / 180);
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight; cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    // 地平线放高些，路面多占点画面；路宽（也就是车的大小）同时受屏幕宽和高限制，宽屏上车不会大到挡住路
    const port = H > W * 1.05; Y0 = H * (port ? .45 : .4); K = H * (port ? .84 : .9) - Y0;
    const half = Math.min(W * (port ? .775 : .525), H * .36);
    camH = clamp(RW * K / half, 450, 3600); pZ = camH * depth; DRAW = W * H > 1.6e6 ? 240 : 200;
  }
  function proj(p, cx, cy, cz) { const c = p.camera, s = p.screen; c.y = p.world.y - cy; c.z = p.world.z - cz; s.scale = depth / c.z; s.x = W / 2 + s.scale * -cx * K; s.y = Y0 - s.scale * c.y * K; s.w = s.scale * RW * K; }

  // ---------- 状态 ----------
  const locked = i => !!CARS[i].shop && !Coins.owned(CARS[i].id);
  let state = 'menu', G = null, carIdx = clamp(store.get('xmas-kart-car', 0) | 0, 0, CARS.length - 1), now = 0;
  if (locked(carIdx)) carIdx = 0;
  function newRace() {
    build();
    const P = { me: 1, n: '你', who: 'me', car: CARS[carIdx].id, d: 0, o: 0, v: 0, st: 0, boost: 0, charge: 1, spin: 0, hit: 0, air: 0, fin: 0, gifts: 0, chain: 0, chainT: 0 };
    const ai = RIVALS.map((r, i) => ({ ...r, d: SEG * (3 + Math.floor((i + 1) / 2) * 3) + (4 - i) * SEG * .6, o: LN[[2, 0, 2, 0, 1][i]], lane: LN[[2, 0, 2, 0, 1][i]], v: 0, think: rnd(.3), stun: 0, charge: 0, boost: 0, fin: 0, seg: null }));
    G = { P, ai, all: [P, ...ai], t: 0, lap: 1, rank: 6, rankCd: 0, fx: null, fxT: 0, fxId: '', fxNext: rnd(8, 11), fxLast: [], sky: 0, shake: 0, dmT: rnd(2, 3), fin: 0, count: 0, sparks: [] };
  }

  // ---------- 弹幕和横幅 ----------
  const DMC = ['#ffffff', '#ffd54a', '#5ef0d8', '#ff9ec4', '#b69cff', '#9dff8a'];
  let dmSaid = []; const dmRows = [];
  // 从一组文案里挑一句最近没出现过的；全都说过就随便挑
  function dmPick(pool, name) {
    const ok = pool.filter(t => !dmSaid.includes(t)), t = pick(ok.length ? ok : pool);
    dmSaid = [t, ...dmSaid].slice(0, 30); return t.replace('{n}', name || '').replace('{c}', CARS[carIdx].n);
  }
  // 这一行还要等多少毫秒才能再放一条：上一条得先整条进屏幕，新的一条也不能在半路追上它
  function dmWait(r, w, dur) {
    const p = dmRows[r]; if (!p || !p.el.isConnected) return 0;
    const t = p.a.currentTime || 0;
    return Math.max(p.delay + p.dur * (p.w + 50) / (p.W + p.w + 40), p.delay + p.dur - dur * W / (W + w + 40)) - t;
  }
  function dm(pool, n = 1, name) {
    if (state !== 'race' && state !== 'fin') return;
    const box = $('dm'), rows = Math.max(3, Math.floor(box.clientHeight / 28)); let at = 0;
    for (let k = 0; k < n; k++) {
      const el = document.createElement('span'); el.textContent = dmPick(pool, name); el.style.color = pick(DMC); box.append(el);
      const w = el.offsetWidth, dur = rnd(5200, 7600), wait = Array.from({ length: rows }, (_, r) => dmWait(r, w, dur));
      const free = wait.map((_, r) => r).filter(r => wait[r] <= at), row = free.length ? pick(free) : wait.indexOf(Math.min(...wait)), delay = Math.max(at, wait[row]);
      if (delay > at + 1800) { el.remove(); continue; } // 屏幕满了就不挤了
      el.style.top = row * 28 + 'px';
      const a = el.animate([{ transform: `translateX(${W + 20}px)` }, { transform: `translateX(${-w - 20}px)` }], { duration: dur, delay, easing: 'linear', fill: 'both' });
      a.onfinish = () => el.remove(); dmRows[row] = { el, a, w, W, dur, delay }; at += rnd(150, 450);
    }
  }
  function dmIdle() { // 没事也有人说话：领跑和垫底时会聊到你的名次
    G.dmT = W < 520 ? rnd(1.3, 2.5) : rnd(.9, 1.9);
    dm(G.t > 8 && Math.random() < .2 ? (G.rank === 1 ? DM.first : G.rank === 6 ? DM.tail : DM.idle) : DM.idle, Math.random() < .3 ? 2 : 1);
  }
  let bannerT = 0;
  function banner(t, sub, dur = 2.2) { const b = $('banner'); b.querySelector('b').textContent = t; b.querySelector('span').textContent = sub || ''; b.querySelector('span').classList.toggle('hidden', !sub); b.classList.remove('hidden', 'pop'); void b.offsetWidth; b.classList.add('pop'); bannerT = dur; }

  // ---------- 抽象事件 ----------
  function startFx(id) {
    const P = G.P; if (!id) { const ok = FXK.filter(k => !G.fxLast.includes(k)); id = pick(ok); }
    if (G.fxId) endFx(); G.fxLast = [id, ...G.fxLast].slice(0, 4);
    G.fxId = id; G.fx = { [id]: 1 }; G.fxT = FX_T; const f = FX[id];
    banner(`${f.ic} ${f.n}`, f.d); sfx.boing(); dm(DM_FX[id], 2); dm(DM.fx, 2);
    const at = k => segs[(idxAt(P.d) + k) % N];
    if (id === 'gifts') for (let k = 14; k < 130; k += 5) at(k).items.push({ t: 'gift', o: pick(LN), w: .24, temp: 1 });
    if (id === 'duck') for (const [k, s] of [[34, 1], [62, -1], [92, 1], [125, -1]]) at(k).items.push({ t: 'duck', o: -1.3 * s, vx: .75 * s, w: .7, bad: 2, temp: 1 });
    if (id === 'reverse') for (const r of G.ai) { const dz = wrapDz(r.d - P.d); r.rev = dz > -SEG * 5 && dz < SEG * 45; } // 只有看得见的几个倒车
    if (id === 'gray') cv.style.filter = 'grayscale(1) sepia(.35) contrast(1.15)';
  }
  function endFx() {
    if (G.fxId === 'duck') for (const s of segs) if (s.items.length) s.items = s.items.filter(it => it.t !== 'duck');
    if (G.fxId === 'gray') cv.style.filter = '';
    G.fxId = ''; G.fx = null; G.fxT = 0; G.fxNext = rnd(9, 14); $('fxChip').classList.add('hidden');
  }
  const fxOn = id => G && G.fx && G.fx[id];
  const fxA = () => G && G.fx ? clamp(Math.min(FX_T - G.fxT, G.fxT) / .7, 0, 1) : 0; // 事件开始和结束时慢慢过渡
  const curveOf = s => s.curve + (fxOn('noodle') ? Math.sin(s.i * .09 + now * 2.2) * 6 * fxA() : 0);

  // ---------- 输入 ----------
  const keys = {}, touches = new Map();
  cv.addEventListener('pointerdown', e => { if (state !== 'race' && state !== 'count') return; touches.set(e.pointerId, e.clientX); try { cv.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (touches.has(e.pointerId)) touches.set(e.pointerId, e.clientX); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(ev, e => touches.delete(e.pointerId));
  function input() {
    let l = keys.l, r = keys.r, b = keys.b, tl = 0, tr = 0;
    for (const x of touches.values()) x < W / 2 ? tl++ : tr++;
    if (tl && tr) b = true; else { if (tl) l = true; if (tr) r = true; }
    let s = (r ? 1 : 0) - (l ? 1 : 0); if (fxOn('flip')) s = -s; if (fxOn('upside') && fxA() > .5) s = -s;
    return { s, b };
  }
  const KEYS = { arrowleft: 'l', a: 'l', arrowright: 'r', d: 'r', arrowdown: 'b', s: 'b' };
  addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (k === 'm') { if (!e.repeat) snd.toggleMusic(); return; }
    if (k === 'p' || k === 'escape') { if (e.repeat) return; if (state === 'race' || state === 'count') pause(); else if (state === 'pause') resume(); return; }
    if (state === 'menu') {
      if (k === 'arrowleft' || k === 'a') { nextCar(-1); e.preventDefault(); }
      else if (k === 'arrowright' || k === 'd') { nextCar(1); e.preventDefault(); }
      else if ((k === 'enter' || k === ' ') && !e.target.closest('button,a')) { e.preventDefault(); start(); }
      return;
    }
    if (state === 'over' && (k === 'enter' || k === ' ') && !e.target.closest('button,a')) { e.preventDefault(); start(); return; }
    if (KEYS[k]) { keys[KEYS[k]] = true; e.preventDefault(); }
    if (k === ' ' || k === 'shift' || k === 'arrowup' || k === 'w') { e.preventDefault(); if (!e.repeat) boost(); }
  });
  addEventListener('keyup', e => { const k = KEYS[e.key.toLowerCase()]; if (k) keys[k] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; touches.clear(); });
  const hudBtn = (id, f) => { const b = $(id); b.addEventListener('pointerdown', e => e.stopPropagation()); b.addEventListener('click', e => { e.stopPropagation(); f(); b.blur(); }); };
  hudBtn('pauseBtn', () => pause()); hudBtn('musBtn', () => snd.toggleMusic()); hudBtn('mute', () => snd.toggleSfx()); $('boostBtn').addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); boost(); }); $('boostBtn').addEventListener('click', e => { if (!e.detail) boost(); });

  function boost() {
    const P = G && G.P; if (state !== 'race' || !P || P.boost > 0 || P.charge < 1) return;
    P.charge -= 1; P.boost = 2.2 * CARS[carIdx].bt; sfx.boost(); dm(DM.boost, 2);
  }

  // ---------- 每一帧的移动和碰撞 ----------
  const spin = (P, t) => { P.spin = P.spin0 = t; };
  // 吃到礼物：在车跟前蹦出一把金色火花，跳起来再落下去
  function burst(it) {
    const u = K / camH * RW, x = W / 2 + (it.o - G.P.o) * u, y = Y0 + K - it.w * u, k = clamp(u * CW / 130, .8, 1.6);
    for (let i = 0; i < 14; i++) { const a = rnd(TAU), v = 300 * k * rnd(.25, 1.25); G.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 190 * k, life: 1, r: rnd(2, 6) * k }); }
  }
  // 玩家下一次开过 r 现在所在位置时的路程；被拿走的东西要等玩家这样开过一次（空一圈）才回来
  function nextPass(r) { const P = G.P, dz = wrapDz(r.d - P.d); return P.d + dz + (dz > 0 ? 0 : L); }
  function hitItem(r, it, P) {
    if (it.t === 'gift') { it.gone = now; it.mine = 0; it.backAt = nextPass(r);
      if (!P) { r.charge = Math.min(3, r.charge + .34); r.giftCd = now + 10; const dz = wrapDz(r.d - G.P.d); if (dz > 0 && dz < SEG * 60 && now - (G.stealT || 0) > 6) { G.stealT = now; dm(DM.steal, 1, r.n); } return; }
      P.charge = Math.min(3, P.charge + .34 * CARS[carIdx].gift); P.gifts++; it.mine = 1; P.chain = P.chainT > 0 ? P.chain + 1 : 0; P.chainT = 1.2; sfx.gift(P.chain); burst(it); if (Math.random() < .3) dm(DM.gift); return; }
    if (it.t === 'q') { if (!P) return; it.gone = now; it.backAt = nextPass(P); sfx.q(); startFx(); return; }
    it.gone = now; it.fly = Math.sign(it.o - r.o || 1);
    if (!P) { if (r.boost > 0) return; r.v *= it.bad > 1 ? .45 : .7; r.stun = .6; return; } // 对手加速时也能把路障撞飞
    if (P.boost > 0) { sfx.bump(); G.shake = .15; return; } // 加速时直接撞飞
    if (it.t === 'duck') sfx.quack(); else if (it.bad > 1) sfx.crash(); else sfx.bump();
    P.v *= it.bad > 1 ? .32 : .62; G.shake = it.bad > 1 ? .45 : .2; if (it.bad > 1) { spin(P, .75); P.hit = 1; } else P.hit = .5;
    if (it.bad > 1) dm(DM.crash, 2); else if (Math.random() < .6) dm(DM.crash);
  }
  function passItems(r, d0, d1, P) {
    const a = Math.floor(d0 / SEG), b = Math.floor(d1 / SEG), w = P ? CW * (fxOn('giant') ? 2.1 : fxOn('tiny') ? .45 : 1) : CW;
    if (b - a > 12 || b < a) return;
    for (let k = a; k <= b; k++) { const s = segs[((k % N) + N) % N]; for (const it of s.items) if (!it.gone && (P || it.bad || (it.t === 'gift' && canGrab(r))) && Math.abs(it.o - r.o) < (it.w + w) / 2 * (it.bad ? .9 : 1.15)) hitItem(r, it, P); }
  }
  // 对手只在你附近（前面 25 段、后面 40 段以内）抢礼物，每人抢完一个要歇 10 秒：
  // 不然你从最后一名起跑，路上的礼物会被前面的人扫光
  const nearYou = r => { const dz = wrapDz(r.d - G.P.d); return dz < SEG * 25 && dz > -SEG * 40; };
  const canGrab = r => nearYou(r) && !(r.giftCd > now);
  function giftLane(r) { const i = idxAt(r.d); for (let k = 3; k <= 18; k++) for (const it of segs[(i + k) % N].items) if (it.t === 'gift' && !it.gone) return it.o; return null; }
  function blocked(lane, self) {
    const i = idxAt(self.d);
    for (let k = 1; k <= 14; k++) for (const it of segs[(i + k) % N].items) if (it.bad && !it.gone && Math.abs(it.o - lane) < (it.w + CW) / 2 + .04) return true;
    for (const o of G.all) { if (o === self) continue; const dz = wrapDz(o.d - self.d); if (dz > 0 && dz < SEG * 7 && o.v < self.v && Math.abs(o.o - lane) < .42) return true; }
    return false;
  }
  function update(dt) {
    const P = G.P, car = CARS[carIdx], race = state === 'race', auto = !race, fx = G.fx;
    if (race || state === 'fin' || state === 'over') G.t += dt; // 你到了以后表接着走，给后面的人计时
    if (fx) { G.fxT -= dt; if (G.fxT <= 0) endFx(); else { $('fxChip').textContent = `${FX[G.fxId].ic} ${FX[G.fxId].n} · ${Math.ceil(G.fxT)}`; $('fxChip').classList.remove('hidden'); } }
    else if (race && G.t > 3) { G.fxNext -= dt; if (G.fxNext <= 0) startFx(); }
    const rocket = fxOn('rocket') ? 1 + .4 * fxA() : 1;
    if (P.chainT > 0) P.chainT -= dt;
    if (G.sparks.length) { for (const s of G.sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 620 * dt; s.life -= dt * 1.7; } G.sparks = G.sparks.filter(s => s.life > 0); }
    // 玩家
    const ps = segAt(P.d), pct = P.v / MAXV;
    let top = MAXV * car.top * rocket * (P.boost > 0 ? 1.38 : 1), steer = 0, brake = false;
    if (race) { const inp = input(); steer = inp.s; brake = inp.b; }
    else { top = MAXV * (state === 'menu' ? .62 : .5); steer = clamp(-P.o * 3 + curveOf(ps) * .12, -1, 1); }
    P.st += clamp(steer - P.st, -dt * 7, dt * 7);
    P.o += P.st * dt * 2.3 * car.steer * Math.min(1, pct * 1.5 + .2);
    P.o -= dt * 2 * pct * pct * curveOf(ps) * .3;
    if (brake) P.v -= MAXV * dt; else if (P.v < top) P.v += MAXV * car.acc * .42 * (1 - pct * .45) * dt * (P.boost > 0 ? 3 : 1); else P.v = Math.max(top, P.v - MAXV * .7 * dt);
    if (Math.abs(P.o) > 1 && !fxOn('moon')) { if (P.v > MAXV / 4) P.v -= MAXV * 1.05 * dt; }
    if (Math.abs(P.o) > 1.05) for (const sp of ps.sprites) if (sp.t !== 'gate' && sp.t !== 'candy' && Math.abs(P.o - sp.o) < .45 && Math.sign(P.o) === Math.sign(sp.o)) { // 撞上路边的东西
      if (P.v > MAXV * .25) { P.v = MAXV * .2; spin(P, .6); G.shake = .35; sfx.crash(); dm(DM.crash); }
      P.o -= Math.sign(P.o) * .25; break;
    }
    P.o = clamp(P.o, -2.4, 2.4); P.v = clamp(P.v, 0, MAXV * 1.9);
    P.air = fxOn('moon') ? Math.max(0, Math.sin(now * 3.6)) * fxA() : 0;
    const d0 = P.d; P.d += P.v * dt;
    if (race && P.air < .25) passItems(P, d0, P.d, P);
    if (P.boost > 0) P.boost -= dt; if (P.spin > 0) P.spin -= dt; if (P.hit > 0) P.hit -= dt * 1.5;
    G.sky += curveOf(ps) * (P.v * dt / SEG) * .0035;
    // 对手
    for (const r of G.ai) {
      let tgt = MAXV * r.f * rocket * (1 - clamp((r.d - P.d) / (L * .3), -.14, .12));
      if (state === 'menu') tgt = MAXV * (.5 + r.f * .15);
      if (fxOn('reverse') && !r.fin && r.rev) tgt = -MAXV * .25 * fxA();
      if (r.boost > 0) { r.boost -= dt; if (tgt > 0) tgt *= 1.2; } // 对手的加速比你的弱一点，免得越来越难
      if (r.stun > 0) { r.stun -= dt; tgt *= .4; }
      r.v += clamp(tgt - r.v, -MAXV * .9 * dt, MAXV * (r.boost > 0 ? .45 : .27) * dt);
      if ((r.think -= dt) <= 0) {
        r.think = .2;
        if (blocked(r.lane, r)) { const free = LN.filter(l => l !== r.lane && !blocked(l, r)).sort((a, b) => Math.abs(a - r.o) - Math.abs(b - r.o)); if (free.length) r.lane = free[0]; }
        else { const gl = race && canGrab(r) ? giftLane(r) : null; // 在你附近、前面有礼物，有时会拐过去抢
          if (gl != null && gl !== r.lane && Math.random() < .15) { if (!blocked(gl, r)) r.lane = gl; }
          else if (Math.random() < .025) { const l = pick(LN); if (!blocked(l, r)) r.lane = l; } }
        const near = wrapDz(r.d - P.d) < SEG * 30; // 只在你附近或落在你后面时才用加速，跑远的对手把加速攒着
        if (race && G.t > 3 && !r.fin && near && r.charge >= 1 && r.boost <= 0 && Math.random() < .12 && !blocked(r.lane, r)) {
          r.charge -= 1; r.boost = 2.2; const dz = wrapDz(r.d - P.d);
          if (Math.abs(dz) < SEG * 40 && now - (G.rbT || 0) > 8 && Math.random() < .5) { G.rbT = now; dm(DM.rboost, 1, r.n); }
        }
      }
      r.o += clamp(r.lane - r.o, -dt * 1.2, dt * 1.2);
      const r0 = r.d; r.d += r.v * dt; if (race && r.v > 0) passItems(r, r0, r.d, null);
      if (!r.fin && r.d >= LAPS * L && G.t > 0) r.fin = G.t;
      // 和玩家相撞
      const dz = wrapDz(r.d - P.d);
      if (race && Math.abs(dz) < SEG * 1.1 && Math.abs(r.o - P.o) < (CW * (fxOn('giant') ? 2.1 : fxOn('tiny') ? .45 : 1) + CW) / 2 * .85 && P.air < .25) {
        if (r.v < 0) { P.v *= .4; spin(P, .6); r.lane = pick(LN.filter(l => Math.abs(l - P.o) > .3)) ?? r.lane; r.stun = .5; r.d -= SEG; G.shake = .4; sfx.crash(); dm(DM.crash, 2); }
        else if (dz > 0 && P.v > r.v) { P.v = r.v * .9; P.d += dz - SEG * 1.1; P.o += Math.sign(P.o - r.o || 1) * .12; G.shake = .15; sfx.bump(); }
        else if (dz <= 0 && r.v > P.v) { r.v = P.v * .9; r.d -= SEG * 1.1 + dz; r.o += Math.sign(r.o - P.o || 1) * .1; }
        else if (P.boost > 0) { r.o += Math.sign(r.o - P.o || 1) * .3; r.stun = .4; }
      }
    }
    // 路上的东西：吃掉的空一圈、撞飞的过 RESPAWN 秒重新出来；鸭子左右走
    for (let k = -2; k < 160; k++) { const s = segs[(idxAt(P.d) + k + N) % N]; if (!s.items.length) continue;
      for (const it of s.items) { if (it.t === 'duck' && !it.gone) { it.o += it.vx * dt; if (Math.abs(it.o) > 1.3) it.vx = -Math.sign(it.o) * Math.abs(it.vx); } }
      if (s.items.some(it => it.gone && it.temp && now - it.gone > 1)) s.items = s.items.filter(it => !(it.gone && it.temp && now - it.gone > 1));
      // 吃掉的礼物、问号箱：自己再开过这里一次（空一圈）之后才长回来；车跟前的不复活，免得突然冒出来
      if (k > 18) for (const it of s.items) if (it.gone && !it.temp && (it.backAt != null ? P.d > it.backAt : now - it.gone > (RESPAWN[it.t] || 20))) { it.gone = 0; it.fly = 0; it.back = now; it.backAt = null; }
    }
    // 名次、圈数、终点
    if (race) {
      const rank = 1 + G.ai.filter(r => r.d > P.d).length;
      G.rankCd -= dt;
      if (rank !== G.rank && G.t > 2) { if (G.rankCd <= 0) { dm(rank < G.rank ? DM.pass : DM.passed, 2); G.rankCd = 1.8; if (rank < G.rank) seq([660, 880], .06, 'square', .05); } }
      G.rank = rank;
      const lap = Math.min(LAPS, Math.floor(P.d / L) + 1);
      if (lap > G.lap) { G.lap = lap; sfx.lap(); banner(lap === LAPS ? '最后一圈！' : `第 ${lap} 圈`, lap === LAPS ? '天又换颜色了' : '天换颜色了'); lap === LAPS ? dm(DM.last, 4) : dm(DM.lap, 2); }
      if (P.d >= LAPS * L) finish();
      if ((G.dmT -= dt) <= 0) dmIdle();
    }
    if (state === 'fin' && now > G.fin + 1.6) results();
    if (G.countHide && now > G.countHide) { $('count').classList.add('hidden'); G.countHide = 0; }
    if (G.shake > 0) G.shake -= dt;
    if (bannerT > 0 && (bannerT -= dt) <= 0) $('banner').classList.add('hidden');
    // 车分到各自所在的路段，画的时候用
    for (const r of G.ai) if (r.seg) r.seg.cars.length = 0;
    for (const r of G.ai) { r.seg = segAt(r.d); r.seg.cars.push(r); }
    // 声音
    const pp = P.v / MAXV;
    engine(race || state === 'fin', pp, P.boost > 0 ? 1 : 0);
    snd.rate(Math.round(clamp((race ? .9 + pp * .22 : 1) * (fxOn('gray') ? .72 : 1) * (fxOn('rocket') ? 1.3 : 1), .5, 2) * 50) / 50);
  }

  // ---------- 画画的小工具 ----------
  function rr(x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  const circ = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
  const poly = (...p) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); };
  const fill = c => { g.fillStyle = c; g.fill(); };
  const tx = (t, x, y, sz, c, al = 'center') => { g.save(); g.scale(.01, .01); g.fillStyle = c; g.font = `${sz * 100}px "ZCOOL QingKe HuangYou","PingFang SC","Microsoft YaHei",sans-serif`; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(t, x * 100, y * 100); g.restore(); };
  function cubeGuy(x, y, w, c) { // 「万物皆方块」时，所有东西都长这样
    g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x - w * .45, y - w * .06, w * .9, w * .1);
    g.fillStyle = c; g.fillRect(x - w * .4, y - w * .82, w * .8, w * .8); g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(x + w * .2, y - w * .82, w * .2, w * .8);
    g.fillStyle = '#1b1530'; g.fillRect(x - w * .2, y - w * .58, w * .09, w * .12); g.fillRect(x + w * .08, y - w * .58, w * .09, w * .12);
  }

  // 选手的头：都扭过来看着镜头
  function head(who, x, y, r, mood) {
    const eyes = (c = '#1b1530', dy = 0, sp = .36) => { if (mood === 'hit') { g.strokeStyle = c; g.lineWidth = r * .14; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * r * sp - r * .12, y + dy - r * .12); g.lineTo(x + s * r * sp + r * .12, y + dy + r * .12); g.moveTo(x + s * r * sp + r * .12, y + dy - r * .12); g.lineTo(x + s * r * sp - r * .12, y + dy + r * .12); g.stroke(); } return; } g.fillStyle = c; circ(x - r * sp, y + dy, r * .12); g.fill(); circ(x + r * sp, y + dy, r * .12); g.fill(); };
    if (who === 'me') {
      rr(x - r, y - r, r * 2, r * 2, r * .4); fill('#ffd23f'); g.strokeStyle = '#d99a00'; g.lineWidth = r * .1; g.stroke();
      if (mood === 'hit') eyes(); else { rr(x - r * .86, y - r * .38, r * .78, r * .42, r * .12); fill('#1b1530'); rr(x + r * .08, y - r * .38, r * .78, r * .42, r * .12); fill('#1b1530'); g.fillStyle = '#1b1530'; g.fillRect(x - r * .1, y - r * .3, r * .2, r * .08); g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(x - r * .7, y - r * .3, r * .16, r * .1); g.fillRect(x + r * .24, y - r * .3, r * .16, r * .1); }
      g.beginPath(); if (mood === 'boost') { g.arc(x, y + r * .3, r * .38, 0, Math.PI); fill('#7a1f3d'); } else if (mood === 'hit') { circ(x, y + r * .45, r * .18); fill('#7a1f3d'); } else { g.arc(x, y + r * .25, r * .36, .2, Math.PI - .2); g.strokeStyle = '#1b1530'; g.lineWidth = r * .12; g.stroke(); }
      return;
    }
    if (who === 'snowman') { circ(x, y, r); fill('#ffffff'); eyes(); poly(x, y + r * .05, x + r * .7, y + r * .2, x, y + r * .3); fill('#ff8a1f'); g.fillStyle = '#1b1530'; g.fillRect(x - r * .75, y - r * .95, r * 1.5, r * .18); g.fillRect(x - r * .5, y - r * 1.7, r, r * .8); g.fillStyle = '#e8394a'; g.fillRect(x - r * .5, y - r * 1.12, r, r * .16); return; }
    if (who === 'santa') { circ(x, y, r); fill('#ffd7b5'); g.beginPath(); g.arc(x, y + r * .1, r * 1.02, .1, Math.PI - .1); fill('#ffffff'); eyes('#1b1530', -r * .2); circ(x, y + r * .05, r * .16); fill('#ff8a8a'); poly(x - r, y - r * .45, x + r * .9, y - r * .45, x + r * 1.3, y - r * 1.5); fill('#e8394a'); rr(x - r * 1.05, y - r * .62, r * 2.05, r * .32, r * .15); fill('#fff'); circ(x + r * 1.3, y - r * 1.5, r * .22); fill('#fff'); return; }
    if (who === 'penguin') { circ(x, y, r); fill('#1d1d2e'); g.beginPath(); g.ellipse(x, y + r * .15, r * .7, r * .75, 0, 0, TAU); fill('#ffffff'); eyes('#1b1530', -r * .05, .3); poly(x - r * .2, y + r * .2, x + r * .2, y + r * .2, x, y + r * .5); fill('#ff9f1c'); return; }
    if (who === 'deer') { g.strokeStyle = '#7a4a26'; g.lineWidth = r * .16; g.lineCap = 'round'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * r * .45, y - r * .7); g.lineTo(x + s * r * .8, y - r * 1.6); g.moveTo(x + s * r * .62, y - r * 1.1); g.lineTo(x + s * r * 1.15, y - r * 1.25); g.moveTo(x + s * r * .72, y - r * 1.4); g.lineTo(x + s * r * .4, y - r * 1.75); g.stroke(); } circ(x, y, r); fill('#a8693a'); g.beginPath(); g.ellipse(x, y + r * .4, r * .55, r * .42, 0, 0, TAU); fill('#e6c49a'); eyes('#1b1530', -r * .2); circ(x, y + r * .3, r * .22); fill('#ff2e4d'); return; }
    if (who === 'ginger') { circ(x, y, r); fill('#c97b3c'); g.strokeStyle = '#ffffff'; g.lineWidth = r * .1; g.beginPath(); g.arc(x, y, r * .82, 0, TAU); g.setLineDash([r * .2, r * .16]); g.stroke(); g.setLineDash([]); eyes('#ffffff', -r * .15); g.beginPath(); g.arc(x, y + r * .1, r * .4, .3, Math.PI - .3); g.lineWidth = r * .12; g.stroke(); return; }
  }

  // 车：屁股对着镜头，单位是车宽（x 从 -.5 到 .5，y 向上为负）
  function vehicle(kind, col, who, mood, flame) {
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.fillStyle = 'rgba(20,10,40,.22)'; g.beginPath(); g.ellipse(0, -.01, .58, .08, 0, 0, TAU); g.fill();
    if (flame) for (const s of [-.3, .3]) { const f = .25 + Math.random() * .25; poly(s - .1, -.18, s + .1, -.18, s, -.18 + f); fill('#ffb020'); poly(s - .05, -.18, s + .05, -.18, s, -.18 + f * .6); fill('#fff3a0'); }
    const wheels = (y = -.2, h = .22) => { g.fillStyle = '#1d1b2c'; rr(-.52, y, .2, h, .05); g.fill(); rr(.32, y, .2, h, .05); g.fill(); };
    let hy = -1.05, hr = .22; const hd = () => head(who, 0, hy, hr, mood);
    if (kind === 'tub') {
      for (const s of [-1, 1]) { circ(s * .38, -.1, .1); fill('#e8b43a'); }
      poly(-.56, -.74, .56, -.74, .5, -.32, .3, -.12, -.3, -.12, -.5, -.32); fill('#f6f8ff'); g.strokeStyle = '#c4cbe8'; g.lineWidth = .03; g.stroke();
      g.strokeStyle = '#dfe4f6'; g.lineWidth = .025; g.beginPath(); g.moveTo(-.4, -.55); g.lineTo(.4, -.55); g.stroke();
      hy = -.98; hd();
      rr(-.62, -.8, 1.24, .1, .05); fill('#ffffff'); g.strokeStyle = '#c4cbe8'; g.lineWidth = .02; g.stroke();
      g.fillStyle = 'rgba(255,255,255,.92)'; g.strokeStyle = '#9fd4ff'; g.lineWidth = .015; for (const [x, y, r] of [[-.42, -.86, .09], [-.28, -.9, .06], [.3, -.86, .1], [.46, -.92, .06], [-.5, -.95, .05]]) { circ(x, y + Math.sin(now * 3 + x * 9) * .015, r); g.fill(); g.stroke(); }
      circ(.47, -.88, .07); fill('#ffd23f'); circ(.52, -.96, .05); fill('#ffd23f'); poly(.56, -.97, .62, -.95, .56, -.93); fill('#ff8a1f');
      return;
    }
    if (kind === 'cart') {
      for (const s of [-1, 1]) { circ(s * .38, -.08, .08); fill('#1d1b2c'); }
      hy = -.95; hd();
      poly(-.56, -.9, .56, -.9, .46, -.24, -.46, -.24); fill('rgba(210,220,240,.2)'); g.strokeStyle = '#a7b0c6'; g.lineWidth = .04; g.stroke();
      g.lineWidth = .022; g.beginPath(); for (let i = 1; i < 6; i++) { const t = i / 6; g.moveTo(lerp(-.56, .56, t), -.9); g.lineTo(lerp(-.46, .46, t), -.24); } for (let j = 1; j < 4; j++) { const t = j / 4, y = lerp(-.9, -.24, t), hw = lerp(.56, .46, t); g.moveTo(-hw, y); g.lineTo(hw, y); } g.stroke();
      g.strokeStyle = '#a7b0c6'; g.lineWidth = .04; g.beginPath(); g.moveTo(-.46, -.24); g.lineTo(-.38, -.08); g.moveTo(.46, -.24); g.lineTo(.38, -.08); g.stroke();
      rr(-.62, -1, 1.24, .09, .045); fill(col || '#ff4d6d');
      return;
    }
    if (kind === 'sofa') {
      g.fillStyle = '#6b4226'; g.fillRect(-.5, -.16, .08, .12); g.fillRect(.42, -.16, .08, .12); wheels(-.12, .14);
      hy = -1; hd();
      const c = col || '#e8394a'; rr(-.54, -.98, 1.08, .62, .14); fill(c); g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(-.02, -.94, .04, .54);
      rr(-.62, -.48, 1.24, .32, .08); fill(c); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(-.62, -.28, 1.24, .05);
      for (const s of [-1, 1]) { rr(s > 0 ? .4 : -.66, -.74, .26, .58, .12); fill(c); rr(s > 0 ? .42 : -.64, -.74, .22, .14, .08); fill('rgba(255,255,255,.22)'); }
      g.fillStyle = 'rgba(255,255,255,.35)'; for (const [x, y] of [[-.28, -.78], [.28, -.78], [-.28, -.56], [.28, -.56]]) { circ(x, y, .03); g.fill(); }
      return;
    }
    if (kind === 'tree') {
      rr(-.52, -.2, 1.04, .08, .04); fill('#9b5b2f'); for (const s of [-1, 1]) { circ(s * .34, -.08, .07); fill('#1d1b2c'); }
      g.fillStyle = '#6b4226'; g.fillRect(-.06, -.32, .12, .14);
      poly(-.58, -.28, .58, -.28, 0, -.82); fill('#1f9d6b'); poly(-.46, -.62, .46, -.62, 0, -1.1); fill('#28b47c'); poly(-.34, -.94, .34, -.94, 0, -1.36); fill('#33c98c');
      const orn = [[-.3, -.36, '#ff4d6d'], [.32, -.38, '#ffd23f'], [-.2, -.7, '#5ec8ff'], [.24, -.72, '#ff4d6d'], [.1, -1.05, '#ffd23f'], [-.12, -1.0, '#ff9ec4']];
      for (const [x, y, c] of orn) { circ(x, y, .045); fill(c); }
      const sp = .12, sx = 0, sy = -1.4; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? sp * .45 : sp; g.lineTo(sx + Math.cos(a) * rad, sy + Math.sin(a) * rad); } g.closePath(); fill('#ffd23f');
      hy = -.6; hr = .18; hd();
      return;
    }
    if (kind === 'toilet') {
      wheels(-.14, .14); hy = -.92;
      rr(-.4, -1.32, .8, .5, .08); fill('#ffffff'); g.strokeStyle = '#c4cbe8'; g.lineWidth = .025; g.stroke(); rr(-.44, -1.38, .88, .1, .05); fill('#eef1fb'); g.stroke();
      rr(.2, -1.24, .14, .05, .025); fill('#b8c0d8');
      hd();
      g.beginPath(); g.ellipse(0, -.58, .5, .16, 0, 0, TAU); fill('#ffffff'); g.stroke(); g.beginPath(); g.ellipse(0, -.58, .34, .09, 0, 0, TAU); fill('#bfe6ff');
      poly(-.46, -.54, .46, -.54, .3, -.14, -.3, -.14); fill('#ffffff'); g.stroke(); rr(-.34, -.2, .68, .08, .04); fill('#eef1fb');
      circ(.6, -.72, .11); fill('#ffffff'); g.stroke(); circ(.6, -.72, .035); fill('#c4cbe8'); g.fillStyle = '#ffffff'; g.fillRect(.6, -.61, .12, .22 + Math.sin(now * 4) * .03);
      if (flame) { g.fillStyle = 'rgba(120,200,255,.8)'; for (let i = 0; i < 4; i++) { circ(-.3 + i * .2, -.66 - Math.abs(Math.sin(now * 12 + i)) * .12, .05); g.fill(); } }
      return;
    }
    if (kind === 'fish') {
      for (const s of [-1, 1]) { circ(s * .36, -.08, .08); fill('#1d1b2c'); } rr(-.5, -.2, 1, .07, .035); fill('#9b5b2f');
      const wag = Math.sin(now * 5) * .04; hy = -.86; hd();
      poly(.38, -.46, .66, -.72 + wag, .6, -.46, .66, -.2 - wag); fill('#8aa2b8');
      g.beginPath(); g.ellipse(-.06, -.46, .5, .24, 0, 0, TAU); fill('#a9bfd2'); g.beginPath(); g.ellipse(-.06, -.4, .44, .12, 0, 0, Math.PI); fill('#dbe6ee');
      poly(-.1, -.68, .18, -.82, .22, -.66); fill('#8aa2b8');
      g.strokeStyle = '#1b1530'; g.lineWidth = .035; g.beginPath(); g.moveTo(-.44, -.56); g.lineTo(-.34, -.46); g.moveTo(-.44, -.46); g.lineTo(-.34, -.56); g.stroke();
      g.beginPath(); g.moveTo(-.56, -.38); g.lineTo(-.46, -.36); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.75)'; for (const [x, y] of [[.05, -.55], [.2, -.48], [-.1, -.5], [.12, -.6]]) { circ(x, y, .022); g.fill(); }
      return;
    }
    if (kind === 'chair') {
      g.strokeStyle = '#2a2838'; g.lineWidth = .06; g.beginPath(); for (const a of [-.5, -.22, .22, .5]) { g.moveTo(0, -.2); g.lineTo(a, -.08); } g.stroke();
      for (const a of [-.5, -.22, .22, .5]) { circ(a, -.06, .055); fill('#1d1b2c'); }
      g.fillStyle = '#4a4860'; g.fillRect(-.04, -.42, .08, .24);
      const sp = Math.sin(now * 2) * .04; rr(-.36, -1.42, .72, .9, .16); fill('#1f1d2e'); g.fillStyle = col || '#ff2e63'; g.fillRect(-.24, -1.36, .08, .8); g.fillRect(.16, -1.36, .08, .8);
      rr(-.2, -1.34, .4, .14, .06); fill('#2e2c42'); tx('RGB', 0, -1.27, .08, '#ff2e63');
      hy = -.84 + sp * 0; hd();
      rr(-.44, -.54, .88, .16, .07); fill('#2a2838'); for (const s of [-1, 1]) { g.fillStyle = '#4a4860'; g.fillRect(s * .46 - .03, -.74, .06, .22); rr(s * .46 - .1, -.8, .2, .07, .035); fill('#1f1d2e'); }
      g.strokeStyle = `hsl(${now * 160 % 360},90%,65%)`; g.lineWidth = .03; g.beginPath(); g.moveTo(-.42, -.4); g.lineTo(.42, -.4); g.stroke();
      return;
    }
    if (kind === 'melon') {
      for (const s of [-1, 1]) { circ(s * .34, -.08, .08); fill('#1d1b2c'); }
      g.beginPath(); g.ellipse(0, -.7, .58, .14, 0, 0, TAU); fill('#ff4d6d'); g.fillStyle = '#1b1530'; for (const [x, y] of [[-.3, -.72], [-.1, -.66], [.2, -.73], [.36, -.68], [.05, -.76]]) { g.beginPath(); g.ellipse(x, y, .018, .03, .4, 0, TAU); g.fill(); }
      hy = -.92; hd();
      g.beginPath(); g.moveTo(-.6, -.7); g.bezierCurveTo(-.6, -.1, .6, -.1, .6, -.7); g.closePath(); fill('#2e9e4f');
      g.save(); g.clip(); g.strokeStyle = '#17663a'; g.lineWidth = .07; g.beginPath(); for (const x of [-.4, -.13, .14, .41]) { g.moveTo(x, -.75); g.bezierCurveTo(x + .08, -.5, x - .08, -.35, x * .4, -.1); } g.stroke(); g.restore();
      g.beginPath(); g.ellipse(0, -.7, .6, .05, 0, 0, Math.PI); g.lineWidth = .04; g.strokeStyle = '#f4ffe8'; g.stroke();
      return;
    }
    if (kind === 'cooker') {
      wheels(-.14, .14); hy = -1;
      g.beginPath(); g.ellipse(0, -.82, .4, .1, 0, 0, TAU); fill('#3a3550');
      hd();
      rr(-.5, -.86, 1, .74, .24); fill('#fff4f7'); g.strokeStyle = '#e4c8d2'; g.lineWidth = .025; g.stroke();
      rr(-.22, -.6, .44, .2, .05); fill('#2a2838'); tx(Math.floor(now) % 2 ? '煮饭中' : '88:88', 0, -.5, .1, '#5ef0d8');
      for (const [x, c] of [[-.15, '#ff4d6d'], [0, '#ffd23f'], [.15, '#5ec8ff']]) { circ(x, -.28, .04); fill(c); }
      g.save(); g.translate(.06, hy - .26); g.rotate(-.35 + Math.sin(now * 6) * .08); g.beginPath(); g.ellipse(0, 0, .3, .1, 0, Math.PI, TAU); fill('#ffe0ea'); g.stroke(); rr(-.06, -.14, .12, .06, .03); fill('#e4c8d2'); g.restore();
      g.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 3; i++) { const t = (now * .7 + i / 3) % 1; circ(-.32 + Math.sin(t * 9 + i) * .05, -.9 - t * .5, .04 + t * .05); g.fill(); }
      return;
    }
    if (kind === 'case') {
      for (const s of [-1, 1]) { circ(s * .3, -.06, .06); fill('#1d1b2c'); }
      g.strokeStyle = '#8a8fa8'; g.lineWidth = .04; g.beginPath(); g.moveTo(-.16, -1.04); g.lineTo(-.16, -1.32); g.lineTo(.16, -1.32); g.lineTo(.16, -1.04); g.stroke();
      hy = -1.18; hd();
      rr(-.4, -1.06, .8, .96, .1); fill(col || '#ff9f1c'); g.fillStyle = 'rgba(0,0,0,.12)'; for (const x of [-.24, -.08, .08, .24]) g.fillRect(x - .015, -1, .03, .84);
      for (const [x, y, r, c] of [[-.2, -.78, .1, '#5ec8ff'], [.18, -.5, .12, '#ff4d8d'], [-.12, -.36, .07, '#7b5cff']]) { circ(x, y, r); fill(c); }
      g.save(); g.translate(.14, -.86); g.rotate(.2); rr(-.12, -.07, .24, .14, .03); fill('#ffffff'); tx('北极', 0, 0, .07, '#1b1530'); g.restore();
      return;
    }
    if (kind === 'bed') {
      for (const s of [-1, 1]) { circ(s * .44, -.07, .07); fill('#1d1b2c'); }
      rr(-.56, -1.12, 1.12, .6, .14); fill('#a8693a'); g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(-.5, -1.02, 1, .04);
      rr(-.36, -.9, .72, .24, .1); fill('#ffffff');
      hy = -.74; hr = .2; hd();
      rr(-.6, -.62, 1.2, .38, .12); fill(col || '#5ec8ff'); g.fillStyle = 'rgba(255,255,255,.4)'; for (let i = 0; i < 5; i++) { circ(-.44 + i * .22, -.46, .045); g.fill(); }
      rr(-.62, -.34, 1.24, .24, .06); fill('#8a5230');
      for (let i = 0; i < 3; i++) { const t = (now * .5 + i / 3) % 1; g.globalAlpha = 1 - t; tx('Z', .3 + t * .25, -1.1 - t * .4, .1 + t * .08, '#ffffff'); } g.globalAlpha = 1;
      return;
    }
    if (kind === 'goose') {
      const pd = Math.sin(now * 14); for (const s of [-1, 1]) { const f = s * pd * .05; poly(s * .26 - .12, -.14 + f, s * .26 + .12, -.14 + f, s * .26, -.02 + f); fill('#ff9f1c'); }
      g.strokeStyle = '#ffffff'; g.lineWidth = .16; g.beginPath(); g.moveTo(0, -.7); g.quadraticCurveTo(.05, -1.25, .2, -1.42); g.stroke();
      circ(.22, -1.48, .13); fill('#ffffff'); poly(.3, -1.53, .5, -1.48, .3, -1.42); fill('#ff9f1c'); circ(.31, -1.58, .045); fill('#ff9f1c'); circ(.21, -1.52, .025); fill('#1b1530');
      if (Math.sin(now * 1.3) > .85) tx('嘎！', .52, -1.6, .16, '#ffffff', 'left');
      hy = -.96; hd();
      g.beginPath(); g.ellipse(0, -.48, .56, .38, 0, 0, TAU); fill('#ffffff'); g.strokeStyle = '#dfe4f0'; g.lineWidth = .03;
      for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * .38, -.5, .18, .26, s * .3, 0, TAU); g.stroke(); }
      poly(-.1, -.16, .1, -.16, 0, -.04); fill('#f1f3fa');
      return;
    }
    if (kind === 'santa') {
      const run = Math.sin(now * 12) * .05; for (const s of [-1, 1]) { rr(s * .24 - .13, -.2 + s * run, .26, .2, .07); fill('#1d1b2c'); }
      rr(-.5, -1.06, 1, .9, .42); fill('#e8394a');
      head('santa', 0, -1.3, .2);
      rr(-.5, -.34, 1, .13, .06); fill('#ffffff'); g.fillStyle = '#1b1530'; g.fillRect(-.47, -.5, .94, .09); rr(-.08, -.52, .16, .13, .02); g.strokeStyle = '#ffd23f'; g.lineWidth = .03; g.stroke();
      hy = -.84; hr = .2; hd();
      g.strokeStyle = '#d42a3c'; g.lineWidth = .17; g.lineCap = 'round'; g.beginPath(); for (const s of [-1, 1]) { g.moveTo(s * .44, -.88); g.quadraticCurveTo(s * .42, -.6, s * .16, -.6); } g.stroke();
      for (const s of [-1, 1]) { circ(s * .28, -.62, .07); fill('#ffffff'); circ(s * .12, -.6, .085); fill('#1d1b2c'); }
      return;
    }
    if (kind === 'snowman') {
      circ(0, -.36, .36); fill('#ffffff'); g.strokeStyle = '#cfe3f5'; g.lineWidth = .025; g.stroke();
      g.fillStyle = 'rgba(150,180,215,.55)'; for (let i = 0; i < 4; i++) { const a = -now * 7 + i * 1.5708; circ(Math.sin(a) * .22, -.36 + Math.cos(a) * .22, .035); g.fill(); }
      g.strokeStyle = '#7a4a26'; g.lineWidth = .04; g.beginPath(); for (const s of [-1, 1]) { const w = Math.sin(now * 6 + s) * .06; g.moveTo(s * .2, -.86); g.lineTo(s * .62, -1.08 + w); g.moveTo(s * .5, -1.03 + w * .8); g.lineTo(s * .56, -1.18 + w); } g.stroke();
      circ(0, -.85, .25); fill('#ffffff'); g.strokeStyle = '#cfe3f5'; g.lineWidth = .025; g.stroke(); for (const y of [-.9, -.76]) { circ(0, y, .03); fill('#1b1530'); }
      hy = -1.24; hr = .19; hd();
      rr(-.27, -1.1, .54, .09, .045); fill('#e8394a'); rr(.1, -1.06, .09, .24, .04); fill('#e8394a');
      g.fillStyle = '#1b1530'; g.fillRect(-.25, hy - hr - .02, .5, .05); g.fillRect(-.15, hy - hr - .24, .3, .24); g.fillStyle = '#e8394a'; g.fillRect(-.15, hy - hr - .07, .3, .045);
      poly(-.01, hy + .03, .17, hy + .065, -.01, hy + .1); fill('#ff8a1f');
      return;
    }
    if (kind === 'turkey') {
      for (const s of [-1, 1]) { circ(s * .36, -.07, .07); fill('#1d1b2c'); }
      g.beginPath(); g.ellipse(0, -.2, .64, .11, 0, 0, TAU); fill('#e6eaf5'); g.strokeStyle = '#b8c0d8'; g.lineWidth = .025; g.stroke();
      for (const s of [-1, 1]) { g.save(); g.translate(s * .3, -.62); g.rotate(s * .55); rr(-.08, -.34, .16, .38, .08); fill('#a8561f'); g.fillStyle = '#fff5e0'; g.fillRect(-.03, -.48, .06, .16); for (let k = -2; k <= 2; k++) { circ(k * .025, -.5, .035); fill('#ffffff'); } g.restore(); }
      hy = -.9; hd();
      g.beginPath(); g.ellipse(0, -.48, .54, .32, 0, 0, TAU); fill('#c46a2b'); g.strokeStyle = 'rgba(110,45,10,.35)'; g.lineWidth = .03; g.beginPath(); for (const x of [-.25, 0, .25]) { g.moveTo(x - .06, -.72); g.quadraticCurveTo(x + .04, -.48, x - .04, -.22); } g.stroke();
      g.beginPath(); g.ellipse(-.18, -.62, .2, .07, -.3, 0, TAU); fill('rgba(255,225,170,.5)');
      for (const [x, y, r, c] of [[-.54, -.24, .08, '#2e9e4f'], [-.42, -.2, .055, '#e8394a'], [.5, -.24, .07, '#2e9e4f'], [.38, -.2, .05, '#ffd23f']]) { circ(x, y, r); fill(c); }
      g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = .03; g.beginPath(); for (const x of [-.45, .45]) { const t = now * 2 % 1; g.moveTo(x, -.85 - t * .2); g.bezierCurveTo(x + .06, -.95 - t * .2, x - .06, -1.03 - t * .2, x, -1.12 - t * .2); } g.stroke();
      return;
    }
    if (kind === 'reindeer') {
      const run = Math.sin(now * 14); g.strokeStyle = '#7a4a26'; g.lineWidth = .07; g.beginPath();
      for (const [i, x] of [-.3, -.12, .12, .3].entries()) { const k = (i % 2 ? 1 : -1) * run * .05; g.moveTo(x, -.45); g.lineTo(x + k, -.1 + Math.abs(k)); } g.stroke();
      g.fillStyle = '#3b2a1a'; for (const x of [-.3, -.12, .12, .3]) g.fillRect(x - .045, -.12, .09, .06);
      g.beginPath(); g.ellipse(0, -.58, .44, .28, 0, 0, TAU); fill('#a8693a'); g.beginPath(); g.ellipse(0, -.5, .22, .2, 0, 0, TAU); fill('#e6c49a');
      hy = -1.28; hr = .19; hd();
      head('deer', 0, -.8, .24);
      rr(-.5, -.66, 1, .08, .04); fill('#e8394a'); for (const x of [-.3, -.1, .1, .3]) { circ(x, -.58, .045); fill('#ffd23f'); }
      return;
    }
    if (kind === 'house') {
      for (const s of [-1, 1]) { circ(s * .36, -.08, .09); fill('#ffffff'); g.strokeStyle = '#e8394a'; g.lineWidth = .03; g.beginPath(); for (let k = 0; k < 3; k++) { const a = now * 8 * s + k * 2.09; g.moveTo(s * .36, -.08); g.lineTo(s * .36 + Math.cos(a) * .08, -.08 + Math.sin(a) * .08); } g.stroke(); }
      head(who, .24, -1.18, .17, mood); rr(.12, -1.06, .24, .32, .02); fill('#9b5b2f'); rr(.1, -1.08, .28, .06, .03); fill('#ffffff');
      rr(-.46, -.62, .92, .5, .03); fill('#c97b3c');
      poly(-.62, -.56, .62, -.56, 0, -1.0); fill('#8a4b22'); g.strokeStyle = '#ffffff'; g.lineWidth = .06; g.beginPath(); g.moveTo(-.62, -.56); g.lineTo(0, -1.0); g.lineTo(.62, -.56); g.stroke();
      for (let i = 0; i < 9; i++) { circ(-.5 + i * .125, -.55, .035); fill('#ffffff'); }
      for (const [x, y, c] of [[-.3, -.75, '#ff4d6d'], [-.12, -.88, '#5ec8ff'], [.3, -.72, '#ffd23f'], [0, -.66, '#2e9e4f']]) { circ(x, y, .045); fill(c); }
      rr(-.1, -.42, .2, .3, .1); fill('#6b3412'); circ(.05, -.27, .02); fill('#ffd23f');
      for (const s of [-1, 1]) { rr(s * .29 - .08, -.5, .16, .14, .03); fill('#ffd23f'); g.fillStyle = '#ffffff'; g.fillRect(s * .29 - .01, -.5, .02, .14); g.fillRect(s * .29 - .08, -.44, .16, .02); }
      g.strokeStyle = '#ffffff'; g.lineWidth = .025; g.beginPath(); for (let i = 0; i < 6; i++) { const x = -.44 + i * .176; g.moveTo(x, -.14); g.lineTo(x + .088, -.2); } g.stroke();
      return;
    }
    if (kind === 'sock') {
      for (const x of [-.2, .44]) { circ(x, -.07, .07); fill('#1d1b2c'); }
      rr(-.34, -1.18, .2, .2, .03); fill('#2e9e4f'); g.fillStyle = '#ffd23f'; g.fillRect(-.255, -1.18, .03, .2);
      g.strokeStyle = '#ffffff'; g.lineWidth = .05; g.beginPath(); g.moveTo(.2, -.9); g.lineTo(.2, -1.2); g.arc(.13, -1.2, .07, 0, Math.PI, true); g.stroke(); g.strokeStyle = '#e8394a'; g.setLineDash([.04, .04]); g.stroke(); g.setLineDash([]);
      hy = -1.12; hr = .2; hd();
      g.beginPath(); g.moveTo(-.3, -.88); g.lineTo(-.3, -.4); g.quadraticCurveTo(-.3, -.12, -.04, -.12); g.lineTo(.42, -.12); g.quadraticCurveTo(.62, -.12, .62, -.3); g.quadraticCurveTo(.62, -.48, .42, -.48); g.lineTo(.26, -.48); g.lineTo(.26, -.88); g.closePath(); fill('#e8394a');
      g.save(); g.clip(); g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(.6, -.3, .14, .22, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(-.3, -.12, .2, .16, 0, 0, TAU); g.fill();
      g.fillStyle = '#2e9e4f'; for (const y of [-.74, -.6]) g.fillRect(-.3, y, .56, .045); g.restore();
      rr(-.36, -.98, .68, .18, .08); fill('#ffffff'); g.fillStyle = '#e6eaf5'; for (let i = 0; i < 5; i++) { circ(-.28 + i * .13, -.89, .025); g.fill(); }
      return;
    }
    if (kind === 'hotpot') { // 鸳鸯锅：一半红汤一半白汤
      for (const s of [-1, 1]) { circ(s * .34, -.09, .1); fill('#1d1b2c'); }
      hy = -1.02; hd();
      rr(-.4, -.34, .8, .2, .04); fill('#3a3550'); for (let i = 0; i < 5; i++) { const f = .1 + .04 * Math.sin(now * 14 + i * 2); poly(-.3 + i * .13, -.32, -.2 + i * .13, -.32, -.25 + i * .13, -.32 - f); fill(i % 2 ? '#ffb020' : '#ff6a2a'); }
      for (const s of [-1, 1]) { g.strokeStyle = '#8a5a2a'; g.lineWidth = .06; g.beginPath(); g.arc(s * .58, -.62, .09, -Math.PI / 2 * s, Math.PI / 2 * s, s < 0); g.stroke(); }
      poly(-.58, -.78, .58, -.78, .44, -.38, -.44, -.38); fill('#c9952e'); poly(.3, -.78, .58, -.78, .44, -.38, .22, -.38); fill('rgba(110,60,10,.3)'); rr(-.5, -.68, 1, .05, .02); fill('#f3cf6a');
      rr(-.62, -.86, 1.24, .1, .05); fill('#e9b84a');
      g.save(); g.beginPath(); g.ellipse(0, -.85, .55, .06, 0, 0, TAU); g.clip(); g.fillStyle = '#d8321e'; g.fillRect(-.6, -.95, .6, .2); g.fillStyle = '#fff1d6'; g.fillRect(0, -.95, .6, .2); g.restore();
      for (const [x, c, r] of [[-.4, '#ff8a5a', .05], [-.24, '#7a1408', .035], [.27, '#ffffff', .055], [.43, '#5fb84a', .045]]) { circ(x, -.88 + Math.sin(now * 5 + x * 20) * .012, r); fill(c); }
      g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = .03; for (const s of [-1, 1]) { g.beginPath(); for (let i = 0; i <= 6; i++) { const y = -.98 - i * .06, x = s * .42 + Math.sin(now * 3 + i * .9 + s) * .04; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
      return;
    }
    if (kind === 'ingot') {
      for (const s of [-1, 1]) { circ(s * .3, -.08, .09); fill('#1d1b2c'); }
      g.beginPath(); g.ellipse(0, -.62, .3, .26, 0, 0, TAU); fill('#ffe27a'); g.beginPath(); g.ellipse(.08, -.62, .2, .24, 0, 0, TAU); fill('#f5c33b');
      hy = -1.02; hd();
      g.beginPath(); g.moveTo(-.66, -.84); g.quadraticCurveTo(-.44, -.52, 0, -.54); g.quadraticCurveTo(.44, -.52, .66, -.84); g.quadraticCurveTo(.62, -.2, .3, -.12); g.lineTo(-.3, -.12); g.quadraticCurveTo(-.62, -.2, -.66, -.84); g.closePath();
      const m = g.createLinearGradient(-.6, 0, .6, 0); m.addColorStop(0, '#ffd23f'); m.addColorStop(.35, '#fff0a0'); m.addColorStop(.65, '#f5b82a'); m.addColorStop(1, '#c47f10'); g.fillStyle = m; g.fill(); g.strokeStyle = '#b8780c'; g.lineWidth = .025; g.stroke();
      rr(-.15, -.42, .3, .2, .03); fill('#d8321e'); g.strokeStyle = '#ffe27a'; g.lineWidth = .03; g.beginPath(); g.moveTo(-.07, -.36); g.lineTo(.07, -.36); g.moveTo(0, -.36); g.lineTo(0, -.28); g.moveTo(-.09, -.28); g.lineTo(.09, -.28); g.stroke();
      const k = now * .8 % 1; g.globalAlpha = Math.sin(k * Math.PI); poly(-.42, -.62, -.39, -.53, -.3, -.5, -.39, -.47, -.42, -.38, -.45, -.47, -.54, -.5, -.45, -.53); fill('#ffffff'); g.globalAlpha = 1;
      return;
    }
    if (kind === 'fridge') {
      wheels(-.16, .16); hy = -1.38;
      rr(-.44, -1.18, .88, 1.04, .1); fill(col || '#dff3ff'); g.strokeStyle = '#9fbfd8'; g.lineWidth = .03; g.stroke();
      g.beginPath(); g.moveTo(-.44, -.8); g.lineTo(.44, -.8); g.stroke(); rr(.28, -1.08, .06, .22, .03); fill('#9fbfd8'); rr(.28, -.7, .06, .3, .03); fill('#9fbfd8');
      for (const [x, y, c] of [[-.25, -1, '#ff4d6d'], [-.1, -.95, '#ffd23f'], [-.2, -.5, '#5ef0d8']]) { rr(x, y, .1, .08, .02); fill(c); }
      hd(); return;
    }
    if (kind === 'gift') {
      wheels(); hy = -1.1;
      rr(-.52, -.86, 1.04, .68, .05); fill(col || '#e8394a'); g.fillStyle = '#ffd23f'; g.fillRect(-.07, -.86, .14, .68); g.fillRect(-.52, -.58, 1.04, .12);
      hd(); g.strokeStyle = '#ffd23f'; g.lineWidth = .07; g.beginPath(); g.ellipse(-.15, -.86, .14, .07, -.4, 0, TAU); g.ellipse(.15, -.86, .14, .07, .4, 0, TAU); g.stroke();
      return;
    }
    if (kind === 'slipper') {
      wheels(-.16, .16); hy = -.9;
      g.beginPath(); g.moveTo(-.55, -.12); g.bezierCurveTo(-.62, -.72, .62, -.72, .55, -.12); g.closePath(); fill(col || '#ffb3c7');
      hd(); g.beginPath(); g.moveTo(-.48, -.36); g.bezierCurveTo(-.5, -.62, .5, -.62, .48, -.36); g.lineWidth = .1; g.strokeStyle = '#ffffff'; g.stroke();
      circ(0, -.62, .15); fill('#ffffff');
      return;
    }
  }
  function drawCar(x, y, w, kind, col, who, o = {}) {
    if (fxOn('cube') && g === ctx0) { cubeGuy(x, y, w, col || '#ffd23f'); return; }
    g.save(); g.translate(x, y); if (o.rot) { g.translate(0, -w * .5); g.rotate(o.rot); g.translate(0, w * .5); } if (o.sx) g.scale(o.sx, 1); g.scale(w, w); vehicle(kind, col, who, o.mood, o.flame); g.restore();
  }

  // 路边和路上的东西；x, y 是落地点，s 是这里每个世界单位多少像素
  function drawSprite(sp, x, y, s) {
    const cube = fxOn('cube');
    if (sp.t === 'tree') { const w = 700 * sp.s * s, T = THEMES[G.lap - 1]; if (cube) return cubeGuy(x, y, w * .9, T.tree[sp.k]);
      g.fillStyle = '#6b4226'; g.fillRect(x - w * .06, y - w * .26, w * .12, w * .26);
      for (let i = 0; i < 3; i++) { const b = y - w * (.2 + i * .38), hw = w * (.5 - i * .12); poly(x - hw, b, x + hw, b, x, b - w * .62); fill(T.tree[(i + sp.k) % 2]); }
      poly(x - w * .13, y - w * 1.17, x + w * .13, y - w * 1.17, x, y - w * 1.38); fill(T.cap); return; }
    if (sp.t === 'candy') { const w = 140 * s; if (cube) return; g.lineCap = 'butt'; for (const [c, d] of [['#ffffff', []], ['#ff4d6d', [w * .9, w * .9]]]) { g.strokeStyle = c; g.lineWidth = w; g.setLineDash(d); g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - w * 7); g.arc(x + w * 1.6, y - w * 7, w * 1.6, Math.PI, 0); g.stroke(); } g.setLineDash([]); return; }
    if (sp.t === 'board') { const w = 1500 * s; if (cube) return cubeGuy(x, y, w * .6, sp.c);
      g.fillStyle = '#3b2a4a'; g.fillRect(x - w * .34, y - w * .5, w * .05, w * .5); g.fillRect(x + w * .29, y - w * .5, w * .05, w * .5);
      rr(x - w / 2, y - w * .98, w, w * .52, w * .05); fill(sp.c); g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, w * .025); g.stroke();
      if (w > 36) { const fs = Math.min(w * .15, w * .86 / sp.txt.length); g.font = `${fs}px "ZCOOL QingKe HuangYou","PingFang SC","Microsoft YaHei",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(sp.txt, x, y - w * .72); }
      return; }
    if (sp.t === 'art') { let yy = y; const w = 600 * sp.s * s;
      if (cube) return cubeGuy(x, y, w * .8, sp.parts[0].c);
      g.fillStyle = '#3b2a4a'; g.fillRect(x - w * .35, y - w * .12, w * .7, w * .12); yy -= w * .12;
      for (const [i, p] of sp.parts.entries()) { const r = w * p.s * .5, a = now * (i % 2 ? .8 : -.6) + i;
        if (p.k === 'ball') { circ(x, yy - r, r); fill(p.c); yy -= r * 2; }
        else if (p.k === 'cube') { g.save(); g.translate(x, yy - r * 1.1); g.rotate(a * .3); g.fillStyle = p.c; g.fillRect(-r * .8, -r * .8, r * 1.6, r * 1.6); g.restore(); yy -= r * 2.2; }
        else if (p.k === 'cone') { poly(x, yy, x - r, yy - r * 1.8, x + r, yy - r * 1.8); fill(p.c); yy -= r * 1.8; }
        else { g.strokeStyle = p.c; g.lineWidth = r * .35; g.beginPath(); g.ellipse(x, yy - r, r * Math.abs(Math.cos(a)) + r * .1, r, 0, 0, TAU); g.stroke(); yy -= r * 2.1; } }
      return; }
    if (sp.t === 'eye') { const w = 1300 * s, r = w * .42, cx = x, cy = y - w * 1.1; if (cube) return cubeGuy(x, y, w * .8, '#ffffff');
      g.strokeStyle = '#3b2a4a'; g.lineWidth = w * .06; g.beginPath(); g.moveTo(x, y); g.lineTo(x, cy + r); g.stroke();
      circ(cx, cy, r); fill('#ffffff'); g.strokeStyle = '#2a0f4a'; g.lineWidth = w * .03; g.stroke();
      const blink = Math.sin(now * .9 + sp.seed) > .96;
      if (blink) { g.beginPath(); g.moveTo(cx - r, cy); g.lineTo(cx + r, cy); g.stroke(); return; }
      const dx = W / 2 - cx, dy = Y0 + K - cy, dl = Math.hypot(dx, dy) || 1; const ix = cx + dx / dl * r * .42, iy = cy + dy / dl * r * .42;
      circ(ix, iy, r * .5); fill('#ff4d8d'); circ(ix, iy, r * .25); fill('#1b1530'); circ(ix - r * .12, iy - r * .14, r * .09); fill('#ffffff'); return; }
    if (sp.t === 'gate') { const w = RW * 2.5 * s, h = w * .34;
      for (const sx of [-1, 1]) { const px = x + sx * w / 2 - w * .025; g.fillStyle = '#fff'; g.fillRect(px, y - h, w * .05, h); g.fillStyle = '#ff4d6d'; for (let k = 0; k < 8; k++) g.fillRect(px, y - h + k * h / 8, w * .05, h / 16); }
      rr(x - w / 2 - w * .03, y - h - w * .08, w * 1.06, w * .09, w * .02); fill('#2a0f4a');
      const n = 24; for (let k = 0; k < n; k++) { g.fillStyle = k % 2 ? '#fff' : '#1b1530'; g.fillRect(x - w / 2 + k * w / n, y - h - w * .012, w / n, w * .012); }
      if (w > 60) { g.font = `${w * .05}px "ZCOOL QingKe HuangYou","PingFang SC","Microsoft YaHei",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffd54a'; g.fillText('抽象大奖赛 · 起点（也是终点）', x, y - h - w * .035); }
      return; }
  }
  // 礼物和它身后的金光先画成贴图，和雪橇滑雪的一个样
  const stamp = (n, f) => { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d'), n); return c; };
  const HALO = stamp(128, (q, n) => { const l = q.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); l.addColorStop(0, '#ffd65acc'); l.addColorStop(1, '#ffd65a00'); q.fillStyle = l; q.fillRect(0, 0, n, n); });
  const GIFT = stamp(256, (q, n) => { // 金盒子、红丝带；不用表情符号，每台设备上才都长一样
    q.scale(n, n); const R = (c, x, y, w, h, r = 0) => { q.fillStyle = c; q.beginPath(); q.roundRect ? q.roundRect(x, y, w, h, r) : q.rect(x, y, w, h); q.fill(); };
    const box = q.createLinearGradient(0, .4, 0, .9); box.addColorStop(0, '#ffc02e'); box.addColorStop(1, '#f5960f');
    R(box, .16, .42, .68, .47, .04); R('rgba(190,95,0,.28)', .16, .46, .68, .045); R('#d92626', .425, .42, .15, .47);
    R('#ffcf4a', .11, .3, .78, .16, .035); R('#ee3a34', .415, .3, .17, .16);
    for (const d of [-1, 1]) { q.save(); q.translate(.5, .3); q.scale(d, 1); // 蝴蝶结
      q.fillStyle = '#e02d2d'; q.beginPath(); q.moveTo(0, .01); q.bezierCurveTo(.05, -.22, .3, -.26, .29, -.1); q.bezierCurveTo(.28, 0, .12, .02, 0, .01); q.fill();
      q.fillStyle = '#a81a20'; q.beginPath(); q.ellipse(.17, -.085, .065, .035, -.45, 0, TAU); q.fill(); q.restore(); }
    R('#f7524a', .44, .225, .12, .1, .035);
  });
  function drawItem(it, x, y, s) {
    const w = it.w * RW * s; let lift = 0, rot = 0, a = 1;
    if (it.gone && it.mine) return; // 自己吃到的礼物马上消失，换成火花
    if (it.gone) { const t = now - it.gone; if (it.t === 'gift' || it.t === 'q') { if (t > .35) return; a = 1 - t / .35; lift = t * w * 4; } else { if (t > .9) return; lift = Math.sin(Math.min(t, .9) * 3.4) * w * 2.5; x += it.fly * t * w * 3.5; rot = t * 9 * it.fly; a = 1 - t / .9; } }
    if (fxOn('cube')) { g.globalAlpha = a; cubeGuy(x, y - lift, w, { gift: '#ff4d6d', cone: '#ff8a1f', snow: '#ffffff', q: '#b69cff', duck: '#ffd23f' }[it.t]); g.globalAlpha = 1; return; }
    g.save(); g.globalAlpha = a; g.translate(x, y - lift); if (rot) g.rotate(rot);
    if (it.back && now - it.back < .5) { const t = (now - it.back) / .5, k = 1 + 2.7 * Math.pow(t - 1, 3) + 1.7 * Math.pow(t - 1, 2); g.scale(k, k); } // 重新出现时弹一下
    if (it.t === 'gift') { const c = -w * (.7 + Math.sin(now * 4 + it.o * 3) * .08), h = w * 1.27, e = w * .69;
      g.fillStyle = 'rgba(20,10,40,.18)'; g.beginPath(); g.ellipse(0, 0, w * .36, w * .07, 0, 0, TAU); g.fill();
      g.drawImage(HALO, -h, c - h, h * 2, h * 2); g.drawImage(GIFT, -e, c - e, e * 2, e * 2); }
    else if (it.t === 'cone') { rr(-w * .55, -w * .1, w * 1.1, w * .1, w * .03); fill('#3b2a4a'); poly(-w * .42, -w * .1, w * .42, -w * .1, w * .06, -w * 1.25, -w * .06, -w * 1.25); fill('#ff8a1f'); poly(-w * .3, -w * .45, w * .3, -w * .45, w * .2, -w * .75, -w * .2, -w * .75); fill('#ffffff'); }
    else if (it.t === 'snow') { circ(0, -w * .45, w * .48); fill('#ffffff'); circ(0, -w * 1.18, w * .34); fill('#ffffff'); g.fillStyle = '#e8394a'; g.fillRect(-w * .36, -w * .92, w * .72, w * .12); g.fillRect(w * .16, -w * .92, w * .12, w * .38); head('snowman', 0, -w * 1.18, w * .34, it.gone ? 'hit' : ''); }
    else if (it.t === 'q') { const b = Math.sin(now * 4 + it.o) * w * .1, hue = (now * 140 + it.o * 90) % 360; g.rotate(Math.sin(now * 2 + it.o) * .15); rr(-w / 2, -w * 1.1 - b, w, w, w * .15); fill(`hsl(${hue},85%,62%)`); g.strokeStyle = '#fff'; g.lineWidth = w * .07; g.stroke(); if (w > 10) { g.font = `${w * .78}px "ZCOOL QingKe HuangYou",system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('?', 0, -w * .58 - b); } }
    else if (it.t === 'duck') { const f = Math.sign(it.vx) || 1, wb = Math.sin(now * 8) * .08; g.rotate(wb); g.fillStyle = 'rgba(20,10,40,.2)'; g.beginPath(); g.ellipse(0, 0, w * .5, w * .07, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(0, -w * .32, w * .52, w * .3, 0, 0, TAU); fill('#ffd23f'); g.beginPath(); g.ellipse(-f * w * .1, -w * .36, w * .25, w * .14, -f * .4, 0, TAU); fill('#f5b800'); circ(f * w * .28, -w * .74, w * .24); fill('#ffd23f'); g.beginPath(); g.ellipse(f * w * .52, -w * .7, w * .14, w * .06, 0, 0, TAU); fill('#ff8a1f'); circ(f * w * .34, -w * .82, w * .045); fill('#1b1530'); }
    g.restore(); g.globalAlpha = 1;
  }
  function clipped(y, h, clip, fn) {
    if (y - h >= clip) return; if (y <= clip) return fn();
    g.save(); g.beginPath(); g.rect(-W, -H, W * 3, clip + H); g.clip(); fn(); g.restore();
  }

  // ---------- 天空、远山和漂浮的几何体 ----------
  const SHAPES = Array.from({ length: 7 }, (_, i) => ({ x: i / 7 + rnd(.05), y: rnd(.12, .7), k: i % 4, r: rnd(.025, .05), sp: rnd(-.5, .5) }));
  function sky(T, wire) {
    const gr = g.createLinearGradient(0, Y0 - H * .55, 0, Y0);
    if (wire) { g.fillStyle = '#05030f'; g.fillRect(-W, -H, W * 3, H * 3); }
    else { gr.addColorStop(0, T.sky[0]); gr.addColorStop(1, T.sky[1]); g.fillStyle = gr; g.fillRect(-W, -H, W * 3, H * 3); }
    const span = W * 1.6, wrapX = v => ((v % span) + span) % span - W * .3, m = Math.min(W, H);
    if (!wire) { // 一颗带条纹的大太阳
      const sx = wrapX(W * .5 - G.sky * W * .25), r = m * .22, sy = Y0 - r * .3;
      const sg = g.createLinearGradient(0, sy - r, 0, sy + r); sg.addColorStop(0, T.sun[0]); sg.addColorStop(1, T.sun[1]); circ(sx, sy, r); fill(sg);
      g.fillStyle = gr; for (let k = 0; k < 6; k++) g.fillRect(sx - r - 2, sy - r * .05 + k * r * .16, r * 2 + 4, r * (.02 + k * .014));
    }
    g.lineWidth = Math.max(2, m * .005); g.lineJoin = 'round';
    for (const s of SHAPES) { const x = wrapX(s.x * span - G.sky * W * .45), y = Y0 * s.y, r = m * s.r, a = now * s.sp + s.x * 9;
      g.strokeStyle = wire ? '#00f5d4' : 'rgba(255,255,255,.75)'; g.save(); g.translate(x, y); g.rotate(a);
      if (s.k === 0) g.strokeRect(-r, -r, r * 2, r * 2); else if (s.k === 1) { poly(0, -r * 1.1, r, r * .7, -r, r * .7); g.stroke(); } else if (s.k === 2) { circ(0, 0, r); g.stroke(); } else { g.beginPath(); g.moveTo(-r, 0); g.lineTo(r, 0); g.moveTo(0, -r); g.lineTo(0, r); g.stroke(); }
      g.restore(); }
    const P2 = W * .3, off = (((G.sky * W * .7) % P2) + P2) % P2, base = Math.floor(G.sky * W * .7 / P2), HS = [.11, .07, .14, .09, .12];
    for (let i = -1; i < W / P2 + 2; i++) { const x0 = i * P2 - off, h = H * HS[(((i + base) % 5) + 5) % 5];
      poly(x0, Y0 + 2, x0 + P2 / 2, Y0 - h, x0 + P2, Y0 + 2);
      if (wire) { g.strokeStyle = '#f15bb5'; g.stroke(); } else { fill(T.mtn); poly(x0 + P2 / 2, Y0 - h, x0 + P2 / 2 + P2 * .12, Y0 - h * .66, x0 + P2 / 2 - P2 * .12, Y0 - h * .66); fill(T.cap); } }
  }

  // ---------- 整个画面 ----------
  function render() {
    const P = G.P, T = THEMES[G.lap - 1], C = T.c, wire = fxOn('wire');
    g = ctx0; g.setTransform(DPR, 0, 0, DPR, 0, 0);
    let rot = 0; if (fxOn('roll')) rot = Math.sin(now * 1.4) * .5 * fxA(); if (fxOn('upside')) rot = Math.PI * fxA();
    if (G.shake > 0) g.translate(rnd(-1, 1) * G.shake * 18, rnd(-1, 1) * G.shake * 12);
    if (rot) { g.translate(W / 2, H / 2); g.rotate(rot); g.translate(-W / 2, -H / 2); }
    sky(T, wire);
    const camZ = P.d - pZ, base = segAt(camZ), bp = (((camZ % SEG) + SEG) % SEG) / SEG, ps = segAt(P.d), pp = (((P.d % SEG) + SEG) % SEG) / SEG;
    const lapZ = Math.floor(camZ / L) * L, camY = lerp(ps.p1.world.y, ps.p2.world.y, pp) + camH + P.air * camH * .35;
    let maxy = H, x = 0, dx = -curveOf(base) * bp;
    for (let n = 0; n < DRAW; n++) {
      const s = segs[(base.i + n) % N], cz = camZ - lapZ - (s.i < base.i ? L : 0);
      proj(s.p1, P.o * RW - x, camY, cz); proj(s.p2, P.o * RW - x - dx, camY, cz);
      x += dx; dx += curveOf(s); s.clip = maxy; s.vis = s.p1.camera.z > depth;
      const a = s.p1.screen, b = s.p2.screen;
      if (!s.vis || b.y >= a.y || b.y >= maxy) continue;
      const f = Math.min(1, Math.pow(n / DRAW, 1.5)), r1 = a.w / 7, r2 = b.w / 7;
      if (wire) {
        g.strokeStyle = s.band ? '#00f5d4' : '#f15bb5'; g.lineWidth = 1.5; g.globalAlpha = 1 - f;
        g.beginPath(); g.moveTo(a.x - a.w, a.y); g.lineTo(b.x - b.w, b.y); g.moveTo(a.x + a.w, a.y); g.lineTo(b.x + b.w, b.y); if (s.i % 3 === 0) { g.moveTo(a.x - a.w * 3, a.y); g.lineTo(a.x + a.w * 3, a.y); } g.stroke(); g.globalAlpha = 1;
      } else {
        g.fillStyle = mix(C.grass[s.band], C.fog, f); g.fillRect(-W, b.y, W * 3, a.y - b.y + 1);
        g.fillStyle = mix(C.rumble[s.band], C.fog, f); poly(a.x - a.w - r1, a.y, a.x - a.w, a.y, b.x - b.w, b.y, b.x - b.w - r2, b.y); g.fill(); poly(a.x + a.w + r1, a.y, a.x + a.w, a.y, b.x + b.w, b.y, b.x + b.w + r2, b.y); g.fill();
        g.fillStyle = mix(C.road[s.band], C.fog, f); poly(a.x - a.w, a.y, a.x + a.w, a.y, b.x + b.w, b.y, b.x - b.w, b.y); g.fill();
        if (s.i < 2) { const n2 = 12; for (let k = 0; k < n2; k++) { g.fillStyle = (k + s.i) % 2 ? '#ffffff' : '#1b1530'; const t0 = k / n2, t1 = (k + 1) / n2; poly(lerp(a.x - a.w, a.x + a.w, t0), a.y, lerp(a.x - a.w, a.x + a.w, t1), a.y, lerp(b.x - b.w, b.x + b.w, t1), b.y, lerp(b.x - b.w, b.x + b.w, t0), b.y); g.fill(); } }
        else if (s.band) { g.fillStyle = mix(C.lane, C.fog, f); const l1 = a.w / 30, l2 = b.w / 30; for (const t of [-1 / 3, 1 / 3]) { const x1 = a.x + a.w * t, x2 = b.x + b.w * t; poly(x1 - l1, a.y, x1 + l1, a.y, x2 + l2, b.y, x2 - l2, b.y); g.fill(); } }
      }
      maxy = b.y;
    }
    // 从远到近画路边、路上的东西和对手
    for (let n = DRAW - 1; n > 0; n--) {
      const s = segs[(base.i + n) % N]; if (!s.vis) continue; const a = s.p1.screen, b = s.p2.screen, sc = a.scale * K;
      for (const sp of s.sprites) { const sx = a.x + sc * sp.o * RW; if (sx < -W * .6 || sx > W * 1.6) continue; clipped(a.y, H, s.clip, () => drawSprite(sp, sx, a.y, sc)); }
      for (const it of s.items) clipped(a.y, H, s.clip, () => drawItem(it, a.x + sc * it.o * RW, a.y, sc));
      for (const r of s.cars) {
        const t = (((r.d % SEG) + SEG) % SEG) / SEG, c = lerp(a.scale, b.scale, t) * K, cx = lerp(a.x, b.x, t) + c * r.o * RW, cy = lerp(a.y, b.y, t), w = c * RW * CW;
        clipped(cy, w * 2, s.clip, () => drawCar(cx, cy - Math.abs(Math.sin(now * 9 + r.f * 30)) * w * .02, w, r.car, r.col, r.who, { rot: r.stun > 0 ? Math.sin(now * 30) * .2 : (r.lane - r.o) * .15, sx: r.v < 0 ? -1 : 1, flame: r.boost > 0 }));
      }
    }
    // 自己的车
    const size = fxOn('giant') ? lerp(1, 2.1, fxA()) : fxOn('tiny') ? lerp(1, .45, fxA()) : 1, pw = K / camH * RW * CW * size;
    const py = Y0 + K - P.air * K * .55 - (Math.abs(P.o) > 1 && P.v > 100 ? rnd(pw * .03) : Math.abs(Math.sin(now * 11)) * pw * .012 * P.v / MAXV);
    if (P.air > 0) { g.fillStyle = 'rgba(20,10,40,.18)'; g.beginPath(); g.ellipse(W / 2, Y0 + K, pw * .5, pw * .07, 0, 0, TAU); g.fill(); }
    drawCar(W / 2, py, pw, P.car, null, 'me', { rot: P.spin > 0 ? (1 - P.spin / P.spin0) * TAU : P.st * .1, mood: P.hit > 0 ? 'hit' : P.boost > 0 ? 'boost' : '', flame: P.boost > 0 });
    for (const s of G.sparks) { g.globalAlpha = s.life; circ(s.x, s.y, s.r); fill('#ffd54a'); } g.globalAlpha = 1;
    // 速度线
    if (P.boost > 0 || fxOn('rocket')) { g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2; g.beginPath(); for (let k = 0; k < 16; k++) { const an = rnd(TAU), r1 = Math.min(W, H) * rnd(.35, .5), r2 = r1 + rnd(60, 160); g.moveTo(W / 2 + Math.cos(an) * r1, Y0 + Math.sin(an) * r1 * .7); g.lineTo(W / 2 + Math.cos(an) * r2, Y0 + Math.sin(an) * r2 * .7); } g.stroke(); }
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  // ---------- 界面 ----------
  function hud() {
    const P = G.P; $('pos').innerHTML = `${G.rank}<small>/6</small>`; $('lap').textContent = `第 ${G.lap}/${LAPS} 圈`; $('time').textContent = fmt(P.fin || G.t);
    $('speed').querySelector('b').textContent = Math.round(P.v / MAXV * 240);
    const bb = $('boostBtn'); [...bb.querySelectorAll('i')].forEach((el, i) => el.style.setProperty('--f', clamp(P.charge - i, 0, 1) * 100 + '%'));
    bb.classList.toggle('empty', P.charge < 1 && P.boost <= 0); bb.classList.toggle('fire', P.boost > 0);
  }
  const showHud = on => { for (const id of ['hud', 'bottom']) $(id).classList.toggle('hidden', !on); if (!on) { $('dm').textContent = ''; $('banner').classList.add('hidden'); $('fxChip').classList.add('hidden'); } };
  function chooseCar(i) {
    carIdx = (i + CARS.length) % CARS.length; store.set('xmas-kart-car', carIdx); if (G) G.P.car = CARS[carIdx].id;
    panel.querySelectorAll('.car').forEach((b, k) => { b.classList.toggle('on', k === carIdx); b.setAttribute('aria-pressed', k === carIdx); });
    const c = CARS[carIdx], cd = $('cdesc'); if (cd) cd.textContent = `${c.n}：${c.d}`; drawStats(c);
  }
  function drawStats(c) {
    const st = $('stats'); if (st) st.innerHTML = [['极速', (c.top - .88) / .2], ['起步', c.acc / .8], ['转向', c.steer / 1.3], ['礼物', c.gift / 1.5]].map(([n, v]) => `<span>${n}</span><i style="--v:${Math.round(clamp(v, .1, 1) * 100)}%"></i>`).join('');
  }
  function nextCar(d) { let i = carIdx; do i = (i + d + CARS.length) % CARS.length; while (locked(i)); chooseCar(i); }
  const markLocked = () => panel.querySelectorAll('.car').forEach((b, i) => { b.classList.toggle('locked', locked(i)); b.setAttribute('aria-label', CARS[i].n + (locked(i) ? '，未解锁' : '')); });
  function offer(i) { // 点了还没解锁的车：告诉玩家多少钱，够的话直接买
    const c = CARS[i], price = Coins.good(c.id).price, less = price - Coins.n; drawStats(c);
    $('cdesc').innerHTML = `${c.n}：${c.d}<br>` + (less > 0 ? `要 ${price} 圣诞币解锁，还差 ${less} 个` : `<button class="btn buy" data-act="unlock" data-i="${i}">${Coins.icon}${price} 解锁</button>`);
  }
  function previews() {
    panel.querySelectorAll('.car canvas').forEach((c, i) => { const d = Math.min(window.devicePixelRatio || 1, 2); c.width = 160 * d; c.height = 120 * d; g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); drawCar(80, 113, 68, CARS[i].id, null, 'me'); });
    g = ctx0;
  }
  function showMenu() {
    endRace(); state = 'menu'; newRace(); showHud(false);
    const best = store.get('xmas-kart-best', 0), br = store.get('xmas-kart-rank', 0);
    panel.innerHTML = `<h1 class="logo">${[...'抽象赛车'].map((c, i) => `<span style="--r:${[-8, 6, -4, 9][i]}deg;--c:${['#ffd54a', '#ff7ab6', '#5ef0d8', '#b69cff'][i]};--d:${-i * .3}s">${c}</span>`).join('')}</h1>
      <p class="sub">圣诞特别版 · 规则仅供参考</p>
      <div class="cars">${CARS.map((c, i) => `<button class="car" data-car="${i}"><canvas width="160" height="120" aria-hidden="true"></canvas><b>${c.n}</b></button>`).join('')}</div>
      <div class="cdesc" id="cdesc" role="status"></div>
      <div class="stats" id="stats"></div>
      <div class="btns"><button class="btn" data-act="start">开始比赛</button>${HOME}</div>${Coins.bag('kart')}
      ${best ? `<p>最快 ${fmt(best)} · 最好名次 第 ${br} 名</p>` : ''}
      ${toggleHtml()}
      <ul class="rules"><li>🏁 开着奇怪的车跑 ${LAPS} 圈，6 个选手里争第一</li><li>🎁 捡礼物攒加速，对手也会抢；❓ 问号箱会马上发生一件抽象的事</li><li>♻️ 礼物、问号箱被拿走后要空一圈才长回来</li><li>🚧 撞到路锥、雪人会减速；加速的时候能把它们撞飞</li><li>🌀 每隔一会儿世界就会出点状况，见怪不怪</li><li>📱 手机：按住屏幕左边 / 右边转向，两边一起按刹车，点 🚀 加速</li><li>⌨️ 电脑：← → / A D 转向，↓ / S 刹车，空格加速；P / Esc 暂停，M 开关音乐</li></ul>`;
    panel.classList.remove('hidden'); previews(); markLocked(); chooseCar(carIdx);
  }
  function start() {
    endRace(); newRace(); state = 'count'; G.count = 3; G.half = Math.random() < .25; panel.classList.add('hidden'); $('dm').textContent = ''; showHud(true); hud(); touches.clear();
    if (Coins.use('nitro')) G.P.charge = 3;
    $('count').classList.remove('hidden'); $('count').querySelector('span').textContent = matchMedia('(pointer: coarse)').matches ? '按住屏幕左边 / 右边转向' : '← → 转向，空格加速'; lastCount = '';
  }
  let lastCount = '';
  function countdown(dt) { // 3、2、1……偶尔还有个 0.5
    G.count -= dt; const go = G.half ? -.8 : 0;
    const label = G.count > 0 ? String(Math.ceil(G.count)) : G.count > go ? '0.5？' : '冲！';
    if (label === lastCount) return; lastCount = label; $('count').querySelector('b').textContent = label;
    if (label === '冲！') { sfx.beep(true); state = 'race'; G.countHide = now + .7; dm(DM.start, 4); } else sfx.beep(false);
  }
  function pause() {
    if (state !== 'race' && state !== 'count') return; G.paused = state; state = 'pause'; engine(false); touches.clear(); for (const k in keys) keys[k] = false;
    panel.innerHTML = `<h2>暂停一下</h2><p>现在第 ${G.rank} 名 · 第 ${G.lap}/${LAPS} 圈 · ${fmt(G.t)}</p><div class="btns"><button class="btn" data-act="resume">继续</button><button class="btn alt" data-act="start">重新开始</button><button class="btn alt" data-act="menu">换辆车</button>${HOME}</div>${toggleHtml()}`;
    panel.classList.remove('hidden'); $('dm').getAnimations?.({ subtree: true }).forEach(a => a.pause());
  }
  function resume() { if (state !== 'pause') return; state = G.paused; panel.classList.add('hidden'); last = performance.now(); document.getAnimations?.().forEach(a => a.play()); }
  function finish() {
    const P = G.P; state = 'fin'; G.fin = now; P.fin = G.t; G.final = 1 + G.ai.filter(r => r.fin && r.fin <= G.t).length;
    banner(G.final === 1 ? '🏆 第一！' : `第 ${G.final} 名`, TITLES[G.final - 1], 1.6); G.final <= 3 ? sfx.win() : sfx.lose(); if (G.fxId) endFx(); dm(G.final === 1 ? DM.win : DM.fin, 5);
  }
  function results() {
    state = 'over'; const P = G.P, rank = G.final, best = store.get('xmas-kart-best', 0), br = store.get('xmas-kart-rank', 0), nb = !best || P.fin < best;
    if (nb) store.set('xmas-kart-best', +P.fin.toFixed(2)); if (!br || rank < br) store.set('xmas-kart-rank', rank);
    const coins = Coins.finish('kart', { rank, done: 1, top3: rank <= 3 ? 1 : 0, gifts: P.gifts });
    const est = r => r.fin || G.t + (LAPS * L - r.d) / Math.max(MAXV * .5, r.v);
    const rows = [P, ...G.ai].map(r => ({ n: r.n, t: r.me ? P.fin : est(r), me: r.me })).sort((a, b) => a.t - b.t);
    panel.innerHTML = `<h2>${rank === 1 ? '🏆 ' : ''}第 ${rank} 名</h2><p class="ttl">${TITLES[rank - 1]}</p><p class="big">${fmt(P.fin)}</p><p>${nb ? '🎉 新纪录！' : `最快 ${fmt(best)}`}</p>${coins}${Coins.bag('kart')}
      <ol class="res">${rows.map((r, i) => `<li class="${r.me ? 'me' : ''}"><span>${i + 1}. ${r.n}${r.me ? `（${esc(CARS[carIdx].n)}）` : ''}</span><span>${fmt(r.t)}</span></li>`).join('')}</ol>
      <div class="btns"><button class="btn" data-act="start">再来一局</button><button class="btn alt" data-act="menu">换辆车</button>${HOME}</div>${toggleHtml()}`;
    panel.classList.remove('hidden'); showHud(false);
  }
  function endRace() { if (G && G.fxId) endFx(); cv.style.filter = ''; engine(false); bannerT = 0; }
  panel.addEventListener('click', e => {
    const c = e.target.closest('[data-car]'); if (c) { locked(+c.dataset.car) ? offer(+c.dataset.car) : chooseCar(+c.dataset.car); return; }
    const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act;
    if (a === 'start') start(); else if (a === 'resume') resume(); else if (a === 'menu') showMenu(); else if (a === 'unlock') { const i = +b.dataset.i; if (Coins.buy(CARS[i].id)) { sfx.win(); markLocked(); chooseCar(i); } }
    else snd.click(a);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  let last = performance.now();
  function frame(ts) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, Math.max(0, (ts - last) / 1000)); last = ts; now = ts / 1000;
    if (state === 'count') { countdown(dt); if (state === 'race') hud(); for (const r of G.ai) { if (r.seg) r.seg.cars.length = 0; } for (const r of G.ai) { r.seg = segAt(r.d); r.seg.cars.push(r); } }
    else if (state !== 'pause') update(dt);
    if (state === 'race' || state === 'fin') hud();
    render();
  }
  addEventListener('resize', resize); resize(); showMenu(); snd.open(1);
  requestAnimationFrame(frame);
})();
