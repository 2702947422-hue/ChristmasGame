// 年夜饭保卫战的菜、亲戚和关卡。要调难度，改 DISHES（每道菜的火候）和 LEVELS（每关几道菜、多久来一单）。
(() => {
  'use strict';
  // ---------- 菜 ----------
  // t 几秒熟，z 熟了以后能等几秒，acts 中途要动手的时刻（占 t 的几成）和动作
  // art 画在 100×100 里，摆在锅里和盘子里用同一张
  const each = (pts, f) => pts.map((p, i) => f(...p, i)).join('');
  const DISHES = {
    veg: { n: '炒青菜', t: 5, z: 2.4, acts: [], art: each([[34, 42, -30], [58, 36, 20], [44, 60, 10], [66, 58, -20], [50, 48, 60]], (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M-20 2Q-8-16 12-9 26-2 12 9-6 16-20 2z" fill="#3f9e46"/><path d="M-18 2Q0-2 16 0" stroke="#d9f2b4" stroke-width="3.500" fill="none"/></g>`) + '<g fill="#e23c2f"><circle cx="40" cy="50" r="2.500"/><circle cx="62" cy="46" r="2.500"/><circle cx="52" cy="66" r="2.500"/></g>' },
    dump: { n: '煮饺子', t: 9, z: 3, acts: [[.3, '点凉水'], [.56, '点凉水'], [.82, '点凉水']], soup: '#d8e6e4', art: each([[32, 38, -14], [60, 34, 12], [28, 60, 10], [52, 55, -6], [72, 58, 16], [48, 74, 0]], (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M-15 6Q-13-11 0-11 13-11 15 6 0 13-15 6z" fill="#fff6e2"/><path d="M-13 1q3-5 6-1 3-6 6-2 4-5 6-1 4-3 7 2" fill="none" stroke="#dcc08d" stroke-width="2.200" stroke-linecap="round"/></g>`) },
    fish: { n: '红烧鱼', t: 9.500, z: 3, acts: [[.5, '翻面']], art: '<path d="M14 52Q30 28 58 34q14 4 18 14l14-11q-3 14 0 29l-14-10q-8 14-24 15Q28 72 14 52z" fill="#b4552a"/><path d="M36 40q-6 13 0 27M47 38q-6 15 0 31M58 38q-5 13 0 28" stroke="#6f2c12" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="25" cy="49" r="4" fill="#fff"/><circle cx="25" cy="49" r="1.800" fill="#2a1712"/><g stroke="#57b04a" stroke-width="3.500" stroke-linecap="round"><path d="M40 30l8-6M60 74l9 3M66 32l6-7"/></g><path d="M50 26l7 3M34 76l6-2" stroke="#e8453a" stroke-width="3.500" stroke-linecap="round"/>' },
    roll: { n: '炸春卷', t: 6, z: 1.9, acts: [[.5, '翻一翻']], soup: '#e8b23c', art: each([[36, 36, -35], [62, 40, -35], [40, 58, -35], [66, 62, -35]], (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-19" y="-7.500" width="38" height="15" rx="7" fill="#d98a2c"/><rect x="-16" y="-6" width="32" height="5" rx="2.500" fill="#f3bd62"/><path d="M4-7l7 14" stroke="#a5611a" stroke-width="2"/></g>`) },
    pork: { n: '红烧肉', t: 14, z: 4.500, acts: [[.62, '收汁']], art: each([[34, 38, 8], [58, 34, -10], [46, 56, 4], [70, 56, 12], [30, 62, -8], [56, 74, 6]], (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><rect x="-11" y="-10" width="22" height="20" rx="4" fill="#8f2f1c"/><path d="M-11-3h22v5h-22z" fill="#f0c9a4"/><path d="M-9-8h12" stroke="#d9694a" stroke-width="3" stroke-linecap="round"/></g>`) + '<path d="M44 24l6-4M74 40l6-3" stroke="#57b04a" stroke-width="3.500" stroke-linecap="round"/>' },
    prawn: { n: '油焖虾', t: 6.500, z: 2.200, acts: [[.35, '颠勺'], [.72, '颠勺']], art: each([[36, 40, 0], [64, 38, 80], [40, 66, -70], [66, 64, 170]], (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M-14 6Q-15-14 4-14 17-12 15 3" fill="none" stroke="#ee6a3a" stroke-width="11" stroke-linecap="round"/><path d="M-12-6l7 4M-4-14l3 8M7-13l-1 8" stroke="#ffd0b0" stroke-width="2.200"/><path d="M15 3l7 7M15 3l-1 10" stroke="#c9401f" stroke-width="3.500" stroke-linecap="round"/></g>`) },
    cake: { n: '炒年糕', t: 8, z: 2.300, acts: [[.25, '搅一搅'], [.5, '搅一搅'], [.75, '搅一搅']], art: each([[32, 40, 20], [54, 34, -15], [70, 48, 30], [42, 58, -25], [62, 66, 5], [34, 70, 40]], (x, y, a) => `<g transform="translate(${x} ${y}) rotate(${a})"><ellipse rx="14" ry="8" fill="#fff4dc"/><ellipse rx="14" ry="8" fill="none" stroke="#e0c08a" stroke-width="2"/></g>`) + '<g stroke="#3f9e46" stroke-width="4" stroke-linecap="round"><path d="M46 46l10 3M28 54l7 4M66 36l8 2M52 76l9-2"/></g><path d="M44 28l8 3M70 60l7 3" stroke="#c0532a" stroke-width="4" stroke-linecap="round"/>' },
    soup: { n: '老母鸡汤', t: 16, z: 5.500, acts: [[.35, '撇浮沫'], [.75, '放枸杞']], soup: '#e9b54a', art: '<path d="M26 54q2-20 24-20 26 0 27 20-3 18-26 18-24 0-25-18z" fill="#f0cd95"/><path d="M70 42q12-8 15 1-1 9-12 9zM30 46Q18 40 17 50q3 9 14 6z" fill="#e6b878"/><path d="M38 44q10-6 22 0" stroke="#fff2d6" stroke-width="4" fill="none" stroke-linecap="round"/><g fill="#d2362a"><circle cx="34" cy="76" r="3"/><circle cx="58" cy="78" r="3"/><circle cx="74" cy="68" r="3"/><circle cx="24" cy="66" r="3"/></g><path d="M44 80l8 2M66 28l7 3" stroke="#57b04a" stroke-width="3.500" stroke-linecap="round"/>' },
    ball: { n: '煮汤圆', t: 8.500, z: 2.800, acts: [[.4, '推一推'], [.75, '推一推']], soup: '#cfe0ea', art: each([[36, 38, '#fff'], [58, 34, '#ffd6de'], [72, 52, '#fff'], [30, 58, '#ffe9b0'], [50, 54, '#fff'], [44, 74, '#ffd6de'], [66, 72, '#fff']], (x, y, c) => `<circle cx="${x}" cy="${y}" r="10.500" fill="${c}"/><circle cx="${x - 3}" cy="${y - 4}" r="3" fill="#fff"/><path d="M${x - 7} ${y + 6}q7 5 14 0" stroke="#b9a8a4" stroke-width="1.600" fill="none"/>`) },
    wall: { n: '佛跳墙', t: 22, z: 6, acts: [[.3, '加黄酒'], [.55, '撇浮沫'], [.8, '压小火']], soup: '#c98230', art: '<ellipse cx="38" cy="42" rx="14" ry="8" fill="#5b3a2a"/><path d="M26 42q12-8 24 0" stroke="#8d6248" stroke-width="3" fill="none"/><circle cx="64" cy="42" r="10" fill="#fff0d2"/><circle cx="64" cy="42" r="4.500" fill="#f2a33a"/><path d="M34 66q8-12 22-6 8 6 0 13-14 6-22-7z" fill="#f4d9a8"/><path d="M40 66q8-3 14 0" stroke="#c89a58" stroke-width="2.500" fill="none"/><path d="M66 60q12 2 11 12-8 3-13-4z" fill="#d2542c"/><g fill="#7a3a1a"><circle cx="24" cy="58" r="5"/><circle cx="52" cy="78" r="5"/></g>' },
  };
  const plate = id => { const d = DISHES[id]; return `<svg viewBox="0 0 100 100" aria-hidden="true"><ellipse cx="50" cy="54" rx="47" ry="42" fill="#c9d3dc"/><ellipse cx="50" cy="51" rx="47" ry="42" fill="#fff"/><ellipse cx="50" cy="51" rx="38" ry="33" fill="${d.soup || '#eef3f6'}"/><ellipse cx="50" cy="51" rx="42" ry="37" fill="none" stroke="#3d7ac0" stroke-width="1.800"/><g transform="translate(9 9) scale(.82)">${d.art}</g></svg>`; };

  // ---------- 亲戚 ----------
  // say 问的话；[回答, 结果, 反应]。ok 走开，more 接着问（下一句是 next），bad 走开但是扣面子
  const S = (skin, hair, hc, top, o) => ({ skin, hair, hc, top, ...o });
  const KIN = {
    aunt: { n: '二姨', f: S('#f7cda9', 'perm', '#6a3428', '#c8417a', { ear: '#ffd24a' }), q: [
      { say: '有对象了没有啊？', a: [['二姨，你这头发在哪儿烫的？真显年轻！', 'ok', '哎哟，就街口那家，我给你说……'], ['还没呢。', 'more'], ['您怎么老问这个。', 'bad', '我这不是关心你嘛！']], next: { say: '没有？我同事的外甥属虎，人老实，见一面？', a: [['行，您先把他饭量问清楚。', 'ok', '这孩子，还挺会过日子。'], ['我属羊的，怕虎。', 'ok', '哟，那是得再算算。'], ['不见不见！', 'bad', '不识好人心！']] } },
      { say: '你看你，都多大了，还不会照顾自己。', a: [['所以我今天学着照顾大家呀。', 'ok', '行，算你会说话。'], ['我今年才……', 'more'], ['您让一让，挡着火了。', 'bad', '好好好，我碍事了。']], next: { say: '才？你妈在你这个岁数，你都会打酱油了！', a: [['酱油！对，二姨帮我拿一下酱油。', 'ok', '在哪儿呢？我去找找。'], ['时代不一样了。', 'bad', '时代时代，就你有时代。']] } }] },
    uncle: { n: '大舅', f: S('#e2ad82', 'comb', '#2c2625', '#2f6a55', { glass: 'sun', beard: 'tache' }), q: [
      { say: '现在一个月挣多少啊？', a: [['够给大舅买酒的，等会儿陪您喝一杯！', 'ok', '哈哈，这话我爱听！'], ['还行吧。', 'more'], ['比您打牌输的多一点。', 'bad', '……谁告诉你的？']], next: { say: '还行是多少？我给你算算够不够首付。', a: [['大舅您算得准，先帮我数数今晚几个人。', 'ok', '一、二、三……你小舅算不算？'], ['不够。', 'bad', '年轻人，要努力啊。']] } },
      { say: '车位难找啊，我那车停在人家门口了。', a: [['我记下了，有人喊就告诉您。', 'ok', '靠谱！'], ['您停的是消防通道吧？', 'more'], ['那您别停啊。', 'bad', '嘿，你这孩子。']], next: { say: '啊？那条黄线是消防通道？', a: [['您快去挪一下，菜给您留着。', 'ok', '我去去就回！'], ['您自己看着办吧。', 'bad', '大过年的，不操心大舅。']] } }] },
    third: { n: '三婶', f: S('#f4c7a2', 'bob', '#3a2a30', '#8a5fb0', { mole: 1, ear: '#66d0c0' }), q: [
      { say: '听说小王买房了，三室两厅。你呢？', a: [['那得让他请客！三婶您带头去说。', 'ok', '对！我这就去给他打电话。'], ['我还在看。', 'more'], ['您买了吗？', 'bad', '哎，我就随口一问。']], next: { say: '看哪儿呢？我跟你说，买房得看朝向……', a: [['三婶懂得真多，等会儿您给大家讲讲。', 'ok', '那我去客厅先占个座。'], ['知道了知道了。', 'bad', '嫌我啰嗦了是吧。']] } },
      { say: '你这菜，放盐了没有？', a: [['就等三婶来尝咸淡呢。', 'ok', '嗯——刚刚好！'], ['放了。', 'more'], ['没放，您来炒？', 'bad', '哟，还不让说了。']], next: { say: '放了多少？我们家口味淡啊。', a: [['少少的，专门照您家口味。', 'ok', '还是你贴心。'], ['一勺半。', 'bad', '哎呀，那可咸了！']] } }] },
    gran: { n: '奶奶', f: S('#f0c39c', 'bun', '#e8e6e4', '#a8453a', { glass: 'read', ear: '#7ad0a0' }), q: [
      { say: '瘦了，瘦了。先吃个鸡腿再炒！', a: [['好，奶奶您喂我一口，我手上有油。', 'ok', '来，张嘴——乖。'], ['我不饿。', 'more'], ['我在减肥。', 'bad', '减什么肥！都没有肉了！']], next: { say: '不饿也得吃，锅里还有一个呢。', a: [['那我揣兜里，等会儿吃。', 'ok', '好，好，奶奶给你包上。'], ['真的不饿！', 'bad', '唉，嫌奶奶做得不好吃。']] } },
      { say: '电视怎么没声音了？', a: [['奶奶，按红色下面那个大的。', 'ok', '哦哦，出来了，唱戏呢！'], ['您是不是按了静音？', 'more'], ['您找大舅去。', 'bad', '他比我还不会呢。']], next: { say: '静音是哪一个呀？', a: [['画着小喇叭的那个，再按一下。', 'ok', '哎，还真是！'], ['就那个。', 'bad', '哪个呀……']] } }] },
    gu: { n: '姑父', f: S('#e6b88e', 'bald', '#777', '#3c5a86', { glass: 'round', beard: 'goatee', bc: '#6a625e' }), q: [
      { say: '来来，我给你讲讲现在的国际形势。', a: [['姑父，电视里正说这个，您去听听他说得对不对。', 'ok', '嗯？我去给他纠正纠正。'], ['您说。', 'more'], ['我不感兴趣。', 'bad', '年轻人不能不关心大事！']], next: { say: '首先啊，这个事要从五十年前说起——', a: [['您等我拿个本子，回头专门找您学。', 'ok', '好！我去列个提纲。'], ['能快进吗？', 'bad', '学问怎么能快进！']] } },
      { say: '这个火候不对，得猛火快炒。', a: [['姑父一看就是行家，等会儿您点评。', 'ok', '行，我去前面坐着，准备打分。'], ['我看着呢。', 'more'], ['您炒过菜吗？', 'bad', '我……我理论上很懂的。']], next: { say: '你看这个烟，颜色就不对嘛。', a: [['那是汤的热气，姑父眼睛真尖。', 'ok', '哦，热气啊。没事没事。'], ['您说了算。', 'bad', '态度，要端正态度。']] } }] },
    mom: { n: '妈妈', f: S('#f8d0ae', 'bun', '#3a2622', '#d9663a', {}), q: [
      { say: '这锅怎么能这么放？油怎么这么倒？', a: [['妈，都是您教的，我才学到一半。', 'ok', '算了算了，还挺像样。'], ['我知道。', 'more'], ['要不您来？', 'bad', '我来就我来！……算了，你炒你的。']], next: { say: '你知道什么，你小时候把锅底都烧穿了。', a: [['所以现在一步都不敢离开灶台。', 'ok', '这还差不多。'], ['那是爸烧的。', 'ok', '……对，是他。老头子你过来！']] } },
      { say: '客人的拖鞋你放哪儿了？', a: [['鞋柜最下面，新的在袋子里。', 'ok', '还是你细心。'], ['不知道啊。', 'more'], ['我在炒菜呢！', 'bad', '我就问一句，喊什么。']], next: { say: '你再想想，去年过完年是你收的。', a: [['想起来了，在阳台那个红箱子里。', 'ok', '找着了，一股樟脑丸味。'], ['真不知道。', 'bad', '唉，指望不上你。']] } }] },
    dad: { n: '爸爸', f: S('#dba77c', 'short', '#4a4340', '#5c6a74', { beard: 'stubble' }), q: [
      { say: '要不要我来露一手？', a: [['爸，您负责尝咸淡，这活儿最重要。', 'ok', '嗯，还是你懂我。'], ['您歇着吧。', 'more'], ['上回厨房都让您点着了。', 'bad', '那次是意外！']], next: { say: '我那个拍黄瓜，可是一绝啊。', a: [['好，黄瓜在桌上，您去外面拍。', 'ok', '看我的！'], ['黄瓜没买。', 'ok', '我去楼下买，等着！']] } }] },
    bro: { n: '表弟', f: S('#f8cfa6', 'spiky', '#2a2224', '#3f9ad0', { kid: 1 }), q: [
      { say: '帮我过一关呗，就一关！', a: [['去找姑父，姑父手速快。', 'ok', '姑父——！'], ['等一下。', 'more'], ['作业写完了吗？', 'bad', '哇——妈——！']], next: { say: '一下是多久？现在算一下了吗？', a: [['你先数到一百，数完来找我。', 'ok', '一、二、三、四……'], ['还没有。', 'more2', '那现在呢？']] } },
      { say: '无线网密码是多少？', a: [['贴在冰箱上了，自己去看。', 'ok', '连上了！'], ['八个八。', 'more'], ['没有网。', 'bad', '啊？那我回家了！']], next: { say: '是大写的八，还是小写的八？', a: [['小写的，去试试。', 'ok', '连上了！真的是小写的！'], ['……', 'bad', '你怎么不说话？']] } }] },
    cousin: { n: '堂哥', f: S('#ecbd94', 'comb', '#1f1c20', '#26324f', { glass: 'round' }), q: [
      { say: '我最近有个项目，就差一个合伙人。', a: [['先吃饭，谈钱伤胃。', 'ok', '对，对，先吃饭。'], ['什么项目？', 'more'], ['没钱。', 'bad', '我还没说要钱呢！']], next: { say: '共享年夜饭！一锅菜，十家人轮流吃。', a: [['好主意，你先去客厅找第一批客户。', 'ok', '有道理，我去做个调查。'], ['听着不太靠谱。', 'bad', '你这个人，没有眼光。']] } }] },
    small: { n: '小姨', f: S('#ffdcc2', 'long', '#5a3020', '#f08aa4', { ear: '#ffe07a' }), q: [
      { say: '快帮我看看，这两张发哪张？', a: [['第一张，光线好，显得脸小。', 'ok', '我也觉得！发了发了。'], ['都差不多。', 'more'], ['我手上都是油。', 'bad', '哼，看一眼都不肯。']], next: { say: '差不多？你再仔细看看，这张眯眼睛了！', a: [['眯着眼睛才像笑，就这张。', 'ok', '有眼光！'], ['那发第三张。', 'bad', '哪有第三张！']] } },
      { say: '我来拍个视频，你炒菜的时候笑一笑。', a: [['好，你站远点，油会溅到新衣服。', 'ok', '哎呀，那我去拍外面那桌。'], ['我笑不出来。', 'more'], ['别拍别拍！', 'bad', '小气！']], next: { say: '那你颠个勺，要有火的那种。', a: [['外面放烟花了，那个更有火！', 'ok', '真的？我去拍！'], ['会着火的。', 'bad', '没意思。']] } }] },
  };

  // ---------- 关卡 ----------
  // n 几道菜，gap 几秒来一单，pots 几口锅，wait 能等几秒，kin 谁会来（隔 kinGap 秒），kid 小孩偷吃，out 火会灭
  const LEVELS = [
    { n: '试试手', day: '腊月二十三，小年', dishes: ['veg', 'dump'], count: 6, gap: 7, pots: 2, wait: 32, kin: [], tip: '点一张菜单，菜就下锅。圆圈走到绿色的时候点锅，就能出锅。煮饺子要点三次凉水，锅上喊你就点它。' },
    { n: '二姨来了', day: '腊月二十八', dishes: ['veg', 'dump', 'fish'], count: 8, gap: 6.500, pots: 2, wait: 34, kin: ['aunt', 'mom'], kinGap: 16, tip: '亲戚会挡在锅前面。嘴甜一点，把人哄走。话没说对，要么接着问，要么伤了和气。' },
    { n: '孩子都放假了', day: '腊月二十九', dishes: ['veg', 'fish', 'roll'], count: 10, gap: 5.500, pots: 3, wait: 32, kin: ['bro', 'gran'], kinGap: 18, kid: 14, tip: '春卷翻一翻就好，过了火一下就黑。有小手伸进锅里，赶紧点一下轰走。' },
    { n: '年夜饭开席', day: '除夕，下午六点', dishes: ['pork', 'veg', 'dump', 'roll'], count: 12, gap: 5.200, pots: 3, wait: 34, kin: ['uncle', 'third', 'aunt'], kinGap: 15, kid: 22, tip: '红烧肉要炖很久，早点下锅，别的菜插空做。' },
    { n: '春晚开始了', day: '除夕，晚上八点', dishes: ['fish', 'prawn', 'pork', 'veg'], count: 13, gap: 5, pots: 3, wait: 32, kin: ['small', 'gu', 'gran'], kinGap: 14, kid: 24, out: 16, tip: '风大，灶火会灭。火灭了菜就不熟了，点一下锅重新打火。' },
    { n: '零点的饺子', day: '除夕，快到零点', dishes: ['dump', 'dump', 'veg', 'prawn'], count: 14, gap: 4, pots: 4, wait: 34, kin: ['dad', 'mom'], kinGap: 17, kid: 20, tip: '全家都等着这口饺子。四口锅一起开，凉水别点漏了。' },
    { n: '来拜年啦', day: '正月初一', dishes: ['cake', 'roll', 'prawn', 'fish'], count: 15, gap: 4.600, pots: 4, wait: 30, kin: ['cousin', 'third', 'bro'], kinGap: 13, kid: 20, out: 24, tip: '年糕黏锅，得一直搅。' },
    { n: '回姥姥家', day: '正月初二', dishes: ['soup', 'pork', 'veg', 'cake'], count: 15, gap: 4.800, pots: 4, wait: 36, kin: ['mom', 'aunt', 'uncle', 'small'], kinGap: 12, kid: 18, out: 22, tip: '鸡汤最慢，先占一口锅让它炖着。' },
    { n: '迎财神', day: '正月初五', dishes: ['dump', 'fish', 'prawn', 'soup', 'roll'], count: 17, gap: 4.300, pots: 4, wait: 32, kin: ['cousin', 'gu', 'uncle', 'dad'], kinGap: 11, kid: 16, out: 18, tip: '破五的饺子不能停，亲戚也不会停。' },
    { n: '团团圆圆', day: '正月十五，元宵', dishes: ['ball', 'wall', 'cake', 'prawn', 'pork'], count: 18, gap: 4.200, pots: 4, wait: 36, kin: ['aunt', 'uncle', 'third', 'gu', 'small', 'bro', 'mom', 'gran'], kinGap: 10, kid: 15, out: 17, tip: '最后一桌。佛跳墙要盯三回，汤圆别粘了底。所有亲戚都到齐了。' },
  ];
  const ENDLESS = { n: '流水席', day: '吃到天亮', dishes: Object.keys(DISHES), count: Infinity, gap: 6.500, pots: 4, wait: 32, kin: Object.keys(KIN), kinGap: 16, kid: 20, out: 26, endless: true };
  window.DinnerData = { DISHES, KIN, LEVELS, ENDLESS, plate };
})();
