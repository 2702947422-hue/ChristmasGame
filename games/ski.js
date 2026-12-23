{
  const { $, clamp, store, HOME } = Kit;
  const cv = $('c'), ctx = cv.getContext('2d'), panel = $('panel');
  const lerp = (a, b, k) => a + (b - a) * k;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- 数值（长度单位约等于米） ----------
  const TRACK = 5;                 // 雪道半宽
  const PZ = 9, FAR = 118;         // 镜头到雪橇的距离、最远能看到的距离
  const GRAV = 17, HOP = 5.3, FLY = 12.5, FLIP_T = .46; // 重力、小跳、跳台起跳速度、翻一圈的时间
  const GAP_MAX = 40, WAKE = 250;  // 雪怪最远距离、醒来的位置
  const DASH_T = 4, TOWN = 3000, ZONE = 600;
  const cruise = d => 17 + 12 * (1 - Math.exp(-d / 1900));
  const hard = d => Math.min(1, d / TOWN);

  // ---------- 五段雪景，每 600 米换一段 ----------
  const ZONES = [
    { n: '☀️ 清晨雪山', sky: ['#6fb1ea', '#ffe6cf'], hill: '#a9c6e6', near: '#7fa5cf', track: '#ffffff', snow: '#dfebf8', band: '#eef5fd', tint: '#ffffff', a: 0, star: 0 },
    { n: '🌲 松林下坡', sky: ['#4a96dd', '#cde9fb'], hill: '#8db6dc', near: '#5c8fbd', track: '#fafdff', snow: '#d0e2f4', band: '#e6f0fb', tint: '#4a96dd', a: .06, star: 0 },
    { n: '🌇 日落山谷', sky: ['#5a4796', '#ff9d6c'], hill: '#8f5f98', near: '#6b477f', track: '#ffeee6', snow: '#efc9c6', band: '#fbdcd3', tint: '#7a3a6a', a: .2, star: .15 },
    { n: '🌙 星夜雪坡', sky: ['#081230', '#2c4c8a'], hill: '#24406f', near: '#1a3059', track: '#a9c0e6', snow: '#7793c4', band: '#97b0db', tint: '#101f4a', a: .42, star: 1 },
    { n: '🌌 极光雪原', sky: ['#04131f', '#14584f'], hill: '#17484d', near: '#103438', track: '#a6d3d2', snow: '#6fa5a8', band: '#92c4c4', tint: '#06303a', a: .42, star: 1, aurora: 1 },
  ];
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, k) => { const p = rgb(a), q = rgb(b); return '#' + p.map((v, i) => Math.round(lerp(v, q[i], k)).toString(16).padStart(2, '0')).join(''); };
  let theme = ZONES[0], themeKey = '';
  function setTheme(d) {
    const i = Math.floor(d / ZONE), k = i ? Math.round(clamp((d - i * ZONE) / 70, 0, 1) * 10) / 10 : 1, key = i + ':' + k;
    if (key === themeKey) return; themeKey = key;
    const A = ZONES[Math.max(0, i - 1) % 5], B = ZONES[i % 5], m = f => mix(A[f], B[f], k);
    theme = { sky: [mix(A.sky[0], B.sky[0], k), mix(A.sky[1], B.sky[1], k)], hill: m('hill'), near: m('near'), track: m('track'), snow: m('snow'), band: m('band'), tint: m('tint'), a: lerp(A.a, B.a, k), star: lerp(A.star, B.star, k), aurora: lerp(A.aurora || 0, B.aurora || 0, k) };
    theme.haze = mix(theme.sky[1], theme.snow, .35);
    // 地面按坡度分九档明暗：下坡亮，上坡暗，一眼能看出起伏
    const tn = c => mix(c, theme.tint, theme.a), tab = c => Array.from({ length: 9 }, (_, i) => mix(c, theme.near, .02 + i * .045));
    theme.pal = { side: tab(theme.snow), track: tab(theme.track), band: tab(theme.band), ice: [tn('#b9e4f6'), tn('#a3d7ef')], iceSide: tn('#d3ecf8'), plank: [tn('#b07c49'), tn('#9c6b3c')], river: tn('#3f86b8'), floe: tn('#d9effa'),
      rock: [tn('#8d8494'), tn('#7a7183'), tn('#9a909c'), tn('#655d70')], cave: [tn('#4f93bd'), tn('#6db0d4'), tn('#5da1c8')], caveFloor: tn('#6aa9cb'), icicle: tn('#d5f1ff'), deep: tn('#123a5c'), crack: tn('#5fb4de') };
    tintSprites();
  }

  // ---------- 画布和投影 ----------
  let W, H, DPR, U = 50, F, HZ, camH, camX = 0, camY = 0, bend = 0, pitch = 0, gd = 0, HZp = 0; // pitch 镜头俯仰，gd 雪橇脚下的高度，HZp 随俯仰移动的地平线
  let quality = 1, slow = 0; // 画面跟不上时自动降低清晰度
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2) * quality;
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    U = Math.min(W, H * .78) / 7; F = U * PZ; HZ = H * .3; camH = H * .47 / U; // U：雪橇所在位置，1 米等于多少像素
  }
  const scaleAt = zc => F / zc;
  const px = (x, zc) => W / 2 + (x - camX + bend * Math.max(0, zc - PZ) ** 2 * .0014) * F / zc;
  const py = (y, zc) => HZp + (camH + camY - pitch * PZ + gd - ht(G.d + zc - PZ) - y) * F / zc; // y 是离地面的高度

  // ---------- 贴图：先画好，换景时整体染色 ----------
  const EMOJI = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",serif';
  function sprite(w, h, k, draw) { const c = document.createElement('canvas'); c.width = w * k; c.height = h * k; const g = c.getContext('2d'); g.scale(k, k); draw(g); return { c, w, h }; }
  function emoji(e, size = 1) {
    return sprite(size * 1.25, size * 1.25, 110, g => {
      g.scale(1 / 110, 1 / 110); g.font = `${size * 100}px ${EMOJI}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      const m = g.measureText(e), s = size * 1.25 * 110 / 2;
      g.fillText(e, s + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, s + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    });
  }
  function pine(g, dark, light, seed) { // 2.4 × 3.4
    g.fillStyle = '#5a3b26'; g.fillRect(1.05, 2.9, .3, .5);
    for (let i = 3; i >= 0; i--) {
      const y = .1 + i * .62, w = .42 + i * .24, b = y + 1.08;
      const l = g.createLinearGradient(1.2 - w, 0, 1.2 + w, 0); l.addColorStop(0, light); l.addColorStop(1, dark);
      g.fillStyle = l; g.beginPath(); g.moveTo(1.2, y); g.quadraticCurveTo(1.2 + w * .45, y + .7, 1.2 + w, b); g.quadraticCurveTo(1.2, b + .24, 1.2 - w, b); g.quadraticCurveTo(1.2 - w * .45, y + .7, 1.2, y); g.fill();
      g.fillStyle = '#f7fbff'; g.beginPath(); g.moveTo(1.2, y - .03); g.quadraticCurveTo(1.2 + w * .4, y + .6, 1.2 + w * .74, y + .8);
      g.quadraticCurveTo(1.2 + w * .35, y + .62 + seed * .1, 1.2 + w * .1, y + .82); g.quadraticCurveTo(1.2 - w * .3, y + .5, 1.2 - w * .62, y + .78); g.quadraticCurveTo(1.2 - w * .36, y + .55, 1.2, y - .03); g.fill();
    }
  }
  // 驯鹿，朝左，2.8 × 2.6；f 是奔跑的进度 0 到 1，不传就是站着
  function reindeer(g, f) {
    const run = f != null, a = (f || 0) * 6.283;
    const shape = (c, d) => { g.fillStyle = c; g.fill(new Path2D(d)); };
    const leg = (x, y, p, hind, far) => { // 大腿、小腿、蹄子，膝盖会弯
      const s = Math.sin(a + p), k = Math.max(0, Math.cos(a + p)), u = run ? s * (hind ? .72 : .8) : hind ? .2 : .03, l = run ? u - (hind ? .42 : .06) - k * (hind ? .75 : 1.25) : hind ? -.14 : 0, L = hind ? .47 : .45;
      const kx = x - Math.sin(u) * L, ky = y + Math.cos(u) * L, fx = kx - Math.sin(l) * .46, fy = ky + Math.cos(l) * .46;
      const limb = (x1, y1, x2, y2, w1, w2, c) => { const n = Math.hypot(x2 - x1, y2 - y1), nx = (y2 - y1) / n, ny = -(x2 - x1) / n; g.fillStyle = c; g.beginPath(); g.arc(x1, y1, w1, Math.atan2(-ny, -nx), Math.atan2(ny, nx)); g.lineTo(x2 + nx * w2, y2 + ny * w2); g.arc(x2, y2, w2, Math.atan2(ny, nx), Math.atan2(-ny, -nx)); g.fill(); };
      if (hind && !far) { const h = g.createRadialGradient(x + .02, y - .12, .1, x + .02, y - .08, .36); h.addColorStop(0, '#8a5c38'); h.addColorStop(.7, '#7f5434'); h.addColorStop(1, 'rgba(127,84,52,0)'); g.fillStyle = h; g.beginPath(); g.ellipse(x + .02, y - .08, .3, .36, 0, 0, 6.283); g.fill(); } // 圆润的后臀
      limb(x, y, kx, ky, hind ? .19 : .13, .062, far ? '#54351f' : hind ? '#7f5434' : '#7b5031'); limb(kx, ky, fx, fy, .058, .04, far ? '#6b4a30' : '#a98058');
      g.save(); g.translate(fx, fy); g.rotate(-l); g.fillStyle = '#2b1d15'; g.beginPath(); g.moveTo(-.055, -.03); g.lineTo(.05, -.03); g.lineTo(.06, .07); g.lineTo(-.1, .07); g.fill(); g.restore();
    };
    const antler = (dx, c) => {
      g.strokeStyle = c; g.lineCap = g.lineJoin = 'round'; const s = (w, d) => { g.lineWidth = w; g.save(); g.translate(dx, 0); g.stroke(new Path2D(d)); g.restore(); };
      s(.075, 'M.84 .66C.98 .56 1.2 .5 1.24 .3'); s(.055, 'M1.24 .3C1.26 .2 1.2 .1 1.12 .06M1.21 .42C1.3 .4 1.4 .34 1.42 .24M1.08 .54C1.02 .44 1.02 .34 1.06 .26M.86 .65C.78 .56 .68 .52 .6 .4M.7 .52C.66 .5 .58 .5 .54 .52');
    };
    antler(-.1, '#7d6244'); leg(1.12, 1.68, .7, false, true); leg(1.98, 1.58, 3.9, true, true);
    // 尾巴、身体
    shape('#f4ece0', 'M2.2 1.2C2.32 1.12 2.42 1.2 2.38 1.36C2.34 1.46 2.24 1.44 2.18 1.36Z');
    const b = g.createLinearGradient(0, 1.1, 0, 1.92); b.addColorStop(0, '#6a4227'); b.addColorStop(.5, '#8d5f3a'); b.addColorStop(.8, '#b38d63'); b.addColorStop(1, '#e0cfb4');
    shape(b, 'M1.16 1.16C1.4 1.22 1.7 1.12 1.96 1.16C2.2 1.2 2.3 1.38 2.24 1.6C2.18 1.8 2.02 1.82 1.88 1.76C1.64 1.86 1.42 1.92 1.2 1.88C.98 1.84 .86 1.68 .86 1.5C.88 1.3 1 1.16 1.16 1.16Z');
    leg(1.96, 1.56, 3.3, true, false); leg(1.08, 1.68, 0, false, false);
    // 脖子和胸前的长毛
    const n = g.createLinearGradient(.62, 0, 1.3, 0); n.addColorStop(0, '#efe3cf'); n.addColorStop(.5, '#d9c4a2'); n.addColorStop(1, '#7a5032');
    shape(n, 'M.92 .76C1.02 .92 1.16 1.06 1.36 1.18C1.3 1.42 1.2 1.6 1.1 1.72L1.04 1.64L.99 1.8L.93 1.66L.84 1.74L.82 1.56L.72 1.58L.74 1.4L.65 1.38L.69 1.22L.62 1.16C.64 1.08 .62 1 .6 .94Z');
    // 耳朵、头、口鼻
    shape('#5f3b23', 'M.88 .72C1 .6 1.16 .6 1.24 .7C1.14 .8 1 .84 .9 .8Z'); shape('#c9a487', 'M.94 .73C1.02 .67 1.12 .66 1.17 .71C1.1 .76 1.02 .78 .95 .77Z');
    const h = g.createLinearGradient(.25, 0, .95, 0); h.addColorStop(0, '#b9956c'); h.addColorStop(.35, '#80553a'); h.addColorStop(1, '#6a4227');
    shape(h, 'M.96 .76C.9 .63 .74 .6 .64 .68C.54 .78 .42 .88 .3 .95C.2 1.01 .2 1.12 .31 1.15C.44 1.18 .58 1.12 .7 1.07C.86 1.02 1 .92 .96 .76Z');
    shape('#e6d5bb', 'M.3 1.06C.4 1.06 .5 1.02 .6 .98C.66 1 .7 1.04 .7 1.07C.58 1.12 .44 1.18 .31 1.15C.24 1.13 .22 1.08 .3 1.06Z');
    g.fillStyle = '#231712'; g.beginPath(); g.ellipse(.265, 1.01, .062, .05, -.5, 0, 6.283); g.fill(); g.beginPath(); g.ellipse(.66, .82, .04, .046, 0, 0, 6.283); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(.65, .805, .014, 0, 6.283); g.fill(); g.strokeStyle = 'rgba(40,22,12,.6)'; g.lineWidth = .018; g.stroke(new Path2D('M.34 1.1C.42 1.1 .48 1.07 .53 1.04'));
    // 红颈圈和铃铛
    g.lineCap = 'round'; g.strokeStyle = '#a81626'; g.lineWidth = .1; g.stroke(new Path2D('M.68 1.24C.84 1.3 1.02 1.22 1.18 1.06')); g.strokeStyle = '#e23b4a'; g.lineWidth = .06; g.stroke(new Path2D('M.68 1.23C.84 1.29 1.02 1.21 1.18 1.05'));
    g.fillStyle = '#b98412'; g.beginPath(); g.arc(.84, 1.35, .065, 0, 6.283); g.fill(); g.fillStyle = '#ffe27a'; g.beginPath(); g.arc(.83, 1.34, .048, 0, 6.283); g.fill();
    antler(0, '#b59468');
  }
  // 各种针叶树共用一个画法：层数、宽窄、颜色、积雪多少都能调；snow 0 到 1
  function conifer(g, w, h, n, dark, light, snow, seed, white = '#f9fcff') {
    const cx = w / 2, gap = (h - .75) / n; g.fillStyle = '#5a3b26'; g.fillRect(cx - w * .055, h - .6, w * .11, .6);
    for (let i = n - 1; i >= 0; i--) {
      const y = .06 + i * gap, b = Math.min(h - .32, y + gap * 1.75), r = w * (.13 + .35 * Math.pow((i + 1) / n, .85)), m = 6, dy = gap * .3;
      const l = g.createLinearGradient(cx - r, 0, cx + r, 0); l.addColorStop(0, light); l.addColorStop(1, dark); g.fillStyle = l;
      g.beginPath(); g.moveTo(cx, y); g.quadraticCurveTo(cx + r * .4, lerp(y, b, .62), cx + r, b);
      for (let j = 1; j <= m; j++) { const x = cx + r - 2 * r * j / m, k = hash(seed + i * 9 + j); g.quadraticCurveTo(x + r / m, b + dy * (.9 + .5 * k), x, b - dy * (j === m ? 0 : .35 * k)); }
      g.quadraticCurveTo(cx - r * .4, lerp(y, b, .62), cx, y); g.fill();
      if (snow <= 0) continue; // 积雪从尖上往两边铺，下沿有起伏
      const q = .35 + snow * .6, sx = r * q, sy = lerp(y, b, .28 + q * .6); g.fillStyle = 'rgba(150,185,220,.55)';
      for (const [off, c] of [[.045, 'rgba(140,175,212,.6)'], [0, white]]) {
        g.fillStyle = c; g.beginPath(); g.moveTo(cx, y - .04 + off); g.quadraticCurveTo(cx + sx * .42, lerp(y, sy, .62) + off, cx + sx, sy + off);
        for (let j = 1; j <= 5; j++) { const x = cx + sx - 2 * sx * j / 5, k = hash(seed * 3 + i * 7 + j), yy = j === 5 ? sy : lerp(y, sy, .62 + .3 * k * snow); g.quadraticCurveTo(x + sx / 5, yy + gap * .22 * (1 - Math.abs(j - 3) * .2) + off, x, yy + off); }
        g.quadraticCurveTo(cx - sx * .42, lerp(y, sy, .62) + off, cx, y - .04 + off); g.fill();
      }
    }
  }
  const blob = (g, c, list) => { g.fillStyle = c; for (const [x, y, r, q = 1] of list) { g.beginPath(); g.ellipse(x, y, r, r * q, 0, 0, 6.283); g.fill(); } };
  function birch(g) { // 白桦，2.4 × 4
    g.lineCap = 'round'; const tw = (w, c, d) => { g.strokeStyle = c; g.lineWidth = w; g.stroke(new Path2D(d)); };
    tw(.07, '#6b5a50', 'M1.2 2.3Q.8 1.9 .45 1.3M1.22 1.9Q1.6 1.5 1.95 .95M1.2 1.5Q.95 1.1 .8 .5M1.24 1.2Q1.45 .8 1.5 .3M1.2 2.6Q1.7 2.2 2.1 1.75'); tw(.035, '#6b5a50', 'M.62 1.55Q.4 1.6 .22 1.95M.8 1.85Q.6 1.95 .5 2.3M1.75 1.25Q2 1.35 2.15 1.6M1.6 1.5Q1.75 1.7 1.75 2M.9 .85Q.7 .85 .55 1.05M1.4 .75Q1.65 .75 1.8 .9M1.85 2.05Q2.05 2.2 2.1 2.5');
    const l = g.createLinearGradient(1.05, 0, 1.36, 0); l.addColorStop(0, '#ffffff'); l.addColorStop(.6, '#ece8e2'); l.addColorStop(1, '#b9b3ad'); g.fillStyle = l; g.fill(new Path2D('M1.14 .3C1.16 1.5 1.1 2.8 1.02 4H1.4C1.32 2.8 1.28 1.4 1.24 .3Z'));
    g.fillStyle = '#4a4040'; for (const [x, y, w] of [[1.08, 3.55, .16], [1.24, 3.2, .1], [1.08, 2.85, .13], [1.2, 2.45, .11], [1.1, 2.05, .1], [1.17, 1.65, .09], [1.13, 1.25, .07], [1.24, 3.75, .1]]) { g.beginPath(); g.ellipse(x + w / 2, y, w / 2, .03, 0, 0, 6.283); g.fill(); }
    for (let i = 0; i < 60; i++) { const a = hash(i) * 6.283, r = Math.sqrt(hash(i + 70)), x = 1.2 + Math.cos(a) * r * 1.05, y = 1.35 + Math.sin(a) * r * 1.15; g.fillStyle = ['#f0c04a', '#d99a2b', '#f6d77c', '#c77f22'][i & 3]; g.beginPath(); g.ellipse(x, y, .075, .045, a, 0, 6.283); g.fill(); }
    blob(g, '#fbfdff', [[.45, 1.28, .16, .5], [1.95, .92, .17, .5], [.8, .48, .14, .5], [1.5, .28, .14, .5], [2.08, 1.72, .15, .5], [.62, 1.52, .1, .5], [1.2, 3.97, .34, .16]]);
  }
  function rowan(g, berries) { // 圆冠的阔叶树，每簇树冠上压着雪；berries 时结满红果。2.8 × 3.2
    g.lineCap = 'round'; g.strokeStyle = '#5f4433'; for (const [w, d] of [[.24, 'M1.4 3.2V2.1'], [.13, 'M1.4 2.35Q1 1.95 .7 1.6M1.4 2.25Q1.8 1.85 2.1 1.55M1.4 2.1Q1.38 1.6 1.42 1.05M1.15 1.95Q.95 1.5 .95 1.05M1.65 1.9Q1.9 1.5 1.9 1.1']]) { g.lineWidth = w; g.stroke(new Path2D(d)); }
    const C = [[.62, 1.55, .42], [2.18, 1.52, .42], [1.4, 1.62, .46], [.95, 1.08, .46], [1.85, 1.06, .46], [1.38, .66, .5], [1.4, 1.2, .42]], leaf = berries ? ['#6b3a2b', '#8a4a36'] : ['#476b85', '#5f85a0'];
    for (const [x, y, r] of C) { blob(g, leaf[0], [[x, y, r]]); blob(g, leaf[1], [[x - r * .25, y - r * .2, r * .62]]); }
    if (berries) for (let i = 0; i < 40; i++) { const a = hash(i + 5) * 6.283, r = Math.sqrt(hash(i + 90)), x = 1.4 + Math.cos(a) * r * 1.05, y = 1.25 + Math.sin(a) * r * .62; blob(g, '#a81220', [[x, y + .02, .08]]); blob(g, '#ee3a40', [[x, y, .066]]); blob(g, 'rgba(255,255,255,.7)', [[x - .02, y - .025, .02]]); }
    for (const [x, y, r] of C) { blob(g, '#c3d8ee', [[x, y - r * .5, r * .86, .42]]); blob(g, '#fbfdff', [[x - r * .06, y - r * .6, r * .8, .38]]); }
    blob(g, '#fbfdff', [[1.4, 3.17, .42, .16]]);
  }
  function litTree(g) { // 挂彩灯的圣诞树，2.6 × 3.8
    g.save(); g.translate(0, .3); conifer(g, 2.6, 3.5, 5, '#123f2a', '#2f8a56', .25, 4); g.restore(); const C = ['#ff5a5f', '#ffd166', '#4cc9f0', '#ff9f1c', '#c77dff'];
    for (const [y, r] of [[1.35, .42], [1.95, .66], [2.55, .88], [3.1, 1.02]]) { g.strokeStyle = 'rgba(255,224,140,.75)'; g.lineWidth = .04; g.beginPath(); g.moveTo(1.3 - r, y - .12); g.quadraticCurveTo(1.3, y + .28, 1.3 + r, y - .12); g.stroke(); const n = Math.round(r * 6); for (let i = 0; i <= n; i++) { const k = i / n, x = 1.3 - r + 2 * r * k, yy = y - .12 + .8 * k * (1 - k), c = C[(i + Math.round(y * 3)) % 5]; g.globalAlpha = .4; blob(g, c, [[x, yy, .13]]); g.globalAlpha = 1; blob(g, c, [[x, yy, .07]]); blob(g, '#fff', [[x - .02, yy - .02, .022]]); } }
    g.fillStyle = '#ffd54a'; g.strokeStyle = '#fff3bf'; g.lineWidth = .03; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i & 1 ? .14 : .32; g.lineTo(1.3 + Math.cos(a) * r, .34 + Math.sin(a) * r); } g.closePath(); g.fill(); g.stroke();
  }

  // ---------- 房子 ----------
  const rect = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, area = (g, c, d) => { g.fillStyle = c; g.fill(new Path2D(d)); };
  function pane(g, x, y, w, h, frame = '#fff', round) { // 亮着灯的窗
    const l = g.createLinearGradient(0, y, 0, y + h); l.addColorStop(0, '#fff0b0'); l.addColorStop(1, '#ffc24d'); g.fillStyle = l; g.strokeStyle = frame; g.lineWidth = .07; g.beginPath(); if (round) { g.moveTo(x, y + h); g.lineTo(x, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, y + h); g.closePath(); } else g.rect(x, y, w, h); g.fill(); g.stroke();
    g.lineWidth = .04; g.beginPath(); g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h); g.moveTo(x, y + h * .52); g.lineTo(x + w, y + h * .52); g.stroke(); rect(g, '#fbfdff', x - .06, y + h, w + .12, .07);
  }
  const wreath = (g, x, y, r) => { g.strokeStyle = '#2f8f57'; g.lineWidth = r * .55; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.stroke(); blob(g, '#e02f3c', [[x, y + r, r * .4], [x - r * .7, y - r * .6, r * .25], [x + r * .8, y - r * .3, r * .25]]); };
  const HOME_ART = {
    homeA: [4.2, 4.3, g => { // 尖顶小屋
      area(g, '#8a5530', 'M2.1 .5L3.8 4.3H.4Z'); g.strokeStyle = 'rgba(70,38,16,.45)'; g.lineWidth = .035; for (let x = .7; x < 3.6; x += .28) { g.beginPath(); g.moveTo(x, 4.3); g.lineTo(x, 4.3 - 3.8 * (1 - Math.abs(x - 2.1) / 1.7)); g.stroke(); }
      area(g, '#ffd878', 'M2.1 1.25L2.72 2.6H1.48Z'); g.strokeStyle = '#fff'; g.lineWidth = .07; g.stroke(new Path2D('M2.1 1.25L2.72 2.6H1.48ZM2.1 1.25V2.6M1.75 2H2.45'));
      rect(g, '#5d3519', .95, 2.78, 2.3, .1); for (let x = 1; x < 3.25; x += .22) rect(g, '#6f4323', x, 2.52, .05, .3); rect(g, '#fbfdff', .95, 2.46, 2.3, .08); rect(g, '#b3202e', 1.78, 3.2, .64, 1.1); wreath(g, 2.1, 3.55, .13); pane(g, 1.05, 3.2, .48, .5); pane(g, 2.68, 3.2, .48, .5);
      area(g, '#c4d8ec', 'M2.1 .12L4.2 4.3H3.72L2.1 .85L.48 4.3H0Z'); area(g, '#fbfdff', 'M2.1 0L4.14 4.1Q3.95 4.22 3.78 4.02L2.1 .62L.42 4.02Q.25 4.22 .06 4.1Z');
    }],
    homeRed: [4.8, 3.5, g => { // 北欧红房子
      rect(g, '#8d3b2f', 3.4, .3, .42, 1); rect(g, '#fbfdff', 3.32, .22, .58, .16); rect(g, '#b5352c', .5, 1.6, 3.8, 1.9); g.strokeStyle = 'rgba(100,15,10,.4)'; g.lineWidth = .03; for (let y = 1.75; y < 3.5; y += .17) { g.beginPath(); g.moveTo(.5, y); g.lineTo(4.3, y); g.stroke(); }
      for (const x of [.5, 4.18]) rect(g, '#fff', x, 1.6, .12, 1.9); rect(g, '#fff', 2.08, 2.38, .74, 1.12); rect(g, '#2d6a8a', 2.16, 2.46, .58, 1.04); wreath(g, 2.45, 2.78, .12); pane(g, .88, 2.15, .72, .68); pane(g, 3.25, 2.15, .72, .68);
      area(g, '#5b2a22', 'M.3 1.72L.95 .62H3.85L4.5 1.72Z'); area(g, '#c4d8ec', 'M.1 1.84L.86 .56H3.94L4.7 1.84Q4.4 2 4.1 1.86Q3.6 2.02 3.1 1.86Q2.5 2.02 1.9 1.86Q1.3 2.02 .8 1.86Q.4 2 .1 1.84Z'); area(g, '#fbfdff', 'M.1 1.74L.84 .46H3.96L4.7 1.74Q4.4 1.9 4.1 1.74Q3.6 1.9 3.1 1.74Q2.5 1.9 1.9 1.74Q1.3 1.9 .8 1.74Q.4 1.9 .1 1.74Z');
      area(g, '#b5352c', 'M1.95 1.5V1L2.45 .58L2.95 1V1.5Z'); pane(g, 2.27, 1, .36, .4); area(g, '#fbfdff', 'M1.72 1.14L2.45 .4L3.18 1.14L3 1.22L2.45 .7L1.9 1.22Z');
    }],
    homeStone: [4.2, 3.3, g => { // 石头小屋
      rect(g, '#8b8d95', 2.95, .2, .5, 1.2); rect(g, '#fbfdff', 2.87, .12, .66, .15); rect(g, '#a9a59c', .55, 1.5, 3.1, 1.8);
      for (let r = 0; r < 6; r++) for (let i = 0; i < 8; i++) { const x = .58 + i * .4 + (r & 1 ? -.18 : 0), y = 1.55 + r * .3, w = Math.min(.36, 3.62 - x); if (x > .5 && w > .12) { g.fillStyle = ['#bdb7ab', '#98948d', '#c9c2b3', '#8d8b88'][Math.floor(hash(r * 8 + i) * 4)]; g.beginPath(); g.ellipse(x + w / 2, y + .13, w / 2, .125, 0, 0, 6.283); g.fill(); } }
      area(g, '#5a4126', 'M1.72 3.3V2.5A.4 .4 0 0 1 2.52 2.5V3.3Z'); area(g, '#2f7d4f', 'M1.8 3.3V2.5A.32 .32 0 0 1 2.44 2.5V3.3Z'); blob(g, '#ffd54a', [[2.34, 2.85, .04]]);
      for (const x of [1.12, 3.1]) { blob(g, '#6b5134', [[x, 2.42, .33]]); blob(g, '#ffd36a', [[x, 2.42, .26]]); g.strokeStyle = '#6b5134'; g.lineWidth = .045; g.beginPath(); g.moveTo(x - .26, 2.42); g.lineTo(x + .26, 2.42); g.moveTo(x, 2.16); g.lineTo(x, 2.68); g.stroke(); }
      area(g, '#9a7440', 'M.1 1.9Q.8 .5 2.1 .45Q3.4 .5 4.1 1.9Q3.6 2.05 3.2 1.85Q2.1 1.5 1 1.85Q.6 2.05 .1 1.9Z'); area(g, '#c4d8ec', 'M.06 1.78Q.8 .36 2.1 .32Q3.4 .36 4.14 1.78Q3.75 1.92 3.45 1.66Q3 1.7 2.7 1.44Q2.1 1.62 1.5 1.44Q1.2 1.72 .8 1.66Q.5 1.94 .06 1.78Z'); area(g, '#fbfdff', 'M.08 1.7Q.8 .28 2.1 .24Q3.4 .28 4.12 1.7Q3.75 1.84 3.45 1.56Q3 1.6 2.7 1.34Q2.1 1.52 1.5 1.34Q1.2 1.62 .8 1.56Q.5 1.86 .08 1.7Z');
    }],
    homeTimber: [4, 5, g => { // 两层木筋房
      rect(g, '#8a5a48', 2.75, .5, .4, 1.2); rect(g, '#fbfdff', 2.68, .42, .54, .15); rect(g, '#f1e3c4', .55, 3.3, 2.9, 1.7); rect(g, '#f6ead0', .4, 1.9, 3.2, 1.5); area(g, '#f6ead0', 'M.4 1.95L2 .4L3.6 1.95Z');
      g.strokeStyle = '#6a3f20'; g.lineWidth = .12; g.stroke(new Path2D('M.46 1.95V3.35H3.54V1.95M.4 1.98H3.6M.6 3.4V5M3.4 3.4V5M1.5 1.98V3.35M2.5 1.98V3.35M2 .5V1.95')); g.lineWidth = .08; g.stroke(new Path2D('M.5 3.3L.95 2.05M3.5 3.3L3.05 2.05M1.2 1.95L2 1.15L2.8 1.95M.65 4.9L1.1 3.5M3.35 4.9L2.9 3.5'));
      pane(g, .75, 2.3, .52, .68, '#6a3f20'); pane(g, 1.74, 2.3, .52, .68, '#6a3f20'); pane(g, 2.74, 2.3, .52, .68, '#6a3f20'); for (const x of [.7, 1.7, 2.7]) { rect(g, '#7d4a26', x, 3.04, .62, .13); blob(g, '#e02f3c', [[x + .12, 3.02, .06], [x + .32, 3, .06], [x + .5, 3.02, .06]]); }
      area(g, '#7c2430', 'M1.62 5V3.95A.38 .38 0 0 1 2.38 3.95V5Z'); wreath(g, 2, 4.1, .13); pane(g, .85, 3.85, .5, .6, '#6a3f20'); pane(g, 2.65, 3.85, .5, .6, '#6a3f20');
      area(g, '#c4d8ec', 'M2 .1L4 2.1L3.75 2.34L2 .66L.25 2.34L0 2.1Z'); area(g, '#fbfdff', 'M2 0L3.96 1.98Q3.86 2.2 3.66 2.12L2 .52L.34 2.12Q.14 2.2 .04 1.98Z');
    }],
    homeGinger: [4, 4, g => { // 姜饼屋
      area(g, '#a5622c', 'M.6 4V1.95L2 .7L3.4 1.95V4Z'); area(g, 'rgba(255,205,140,.18)', 'M.6 4V1.95L2 .7V4Z'); g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineWidth = .08; g.stroke(new Path2D('M.68 3.95V2M3.32 3.95V2M.7 3.92Q.95 3.75 1.2 3.92T1.45 3.92M2.55 3.92Q2.8 3.75 3.05 3.92T3.3 3.92'));
      area(g, '#7a4018', 'M1.6 4V3.05A.4 .4 0 0 1 2.4 3.05V4Z'); g.strokeStyle = '#fff'; g.lineWidth = .13; g.stroke(new Path2D('M1.55 4V3.05A.45 .45 0 0 1 2.45 3.05V4')); g.strokeStyle = '#e02f3c'; g.setLineDash([.12, .14]); g.lineCap = 'butt'; g.stroke(new Path2D('M1.55 4V3.05A.45 .45 0 0 1 2.45 3.05V4')); g.setLineDash([]); blob(g, '#ffd54a', [[2.24, 3.5, .06]]);
      pane(g, .88, 2.75, .46, .5); pane(g, 2.66, 2.75, .46, .5); blob(g, '#ffd36a', [[2, 1.95, .26]]); g.strokeStyle = '#fff'; g.lineWidth = .08; g.beginPath(); g.arc(2, 1.95, .26, 0, 6.283); g.stroke();
      area(g, '#fbfdff', 'M2 .2L3.95 1.98Q4 2.3 3.75 2.32Q3.6 2.5 3.42 2.28Q3.28 2.38 3.14 2.05Q2.96 2.1 2.86 1.8Q2.66 1.86 2.56 1.54Q2.36 1.56 2.28 1.28Q2.1 1.34 2 1.06Q1.9 1.34 1.72 1.28Q1.64 1.56 1.44 1.54Q1.34 1.86 1.14 1.8Q1.04 2.1 .86 2.05Q.72 2.38 .58 2.28Q.4 2.5 .25 2.32Q0 2.3 .05 1.98Z');
      for (const [x, y, c] of [[2, .62, '#e02f3c'], [1.45, 1.1, '#4cc9f0'], [2.55, 1.1, '#80ed99'], [.95, 1.55, '#ffd166'], [3.05, 1.55, '#ff7fb0'], [.45, 2, '#80ed99'], [3.55, 2, '#4cc9f0']]) { blob(g, c, [[x, y, .13]]); blob(g, 'rgba(255,255,255,.65)', [[x - .04, y - .05, .04]]); }
      g.strokeStyle = '#fff'; g.lineWidth = .1; g.lineCap = 'round'; g.stroke(new Path2D('M2 .25V.02')); blob(g, '#e02f3c', [[2, .06, .11]]);
    }],
    homeChapel: [3.8, 6, g => { // 带钟楼的小教堂
      rect(g, '#e9eef5', 1, 3.6, 2.6, 2.4); area(g, '#e9eef5', 'M1 3.65L2.3 2.6L3.6 3.65Z'); for (const x of [2.15, 2.8]) pane(g, x, 4.35, .36, .85, '#7b8aa5', true);
      area(g, '#c4d8ec', 'M2.3 2.35L3.8 3.72L3.6 3.92L2.3 2.8Z'); area(g, '#fbfdff', 'M1.6 2.9L2.3 2.24L3.78 3.6Q3.72 3.8 3.52 3.72L2.3 2.68L1.6 3.3Z');
      rect(g, '#f7f9fc', .4, 2.2, 1.4, 3.8); rect(g, '#d3dbe7', 1.55, 2.2, .25, 3.8); rect(g, '#b9c4d6', .32, 3.35, 1.56, .1); area(g, '#39465f', 'M.72 3.2V2.65A.38 .38 0 0 1 1.48 2.65V3.2Z'); area(g, '#e2b53c', 'M.9 3.05Q.94 2.98 .95 2.78A.15 .15 0 0 1 1.25 2.78Q1.26 2.98 1.3 3.05Z'); blob(g, '#a87a18', [[1.1, 3.08, .05]]);
      pane(g, .9, 3.75, .4, .7, '#7b8aa5', true); area(g, '#7a4a28', 'M.75 6V5.15A.35 .35 0 0 1 1.45 5.15V6Z'); wreath(g, 1.1, 5.25, .12);
      area(g, '#31508a', 'M.22 2.28L1.1 .55L1.98 2.28Z'); area(g, '#fbfdff', 'M1.1 .5L1.62 1.55Q1.45 1.5 1.36 1.72Q1.2 1.5 1.08 1.8Q.95 1.52 .82 1.7Q.72 1.5 .58 1.55ZM.18 2.3Q.4 2.05 .62 2.26Q.86 2.04 1.1 2.26Q1.34 2.04 1.58 2.26Q1.8 2.05 2.02 2.3L1.96 2.4H.24Z');
      g.fillStyle = '#ffd54a'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i & 1 ? .11 : .26; g.lineTo(1.1 + Math.cos(a) * r, .36 + Math.sin(a) * r); } g.fill();
    }],
    homeStall: [3.8, 3.1, g => { // 圣诞集市摊位
      rect(g, '#7a4a28', .3, .9, .14, 2.2); rect(g, '#7a4a28', 3.36, .9, .14, 2.2); rect(g, '#4d2d18', .44, 1.1, 2.92, 1.1); rect(g, '#ffcf70', .5, 1.15, 2.8, 1); rect(g, '#6b3f20', .5, 1.62, 2.8, .06);
      for (const [x, c] of [[.7, '#e02f3c'], [1.05, '#3aa763'], [1.4, '#3b82d6'], [2.05, '#c77dff'], [2.5, '#e02f3c'], [2.9, '#ff9f1c']]) { rect(g, c, x, 1.4, .24, .22); rect(g, 'rgba(255,255,255,.8)', x + .1, 1.4, .05, .22); } blob(g, '#a5622c', [[.8, 1.98, .13], [1.15, 1.98, .13], [1.5, 1.98, .13]]); blob(g, '#e02f3c', [[2.2, 2, .11], [2.45, 2, .11], [2.7, 2, .11], [2.95, 2, .11]]);
      rect(g, '#8d5a30', .2, 2.15, 3.4, .95); for (let x = .3; x < 3.5; x += .36) rect(g, 'rgba(70,38,16,.35)', x, 2.2, .04, .9); rect(g, '#b37a45', .12, 2.1, 3.56, .13); wreath(g, 1.9, 2.66, .19);
      for (let i = 0; i < 8; i++) { const x = .08 + i * .455; g.fillStyle = i & 1 ? '#fff' : '#d62839'; g.beginPath(); g.moveTo(x + .06 * (3.5 - i) * .3, .45); g.lineTo(x + .455 + .06 * (2.5 - i) * .3, .45); g.lineTo(x + .455, 1.05); g.arc(x + .2275, 1.05, .2275, 0, Math.PI); g.fill(); }
      area(g, '#fbfdff', 'M.12 .62Q.1 .3 .6 .26Q1.2 .08 1.9 .16Q2.7 .06 3.2 .26Q3.7 .3 3.68 .62Q3.4 .78 3.1 .6Q2.7 .8 2.3 .6Q1.9 .8 1.5 .6Q1.1 .8 .7 .6Q.4 .78 .12 .62Z');
    }],
    homeMill: [4.4, 5.6, g => { // 风车
      area(g, '#d9cdb8', 'M1.55 2.1H2.85L3.2 5.6H1.2Z'); area(g, 'rgba(90,70,60,.22)', 'M2.4 2.1H2.85L3.2 5.6H2.55Z'); g.strokeStyle = 'rgba(120,100,80,.4)'; g.lineWidth = .035; g.stroke(new Path2D('M1.5 2.8H2.92M1.42 3.5H2.98M1.36 4.2H3.05M1.28 4.9H3.12')); area(g, '#6a3f20', 'M1.85 5.6V4.75A.35 .35 0 0 1 2.55 4.75V5.6Z'); pane(g, 1.98, 3.4, .42, .5, '#6a3f20');
      area(g, '#8f3b34', 'M1.35 2.2Q1.5 1.2 2.2 1.15Q2.9 1.2 3.05 2.2Z'); area(g, '#fbfdff', 'M1.3 2.12Q1.5 1.06 2.2 1Q2.9 1.06 3.1 2.12Q2.9 2.26 2.7 2Q2.45 2.16 2.2 1.94Q1.95 2.16 1.7 2Q1.5 2.26 1.3 2.12Z');
      g.save(); g.translate(2.2, 2.05); g.rotate(.5); for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); rect(g, '#6a3f20', -.05, -2, .1, 2); rect(g, 'rgba(250,244,230,.92)', .05, -1.95, .48, 1.5); g.strokeStyle = '#8a5a30'; g.lineWidth = .035; g.strokeRect(.05, -1.95, .48, 1.5); g.beginPath(); for (let y = -1.65; y < -.5; y += .3) { g.moveTo(.05, y); g.lineTo(.53, y); } g.moveTo(.29, -1.95); g.lineTo(.29, -.45); g.stroke(); } blob(g, '#4d2d18', [[0, 0, .16]]); g.restore(); blob(g, '#fbfdff', [[2.2, 5.57, 1.05, .07]]);
    }],
  };
  const TREE_ART = {
    treeSpruce: [1.8, 4.6, g => conifer(g, 1.8, 4.6, 8, '#123c33', '#2f7a5e', .35, 1)],
    treeFir: [3.4, 3.7, g => conifer(g, 3.4, 3.7, 5, '#1d4a2a', '#4d8f45', .4, 2)],
    treeSnow: [2.3, 3.9, g => conifer(g, 2.3, 3.9, 6, '#3c6a72', '#6fa3a0', 1, 3)],
    treeLarch: [2.3, 4, g => conifer(g, 2.3, 4, 7, '#9a5418', '#e8a838', .22, 5)],
    treeFrost: [2.2, 4, g => conifer(g, 2.2, 4, 6, '#27648c', '#86cdea', .7, 6, '#e4f7ff')],
    treeBirch: [2.4, 4, birch], treeRowan: [2.8, 3.2, g => rowan(g, true)], treePuff: [2.8, 3.2, g => rowan(g, false)], treeLit: [2.6, 3.8, litTree],
  };
  // ---------- 企鹅 ----------
  function penguinStand(g, scarf, wave) { // 站着看热闹，1.2 × 1.4，脚底 1.36
    const ink = '#1c2333', dot = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); }, oval = (x, y, rx, ry, a, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 6.283); g.fill(); };
    oval(.43, 1.33, .13, .055, -.15, '#e8872a'); oval(.77, 1.33, .13, .055, .15, '#e8872a');
    oval(.2, .86, .085, .27, .3, ink); g.save(); g.translate(.93, .62); g.rotate(wave ? -2.1 : -.3); oval(0, .22, .085, .27, 0, ink); g.restore(); // 翅膀，挥手的那只举起来
    const b = g.createLinearGradient(.2, 0, 1, 0); b.addColorStop(0, '#2f3a52'); b.addColorStop(1, '#141a27'); g.fillStyle = b;
    g.beginPath(); g.moveTo(.6, .12); g.bezierCurveTo(.92, .12, 1.02, .5, .98, .84); g.bezierCurveTo(.95, 1.18, .8, 1.32, .6, 1.32); g.bezierCurveTo(.4, 1.32, .25, 1.18, .22, .84); g.bezierCurveTo(.18, .5, .28, .12, .6, .12); g.fill();
    const w = g.createRadialGradient(.55, .8, .05, .6, .9, .4); w.addColorStop(0, '#ffffff'); w.addColorStop(1, '#d6e2ef'); g.fillStyle = w;
    g.beginPath(); g.moveTo(.6, .5); g.bezierCurveTo(.82, .5, .86, .8, .84, 1); g.bezierCurveTo(.82, 1.22, .72, 1.28, .6, 1.28); g.bezierCurveTo(.48, 1.28, .38, 1.22, .36, 1); g.bezierCurveTo(.34, .8, .38, .5, .6, .5); g.fill();
    g.globalAlpha = .55; oval(.4, .5, .05, .1, .5, '#ffc93a'); oval(.8, .5, .05, .1, -.5, '#ffc93a'); g.globalAlpha = 1; // 脖子两侧淡淡的黄斑
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(.6, .44); g.bezierCurveTo(.5, .44, .38, .38, .4, .28); g.bezierCurveTo(.42, .2, .52, .22, .6, .3); g.bezierCurveTo(.68, .22, .78, .2, .8, .28); g.bezierCurveTo(.82, .38, .7, .44, .6, .44); g.fill();
    for (const x of [.51, .69]) { dot(x, .3, .042, ink); dot(x + .012, .287, .014, '#fff'); } dot(.44, .37, .04, 'rgba(255,140,150,.55)'); dot(.76, .37, .04, 'rgba(255,140,150,.55)');
    g.fillStyle = '#f29a2e'; g.beginPath(); g.moveTo(.54, .37); g.lineTo(.66, .37); g.lineTo(.6, .46); g.closePath(); g.fill();
    if (scarf) { g.lineCap = 'round'; g.strokeStyle = '#c8202f'; g.lineWidth = .1; g.beginPath(); g.moveTo(.32, .55); g.quadraticCurveTo(.6, .66, .88, .55); g.stroke(); g.strokeStyle = '#e53a48'; g.lineWidth = .07; g.stroke(); g.fillStyle = '#d62839'; g.beginPath(); g.moveTo(.74, .58); g.lineTo(.86, .86); g.lineTo(.74, .88); g.lineTo(.66, .6); g.fill(); g.fillStyle = '#fff'; g.fillRect(.73, .7, .1, .035); }
  }
  function penguinSlide(g, k) { // 趴在冰上往前滑的背影，1.7 × 1，k 是动作进度
    const a = Math.sin(k * 6.283), ink = '#1c2333', oval = (x, y, rx, ry, r, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, r, 0, 6.283); g.fill(); };
    oval(.85, .92, .55, .07, 0, 'rgba(255,255,255,.7)');
    for (const s of [-1, 1]) { g.save(); g.translate(.85 + s * .32, .66); g.rotate(s * (1.25 + a * .25)); oval(0, -.24, .08, .26, 0, ink); oval(s * -.02, -.22, .04, .2, 0, '#55607a'); g.restore(); } // 张开的翅膀
    for (const s of [-1, 1]) { const kick = s * a; g.save(); g.translate(.85 + s * .12, .86); g.rotate(s * .25 + kick * .35); oval(0, .06, .07, .12, 0, '#e8872a'); g.restore(); } // 往后蹬的脚
    const b = g.createRadialGradient(.78, .48, .05, .85, .6, .5); b.addColorStop(0, '#3a4864'); b.addColorStop(1, '#141a27'); g.fillStyle = b;
    g.beginPath(); g.moveTo(.85, .2); g.bezierCurveTo(1.18, .22, 1.24, .62, 1.12, .8); g.bezierCurveTo(1.02, .92, .68, .92, .58, .8); g.bezierCurveTo(.46, .62, .52, .22, .85, .2); g.fill();
    for (const s of [-1, 1]) oval(.85 + s * .3, .74, .07, .13, s * .5, '#e3ecf6'); // 两侧露出的白肚皮
    oval(.85, .22, .15, .13, 0, ink); oval(.85, .86, .2, .07, 0, '#e9f1fa'); // 头在前面，肚皮贴着冰面
    g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.ellipse(.76, .44, .08, .18, -.2, 0, 6.283); g.fill();
    g.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 5; i++) { const x = .85 + (i - 2) * .16 + a * .03, y = .93 - hash(i + Math.round(k * 4)) * .1; g.beginPath(); g.arc(x, y, .03 + hash(i) * .03, 0, 6.283); g.fill(); } // 溅起的冰渣
  }

  // ---------- 雪人 ----------
  function snowman(g, hat) { // 2 × 2.3，脚底 2.26；hat 0 礼帽、1 毛线帽、2 小水桶
    const ball = (x, y, r) => { const l = g.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r * 1.05); l.addColorStop(0, '#ffffff'); l.addColorStop(.7, '#eaf2fb'); l.addColorStop(1, '#b8cde4'); g.fillStyle = l; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); };
    const coal = (x, y, r) => { g.fillStyle = '#25262d'; g.beginPath(); g.ellipse(x, y, r, r * .9, .3, 0, 6.283); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(x - r * .3, y - r * .3, r * .3, 0, 6.283); g.fill(); };
    g.fillStyle = '#dfeaf6'; g.beginPath(); g.ellipse(1, 2.2, .62, .1, 0, 0, 6.283); g.fill();
    g.lineCap = 'round'; g.strokeStyle = '#6b4a30'; // 树枝手臂
    for (const [w, d] of [[.07, 'M.72 1.28Q.45 1.12 .2 .82M1.28 1.28Q1.55 1.1 1.82 .9'], [.04, 'M.34 .98L.14 .96M.3 .94L.26 .72M1.66 1.02L1.86 1.06M1.7 .98L1.72 .76']]) { g.lineWidth = w; g.stroke(new Path2D(d)); }
    if (hat === 1) { g.fillStyle = '#c8202f'; g.beginPath(); g.ellipse(1.84, .87, .09, .11, .4, 0, 6.283); g.fill(); g.beginPath(); g.ellipse(1.78, .82, .04, .06, -.3, 0, 6.283); g.fill(); } // 一只手戴着手套
    ball(1, 1.78, .46); ball(1, 1.18, .34); ball(1, .68, .27);
    for (const y of [1.06, 1.22, 1.38, 1.62]) coal(1, y, .04);
    coal(.91, .62, .036); coal(1.09, .62, .036); for (let i = 0; i < 5; i++) { const a = .55 + i * .5; coal(1 + Math.cos(Math.PI * a / 3 + .35) * .13, .74 + Math.sin(Math.PI * a / 3 + .35) * .05, .02); }
    g.fillStyle = '#f07c1e'; g.beginPath(); g.moveTo(.99, .64); g.lineTo(1.32, .7); g.lineTo(.99, .72); g.closePath(); g.fill(); g.strokeStyle = 'rgba(150,70,10,.6)'; g.lineWidth = .015; g.beginPath(); g.moveTo(1.08, .66); g.lineTo(1.08, .715); g.moveTo(1.17, .675); g.lineTo(1.17, .71); g.stroke();
    // 围巾
    const sc = ['#c8202f', '#2f8f57', '#3b6fc4'][hat], lt = ['#ff6070', '#5cc985', '#7aa8ff'][hat];
    g.strokeStyle = sc; g.lineWidth = .13; g.beginPath(); g.moveTo(.76, .9); g.quadraticCurveTo(1, 1, 1.24, .9); g.stroke(); g.strokeStyle = lt; g.lineWidth = .04; g.setLineDash([.06, .08]); g.stroke(); g.setLineDash([]);
    g.fillStyle = sc; g.beginPath(); g.moveTo(1.1, .95); g.quadraticCurveTo(1.2, 1.15, 1.16, 1.32); g.lineTo(1.3, 1.3); g.quadraticCurveTo(1.3, 1.1, 1.2, .93); g.fill(); g.fillStyle = lt; g.fillRect(1.17, 1.12, .12, .035); g.fillRect(1.165, 1.21, .13, .035);
    g.strokeStyle = sc; g.lineWidth = .02; g.beginPath(); for (let i = 0; i < 4; i++) { g.moveTo(1.165 + i * .04, 1.32); g.lineTo(1.16 + i * .045, 1.38); } g.stroke();
    if (hat === 0) { // 礼帽配冬青叶
      g.fillStyle = '#22232b'; g.beginPath(); g.ellipse(1, .44, .3, .06, 0, 0, 6.283); g.fill(); g.fillRect(.81, .08, .38, .36); g.fillStyle = '#3a3c48'; g.fillRect(.81, .08, .1, .36); g.fillStyle = '#c8202f'; g.fillRect(.81, .33, .38, .07);
      g.fillStyle = '#2f8f57'; g.beginPath(); g.ellipse(1.1, .33, .08, .035, -.5, 0, 6.283); g.ellipse(1.18, .33, .08, .035, .5, 0, 6.283); g.fill(); g.fillStyle = '#e02f3c'; g.beginPath(); g.arc(1.14, .35, .03, 0, 6.283); g.fill();
    } else if (hat === 1) { // 毛线帽
      g.fillStyle = '#2f8f57'; g.beginPath(); g.moveTo(.75, .52); g.quadraticCurveTo(.74, .2, 1, .18); g.quadraticCurveTo(1.26, .2, 1.25, .52); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.fillRect(.76, .3, .48, .05); g.fillStyle = '#22764a'; g.fillRect(.74, .46, .52, .1);
      g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = .015; g.beginPath(); for (let x = .8; x < 1.24; x += .06) { g.moveTo(x, .47); g.lineTo(x, .55); } g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(1, .16, .08, 0, 6.283); g.fill();
    } else { // 歪戴的小水桶
      g.save(); g.translate(1, .44); g.rotate(-.2); const l = g.createLinearGradient(-.2, 0, .2, 0); l.addColorStop(0, '#8fb3d9'); l.addColorStop(.5, '#cfe2f5'); l.addColorStop(1, '#6a8fb8'); g.fillStyle = l; g.beginPath(); g.moveTo(-.24, 0); g.lineTo(-.17, -.32); g.lineTo(.17, -.32); g.lineTo(.24, 0); g.closePath(); g.fill();
      g.fillStyle = '#5a7ca5'; g.fillRect(-.25, -.03, .5, .05); g.strokeStyle = '#5a7ca5'; g.lineWidth = .025; g.beginPath(); g.arc(0, -.12, .26, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, -.33, .19, .05, 0, 0, 6.283); g.fill(); g.restore();
    }
  }
  const BASE = {
    tree0: sprite(2.4, 3.4, 80, g => pine(g, '#14492f', '#2c7d50', 0)),
    tree1: sprite(2.4, 3.4, 80, g => pine(g, '#1a5148', '#358472', 1)),
    tree2: sprite(2.4, 3.4, 80, g => pine(g, '#264a24', '#4a8544', 2)),
    rock: sprite(1.7, 1, 90, g => {
      const l = g.createLinearGradient(0, 0, 1.7, 1); l.addColorStop(0, '#8b97a8'); l.addColorStop(1, '#4a5566'); g.fillStyle = l;
      g.beginPath(); g.moveTo(.05, 1); g.lineTo(.2, .45); g.lineTo(.6, .16); g.lineTo(1.1, .12); g.lineTo(1.5, .48); g.lineTo(1.66, 1); g.fill();
      g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.moveTo(.6, .16); g.lineTo(.75, .6); g.lineTo(.4, 1); g.lineTo(.05, 1); g.lineTo(.2, .45); g.fill();
      g.fillStyle = '#fbfdff'; g.beginPath(); g.moveTo(.22, .46); g.lineTo(.6, .14); g.lineTo(1.1, .1); g.lineTo(1.44, .42); g.quadraticCurveTo(1.15, .34, 1, .5); g.quadraticCurveTo(.7, .32, .55, .52); g.quadraticCurveTo(.4, .4, .22, .46); g.fill();
    }),
    stump: sprite(1.2, .9, 90, g => {
      const l = g.createLinearGradient(0, 0, 1.2, 0); l.addColorStop(0, '#8a5a33'); l.addColorStop(1, '#4c2f1a'); g.fillStyle = l;
      g.beginPath(); g.moveTo(.22, .25); g.lineTo(.2, .7); g.lineTo(.04, .9); g.lineTo(1.16, .9); g.lineTo(1, .7); g.lineTo(.98, .25); g.fill();
      g.fillStyle = '#e4bd8b'; g.beginPath(); g.ellipse(.6, .25, .38, .15, 0, 0, 6.283); g.fill();
      g.strokeStyle = '#a97845'; g.lineWidth = .03; for (const r of [.26, .14]) { g.beginPath(); g.ellipse(.6, .25, r, r * .4, 0, 0, 6.283); g.stroke(); }
      g.fillStyle = '#fbfdff'; g.beginPath(); g.ellipse(.42, .19, .2, .08, -.2, 0, 6.283); g.fill();
    }),
    dead: sprite(2, 3, 80, g => {
      g.strokeStyle = '#5b4a45'; g.lineCap = 'round';
      const branch = (x, y, a, n, w) => {
        const x2 = x + Math.cos(a) * n, y2 = y + Math.sin(a) * n; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
        if (n > .3) { branch(x2, y2, a - .5, n * .68, w * .62); branch(x2, y2, a + .42, n * .62, w * .6); }
      };
      branch(1, 2.95, -1.57, .85, .24);
    }),
    crystal: sprite(1.7, 2.1, 90, g => {
      for (const [x, w, h, a] of [[.42, .3, 1.15, -.28], [1.28, .32, 1.3, .26], [.85, .42, 1.95, 0]]) {
        g.save(); g.translate(x, 2.1); g.rotate(a);
        g.fillStyle = '#5fb7e8'; g.beginPath(); g.moveTo(-w, 0); g.lineTo(-w * .8, -h * .72); g.lineTo(0, -h); g.lineTo(0, 0); g.fill();
        g.fillStyle = '#a6e3ff'; g.beginPath(); g.moveTo(w, 0); g.lineTo(w * .8, -h * .7); g.lineTo(0, -h); g.lineTo(0, 0); g.fill();
        g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.moveTo(w * .2, -h * .1); g.lineTo(w * .3, -h * .74); g.lineTo(w * .5, -h * .66); g.lineTo(w * .42, -h * .1); g.fill(); g.restore();
      }
      g.fillStyle = '#f4faff'; g.beginPath(); g.ellipse(.85, 2.08, .82, .14, 0, 0, 6.283); g.fill();
    }),
    cane: sprite(1.1, 2.4, 90, g => {
      const path = () => { g.beginPath(); g.moveTo(.36, 2.4); g.lineTo(.36, .55); g.arc(.6, .55, .24, Math.PI, 0); g.lineTo(.84, .8); };
      g.lineCap = 'round'; g.strokeStyle = '#fff'; g.lineWidth = .24; path(); g.stroke();
      g.lineCap = 'butt'; g.strokeStyle = '#e02f3c'; g.setLineDash([.16, .17]); path(); g.stroke(); g.setLineDash([]);
      g.fillStyle = '#2f9d5c'; g.beginPath(); g.moveTo(.36, 1.2); g.lineTo(.08, 1.03); g.lineTo(.08, 1.4); g.closePath(); g.moveTo(.36, 1.2); g.lineTo(.64, 1.03); g.lineTo(.64, 1.4); g.closePath(); g.fill();
    }),
    crate: sprite(1.3, 1.3, 90, g => {
      g.fillStyle = '#b47a45'; g.fillRect(.05, .15, 1.2, 1.15); g.strokeStyle = '#74481f'; g.lineWidth = .1; g.strokeRect(.1, .2, 1.1, 1.05);
      g.lineWidth = .08; g.beginPath(); g.moveTo(.12, .22); g.lineTo(1.18, 1.23); g.moveTo(1.18, .22); g.lineTo(.12, 1.23); g.stroke();
      g.fillStyle = '#fbfdff'; g.beginPath(); g.moveTo(0, .2); g.quadraticCurveTo(.3, 0, .65, .06); g.quadraticCurveTo(1, 0, 1.3, .2); g.quadraticCurveTo(1.1, .34, .9, .24); g.quadraticCurveTo(.6, .36, .4, .24); g.quadraticCurveTo(.2, .34, 0, .2); g.fill();
    }),
    cabin: sprite(4.4, 3.8, 60, g => {
      g.fillStyle = '#6d4528'; g.fillRect(3.1, .5, .5, 1.1); g.fillStyle = '#fff'; g.fillRect(3.02, .42, .66, .16);
      for (let i = 0; i < 6; i++) { g.fillStyle = i & 1 ? '#8b5a34' : '#9d683e'; g.fillRect(.6, 1.9 + i * .32, 3.2, .32); }
      g.fillStyle = '#7d4f2c'; g.beginPath(); g.moveTo(.6, 1.95); g.lineTo(2.2, .7); g.lineTo(3.8, 1.95); g.fill();
      g.fillStyle = '#fbfdff'; g.beginPath(); g.moveTo(.1, 2.12); g.lineTo(2.2, .3); g.lineTo(4.3, 2.12); g.lineTo(4.05, 2.3); g.lineTo(2.2, .78); g.lineTo(.35, 2.3); g.fill();
      g.fillStyle = '#5a3018'; g.fillRect(1.85, 2.65, .75, 1.15); g.fillStyle = '#ffd54a'; g.beginPath(); g.arc(2.45, 3.25, .05, 0, 6.283); g.fill();
      for (const x of [.9, 2.85]) { g.fillStyle = '#ffd873'; g.fillRect(x, 2.4, .65, .6); g.strokeStyle = '#fff'; g.lineWidth = .07; g.strokeRect(x, 2.4, .65, .6); g.beginPath(); g.moveTo(x + .325, 2.4); g.lineTo(x + .325, 3); g.moveTo(x, 2.7); g.lineTo(x + .65, 2.7); g.stroke(); }
      g.strokeStyle = '#2f8f57'; g.lineWidth = .1; g.beginPath(); g.arc(2.22, 2.42, .15, 0, 6.283); g.stroke(); g.fillStyle = '#e02f3c'; g.beginPath(); g.arc(2.22, 2.57, .06, 0, 6.283); g.fill();
      g.fillStyle = '#ffd873'; g.beginPath(); g.arc(2.2, 1.45, .2, 0, 6.283); g.fill();
    }),
    lamp: sprite(1, 3.3, 80, g => {
      g.fillStyle = '#2c3344'; g.fillRect(.45, .9, .1, 2.4); g.fillRect(.32, 3.1, .36, .2); g.fillRect(.3, .82, .4, .08);
      g.fillStyle = '#ffe08a'; g.beginPath(); g.moveTo(.3, .3); g.lineTo(.7, .3); g.lineTo(.62, .82); g.lineTo(.38, .82); g.fill(); g.strokeStyle = '#2c3344'; g.lineWidth = .05; g.stroke();
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(.2, .32); g.quadraticCurveTo(.5, -.02, .8, .32); g.fill();
      g.fillStyle = '#d62839'; g.beginPath(); g.moveTo(.5, 1.15); g.lineTo(.2, 1.02); g.lineTo(.2, 1.3); g.closePath(); g.moveTo(.5, 1.15); g.lineTo(.8, 1.02); g.lineTo(.8, 1.3); g.closePath(); g.fill();
    }),
    igloo: sprite(3, 1.8, 70, g => {
      const l = g.createLinearGradient(0, 0, 3, 0), at = r => Math.sqrt(1.56 - r * r); l.addColorStop(0, '#fbfdff'); l.addColorStop(1, '#b9d3ea'); g.fillStyle = l; g.beginPath(); g.arc(1.3, 1.8, 1.25, Math.PI, 0); g.fill();
      g.strokeStyle = 'rgba(110,150,195,.6)'; g.lineWidth = .04;
      for (const r of [.45, .85]) { g.beginPath(); g.moveTo(1.3 - at(r), 1.8 - r); g.lineTo(1.3 + at(r), 1.8 - r); g.stroke(); }
      for (const [x, a, b] of [[.7, 0, .45], [1.3, .45, .85], [.6, .45, .85], [1, .85, 1.2]]) { g.beginPath(); g.moveTo(x, 1.8 - a); g.lineTo(x, 1.8 - b); g.stroke(); }
      for (const [x, r, c] of [[2.1, .7, '#dfeaf6'], [2.15, .45, '#ffcf6b'], [2.15, .3, '#a8712c']]) { g.fillStyle = c; g.beginPath(); g.arc(x, 1.8, r, Math.PI, 0); g.fill(); }
    }),
    tent: sprite(3, 1.9, 70, g => {
      g.fillStyle = '#c45a18'; g.beginPath(); g.moveTo(1.2, .1); g.lineTo(2.9, 1.5); g.lineTo(2.4, 1.85); g.fill(); g.fillStyle = '#e8792f'; g.beginPath(); g.moveTo(1.2, .1); g.lineTo(2.4, 1.85); g.lineTo(.05, 1.85); g.fill();
      g.fillStyle = '#5b2a10'; g.beginPath(); g.moveTo(1.2, .6); g.lineTo(1.6, 1.85); g.lineTo(.8, 1.85); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = .1; g.beginPath(); g.moveTo(.05, 1.8); g.lineTo(1.2, .08); g.lineTo(2.9, 1.48); g.stroke();
    }),
    sign: sprite(1.6, 2, 80, g => {
      g.fillStyle = '#7a5230'; g.fillRect(.72, .5, .16, 1.5); g.fillStyle = '#ffc933'; g.beginPath(); g.moveTo(.8, .04); g.lineTo(1.52, .72); g.lineTo(.8, 1.4); g.lineTo(.08, .72); g.closePath(); g.fill(); g.strokeStyle = '#3a2a10'; g.lineWidth = .06; g.stroke();
      g.fillStyle = '#3a2a10'; g.beginPath(); g.moveTo(.45, .5); g.lineTo(1.18, .98); g.lineTo(.45, .98); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(.8, .08, .22, .07, 0, 0, 6.283); g.fill();
    }),
    pylon: sprite(2.2, 7, 40, g => {
      g.strokeStyle = '#5c6b80'; g.lineWidth = .3; g.beginPath(); g.moveTo(1.1, 7); g.lineTo(1.1, .4); g.stroke(); g.lineWidth = .18; g.beginPath(); g.moveTo(.1, .4); g.lineTo(2.1, .4); g.stroke();
      g.strokeStyle = '#8796ab'; g.lineWidth = .08; g.beginPath(); g.moveTo(1.02, 7); g.lineTo(1.02, .4); g.stroke(); g.fillStyle = '#fff'; g.fillRect(.1, .22, 2, .12);
      g.fillStyle = '#2f3a4a'; for (const x of [.2, 2]) { g.beginPath(); g.arc(x, .5, .12, 0, 6.283); g.fill(); }
    }),
     deer: sprite(2.8, 2.6, 80, g => reindeer(g)),
  };
  for (const [k, [w, h, f]] of Object.entries({ ...TREE_ART, ...HOME_ART })) BASE[k] = sprite(w, h, k.startsWith('home') ? 56 : 76, f);
  for (let i = 0; i < 3; i++) BASE['snowman' + i] = sprite(2, 2.3, 80, g => snowman(g, i)); // 礼帽、毛线帽、小水桶
  [[0, 0], [1, 0], [1, 1]].forEach(([s, w], i) => BASE['penguin' + i] = sprite(1.2, 1.4, 90, g => penguinStand(g, s, w))); // 第三张是挥着翅膀的
  const SLIDE = 6; for (let i = 0; i < SLIDE; i++) BASE['penguinSlide' + i] = sprite(1.7, 1, 90, g => penguinSlide(g, i / SLIDE));
  BASE.xtree = sprite(2.6, 3.8, 76, litTree); // 路边的圣诞树也用手绘的彩灯树
  const GALLOP = 10; for (let i = 0; i < GALLOP; i++) BASE['deer' + i] = sprite(2.8, 2.6, 80, g => reindeer(g, i / GALLOP)); // 奔跑的一圈动作
  const GLOWING = { cabin: .35, lamp: 0, igloo: .5, crystal: .35, xtree: .4, deer: .5, penguin: .45, snowman: .5, sign: .5, cane: .4 }; // 夜里不要染得太暗的东西
  const PICKS = { gift: emoji('🎁', .95), star: emoji('⭐', .95), candy: emoji('🍬', .95) };
  const halo = c => sprite(2, 2, 48, g => { const l = g.createRadialGradient(1, 1, 0, 1, 1, 1); l.addColorStop(0, c + 'cc'); l.addColorStop(1, c + '00'); g.fillStyle = l; g.fillRect(0, 0, 2, 2); });
  const HALO = { gold: halo('#ffd65a'), pink: halo('#ff78b4'), ice: halo('#6fe0ff') };
  const glow = (h, x, y, r) => ctx.drawImage(HALO[h].c, x - r, y - r, r * 2, r * 2);
  const SP = {}; let tintKey = '';
  function tintSprites() { tintKey = themeKey; } // 换景时只记下来，贴图第一次用到时再染色，免得一下子卡住
  function spr(k) {
    const b = BASE[k]; if (!b) return null;
    const s = SP[k] || (SP[k] = { c: document.createElement('canvas'), m: document.createElement('canvas'), w: b.w, h: b.h }); if (s.key === tintKey) return s; s.key = tintKey;
    s.c.width = b.c.width; s.c.height = b.c.height; const g = s.c.getContext('2d'), base = k.replace(/(Slide)?\d+$/, ''), a = base === 'deer' ? GLOWING.deer : k.startsWith('home') ? .35 : k === 'treeLit' ? .3 : base in GLOWING ? GLOWING[base] : 1;
    g.drawImage(b.c, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = theme.a * a; g.fillStyle = theme.tint; g.fillRect(0, 0, s.c.width, s.c.height);
    s.m.width = Math.ceil(s.c.width / 3); s.m.height = Math.ceil(s.c.height / 3); s.m.getContext('2d').drawImage(s.c, 0, 0, s.m.width, s.m.height); // 远处用三分之一大的小图
    return s;
  }

  // ---------- 声音：开关和背景音乐在 shared/ 里，这里只写自己的音效 ----------
  const snd = Kit.sound(panel), { seq, toggleHtml } = snd;
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  const sfx = {
    hop: () => seq([330, 440], .05, 'sine', .12),
    ramp: () => seq([330, 440, 587, 784], .05, 'triangle', .14),
    flip: n => seq([523 + n * 110, 784 + n * 110], .05, 'sine', .12),
    land: n => seq([659, 784, 988, 1175].slice(0, 2 + n), .06),
    gift: n => { const m = [72, 74, 76, 79, 81, 84][Math.min(n, 5)]; seq([hz(m)], .07); },
    star: () => seq([988, 1319], .06),
    near: () => seq([880], .04, 'sine', .08),
    boost: () => seq([392, 523, 659], .05, 'square', .05),
    dash: () => seq([392, 523, 659, 784, 1047], .06, 'square', .07),
    smash: () => seq([200, 130], .05, 'square', .08),
    crash: () => seq([160, 110, 80], .08, 'sawtooth', .12),
    roar: () => seq([98, 87, 92, 78, 65], .13, 'sawtooth', .12),
    town: () => seq([523, 659, 784, 1047, 1319, 1568, 2093], .09),
    over: () => seq([392, 330, 262, 196], .18),
  };

  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

  // ---------- 状态 ----------
  // menu / play / pause / caught 被抓住的动画 / over
  let state = 'menu', G = null, pops = [], sparks = [], banner = null, shake = 0;
  const keys = {};
  function fresh(demo) {
    G = { d: 0, v: 8, x: 0, tx: 0, vx: 0, h: 0, vh: 0, air: 0, big: false, flip: 0, flips: 0, queue: 0, spin: 0, tumble: 0, safeT: 0,
      gap: GAP_MAX, awake: false, dash: 0, dashT: 0, boostT: 0, bonus: 0, gifts: 0, allFlips: 0, chain: 0, chainT: 0, town: false, warned: false, lastHome: '', wakeT: 0, zone: 0, endT: 0,
      ter: Array(OFF).fill(0), slp: Array(OFF).fill(0), cur: 0, want: 0, secEnd: 0, secs: [], crests: [], hill: 0, up: false, cues: { steep: 0, climb: 0 },
      objs: [], trail: [], nextZ: 34, sideZ: -4, lane: 2, last: '', demo, yx: 0, best: store.get('xmas-ski-best'), bestD: store.get('xmas-ski-dist') };
    pops = []; sparks = []; banner = null; shake = 0; themeKey = ''; setTheme(0); extend(300); pitch = 0;
    if (!demo && !G.best) tutorial();
    spawn();
  }
  function newGame() { fresh(false); play(); syncHud(true); if (Coins.use('rocket')) charge(100); else if (G.best) setBanner(ZONES[0].n); }
  const score = () => Math.floor(G.d) + G.bonus;

  // ---------- 地形：每米记一个高度，坡度慢慢过渡 ----------
  // 特殊路段 [起点, 终点, 种类, 坡度]，按每段雪景里的位置写；中间用陡坡、上坡、缓坡填满
  const PIECES = [
    [[330, 395, 'bridge', -.06]],
    [[170, 250, 'lake', 0], [420, 490, 'bridge', -.06]],
    [[110, 230, 'canyon', -.2], [400, 475, 'bridge', -.08]],
    [[120, 250, 'village', -.07], [390, 480, 'tunnel', -.2]],
    [[90, 185, 'lake', 0], [290, 400, 'tunnel', -.22]],
  ];
  const PIECE_TIP = { bridge: '🌉 过木桥，路变窄了', lake: '🧊 结冰的湖面，会打滑', canyon: '⛰️ 雪山峡谷', village: '🏘️ 山间小村', tunnel: '❄️ 穿过冰洞' };
  const HILLS = [['steep', -.3, 70, 110], ['flat', 0, 18, 28], ['climb', .17, 34, 46], ['mid', -.15, 40, 70], ['steep', -.3, 60, 90], ['climb', .17, 32, 42], ['steep', -.32, 80, 120], ['flat', 0, 16, 24], ['mid', -.14, 40, 60], ['climb', .16, 30, 40]];
  const OFF = 20; // 数组从 -20 米开始记，镜头在雪橇后面也有地面
  function ht(z) { const p = clamp(z + OFF, 0, G.ter.length - 1.01), i = Math.floor(p); return lerp(G.ter[i], G.ter[i + 1], p - i); }
  const slope = z => G.slp[clamp(Math.floor(z + OFF), 0, G.slp.length - 1)] || 0;
  const pace = z => cruise(z) * (1 - slope(z) * 1.1); // 下坡快，上坡慢
  const styleAt = z => { for (const s of G.secs) if (z >= s.a && z < s.b) return s.k; return ''; };
  // 雪道半宽，过桥时变窄
  const lim = z => { let w = TRACK; for (const s of G.secs) if (s.k === 'bridge') w = Math.min(w, lerp(3.2, TRACK, clamp(Math.max(s.a - z, z - s.b, 0) / 14, 0, 1))); return w; };
  function nextPiece(z) {
    for (let i = Math.floor(z / ZONE), n = 0; n < 3; i++, n++) {
      const list = i === 4 ? [...PIECES[4], [530, 660, 'village', -.07]] : PIECES[i % 5]; // 圣诞小镇在 3000 米
      for (const [a, b, k, s] of list) if (i * ZONE + b > z) return { a: i * ZONE + a, b: i * ZONE + b, k, s };
    }
  }
  function nextSection(z) {
    if (z < WAKE) { [G.want, G.secEnd] = z < 12 ? [0, 12] : z < 190 ? [-.17, 190] : [0, WAKE]; return; }
    const p = nextPiece(z);
    if (z >= p.a) {
      G.secs.push(p); G.want = p.s; G.secEnd = p.b; put('cue', 0, p.a - 14, { text: PIECE_TIP[p.k], big: true });
      if (p.k === 'tunnel') for (let q = Math.ceil(p.a / 4) * 4; q <= p.b; q += 4) put('ring', 0, q, { side: true });
      return;
    }
    let h = HILLS[G.hill++ % HILLS.length]; if (h[0] === 'climb' && p.a - z < 60) h = HILLS[3];
    G.want = h[1]; G.secEnd = Math.min(p.a, z + rand(h[2], h[3])); if (p.a - G.secEnd < 15) G.secEnd = p.a;
    if (h[0] === 'steep' && G.cues.steep++ < 3) put('cue', 0, z + 6, { text: '⬇️ 陡坡，加速！' });
    if (h[0] === 'climb' && G.cues.climb++ < 3) put('cue', 0, z + 4, { text: '⬆️ 上坡，雪怪要追近了' });
  }
  const crestV = v => clamp(v * .3, 5, 8);
  function extend(to) {
    while (G.ter.length - OFF < to) {
      const z = G.ter.length - OFF; if (z >= G.secEnd) nextSection(z);
      G.cur += (G.want - G.cur) * .1; G.slp.push(G.cur); G.ter.push(G.ter[G.ter.length - 1] + G.cur);
      if (G.want > .1) G.up = true;
      else if (G.up && G.cur <= .02) { // 翻过坡顶会自然腾空，后面留一段空地给人落脚
        G.up = false; if (styleAt(z)) continue;
        const v = cruise(z) * .9, u = crestV(v), x = LANE[G.lane]; G.crests.push({ z, len: v * 1.5 }); put('crest', 0, z);
        [.25, .45, .65].forEach((t, i) => pickup(i === 1 ? 'star' : 'gift', x, z + v * t, u * t - GRAV * t * t / 2 + .6));
      }
    }
  }

  // ---------- 造雪道 ----------
  // 五条道；G.lane 是「安全道」，每排最多挪一条，障碍不会放在上面，所以总有路可走
  const LANE = [-4, -2, 0, 2, 4];
  // w 碰撞半宽，h 高度（跳得比它高就能越过）
  const KIND = {
    tree: { w: .5, h: 2.5 }, dead: { w: .4, h: 2.4 }, rock: { w: .72, h: .62 }, stump: { w: .5, h: .55 }, snowman: { w: .55, h: 1.25 }, crystal: { w: .6, h: 1.8 }, cane: { w: .35, h: 2.2 }, crate: { w: .6, h: 1.1 },
    hole: { w: .95, h: .12 }, fence: { w: 1, h: .55 }, log: { w: 1, h: .5 }, crack: { w: 1, h: .12 }, ball: { w: .85, h: 1.7 }, deer: { w: .75, h: 1.6 }, penguin: { w: .45, h: .9 },
  };
  const HIT = { tree: '撞树了！', dead: '撞上枯树了！', rock: '撞石头了！', stump: '撞上树桩了！', snowman: '撞雪人了！', crystal: '撞上冰晶了！', cane: '撞上糖果杖了！', crate: '撞上木箱了！', hole: '掉进冰窟窿了！', fence: '撞上栅栏了！', log: '绊倒了！', crack: '卡进缝里了！', ball: '被雪球砸中了！', deer: '撞上驯鹿了！', penguin: '撞上企鹅了！' };
  // 每段雪景的单个障碍、横在路上的障碍、特别花样；SMIX 是特殊路段里的障碍
  const MIX = [['tree', 'tree', 'rock', 'rock', 'stump', 'snowman'], ['tree', 'tree', 'tree', 'stump', 'stump', 'rock'], ['rock', 'rock', 'dead', 'dead', 'crystal', 'stump'], ['snowman', 'snowman', 'cane', 'cane', 'tree', 'crate'], ['crystal', 'crystal', 'crystal', 'rock', 'snowman', 'tree']];
  const SMIX = { lake: ['hole', 'hole', 'crystal'], tunnel: ['crystal', 'crystal', 'rock'], canyon: ['rock', 'rock', 'dead', 'crystal'], village: ['snowman', 'cane', 'crate'], bridge: ['crate'] };
  const BLOCKS = [['log', 'crack'], ['log', 'log', 'fence'], ['crack', 'log'], ['fence', 'log'], ['crack', 'crack', 'fence']];
  const SPECIAL = [['fence', 'penguin'], ['deer', 'deer', 'fence'], ['ball', 'ball', 'fence'], ['deer', 'fence', 'penguin'], ['penguin', 'penguin', 'ball']];
  const zoneOf = z => Math.max(0, Math.floor(z / ZONE)) % 5;
  // 每段雪景的树和房子品种；雪道上的树只用窄的，宽的冷杉、阔叶树只种在路边
  const WOODS = [['tree0', 'tree1', 'treeSpruce', 'treeSpruce', 'treeSnow', 'treeBirch', 'treeFir'], ['tree0', 'tree1', 'tree2', 'treeFir', 'treeFir', 'treeSpruce', 'treeBirch'], ['treeLarch', 'treeLarch', 'treeBirch', 'treeRowan', 'tree2', 'treeSpruce'], ['treeSnow', 'treePuff', 'treeSpruce', 'tree0', 'treeLit', 'treeRowan'], ['treeFrost', 'treeFrost', 'treeSnow', 'treeSpruce', 'treePuff', 'tree1']];
  const VILLAGE_WOODS = ['treeLit', 'treePuff', 'treeSnow', 'treeRowan', 'treeSpruce'], WIDE_TREE = { treeFir: 1, treeRowan: 1, treePuff: 1 };
  const HOMES = [['cabin', 'homeA', 'homeRed', 'homeA'], ['cabin', 'homeStone', 'homeA', 'cabin'], ['homeMill', 'homeStone', 'cabin'], ['homeTimber', 'homeRed', 'cabin', 'homeStone', 'homeGinger'], ['homeA', 'homeRed', 'homeStone']];
  const VILLAGE = ['homeTimber', 'homeTimber', 'homeGinger', 'homeChapel', 'homeStall', 'homeRed', 'homeStone', 'cabin', 'homeA'];
  function species(k, z, side) {
    if (k === 'tree') { const v = styleAt(z) === 'village', list = v ? VILLAGE_WOODS : WOODS[zoneOf(z)]; let s; do s = pick(list); while (!side && WIDE_TREE[s]); return s; }
    let s; do s = pick(styleAt(z) === 'village' ? VILLAGE : HOMES[zoneOf(z)]); while (s === G.lastHome); return G.lastHome = s;
  }
  const put = (k, x, z, o) => {
    const it = { k, x, z, ...KIND[k], ...o };
    if (k === 'snowman') it.s = 'snowman' + Math.floor(Math.random() * 3);
    if (k === 'penguin' && !it.mv) { it.s = pick(['penguin0', 'penguin1']); it.wave = it.s === 'penguin1' && Math.random() < .6; it.flip = Math.random() < .5; }
    if (k === 'tree' || k === 'home') { it.s = species(k, z, it.side); if (it.side) { it.flip = Math.random() < .5; if (k === 'tree' && !it.size) it.size = rand(.82, 1.3); } }
    G.objs.push(it); return it;
  };
  const pickup = (k, x, z, y = .7) => put(k, x, z, { pick: true, y });
  const trio = (x, z, v) => [-.12, 0, .12].forEach(t => pickup('gift', x, z + v * t));
  const obstacle = (lane, z, st) => put(pick(SMIX[st] || MIX[zoneOf(z)]), LANE[lane] + (st === 'bridge' ? 0 : rand(-.3, .3)), z + rand(-1.2, 1.2));
  const bar = (z, k) => put(k || pick(BLOCKS[zoneOf(z)]), 0, z, { w: lim(z) + .3, bar: true });
  // 从 z 开始 n 米没有坡顶，也不换路段，才放得下长花样
  const open = (z, n) => !G.secs.some(s => s.a < z + n && s.b > z) && !G.crests.some(c => c.z < z + n + 6 && c.z + c.len > z);
  function ramp(z, v) {
    const x = LANE[G.lane], T = 2 * FLY / GRAV, zi = zoneOf(z);
    put('ramp', x, z);
    [.22, .4, .6, .78].forEach((k, i) => { const t = T * k; pickup(i === 1 || i === 2 ? 'star' : 'gift', x, z + v * t, FLY * t - GRAV * t * t / 2 + .5); });
    // 跳台后面的一排障碍，飞过去；没上跳台的人可以从空出来的一条道绕
    const hole = G.lane < 2 ? G.lane + 1 : G.lane > 2 ? G.lane - 1 : pick([1, 3]);
    LANE.forEach((_, i) => i !== hole && put(['tree', 'tree', 'dead', 'snowman', 'crystal'][zi], LANE[i], z + v * T * .5 + rand(-.6, .6)));
    return v * T;
  }
  function tutorial() {
    const tip = (z, text) => put('tip', 0, z, { text });
    tip(24, '👆 左右滑动，躲开松树'); put('tree', 0, 62); put('tree', -2, 62); put('tree', 4, 82); put('tree', 2, 82); [0, 1, 2].forEach(i => pickup('gift', 2.4 - i * 1.1, 66 + i * 5));
    tip(92, '点一下，跳过木头'); bar(122, 'log'); [0, 1, 2].forEach(i => pickup('gift', 0, 128 + i * 3)); bar(156, 'log');
    tip(166, '冲上跳台，空中点一下做空翻！'); G.lane = 2; ramp(204, 18);
    G.nextZ = 256;
  }
  function row() {
    const z = G.nextZ, top = G.crests.find(c => z > c.z - 7 && z < c.z + c.len); if (top) { G.nextZ = top.z + top.len; return; }
    const st = styleAt(z), narrow = lim(z) < 4.4, k = hard(z), v = pace(z), beat = v * (1.12 - .36 * k), zi = zoneOf(z), lo = narrow ? 1 : 0, hi = narrow ? 3 : 4;
    G.lane = clamp(G.lane + pick([-1, 0, 1]), lo, hi);
    const x = LANE[G.lane], free = []; for (let i = lo; i <= hi; i++) if (i !== G.lane) free.push(i);
    const bag = z < 90 ? ['scatter']
      : narrow ? ['scatter', 'scatter', 'bar']
      : st === 'tunnel' || st === 'lake' ? ['scatter', 'scatter', 'scatter', 'bar', 'penguin']
      : st ? ['scatter', 'scatter', 'scatter', 'bar', 'boost', 'fence']
      : ['scatter', 'scatter', 'scatter', 'bar', 'bar', 'ramp', 'ramp', 'boost', 'gate', ...SPECIAL[zi], ...(zi === 1 ? ['gate'] : [])];
    let p = pick(bag); if (p === G.last && p !== 'scatter') p = 'scatter'; G.last = p;
    if ((p === 'ramp' && !open(z - 4, v * 2)) || (p === 'gate' && !open(z, v * 2.4))) p = 'scatter';
    if (p === 'bar') {
      bar(z, st === 'lake' || st === 'bridge' || st === 'tunnel' ? 'crack' : ''); [-.12, 0, .12].forEach(t => pickup('gift', x, z + v * t, 1.35 - Math.abs(t) * 2));
      if (k > .35 && Math.random() < .5 && open(z, v * 1.3)) { bar(z + v * .95); G.nextZ += beat * 1.95; } else G.nextZ += beat;
    } else if (p === 'ramp') {
      G.nextZ += ramp(z, v) + v * .55;
    } else if (p === 'gate') { // 两排东西夹出一条弯道
      const n = 5 + Math.floor(k * 3), dir = x > 1 ? -1 : x < -1 ? 1 : pick([-1, 1]), half = 2.1 - .35 * k, amp = 1.6, what = ['tree', 'tree', 'dead', 'cane', 'crystal'][zi];
      for (let i = 0; i < n; i++) {
        const cx = x + dir * amp * Math.sin(i / (n - 1) * Math.PI), zz = z + i * v * .27;
        for (const s of [-1, 1]) { const tx = cx + s * half; if (Math.abs(tx) < TRACK + .4) put(what, tx, zz); }
        if (i % 2) pickup('gift', cx, zz);
      }
      G.nextZ += (n - 1) * v * .27 + beat;
    } else if (p === 'boost') {
      put('boost', x, z); [.35, .5, .65].forEach(t => pickup('gift', x, z + v * t)); G.nextZ += beat * 1.1;
    } else if (p === 'fence') { // 栅栏留一个口，可以钻口子，也可以跳过去
      for (const [a, b] of [[0, G.lane - 1], [G.lane + 1, 4]]) if (b >= a) put('fence', (LANE[a] + LANE[b]) / 2, z, { w: b - a + .95 });
      trio(x, z, v); G.nextZ += beat;
    } else if (p === 'deer') { // 驯鹿横穿雪道
      const s = pick([-1, 1]), at = v * rand(1.6, 2.2); for (let i = 0; i < 2; i++) put('deer', s * (7.5 + i * 2.4), z + i * 1.5, { mv: true, vx: -s * 4.6, vz: 0, at });
      pickup('star', x, z + v * .3); G.nextZ += beat;
    } else if (p === 'ball') { // 大雪球从坡上滚下来，边滚边左右弹
      for (const s of Math.random() < .3 + k * .5 ? [-1, 1] : [pick([-1, 1])]) put('ball', s * rand(1.6, 3.4), z + rand(-2, 2), { mv: true, vx: s * rand(1.6, 2.6), vz: 6, at: 55 });
      trio(x, z + v * .5, v); G.nextZ += beat + 12;
    } else if (p === 'penguin') { // 企鹅趴着往下滑，比你慢，要超车
      for (const i of free.slice().sort(() => Math.random() - .5).slice(0, st ? 2 : 3)) put('penguin', LANE[i], z + rand(-3, 3), { mv: true, vx: 0, vz: 7, at: 60 });
      trio(x, z, v); G.nextZ += beat + 14;
    } else {
      const n = narrow ? 1 + (Math.random() < k * .7) : 2 + (Math.random() < .3 + k * .6) + (Math.random() < k * .55);
      for (let i = 0; i < n; i++) obstacle(free.splice(Math.floor(Math.random() * free.length), 1)[0], z, narrow ? 'bridge' : st);
      const r = Math.random();
      if (r < .42) trio(x, z, v); else if (r < .52) pickup('candy', x, z); else if (r < .6) pickup('star', x, z);
      G.nextZ += beat;
    }
  }
  // 路边的风景，每段雪景和每种路段都不一样
  function scenery(z) {
    const st = styleAt(z), zi = zoneOf(z), n = Math.round(z / 3.4);
    const side = (k, s, a, b, o) => put(k, s * rand(a, b), z + rand(-1, 1), { side: true, ...o });
    if (st === 'bridge' || st === 'canyon' || lim(z) < 4) return;
    if (st === 'village') {
      if (n % 4 === 0) put('garland', 0, z, { side: true });
      for (const s of [-1, 1]) {
        const m = (n + (s > 0)) % 3; if (m === 0) side('home', s, 9.4, 10.6); else if (m === 1) side(pick(['lamp', 'lamp', 'xtree', 'snowman']), s, 6.5, 7);
        if (Math.random() < .5) side('tree', s, 13, 19);
      }
      return;
    }
    for (const s of [-1, 1]) {
      const r = Math.random();
      if (st === 'tunnel') { if (r < .5) side('crystal', s, 6, 6.5, { size: rand(.7, 1.3) }); }
      else if (st === 'lake') { if (r < .1) side('igloo', s, 8.5, 12); else if (r < .2) side('penguin', s, 6.8, 9); else if (r < .55) side('tree', s, 11, 19); else if (r < .7) side('crystal', s, 7, 11); }
      else if (zi === 0) { if (r < .36) { side('tree', s, 7, 17); side('tree', s, 9, 19); } else if (r < .46) side('rock', s, 7, 13, { size: rand(1.4, 2.6) }); else if (r < .53) side('home', s, 11, 15); else if (r < .57) side('sign', s, 6.7, 7.2); }
      else if (zi === 1) { side('tree', s, 6.6, 10); side('tree', s, 9, 18); if (r < .06) side('home', s, 9.5, 11.5); else if (r < .13) side('tent', s, 7.6, 9); else if (r < .2) side('stump', s, 6.5, 8, { size: 1.4 }); else if (r < .24) side('deer', s, 6.8, 8.5); }
      else if (zi === 2) { if (r < .3) side('dead', s, 6.8, 14, { size: rand(1, 1.5) }); else if (r < .55) side('rock', s, 7, 15, { size: rand(1.6, 3.4) }); else if (r < .7) side('tree', s, 8, 17); else if (r < .74) side('sign', s, 6.7, 7.2); else if (r < .78) side('home', s, 10, 15); }
      else if (zi === 3) { if (r < .42) { side('tree', s, 7.5, 13); side('tree', s, 10, 18); } else if (r < .52) side('home', s, 9.5, 14); else if (r < .6) side('igloo', s, 8, 12); else if (r < .74) side('lamp', s, 6.4, 6.7); else if (r < .8) side('xtree', s, 7.5, 10); }
      else { if (r < .36) side('crystal', s, 6.8, 13, { size: rand(1, 2.4) }); else if (r < .56) side('tree', s, 8, 17); else if (r < .63) side('igloo', s, 8.5, 12); else if (r < .7) side('penguin', s, 6.7, 9); else if (r < .73) side('home', s, 10.5, 15); }
    }
  }
  const LIFT = 34; // 缆车塔的间距，只在第一段雪景里有
  function spawn() {
    const end = G.d + FAR; let add = false; extend(end + 110);
    while (G.nextZ < end) { row(); add = true; }
    while (G.sideZ < end) {
      const z = G.sideZ, k = Math.floor(z / LIFT); scenery(z);
      if (z > 0 && zoneOf(z) === 0 && k !== Math.floor((z - 3.4) / LIFT)) {
        const more = zoneOf((k + 1) * LIFT) === 0; put('pylon', 9.5, k * LIFT, { side: true, more });
        if (more) for (const f of [.3, .72]) put('gondola', 9.5, (k + f) * LIFT, { side: true, f, tower: k });
      }
      G.sideZ += 3.4; add = true;
    }
    if (!G.arch && TOWN < end) { G.arch = true; put('arch', 0, TOWN); }
    if (add) G.objs.sort((a, b) => a.z - b.z);
    while (G.secs.length && G.secs[0].b < G.d - 40) G.secs.shift();
    while (G.crests.length && G.crests[0].z + G.crests[0].len < G.d - 20) G.crests.shift();
  }

  // ---------- 操作 ----------
  // 地上点一下是小跳，从跳台飞起来以后点一下是空翻
  function act() {
    if (state !== 'play' || G.tumble > 0) return;
    if (!G.air) { G.h = .01; G.vh = HOP; G.air = 1; G.big = false; sfx.hop(); return; }
    if (!G.big) return;
    if (G.big === 2 && !G.flip && (G.vh + Math.sqrt(G.vh * G.vh + 2 * GRAV * G.h)) / GRAV < FLIP_T * .9) return; // 坡顶的腾空时间短，来不及就不翻
    if (G.flip > 0) { if (G.flip > .35) G.queue = 1; return; }
    G.flip = .001; sfx.flip(G.flips);
  }
  let drag = null;
  cv.addEventListener('pointerdown', e => {
    if (state !== 'play' || e.button > 0) return;
    if (e.pointerType === 'mouse') { act(); return; }
    if (drag) { act(); return; } // 一只手滑动时，另一只手点一下
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), up: false };
    G.tx = G.x; try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  });
  cv.addEventListener('pointermove', e => {
    if (state !== 'play') return;
    if (e.pointerType === 'mouse') { G.tx = clamp((e.clientX - W / 2) / Math.min(W / 2, U * 5.5) * TRACK, -TRACK, TRACK); return; }
    if (!drag || drag.id !== e.pointerId) return;
    G.tx = clamp(G.tx + (e.clientX - drag.x) / U * 1.35, -TRACK, TRACK);
    if (e.clientY < drag.y - 1) { if (!drag.up && drag.y0 - e.clientY > 42) { drag.up = true; act(); } } // 往上一划也能跳
    else if (e.clientY > drag.y + 1) { drag.up = false; drag.y0 = e.clientY; }
    drag.x = e.clientX; drag.y = e.clientY;
  });
  const lift = e => {
    if (!drag || drag.id !== e.pointerId) return;
    const tap = e.type === 'pointerup' && !drag.up && performance.now() - drag.t < 240 && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 14;
    drag = null; if (tap) act();
  };
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
  cv.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase(); keys[k] = true;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === 'm') { if (!e.repeat) snd.toggleMusic(); return; }
    if (k === 'p' || k === 'escape') { if (!e.repeat) state === 'play' ? pause() : state === 'pause' && play(); return; }
    if (state !== 'play') return;
    if (k === ' ' || k === 'arrowup' || k === 'w') { e.preventDefault(); if (!e.repeat) act(); }
  });
  window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; if (e.key === ' ' && state === 'play') e.preventDefault(); });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  const hudBtn = (id, f) => { $(id).onclick = e => { e.currentTarget.blur(); f(); }; };
  hudBtn('pauseBtn', () => pause()); hudBtn('musBtn', () => snd.toggleMusic()); hudBtn('mute', () => snd.toggleSfx());

  // ---------- 面板 ----------
  const show = Kit.shower(panel);
  function play() { state = 'play'; drag = null; panel.classList.add('hidden'); if (document.activeElement) document.activeElement.blur(); $('top').classList.remove('hidden'); }
  function pause() {
    if (state !== 'play') return;
    state = 'pause';
    show(`<h2>⏸ 暂停</h2>${toggleHtml()}<div class="btns"><button class="btn" data-act="resume" data-primary>继续</button><button class="btn alt" data-act="new">重新开始</button>${HOME}</div>`);
  }
  function showMenu() {
    state = 'menu'; $('top').classList.add('hidden'); fresh(true);
    const best = store.get('xmas-ski-best'), far = store.get('xmas-ski-dist');
    show(`<h1>🛷 雪橇滑雪 🛷</h1>
      <p>从雪山顶一路冲下去！山上的雪怪被你吵醒了，别让它追上，圣诞小镇就在 ${TOWN} 米外。</p>
      <div class="btns"><button class="btn" data-act="new" data-primary>出发</button>${HOME}</div>${Coins.bag('ski')}
      <ul class="rules"><li>👆 左右滑动，躲开树、石头、雪球和驯鹿</li><li>⬆️ 点一下小跳，跳过木头、栅栏和冰缝</li><li>🌀 从跳台飞起来，空中点一下做空翻，落地前要翻完整</li><li>🚀 捡礼物、做空翻攒满冲刺，一路撞飞障碍</li><li>⛰️ 下坡越滑越快，上坡会变慢，翻过坡顶能飞起来</li><li>👣 撞一次，雪怪就近一截，追上就结束</li></ul>
      ${toggleHtml()}
      <p class="hint">电脑：移动鼠标或 ← → 转向，点击或空格跳跃、空翻，P 暂停，M 开关音乐${best ? `<br>最高分 ${best} · 最远 ${far} 米` : ''}</p>`);
  }
  function gameOver() {
    state = 'over';
    const s = score(), d = Math.floor(G.d), rec = s > G.best;
    if (rec) store.set('xmas-ski-best', s);
    if (d > G.bestD) store.set('xmas-ski-dist', d);
    const coins = Coins.finish('ski', { score: s, dist: d, flips: G.allFlips, gifts: G.gifts });
    show(`<h2>被雪怪抓住啦！</h2>
      <p class="big">${s} 分</p>
      <p>${rec ? '🎉 新纪录！' : `最高分 ${G.best}`}<br>滑了 ${d} 米 · 🎁 ${G.gifts} 个 · 🌀 空翻 ${G.allFlips} 圈<br>${G.town ? '🏘️ 已经到过圣诞小镇，雪怪一路追了过来' : `离圣诞小镇还有 ${TOWN - d} 米`}</p>${coins}${Coins.bag('ski')}
      <div class="btns"><button class="btn" data-act="new" data-primary>再滑一次</button>${HOME}</div>`);
  }
  panel.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const a = b.dataset.act;
    if (a === 'new') newGame();
    else if (a === 'resume') play();
    else snd.click(a);
  });
  const hud = {};
  const text = (id, v) => { if (hud[id] !== v) { hud[id] = v; $(id).textContent = v; } };
  function syncHud() {
    text('score', score()); text('dist', Math.floor(G.d) + ' 米');
    $('yetiIcon').classList.toggle('zz', !G.awake);
    text('gapText', !G.awake ? '雪怪还在睡觉' : `雪怪在身后 ${Math.max(0, Math.ceil(G.gap))} 米`);
    $('gapBar').style.width = clamp(G.gap / GAP_MAX, 0, 1) * 100 + '%'; $('gapBar').className = G.gap < 12 ? 'near' : G.gap < 24 ? 'mid' : '';
    text('dashText', G.dashT > 0 ? '🚀 冲刺中！' : '🚀 冲刺');
    $('dashBar').style.width = (G.dashT > 0 ? G.dashT / DASH_T : G.dash / 100) * 100 + '%';
  }

  // ---------- 更新 ----------
  function setBanner(text, life = 2) { banner = { text, life }; }
  const pop = (text, color = '#ffd54a') => pops.push({ x: px(G.x, PZ), y: py(G.h + 2.1, PZ), text, color, life: 1 });
  function burst(x, y, color, n, sp = 260) {
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = sp * (.25 + Math.random()); sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * .5, life: 1, r: 2 + Math.random() * 4, color: Array.isArray(color) ? pick(color) : color }); }
    if (sparks.length > 320) sparks.splice(0, sparks.length - 320);
  }
  function charge(n) {
    if (G.dashT > 0) return;
    G.dash += n;
    if (G.dash >= 100) { G.dash = 0; G.dashT = DASH_T; setBanner('🚀 极速冲刺！撞飞一切'); sfx.dash(); }
  }
  function crash(why) {
    G.tumble = .75; G.safeT = 2; G.v *= .22; G.vx *= .3; G.flip = G.queue = G.flips = 0; G.boostT = 0; G.chain = 0; if (!still) shake = 1;
    pop(why, '#ff8a8a'); sfx.crash(); burst(px(G.x, PZ), py(G.h + .4, PZ), ['#fff', '#dbe9f8'], 34);
  }
  function land() {
    G.air = 0; G.h = G.vh = 0; burst(px(G.x, PZ), py(0, PZ), '#fff', G.big ? 18 : 6, G.big ? 220 : 120);
    if (!G.big) return;
    if (G.flip > .84) { G.flips++; G.flip = 0; } // 差一点点也算翻完
    if (G.flip > .12) { crash('没翻完，摔了！'); return; }
    G.flip = G.queue = 0;
    if (G.flips) {
      const p = 50 * G.flips * (G.flips + 1); G.bonus += p; G.allFlips += G.flips; charge(12 + 10 * G.flips); G.boostT = Math.max(G.boostT, .5 + .35 * G.flips);
      pop(`${['', '空翻', '两连翻', '三连翻'][G.flips] || G.flips + ' 连翻'}！+${p}`); sfx.land(G.flips);
    }
    G.flips = 0;
  }
  function touch(o) { // 雪橇经过一个物体的瞬间
    const dx = Math.abs(o.x - G.x);
    if (o.k === 'tip') { setBanner(o.text, 3.2); return; }
    if (o.k === 'cue') { if (o.big) setBanner(o.text, 1.7); else pop(o.text, '#bfeeff'); if (slope(o.z + 12) < -.2 && !o.big) sfx.boost(); return; }
    if (o.k === 'crest') { if (!G.air && G.tumble <= 0 && G.v > 13) { G.air = 1; G.big = 2; G.h = .05; G.vh = crestV(G.v); G.flip = G.flips = G.queue = 0; pop('坡顶飞跃！', '#bfeeff'); sfx.hop(); } return; }
    if (o.k === 'arch') { G.town = true; G.bonus += 1000; G.gap = GAP_MAX; setBanner('🏘️ 滑到圣诞小镇啦！+1000', 3.5); sfx.town(); burst(W / 2, H * .4, ['#ff5a5f', '#ffd166', '#4cc9f0', '#80ed99'], 120, 420); return; }
    if (o.pick) {
      if (dx > 1.15 || Math.abs(G.h + .6 - o.y) > 1.5) return;
      o.gone = true; const c = px(o.x, PZ), y = py(o.y, PZ);
      if (o.k === 'gift') { G.gifts++; G.chain = G.chainT > 0 ? G.chain + 1 : 0; G.chainT = 1.2; G.bonus += 10; charge(5); sfx.gift(G.chain); burst(c, y, '#ffd54a', 6, 150); }
      else if (o.k === 'star') { G.bonus += 30; charge(9); pop('+30'); sfx.star(); burst(c, y, '#ffe14a', 12, 200); }
      else { charge(25); G.bonus += 20; pop('🚀 冲刺 +25%'); sfx.star(); burst(c, y, '#ff9ac0', 12, 200); }
      return;
    }
    if (o.k === 'ramp') { if (dx < 1.55 && G.h < .5 && G.tumble <= 0) { G.air = 1; G.big = true; G.h = .9; G.vh = FLY; G.flip = G.flips = G.queue = 0; sfx.ramp(); } return; }
    if (o.k === 'boost') { if (dx < 1.5 && G.h < .4) { G.boostT = 1.6; pop('加速！', '#8fe9ff'); sfx.boost(); } return; }
    if (o.side || !o.h) return;
    const hit = dx < o.w + .38 && G.h < o.h;
    if (o.mv) o.done = true; // 会动的东西只算一次
    if (hit && G.dashT > 0 && o.h < .2) return; // 冲刺时直接飞过冰缝和冰窟窿
    if (hit && G.dashT > 0) { o.gone = true; G.bonus += 20; pop('+20'); sfx.smash(); if (!still) shake = Math.max(shake, .35); burst(px(G.x, PZ), py(1, PZ), o.k === 'tree' ? ['#2c7d50', '#fff'] : ['#fff', '#9aa6b6'], 22, 380); return; }
    if (hit && G.safeT <= 0) { o.gone = !['tree', 'dead', 'cane', 'crack', 'hole'].includes(o.k); crash(HIT[o.k]); return; }
    if (!hit && !o.bar && o.k !== 'fence' && G.h < 1 && dx < o.w + .85 && G.safeT <= 0 && G.dashT <= 0) { G.bonus += 15; charge(4); pop('好险！+15', '#fff'); sfx.near(); }
  }
  function update(dt) {
    const c = cruise(G.d);
    G.tumble = Math.max(0, G.tumble - dt); G.safeT = Math.max(0, G.safeT - dt); G.boostT = Math.max(0, G.boostT - dt); G.chainT = Math.max(0, G.chainT - dt);
    if (G.dashT > 0 && (G.dashT -= dt) <= 0) { G.dashT = 0; G.safeT = Math.max(G.safeT, .8); }
    const hill = slope(G.d), icy = styleAt(G.d) === 'lake' && !G.air, wall = lim(G.d);
    const want = state === 'caught' ? 0 : c * (1 - hill * 1.1) * (G.dashT > 0 ? 1.6 : G.boostT > 0 ? 1.35 : 1);
    G.v += (want - G.v) * Math.min(1, dt * (want > G.v ? (G.dashT > 0 || G.boostT > 0 ? 4 : 1.7) : state === 'caught' ? 6 : 1.5));
    // 转向
    const dir = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0), grip = (G.air ? .6 : 1) * (G.tumble > 0 ? .25 : 1);
    let vx = clamp((G.tx - G.x) * (icy ? 5.5 : 10), -13, 13); if (dir) { vx = dir * 9.5; G.tx = G.x + dir * .5; }
    if (state !== 'play') vx = 0;
    G.vx += (vx * grip - G.vx) * Math.min(1, dt * (icy ? 4.5 : 16)); // 冰面上转向会滑
    G.x = clamp(G.x + G.vx * dt, -wall, wall);
    if (!G.air && Math.abs(G.vx) > 5 && Math.random() < dt * 40) sparks.push({ x: px(G.x, PZ) - Math.sign(G.vx) * U * .4, y: py(0, PZ), vx: -G.vx * 12 + rand(-30, 30), vy: rand(-150, -50), life: .8, r: rand(2, 5), color: '#fff' });
    // 腾空和空翻
    if (G.air) {
      G.h += G.vh * dt; G.vh -= GRAV * dt;
      if (G.flip > 0) { G.flip += dt / FLIP_T; if (G.flip >= 1) { G.flips++; G.flip = 0; if (G.queue && state === 'play') { G.queue = 0; G.flip = .001; sfx.flip(G.flips); } } }
      if (G.h <= 0) land();
    }
    let moved = false;
    for (const o of G.objs) if (o.mv) { // 驯鹿、雪球、企鹅：离得够近才开始动
      if (!o.on && o.z - G.d < o.at) o.on = true; if (!o.on) continue;
      o.x += o.vx * dt; if (o.vz) { o.z += o.vz * dt; moved = true; const e = lim(o.z) - .8; if (Math.abs(o.x) > e) { o.x = Math.sign(o.x) * e; o.vx = -o.vx; } }
    }
    if (moved) G.objs.sort((a, b) => a.z - b.z);
    const from = G.d; G.d += G.v * dt;
    if (state === 'play') for (const o of G.objs) { if (o.z > G.d) break; if (o.z > from && !o.gone && !o.done) touch(o); }
    if (!G.air) G.trail.push({ x: G.x, d: G.d }); else if (G.trail.length && G.trail[G.trail.length - 1]) G.trail.push(null);
    while (G.trail.length && (!G.trail[0] || G.trail[0].d < G.d - PZ)) G.trail.shift();
    if (G.objs.length && G.objs[0].z < G.d - PZ + 1) G.objs = G.objs.filter(o => o.z > G.d - PZ + 1);
    spawn(); setTheme(G.d);
    const zone = Math.floor(G.d / ZONE); if (zone !== G.zone) { G.zone = zone; if (zone % 5) setBanner(ZONES[zone % 5].n); }
    // 雪怪
    if (!G.awake && G.d > WAKE) { G.awake = true; G.wakeT = 2; G.gap = 30; setBanner('👣 雪怪醒了，快跑！', 2.6); sfx.roar(); if (!still) shake = .8; }
    G.wakeT = Math.max(0, G.wakeT - dt);
    if (G.awake && state === 'play') {
      G.gap = Math.min(GAP_MAX, G.gap + (G.v - c * (1 - hill * .95) * Math.min(1.35, .99 + G.d * .00003)) * dt);
      if (G.gap < 12 && !G.warned) { G.warned = true; setBanner('雪怪就在身后！', 1.4); sfx.roar(); } else if (G.gap > 18) G.warned = false;
      if (G.gap <= 0) { state = 'caught'; G.endT = 0; G.air = G.h = G.flip = 0; sfx.roar(); setTimeout(() => sfx.over(), 500); if (!still) shake = 1; }
    }
    G.yx += (G.x - G.yx) * Math.min(1, dt * 3);
    if (state === 'caught') {
      const was = G.endT; G.endT += dt;
      if (was < .5 && G.endT >= .5) { burst(px(G.x, PZ), py(0, PZ), ['#fff', '#dbe9f8'], 46, 360); sfx.crash(); if (!still) shake = 1; }
      if (was < .95 && G.endT >= .95) sfx.roar();
      if (G.endT > 2.6) gameOver();
    }
    syncHud();
  }
  function autopilot(dt) { // 菜单背景：雪橇自己滑
    G.v = 13; G.d += G.v * dt; G.objs = G.objs.filter(o => o.z > G.d - PZ + 1 && (o.side || o.k === 'arch')); spawn(); G.objs = G.objs.filter(o => o.side || o.k === 'arch'); gd = ht(G.d); setTheme(G.d);
    const x = Math.sin(G.d * .06) * 3; G.vx = (x - G.x) / Math.max(dt, .001); G.x = x; G.trail.push({ x, d: G.d }); while (G.trail.length && G.trail[0].d < G.d - PZ) G.trail.shift();
  }

  // ---------- 绘制 ----------
  const stars = Array.from({ length: 80 }, () => ({ x: Math.random(), y: Math.random(), r: .6 + Math.random() * 1.2, t: Math.random() * 6 }));
  const flakes = Array.from({ length: 60 }, () => ({ x: rand(-9, 9), y: rand(0, 11), z: rand(2, 40) }));
  const poly = (pts, color) => { ctx.fillStyle = color; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fill(); };

  function drawSky(t) {
    ctx.save(); ctx.translate(0, HZp - HZ);
    const g = ctx.createLinearGradient(0, 0, 0, HZ * 1.1); g.addColorStop(0, theme.sky[0]); g.addColorStop(1, theme.sky[1]);
    ctx.fillStyle = g; ctx.fillRect(-20, HZ - HZp - 20, W + 40, HZp + 40);
    // 太阳、月亮、云和热气球
    const day = 1 - Math.min(1, theme.star * 1.4), sx = W * .56 - camX * 5 - bend * 40, sy = HZ * .56;
    if (theme.star > .5) { ctx.globalAlpha = (theme.star - .5) * 2; ctx.drawImage(HALO.ice.c, sx - 60, sy - 60, 120, 120); ctx.fillStyle = '#fdf6d8'; ctx.beginPath(); ctx.arc(sx, sy, 20, 0, 6.283); ctx.fill(); ctx.fillStyle = 'rgba(200,190,150,.5)'; for (const [a, b, r] of [[-6, -4, 4], [5, 6, 3], [7, -7, 2]]) { ctx.beginPath(); ctx.arc(sx + a, sy + b, r, 0, 6.283); ctx.fill(); } }
    if (day > 0) {
      ctx.globalAlpha = day; ctx.drawImage(HALO.gold.c, sx - 80, sy - 80, 160, 160); ctx.fillStyle = '#fff3c4'; ctx.beginPath(); ctx.arc(sx, sy, 22, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#fff'; for (let i = 0; i < 5; i++) { const w = W + 260, x = ((hash(i) * w + t * (3 + i) - camX * 8 - bend * 70) % w + w) % w - 130, y = HZ * (.1 + hash(i + 7) * .4), r = 13 + hash(i + 3) * 13; ctx.globalAlpha = day * .6; ctx.beginPath(); ctx.ellipse(x, y, r * 2.4, r * .55, 0, 0, 6.283); ctx.ellipse(x - r * .6, y - r * .4, r, r * .7, 0, 0, 6.283); ctx.ellipse(x + r * .6, y - r * .55, r * 1.2, r * .85, 0, 0, 6.283); ctx.fill(); }
      const bx = W * .24 - camX * 10 - bend * 60, by = HZ * .74 + Math.sin(t * .5) * 6, r = 15; ctx.globalAlpha = day; // 热气球
      for (const [k, c] of [[1, '#d62839'], [.62, '#fff'], [.26, '#2f9d5c']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(bx - r * k * .35, by + r * 1.35); ctx.bezierCurveTo(bx - r * 1.35 * k, by + r * .2, bx - r * 1.1 * k, by - r, bx, by - r); ctx.bezierCurveTo(bx + r * 1.1 * k, by - r, bx + r * 1.35 * k, by + r * .2, bx + r * k * .35, by + r * 1.35); ctx.fill(); }
      ctx.fillStyle = '#7a4a24'; ctx.fillRect(bx - 4, by + r * 1.65, 8, 6); ctx.strokeStyle = '#7a4a24'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(bx - 4, by + r * 1.35); ctx.lineTo(bx - 4, by + r * 1.7); ctx.moveTo(bx + 4, by + r * 1.35); ctx.lineTo(bx + 4, by + r * 1.7); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (theme.star > 0) { ctx.fillStyle = '#fff'; for (const s of stars) { ctx.globalAlpha = theme.star * (.5 + .4 * Math.sin(t * 2 + s.t)); ctx.beginPath(); ctx.arc(s.x * W, s.y * HZ, s.r, 0, 6.283); ctx.fill(); } }
    if (theme.aurora > 0) for (let i = 0; i < 3; i++) {
      ctx.globalAlpha = theme.aurora * .3; const y0 = HZ * (.15 + i * .16), a = ctx.createLinearGradient(0, y0, 0, y0 + HZ * .5); a.addColorStop(0, 'rgba(90,255,190,0)'); a.addColorStop(.35, ['#5affbe', '#4ad8ff', '#b98cff'][i]); a.addColorStop(1, 'rgba(90,255,190,0)');
      ctx.fillStyle = a; ctx.beginPath(); const f = x => Math.sin(x * .006 + t * .35 + i * 2) * 22 + Math.sin(x * .015 - t * .5) * 9;
      ctx.moveTo(0, y0 + f(0)); for (let x = 0; x <= W + 30; x += 30) ctx.lineTo(x, y0 + f(x)); for (let x = W + 30; x >= 0; x -= 30) ctx.lineTo(x, y0 + HZ * .5 + f(x)); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const off = camX * 6 + bend * 60; // 远山随转弯慢慢平移
    for (const [k, col, amp, n] of [[.35, theme.hill, .62, 7], [.8, theme.near, .3, 11]]) {
      const step = Math.max(W, 700) / n, pts = [[-20, HZ + 6]], s0 = Math.floor(off * k / step);
      for (let i = -1; i <= n * 2 + 3; i++) { const id = s0 + (i >> 1), odd = i & 1; pts.push([(id + (odd ? .5 : 0)) * step - off * k, HZ + 4 - HZ * amp * (odd ? .45 + .5 * hash(id + n) : .08 + .16 * hash(id * 3 + n))]); }
      pts.push([W + 20, HZ + 6]); poly(pts, col);
      if (amp > .5) for (let i = 1; i < pts.length - 2; i++) if (pts[i][1] < pts[i - 1][1] && pts[i][1] < pts[i + 1][1]) { // 雪顶
        const [x, y] = pts[i], L = pts[i - 1], R = pts[i + 1], q = (P, f) => [lerp(x, P[0], f), lerp(y, P[1], f)];
        ctx.globalAlpha = .75; poly([[x, y], q(R, .3), [x + step * .04, lerp(y, HZ, .2)], [x - step * .03, lerp(y, HZ, .32)], q(L, .3)], theme.track); ctx.globalAlpha = 1;
      }
    }
    ctx.restore();
  }
  // 地面从远到近一段一段画，坡顶会自然挡住后面的路和景物
  function strip(a, b, t) {
    const za = a - G.d + PZ, zb = b - G.d + PZ, ya = py(0, za), yb = py(0, zb), P = theme.pal, st = styleAt(a + .01), odd = Math.floor(a / 8) & 1;
    const q = clamp(Math.round((slope(a) + .32) * 16), 0, 8), wa = lim(a) + .7, wb = lim(b) + .7, icy = st === 'lake' || st === 'tunnel', fade = clamp((FAR - zb) / 25, 0, 1);
    if (ya > yb + .1) { // 背对镜头的坡面看不见，不用画
      ctx.fillStyle = st === 'bridge' ? P.river : st === 'lake' ? P.iceSide : st === 'tunnel' ? P.caveFloor : P.side[q]; ctx.fillRect(-20, yb - .6, W + 40, ya - yb + 1.2);
      poly([[px(-wa, za), ya + .6], [px(wa, za), ya + .6], [px(wb, zb), yb - .6], [px(-wb, zb), yb - .6]], st === 'bridge' ? P.plank[Math.floor(a / 2) & 1] : icy ? P.ice[odd] : (odd ? P.band : P.track)[q]);
      if (za > 64) { ctx.globalAlpha = clamp((za - 64) / 54, 0, 1) * .55; ctx.fillStyle = theme.haze; ctx.fillRect(-20, yb - .6, W + 40, ya - yb + 1.2); ctx.globalAlpha = 1; }
      if (za < 46) {
        const z = (za + zb) / 2, s = scaleAt(z), y = py(0, z), r = hash(a), r2 = hash(a + .5);
        if (st === 'bridge') { // 木板缝和河里的浮冰
          ctx.strokeStyle = 'rgba(60,35,15,.5)'; ctx.lineWidth = Math.max(1, s * .05);
          for (let p = Math.ceil(a); p < b; p++) { const zz = p - G.d + PZ; ctx.beginPath(); ctx.moveTo(px(-wa, zz), py(0, zz)); ctx.lineTo(px(wa, zz), py(0, zz)); ctx.stroke(); }
          ctx.fillStyle = P.floe; for (const e of [-1, 1]) { ctx.beginPath(); ctx.ellipse(px(e * (6 + r * 9), z), y, s * (.6 + r2), s * .16, 0, 0, 6.283); ctx.fill(); }
        } else if (icy) { // 冰面的裂纹
          const x = (r - .5) * 11; ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = Math.max(1, s * .035);
          ctx.beginPath(); ctx.moveTo(px(x, za), ya); ctx.lineTo(px(x + r2 - .5, z), y); ctx.lineTo(px(x + 1.4 * r2 - .2, zb), yb); if (r2 > .5) { ctx.moveTo(px(x + r2 - .5, z), y); ctx.lineTo(px(x + 1.6, z + .4), py(0, z + .4)); } ctx.stroke();
        } else { // 雪地上的小坑
          ctx.globalAlpha = clamp(1.2 - z / 46, 0, 1); ctx.fillStyle = P.side[Math.min(8, q + 2)];
          for (const [u, v] of [[r, r2], [r2, r]]) { ctx.beginPath(); ctx.ellipse(px((u - .5) * 10, z), y, s * (.12 + v * .3), s * .05, 0, 0, 6.283); ctx.fill(); }
          ctx.globalAlpha = 1;
        }
      }
    }
    ctx.globalAlpha = fade;
    if (st === 'canyon') { // 两边的山壁，高低错落，顶上积雪
      const top = z => 6 + 3 * Math.abs(Math.sin(z * .13)) + 2 * hash(Math.floor(z / 4)), ha = top(a), hb = top(b), w = 7.4, first = a - G.secs.find(s => s.k === 'canyon' && a < s.b).a < 4;
      for (const s of [-1, 1]) {
        const face = (h1, h2, k1, k2, c) => poly([[px(s * w, za), py(h1, za)], [px(s * w, zb), py(h2, zb)], [px(s * w, zb), py(k2, zb)], [px(s * w, za), py(k1, za)]], c);
        if (first) poly([[px(s * w, za), ya], [px(s * 60, za), ya], [px(s * 60, za), py(ha + 4, za)], [px(s * w, za), py(ha, za)]], P.rock[1]);
        face(-.1, -.1, ha, hb, P.rock[Math.floor(hash(Math.floor(a / 4) * 4 + s) * 2.99)]); face(ha * .5, hb * .46, ha * .58, hb * .53, P.rock[3]); face(ha * .25, hb * .28, ha * .29, hb * .33, P.rock[3]);
        poly([[px(s * w, za), py(ha, za)], [px(s * w, zb), py(hb, zb)], [px(s * (w + 14), zb), py(hb + 3, zb)], [px(s * (w + 14), za), py(ha + 3, za)]], P.track[3]);
        face(ha + .05, hb + .05, ha - .75, hb - .45, P.track[1]);
      }
    } else if (st === 'bridge') {
      ctx.lineCap = 'round';
      for (const s of [-1, 1]) {
        const xa = px(s * wa, za), xb = px(s * wb, zb), k = scaleAt(za);
        for (const [h, c] of [[.55, '#8a5a30'], [1.05, '#a06a3a']]) { ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, k * .09); ctx.beginPath(); ctx.moveTo(xa, py(h, za)); ctx.lineTo(xb, py(h, zb)); ctx.stroke(); }
        ctx.strokeStyle = '#6e4522'; ctx.lineWidth = Math.max(1, k * .16); ctx.beginPath(); ctx.moveTo(xa, ya); ctx.lineTo(xa, py(1.2, za)); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(xa, py(1.22, za), k * .15, k * .07, 0, 0, 6.283); ctx.fill();
      }
    } else if (!st && a % 8 === 0) for (const s of [-1, 1]) { // 雪道边的小旗
      const x = px(s * (wa + .1), za), k = scaleAt(za), f = Math.sin(t * 6 + a) * .06; ctx.strokeStyle = '#7a5a3c'; ctx.lineWidth = Math.max(1, k * .06); ctx.beginPath(); ctx.moveTo(x, ya); ctx.lineTo(x, ya - k * 1.25); ctx.stroke();
      poly([[x, ya - k * 1.25], [x + s * k * .55, ya - k * (1.03 + f)], [x, ya - k * .82]], a % 16 ? '#e03b3b' : '#2f9d5c');
    }
    ctx.globalAlpha = 1;
  }
  const LEAD = { ramp: 2.8, boost: 2.6, crack: 1.4, hole: 1 }; // 贴着地面往近处伸出来的长度，要等地面画到那里再画它
  function drawWorld(t) {
    // 最远处的山谷，藏在薄雾里
    const g = ctx.createLinearGradient(0, HZp - 8, 0, HZp + H * .2); g.addColorStop(0, theme.haze); g.addColorStop(1, theme.pal.side[5]); ctx.fillStyle = g; ctx.fillRect(-20, HZp - 2, W + 40, H);
    const drop = py(0, FAR) - HZp; // 下坡时能俯瞰到的谷地，用几层山岭填起来
    if (drop > 16) for (let k = 0; k < 4; k++) {
      const y = HZp + drop * (.12 + k * .25), h = drop * .13, off = camX * (9 + k * 5) + bend * (80 + k * 40); ctx.fillStyle = mix(theme.haze, k & 1 ? theme.near : theme.hill, .3 + k * .09);
      ctx.beginPath(); ctx.moveTo(-20, y + drop * .4); for (let x = -20; x <= W + 30; x += 10) { const u = x + off; ctx.lineTo(x, y - h * (.5 + .5 * Math.sin(u * (.011 + k * .003) + k * 2)) - (k > 1 ? h * .28 * Math.abs(Math.sin(u * .16)) : 0)); } ctx.lineTo(W + 30, y + drop * .4); ctx.fill();
    }
    const O = G.objs, near = G.d - PZ + 2.2; let i = O.length - 1, b = Math.floor((G.d + FAR - PZ) / 4) * 4;
    while (b > near) {
      const a = b - (b - G.d > 34 ? 4 : 2); strip(Math.max(a, near), b, t);
      if (a > G.d) for (; i >= 0 && O[i].z - (LEAD[O[i].k] || 0) >= a; i--) drawObj(O[i], t);
      b = a;
    }
    // 滑过的雪痕
    ctx.strokeStyle = theme.pal.side[7]; ctx.lineCap = 'round';
    for (const s of [-.55, .55]) {
      ctx.lineWidth = U * .09; ctx.beginPath(); let pen = false;
      for (const p of G.trail) { if (!p) { pen = false; continue; } const z = p.d - G.d + PZ; if (z < 2.4) continue; const x = px(p.x + s, z), y = py(0, z); pen ? ctx.lineTo(x, y) : ctx.moveTo(x, y); pen = true; }
      ctx.stroke();
    }
    for (; i >= 0 && O[i].z > G.d; i--) drawObj(O[i], t);
    drawSled(t);
    for (; i >= 0; i--) drawObj(O[i], t);
  }
  function shadow(x, zc, w, a = .2) { const s = scaleAt(zc); ctx.fillStyle = `rgba(20,45,90,${a})`; ctx.beginPath(); ctx.ellipse(px(x, zc), py(0, zc), s * w, s * w * .2, 0, 0, 6.283); ctx.fill(); }
  const WIDE = { arch: 1, log: 1, crack: 1, fence: 1, ring: 1, garland: 1, pylon: 1, gondola: 1 };
  const box = (x, y, w, h, r) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); };
  function drawObj(o, t) {
    const z = o.z - G.d + PZ; if (z < 1.6 || z > FAR || o.gone) return;
    const s = scaleAt(z), x = px(o.x, z), y = py(0, z), far = clamp((FAR - z) / 22, 0, 1), fade = far * (z < PZ ? clamp((z - 5) / 5, .12, .8) : 1); // 靠近镜头的变淡，免得挡视线
    if (!WIDE[o.k] && (x < -s * 4 || x > W + s * 4)) return;
    ctx.globalAlpha = fade;
    if (o.pick) {
      const p = PICKS[o.k], yy = py(o.y + Math.sin(t * 4 + o.z) * .1, z);
      shadow(o.x, z, .3, .14); if (z < 80) glow(o.k === 'candy' ? 'pink' : 'gold', x, yy, s * 1.1); ctx.drawImage(p.c, x - p.w * s / 2, yy - p.h * s / 2, p.w * s, p.h * s);
    } else if (o.k === 'log') {
      const a = px(o.x - o.w, z), b = px(o.x + o.w, z), r = s * .27, c = y - r;
      ctx.fillStyle = 'rgba(20,45,90,.22)'; ctx.fillRect(a, y - s * .04, b - a, s * .14);
      const g = ctx.createLinearGradient(0, c - r, 0, c + r); g.addColorStop(0, '#a8713f'); g.addColorStop(1, '#54321a'); ctx.fillStyle = g; ctx.fillRect(a, c - r, b - a, r * 2);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(a, c - r * 1.15); ctx.lineTo(b, c - r * 1.15); for (let i = 8; i >= 0; i--) ctx.lineTo(lerp(a, b, i / 8), c - r * (.45 + .25 * (i & 1))); ctx.fill();
      for (const e of [a, b]) { ctx.fillStyle = '#e2b581'; ctx.beginPath(); ctx.ellipse(e, c, r * .6, r, 0, 0, 6.283); ctx.fill(); ctx.strokeStyle = '#9a6738'; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.ellipse(e, c, r * .3, r * .5, 0, 0, 6.283); ctx.stroke(); }
    } else if (o.k === 'fence') {
      const n = Math.max(2, Math.round(o.w * 2)), a = px(o.x - o.w, z), b = px(o.x + o.w, z);
      ctx.fillStyle = 'rgba(20,45,90,.2)'; ctx.fillRect(a, y - s * .03, b - a, s * .1);
      for (const [h, c] of [[.28, '#8d5a30'], [.52, '#a8713f']]) { ctx.fillStyle = c; ctx.fillRect(a, y - s * (h + .06), b - a, s * .12); }
      for (let i = 0; i <= n; i++) { const e = lerp(a, b, i / n); ctx.fillStyle = '#74481f'; ctx.fillRect(e - s * .06, y - s * .72, s * .12, s * .72); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(e, y - s * .73, s * .1, s * .06, 0, 0, 6.283); ctx.fill(); }
      ctx.fillStyle = '#fff'; ctx.fillRect(a, y - s * .61, b - a, s * .045);
    } else if (o.k === 'crack') { // 冰缝；在桥上就是断掉的木板
      const n = 14, broken = styleAt(o.z) === 'bridge', up = [], dn = [];
      const e = (i, u) => { const zz = Math.max(1.7, z + u * (broken ? .8 : .5 + .7 * hash(i * 3.7 + Math.floor(o.z) + u))); return [px(lerp(-o.w, o.w, i / n), zz), py(0, zz)]; };
      for (let i = 0; i <= n; i++) { up.push(e(i, 1)); dn.unshift(e(i, -1)); }
      const line = (c, w, d) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); up.forEach(([a, b], i) => i ? ctx.lineTo(a, b + d) : ctx.moveTo(a, b + d)); ctx.stroke(); };
      poly([...up, ...dn], theme.pal.deep); line(theme.pal.crack, Math.max(1, s * .16), s * .1); line(broken ? '#5b3818' : '#e6f7ff', Math.max(1.2, s * .07), 0);
    } else if (o.k === 'hole') {
      ctx.fillStyle = '#e9f8ff'; ctx.beginPath(); ctx.ellipse(x, y, s * 1.12, s * .3, 0, 0, 6.283); ctx.fill(); ctx.fillStyle = theme.pal.deep; ctx.beginPath(); ctx.ellipse(x, y + s * .02, s * .95, s * .23, 0, 0, 6.283); ctx.fill();
      ctx.strokeStyle = 'rgba(140,215,245,.7)'; ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); ctx.ellipse(x, y + s * .06, s * .6, s * .1, 0, .2, 2.6); ctx.stroke();
    } else if (o.k === 'ball') {
      const r = s * .9, c = y - r * .95, w = (o.z * .4) % 1; shadow(o.x, z, .95, .25);
      const g = ctx.createRadialGradient(x - r * .35, c - r * .4, r * .1, x, c, r); g.addColorStop(0, '#fff'); g.addColorStop(1, '#a3bfdf'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, c, r, 0, 6.283); ctx.fill();
      ctx.strokeStyle = 'rgba(95,130,175,.55)'; ctx.lineWidth = Math.max(1, s * .05); for (let i = 0; i < 3; i++) { const v = ((w + i / 3) % 1) * 2 - 1, k = Math.sqrt(1 - v * v); ctx.beginPath(); ctx.ellipse(x, c - v * r, r * k * .7, r * .14 * k, 0, .3, 2.8); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,255,255,.8)'; for (const e of [-1, 1]) { ctx.beginPath(); ctx.arc(x + e * r * (.9 + .1 * Math.sin(t * 20)), y - r * .1, r * .16, 0, 6.283); ctx.fill(); }
    } else if (o.k === 'deer') { // 路边的站着看，横穿雪道的在飞奔
      const c = o.on ? (t * 2.1 + Math.abs(o.x) * .13) % 1 : 0, p = spr(o.on ? 'deer' + Math.floor(c * GALLOP) : 'deer'), lift = o.on ? Math.max(0, Math.sin(c * 6.283 - 2.6)) * .34 : 0; shadow(o.x, z, .95, .2 - lift * .2);
      ctx.save(); ctx.translate(x, y - s * lift); if ((o.vx || -o.x) > 0) ctx.scale(-1, 1); if (o.on) ctx.rotate(Math.sin(c * 6.283 - 1.2) * .07); ctx.drawImage(p.w * s * DPR < p.m.width ? p.m : p.c, -p.w * s * .48, -p.h * s * .985, p.w * s, p.h * s); ctx.restore();
    } else if (o.k === 'penguin') { // 雪道上的趴着往前滑，路边的站着看，有的还挥翅膀
      if (o.mv) { const p = spr('penguinSlide' + Math.floor(((t * 2.4 + Math.abs(o.x) * .37) % 1) * SLIDE)); shadow(o.x, z, .45, .16); ctx.drawImage(p.w * s * DPR < p.m.width ? p.m : p.c, x - p.w * s / 2, y - p.h * s * .93, p.w * s, p.h * s); }
      else {
        const p = spr(o.wave && Math.floor(t * 2.6 + o.z) % 2 ? 'penguin2' : o.s), hop = o.wave ? Math.abs(Math.sin(t * 5.2 + o.z)) * .06 : 0; shadow(o.x, z, .4, .16);
        ctx.save(); ctx.translate(x, y - s * hop); if (o.flip) ctx.scale(-1, 1); ctx.drawImage(p.w * s * DPR < p.m.width ? p.m : p.c, -p.w * s / 2, -p.h * s * .975, p.w * s, p.h * s); ctx.restore();
      }
    } else if (o.k === 'ramp') { // 坡面从近处的地面升到远处的边缘
      const z0 = Math.max(1.7, z - 2.6), w = 1.5, top = .95, A = [px(o.x - w, z0), py(0, z0)], B = [px(o.x + w, z0), py(0, z0)], C = [px(o.x + w, z), py(top, z)], D = [px(o.x - w, z), py(top, z)];
      poly([A, D, [px(o.x - w, z), y]], '#4f86c0'); poly([B, C, [px(o.x + w, z), y]], '#4f86c0'); poly([A, B, C, D], '#8fd0f5');
      const at = (u, v) => [lerp(lerp(A[0], B[0], u), lerp(D[0], C[0], u), v), lerp(A[1], C[1], v)];
      for (const v of [.18, .52]) poly([at(.5, v + .34), at(.82, v + .06), at(.82, v - .08), at(.5, v + .18), at(.18, v - .08), at(.18, v + .06)], '#e2323c');
      ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1.5, s * .1); ctx.beginPath(); ctx.moveTo(...D); ctx.lineTo(...C); ctx.stroke();
    } else if (o.k === 'boost') {
      const k = (t * 3) % 1; for (let i = 0; i < 3; i++) {
        const a = z - 2.4 + i * 1.3; if (a < 1.8) continue; ctx.globalAlpha = fade * (.55 + .45 * Math.sin((k + i / 3) * 6.283));
        poly([[px(o.x, a + 1.2), py(0, a + 1.2)], [px(o.x + 1.3, a), py(0, a)], [px(o.x + 1.3, a + .55), py(0, a + .55)], [px(o.x, a + 1.75), py(0, a + 1.75)], [px(o.x - 1.3, a + .55), py(0, a + .55)], [px(o.x - 1.3, a), py(0, a)]], '#17a8e0');
      }
    } else if (o.k === 'ring') { // 冰洞的一圈洞壁，洞口形状外面全部盖住
      const n = Math.round(o.z / 4), R = 6.9 + .5 * hash(n), T = camH + 5.6 + 1.2 * hash(n + 9), pts = [[-20, y], [-20, -60], [W + 20, -60], [W + 20, y]], at = a => [Math.cos(a) * R, Math.max(0, Math.sin(a)) ** .75 * T];
      if (y < -60) { ctx.globalAlpha = 1; return; } ctx.globalAlpha = far;
      for (let i = 0; i <= 14; i++) { const [u, v] = at(i / 14 * Math.PI), j = 1 + .07 * (hash(n * 3 + i) - .5); pts.push([px(u * j, z), py(v * j, z)]); }
      poly(pts, theme.pal.cave[n & 1 ? 0 : 1 + (n >> 1 & 1)]); ctx.fillStyle = theme.pal.icicle;
      for (let i = 3; i < 12; i += 2) { const [u, v] = at((i + hash(n + i)) / 14 * Math.PI), ix = px(u, z), iy = py(v, z), L = s * (.5 + hash(n * 2 + i)); ctx.beginPath(); ctx.moveTo(ix - s * .16, iy - s * .3); ctx.lineTo(ix + s * .16, iy - s * .3); ctx.lineTo(ix, iy + L); ctx.fill(); }
    } else if (o.k === 'garland') { // 村里拉起来的彩灯
      const L = px(-6.4, z), R = px(6.4, z), T = py(5, z), at = k => [lerp(L, R, k), T + Math.sin(k * Math.PI) * s * 1.1];
      ctx.fillStyle = '#5b3f2a'; for (const e of [L, R]) ctx.fillRect(e - s * .08, T - s * .2, s * .16, y - T + s * .2);
      ctx.strokeStyle = '#24402f'; ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath(); for (let i = 0; i <= 12; i++) ctx.lineTo(...at(i / 12)); ctx.stroke();
      for (let i = 1; i < 12; i++) {
        const [a, b] = at(i / 12); if (theme.star > .3 && z < 60) { ctx.globalAlpha = fade * (.45 + .3 * Math.sin(t * 5 + i * 2 + o.z)); glow('gold', a, b + s * .12, s * .7); }
        ctx.globalAlpha = fade; ctx.fillStyle = ['#ff5a5f', '#ffd166', '#4cc9f0', '#80ed99'][i & 3]; ctx.beginPath(); ctx.arc(a, b + s * .12, Math.max(1, s * .13), 0, 6.283); ctx.fill();
      }
    } else if (o.k === 'pylon') { // 缆车塔和钢索
      const p = spr('pylon'), z2 = z + LIFT; if (o.more) { ctx.strokeStyle = 'rgba(50,62,80,.75)'; ctx.lineWidth = Math.max(1, Math.min(s, 40) * .04); for (const e of [-.9, .9]) { ctx.beginPath(); ctx.moveTo(px(o.x + e, z), py(6.5, z)); ctx.lineTo(px(o.x + e, z2), py(6.5, z2)); ctx.stroke(); } }
      ctx.drawImage(p.c, x - p.w * s / 2, y - p.h * s, p.w * s, p.h * s);
    } else if (o.k === 'gondola') {
      const h = lerp(ht(o.tower * LIFT), ht((o.tower + 1) * LIFT), o.f) + 6.5 - ht(o.z), e = px(o.x + (o.f < .5 ? -.9 : .9), z), T = py(h, z), c = e + Math.sin(t * 1.6 + o.z) * s * .06;
      ctx.strokeStyle = '#39465a'; ctx.lineWidth = Math.max(1, s * .06); ctx.beginPath(); ctx.moveTo(e, T); ctx.lineTo(c, T + s * .7); ctx.stroke();
      ctx.fillStyle = o.f < .5 ? '#d62839' : '#2f8f57'; box(c - s * .65, T + s * .7, s * 1.3, s * 1.25, s * .25); ctx.fill(); ctx.fillStyle = '#d6efff'; ctx.fillRect(c - s * .5, T + s * .88, s, s * .45); ctx.fillStyle = '#fff'; ctx.fillRect(c - s * .6, T + s * .64, s * 1.2, s * .12);
    } else if (o.k === 'arch') {
      const L = px(-6.6, z), R = px(6.6, z), T = py(5.6, z), h = s * 1.5;
      ctx.fillStyle = '#c8323c'; for (const e of [L, R]) ctx.fillRect(e - s * .25, T, s * .5, y - T); ctx.fillStyle = '#fff'; for (const e of [L, R]) for (let i = 0; i < 5; i++) ctx.fillRect(e - s * .25, lerp(T, y, (i + .5) / 5.5), s * .5, s * .35);
      ctx.fillStyle = '#1f6b43'; ctx.fillRect(L - s * .5, T - h, R - L + s, h); ctx.strokeStyle = '#ffd54a'; ctx.lineWidth = s * .1; ctx.strokeRect(L - s * .5, T - h, R - L + s, h);
      ctx.fillStyle = '#ffd54a'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `${Math.max(4, s * .95)}px "ZCOOL KuaiLe","PingFang SC","Microsoft YaHei",sans-serif`; ctx.fillText('🎄 圣诞小镇 🎄', (L + R) / 2, T - h / 2);
    } else if (BASE[o.s || o.k]) {
      const p = spr(o.s || o.k), n = o.size || 1, q = s * n; shadow(o.x, z, p.w * .4 * n);
      if (theme.star > .3 && z < 75 && (o.k === 'lamp' || o.k === 'crystal' || o.k === 'home')) { // 夜里会发光
        ctx.globalAlpha = fade * theme.star * (o.k === 'lamp' ? .9 : .5);
        if (o.k === 'lamp') glow('gold', x, y - q * 2.7, q * 1.6); else if (o.k === 'crystal') glow('ice', x, y - q * .9, q * 1.6); else glow('gold', x, y - q * 1.1, q * 2.6);
        ctx.globalAlpha = fade;
      }
      if (o.flip) { ctx.save(); ctx.translate(x * 2, 0); ctx.scale(-1, 1); } // 左右翻一下，同一种看着不重样
      ctx.drawImage(p.w * q * DPR < p.m.width ? p.m : p.c, x - p.w * q / 2, y - p.h * q * .985, p.w * q, p.h * q);
      if (o.flip) ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  // ---------- 雪橇和圣诞老人（背影） ----------
  // 坐标以雪橇贴地的中点为原点，1 = 1 米，往上是负数
  function line(c, w, ...pts) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); }
  const dot = (x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill(); };
  function fur(x1, y1, x2, y2, r, n) { // 一串小圆拼出毛边
    for (let i = 0; i <= n; i++) dot(lerp(x1, x2, i / n), lerp(y1, y2, i / n) + r * .5, r, '#cfdcea');
    for (let i = 0; i <= n; i++) dot(lerp(x1, x2, i / n), lerp(y1, y2, i / n), r, '#fff');
  }
  function present(x, y, w, h, a, c, r) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = c; ctx.fillRect(-w / 2, -h, w, h); ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fillRect(w * .18, -h, w * .32, h);
    ctx.fillStyle = r; ctx.fillRect(-w * .1, -h, w * .2, h); ctx.fillRect(-w / 2, -h * .66, w, h * .17);
    ctx.beginPath(); ctx.ellipse(-w * .17, -h - .045, .1, .055, .5, 0, 6.283); ctx.ellipse(w * .17, -h - .045, .1, .055, -.5, 0, 6.283); ctx.fill(); ctx.restore();
  }
  let sledColor; // 雪橇后背的颜色，商店里可以换
  Coins.on(() => { sledColor = Coins.sled || ['#3fae6d', '#227647', '#124529']; });
  function drawSled(t) {
    shadow(G.x, PZ, 1 / (1 + G.h * .12), .28 / (1 + G.h * .25));
    if (state === 'over' || state === 'caught' && G.endT > .55) return;
    if (G.safeT > 0 && G.dashT <= 0 && G.tumble <= 0 && Math.sin(t * 32) > .2) return;
    const fly = G.air && G.big, fast = G.dashT > 0 || G.boostT > 0, lean = clamp(G.vx * .028, -.32, .32), bob = G.air ? 0 : Math.abs(Math.sin(G.d * .9)) * .04, wind = Math.sin(t * 14), calm = Math.sin(t * 3);
    ctx.save(); ctx.translate(px(G.x, PZ), py(G.h + bob, PZ)); ctx.scale(U * 1.06, U * 1.06); ctx.lineCap = ctx.lineJoin = 'round';
    const spin = G.flip * 6.283 + (G.tumble > 0 ? (1 - G.tumble / .75) * 6.283 : 0);
    ctx.translate(0, -.75); ctx.rotate(spin + lean); ctx.translate(0, .75);
    if (fast) for (const s of [-.56, .56]) { // 尾焰
      const L = (G.dashT > 0 ? 1.5 : .9) * (.8 + .35 * Math.random()), g = ctx.createLinearGradient(0, -.2, 0, L); g.addColorStop(0, G.dashT > 0 ? '#fff3b0' : '#e0faff'); g.addColorStop(.4, G.dashT > 0 ? '#ff9f1c' : '#4cc9f0'); g.addColorStop(1, 'rgba(255,90,40,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(s - .17, -.2); ctx.quadraticCurveTo(s, L * 1.2, s + .17, -.2); ctx.fill();
    }
    // 滑刀：前端往上卷成一圈
    for (const s of [-1, 1]) for (const [c, w] of [['#8f6510', .12], ['#f2c53d', .07]]) {
      ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(s * .5, -.03); ctx.lineTo(s * .72, -.03); ctx.quadraticCurveTo(s * 1.02, -.06, s * .99, -.38); ctx.quadraticCurveTo(s * .95, -.62, s * .8, -.55); ctx.quadraticCurveTo(s * .72, -.48, s * .82, -.42); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s * .6, -.05); ctx.lineTo(s * .52, -.32); ctx.moveTo(s * .78, -.07); ctx.lineTo(s * .66, -.34); ctx.stroke();
    }
    // 礼物堆：在圣诞老人两侧露出来
    present(-.5, -.7, .36, .62, -.3, '#f08a24', '#fff'); present(-.72, -.7, .32, .36, -.2, '#3b82d6', '#ffe08a'); present(.7, -.7, .36, .42, .16, '#8a4fc4', '#ffe08a');
    line('#fff', .09, [.56, -.7], [.6, -1.36]); ctx.setLineDash([.07, .08]); line('#e02f3c', .09, [.56, -.7], [.6, -1.36]); ctx.setLineDash([]);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = .09; ctx.beginPath(); ctx.arc(.69, -1.36, .09, Math.PI, 0); ctx.stroke();

    ctx.save(); ctx.translate(0, -.6); ctx.rotate(lean * .55); ctx.translate(0, .6); // 身体比雪橇多倾一点
    const sway = -G.vx * .022;
    // 围巾的一头从肩后飘起来
    const sx = -.16, tail = [[sx, -1.42]]; for (let i = 1; i <= 5; i++) tail.push([sx - i * .085 + sway * i * 1.1, -1.42 - i * .05 - (fly ? i * .04 : 0) + Math.sin(t * 11 - i * .9) * .018 * i]);
    line('#17613a', .15, ...tail); line('#2f9d5c', .11, ...tail); ctx.lineCap = 'butt'; for (const i of [1, 2, 3, 4]) { const [a, b] = [tail[i], tail[i + 1]]; line('#e9f5ec', .11, [lerp(a[0], b[0], .3), lerp(a[1], b[1], .3)], [lerp(a[0], b[0], .62), lerp(a[1], b[1], .62)]); } ctx.lineCap = 'round';
    // 手臂：平时拉缰绳，飞起来举高
    for (const s of [-1, 1]) {
      const hx = s * (fly ? .72 : .6), hy = fly ? -1.92 + wind * .05 * s : -.98 + s * lean * .5, ex = s * (fly ? .62 : .66), ey = fly ? -1.45 : -1.14;
      line('#8e1420', .3, [s * .32, -1.26], [ex, ey], [hx, hy]); line('#d3283a', .23, [s * .32, -1.28], [ex, ey - .02], [hx, hy - .02]);
      dot(lerp(ex, hx, .72), lerp(ey, hy, .72), .15, '#cfdcea'); dot(lerp(ex, hx, .72), lerp(ey, hy, .72) - .02, .135, '#fff'); // 袖口毛边
      dot(hx, hy, .125, '#1e5b3a'); dot(hx - s * .1, hy - .05, .055, '#1e5b3a'); dot(hx - .03, hy - .04, .05, '#3c8a5e'); // 手套
    }
    // 外套
    let g = ctx.createLinearGradient(-.5, 0, .5, 0); g.addColorStop(0, '#a81626'); g.addColorStop(.35, '#ea3f50'); g.addColorStop(.6, '#d3283a'); g.addColorStop(1, '#8a101c'); ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(-.53, -.55); ctx.bezierCurveTo(-.6, -1, -.46, -1.42, 0, -1.45); ctx.bezierCurveTo(.46, -1.42, .6, -1, .53, -.55); ctx.closePath(); ctx.fill();
    line('rgba(90,5,15,.45)', .025, [0, -1.36], [.015, -1.02]); line('rgba(90,5,15,.35)', .025, [-.3, -1.18], [-.25, -.98]); line('rgba(90,5,15,.35)', .025, [.3, -1.18], [.25, -.98]);
    // 腰带和金扣
    ctx.fillStyle = '#1d1d24'; ctx.beginPath(); ctx.moveTo(-.55, -.9); ctx.quadraticCurveTo(0, -.8, .55, -.9); ctx.lineTo(.55, -.76); ctx.quadraticCurveTo(0, -.66, -.55, -.76); ctx.closePath(); ctx.fill(); line('rgba(255,255,255,.25)', .015, [-.5, -.875], [0, -.81], [.5, -.875]);
    for (const s of [-1, 1]) { ctx.strokeStyle = '#f2c53d'; ctx.lineWidth = .03; ctx.strokeRect(s * .3 - .055, -.875 + .01, .11, .12); }
    // 头发、耳朵和围巾结
    for (const [x, y, r] of [[-.2, -1.6, .15], [.2, -1.6, .15], [-.1, -1.52, .16], [.1, -1.52, .16], [0, -1.66, .24]]) dot(x, y, r, '#dfe7f0');
    for (const [x, y, r] of [[-.19, -1.63, .12], [.19, -1.63, .12], [-.07, -1.55, .12], [.08, -1.56, .12], [0, -1.68, .2]]) dot(x, y, r, '#fbfdff');
    for (const s of [-1, 1]) dot(s * .275, -1.68, .055, '#f3b999');
    line('#17613a', .19, [-.24, -1.42], [0, -1.37], [.24, -1.42]); line('#2f9d5c', .14, [-.24, -1.43], [0, -1.38], [.24, -1.43]); for (const x of [-.15, 0, .15]) line('#e9f5ec', .035, [x, -1.46 + .03 * (1 - Math.abs(x) * 6)], [x, -1.34 + .03 * (1 - Math.abs(x) * 6)]);
    // 帽子：帽尖往转弯的反方向甩
    const tx = .3 + sway * 3 + .04 * wind * (fast ? 2 : 1), ty = -2.06 - (fly ? .16 : 0) + .02 * wind;
    g = ctx.createLinearGradient(-.3, -2.1, .3, -1.7); g.addColorStop(0, '#f04a5b'); g.addColorStop(1, '#a51525'); ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(-.3, -1.78); ctx.bezierCurveTo(-.28, -2.12, -.12, -2.32, .06 + sway, -2.3); ctx.quadraticCurveTo(tx, -2.3, tx + .03, ty); ctx.quadraticCurveTo(tx - .08, -2.1, .2, -2.06); ctx.quadraticCurveTo(.3, -1.96, .3, -1.78); ctx.closePath(); ctx.fill();
    line('rgba(90,5,15,.4)', .025, [-.1, -2.1], [.08, -2.14], [.2, -2.06]); line('rgba(90,5,15,.3)', .025, [-.18, -1.94], [0, -1.98]);
    fur(-.29, -1.79, .29, -1.79, .085, 8); dot(tx + .03, ty + .06, .115, '#cfdcea'); dot(tx + .02, ty + .04, .105, '#fff');
    ctx.restore();

    // 雪橇后背：木框、绿漆、金色卷草纹
    const back = k => { ctx.beginPath(); ctx.moveTo(-.86 * k, -.84); ctx.bezierCurveTo(-.62 * k, -.78, -.4 * k, -.58, 0, -.7); ctx.bezierCurveTo(.4 * k, -.58, .62 * k, -.78, .86 * k, -.84); ctx.bezierCurveTo(.88 * k, -.5, .74 * k, -.24, .58 * k, -.2); ctx.quadraticCurveTo(0, -.1, -.58 * k, -.2); ctx.bezierCurveTo(-.74 * k, -.24, -.88 * k, -.5, -.86 * k, -.84); ctx.closePath(); };
    g = ctx.createLinearGradient(-.8, -.8, .8, -.2); sledColor.forEach((c, i) => g.addColorStop([0, .45, 1][i], c)); ctx.fillStyle = g; back(1); ctx.fill();
    ctx.strokeStyle = '#8f6510'; ctx.lineWidth = .1; back(1); ctx.stroke(); ctx.strokeStyle = '#f6cf55'; ctx.lineWidth = .055; back(1); ctx.stroke(); ctx.strokeStyle = 'rgba(246,207,85,.55)'; ctx.lineWidth = .018; ctx.save(); ctx.translate(0, -.075); ctx.scale(.86, .84); back(1); ctx.restore(); ctx.stroke();
    ctx.strokeStyle = '#f6cf55'; ctx.lineWidth = .028; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * .27, -.36); ctx.bezierCurveTo(s * .4, -.24, s * .58, -.34, s * .56, -.48); ctx.bezierCurveTo(s * .54, -.58, s * .42, -.54, s * .46, -.45); ctx.moveTo(s * .4, -.32); ctx.quadraticCurveTo(s * .48, -.24, s * .56, -.28); ctx.stroke(); dot(s * .67, -.62, .03, '#f6cf55'); }
    // 椅背上的积雪
    ctx.fillStyle = '#fff'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * .9, -.86); ctx.quadraticCurveTo(s * .68, -.92, s * .5, -.74); ctx.quadraticCurveTo(s * .6, -.68, s * .68, -.74); ctx.quadraticCurveTo(s * .76, -.68, s * .9, -.78); ctx.fill(); }
    // 花环
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; dot(Math.cos(a) * .15, -.42 + Math.sin(a) * .15, .062, i & 1 ? '#1d6b3c' : '#3aa763'); } for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + .5; dot(Math.cos(a) * .15, -.42 + Math.sin(a) * .15, .024, '#ff4b55'); }
    ctx.fillStyle = '#e02f3c'; for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, -.27); ctx.lineTo(s * .13, -.34); ctx.lineTo(s * .13, -.21); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(0, -.27); ctx.lineTo(s * .1, -.13); ctx.lineTo(s * .03, -.14); ctx.closePath(); ctx.fill(); } dot(0, -.27, .035, '#ff7a83');
    // 右边挂一盏提灯，左边一串铃铛，跟着晃
    const swing = clamp(-G.vx * .05 + calm * .06, -.5, .5);
    ctx.save(); ctx.translate(.86, -.8); ctx.rotate(swing - lean); ctx.globalAlpha = .75; ctx.drawImage(HALO.gold.c, -.42, -.24, .84, .84); ctx.globalAlpha = 1;
    line('#5a4210', .025, [0, 0], [0, .1]); ctx.fillStyle = '#3a2c12'; ctx.fillRect(-.075, .09, .15, .035); ctx.fillRect(-.075, .29, .15, .035); ctx.fillStyle = '#ffe58c'; ctx.fillRect(-.055, .125, .11, .165); dot(0, .215, .035, '#ff9f1c'); ctx.restore();
    ctx.save(); ctx.translate(-.86, -.8); ctx.rotate(swing - lean); line('#b3202e', .03, [0, 0], [0, .26]); for (const y of [.1, .19, .28]) { dot(0, y, .05, '#b98412'); dot(-.01, y - .01, .036, '#ffe27a'); } ctx.restore();
    ctx.restore();
    if (G.tumble > 0) { ctx.textAlign = 'center'; ctx.font = `${U * .4}px ${EMOJI}`; for (let i = 0; i < 3; i++) ctx.fillText('💫', px(G.x, PZ) + Math.cos(t * 7 + i * 2.1) * U * .8, py(2.4, PZ) + Math.sin(t * 7 + i * 2.1) * U * .2); }
  }
  // ---------- 雪怪 ----------
  // 坐标：身体中心为原点，头在 -0.85，脚底在 1.45，往上是负数
  const FUR = ['#7d9cc6', '#b4cdea', '#dfecfa', '#ffffff'];
  function tufts(g, cx, cy, rx, ry, n, d, c, seed = 0) { // 一圈毛尖，尖头略往下垂
    const at = (a, k) => [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k], st = 6.283 / n; g.fillStyle = c; g.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = i * st, down = Math.cos(a) >= 0 ? 1 : -1, m = a + st * (.5 + .34 * down), k = 1 + d * (.65 + .7 * hash(seed + i % n)), tip = at(m, k); tip[1] += d * ry * .3;
      if (!i) g.moveTo(...at(a, 1)); else { const b = a - st, dn = Math.cos(b) >= 0 ? 1 : -1, mm = b + st * (.5 + .34 * dn), kk = 1 + d * (.65 + .7 * hash(seed + i - 1)), tp = at(mm, kk); tp[1] += d * ry * .3; g.quadraticCurveTo(...at(b + st * .3, 1 + d * .45), ...tp); g.quadraticCurveTo(...at(b + st * .72, 1 + d * .3), ...at(a, 1)); }
    }
    g.fill();
  }
  function locks(g, c, list) { // 一缕一缕垂下来的长毛 [x, y, 大小, 歪多少]
g.fillStyle = c; for (const [x, y, s, w = 0] of list) { g.beginPath(); g.moveTo(x - w * .4, y - .16 * s); g.quadraticCurveTo(x - .15 * s, y - .02 * s, x - .055 * s + w * .5, y + .16 * s); g.quadraticCurveTo(x + w * .8, y + .27 * s, x + w, y + .36 * s); g.quadraticCurveTo(x + .05 * s + w, y + .24 * s, x + .075 * s + w * .5, y + .12 * s); g.quadraticCurveTo(x + .12 * s, y - .04 * s, x - w * .4, y - .16 * s); g.fill(); }
  }
  function yetiHorn(g, s) {
    const l = g.createLinearGradient(s * .3, 0, s * .8, -.5); l.addColorStop(0, '#8d7350'); l.addColorStop(.5, '#e2c48e'); l.addColorStop(1, '#fff3d6'); g.fillStyle = l;
    g.beginPath(); g.moveTo(s * .24, -1.06); g.bezierCurveTo(s * .6, -1.02, s * .96, -1.2, s * .84, -1.72); g.bezierCurveTo(s * .74, -1.42, s * .5, -1.36, s * .22, -1.32); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(110,80,45,.55)'; g.lineWidth = .028; g.lineCap = 'round'; for (const [a, b, c, d] of [[.42, -1.07, .4, -1.31], [.57, -1.1, .54, -1.34], [.7, -1.18, .65, -1.38], [.8, -1.31, .74, -1.45]]) { g.beginPath(); g.moveTo(s * a, b); g.quadraticCurveTo(s * (a + .03), (b + d) / 2, s * c, d); g.stroke(); }
  }
  function yetiHand(g, x, y, a, s, curl) { // a 手指朝向，curl 抓紧的程度
    g.save(); g.translate(x, y); g.rotate(a); g.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const u = i === 3 ? s * 1.25 : (i - 1) * .42, L = i === 3 ? .2 : .27, bx = Math.sin(u) * .13, by = -Math.cos(u) * .1, mx = bx + Math.sin(u) * L, my = by - Math.cos(u) * L * (1 - curl * .5), e = u * (1 - curl * 1.6), tx = mx + Math.sin(e) * .13, ty = my - Math.cos(e) * .13 * (1 - curl * 1.3);
      g.strokeStyle = '#41619c'; g.lineWidth = .15; g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(mx, my, tx, ty); g.stroke(); g.strokeStyle = '#7ea1d8'; g.lineWidth = .1; g.stroke();
      const n = Math.atan2(ty - my, tx - mx); g.save(); g.translate(tx, ty); g.rotate(n); g.fillStyle = '#f6efe0'; g.beginPath(); g.moveTo(-.03, -.055); g.quadraticCurveTo(.12, -.06, .19, .03); g.quadraticCurveTo(.08, .05, -.03, .055); g.fill(); g.fillStyle = 'rgba(90,70,50,.45)'; g.beginPath(); g.moveTo(-.03, .055); g.quadraticCurveTo(.08, .05, .19, .03); g.quadraticCurveTo(.07, .02, -.03, .015); g.fill(); g.restore();
    }
    g.fillStyle = '#5c80bb'; g.beginPath(); g.ellipse(0, 0, .19, .17, 0, 0, 6.283); g.fill(); g.restore();
  }
  function yetiArm(g, s, hx, hy, a, curl) {
    const sx = s * .66, sy = -.28, ex = (sx + hx) / 2 + s * .36, ey = (sy + hy) / 2 + .16, P = []; for (let i = 0; i <= 5; i++) { const k = i / 5, m = 1 - k; P.push([m * m * sx + 2 * m * k * ex + k * k * hx, m * m * sy + 2 * m * k * ey + k * k * hy, lerp(.34, .2, k)]); }
    yetiHand(g, hx + Math.sin(a) * .13, hy - Math.cos(a) * .13, a, -s, curl);
    P.forEach(([x, y, r], i) => tufts(g, x, y + .03, r * 1.03, r * 1.03, 11, .26, FUR[0], i * 9 + s)); P.forEach(([x, y, r], i) => tufts(g, x, y, r * .95, r * .95, 11, .22, FUR[1], i * 9 + s));
    P.forEach(([x, y, r], i) => tufts(g, x - .03, y - .05, r * .7, r * .68, 9, .26, FUR[2], i * 5 + s)); locks(g, FUR[3], P.slice(0, 5).map(([x, y, r], i) => [x - .04, y - .1, r * 1.9, s * .03]));
  }
  function yetiFace(g, roar, t) {
    for (const s of [-1, 1]) { g.fillStyle = '#41619c'; g.beginPath(); g.ellipse(s * .55, -.92, .15, .11, s * -.5, 0, 6.283); g.fill(); g.fillStyle = '#86a9de'; g.beginPath(); g.ellipse(s * .55, -.92, .09, .06, s * -.5, 0, 6.283); g.fill(); }
    const l = g.createRadialGradient(0, -.92, .05, 0, -.78, .48); l.addColorStop(0, '#a9c8f2'); l.addColorStop(.6, '#7398d2'); l.addColorStop(1, '#4a6cab'); g.fillStyle = l;
    g.beginPath(); g.moveTo(0, -1.12); g.bezierCurveTo(.26, -1.2, .42, -1.02, .38, -.82); g.bezierCurveTo(.4, -.56, .24, -.36, 0, -.36); g.bezierCurveTo(-.24, -.36, -.4, -.56, -.38, -.82); g.bezierCurveTo(-.42, -1.02, -.26, -1.2, 0, -1.12); g.fill();
    // 嘴
    const m = .07 + roar * .19, y = -.6; g.fillStyle = '#2c0d26'; g.beginPath(); g.moveTo(-.25, y - .05); g.quadraticCurveTo(0, y - .13 - roar * .02, .25, y - .05); g.bezierCurveTo(.27, y + m * .8, .12, y + m, 0, y + m); g.bezierCurveTo(-.12, y + m, -.27, y + m * .8, -.25, y - .05); g.fill();
    g.save(); g.clip(); g.fillStyle = '#d6506d'; g.beginPath(); g.ellipse(0, y + m * 1.02, .14, m * .5, 0, 0, 6.283); g.fill(); g.restore();
    g.fillStyle = '#fffaf0'; const tooth = (x, yy, w, h) => { g.beginPath(); g.moveTo(x - w, yy); g.quadraticCurveTo(x - w * .2, yy + h * .7, x, yy + h); g.quadraticCurveTo(x + w * .5, yy + h * .6, x + w, yy); g.fill(); };
    for (const s of [-1, 1]) { tooth(s * .155, y - .09, .045, .14 + roar * .03); tooth(s * .065, y - .105, .03, .065); tooth(s * .19, y + m * .62, .04, -.13); tooth(s * .08, y + m * .95, .028, -.06); }
    // 鼻子
    g.fillStyle = '#27406f'; g.beginPath(); g.moveTo(-.075, -.79); g.quadraticCurveTo(0, -.84, .075, -.79); g.quadraticCurveTo(.05, -.71, 0, -.71); g.quadraticCurveTo(-.05, -.71, -.075, -.79); g.fill(); g.strokeStyle = 'rgba(39,64,111,.6)'; g.lineWidth = .02; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * .11, -.75); g.quadraticCurveTo(s * .24, -.72, s * .29, -.58); g.stroke(); }
    // 眼睛和压低的眉毛
    for (const s of [-1, 1]) {
      g.fillStyle = 'rgba(30,48,92,.55)'; g.beginPath(); g.ellipse(s * .17, -.925, .125, .1, 0, 0, 6.283); g.fill(); g.fillStyle = '#ffd83a'; g.beginPath(); g.ellipse(s * .17, -.915, .095, .078, 0, 0, 6.283); g.fill(); g.fillStyle = '#fff6b8'; g.beginPath(); g.ellipse(s * .17, -.895, .06, .04, 0, 0, 6.283); g.fill();
      g.fillStyle = '#1c1430'; g.beginPath(); g.ellipse(s * .155, -.91, .022, .058, 0, 0, 6.283); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(s * .155 + .025, -.94, .015, 0, 6.283); g.fill();
      g.fillStyle = FUR[2]; g.beginPath(); g.moveTo(s * .03, -.88); g.quadraticCurveTo(s * .16, -.97, s * .31, -1.01 - roar * .02); g.lineTo(s * .38, -1.1); g.quadraticCurveTo(s * .2, -1.14, s * .02, -1.02); g.closePath(); g.fill(); g.fillStyle = FUR[3]; g.beginPath(); g.moveTo(s * .04, -.92); g.quadraticCurveTo(s * .18, -1.02, s * .35, -1.06); g.quadraticCurveTo(s * .2, -1.13, s * .03, -1.02); g.closePath(); g.fill();
    }
  }
  // o: front 正面，step 跑步摆动 -1..1，roar 张嘴 0..1，legs 画不画脚，hands [[x, y, 朝向, 抓紧], ...]
  function yeti(g, t, o) {
    g.lineJoin = 'round'; const sway = o.step * .05;
    if (o.legs) for (const s of [-1, 1]) {
      for (const [dy, c, k] of [[.03, FUR[0], 1.04], [0, FUR[1], .95]]) tufts(g, s * .42, 1.1 + dy, .34 * k, .34 * k, 12, .22, c, s + 3);
      g.fillStyle = '#41619c'; g.beginPath(); g.ellipse(s * .48, 1.38, .36, .14, 0, 0, 6.283); g.fill(); g.fillStyle = '#6f93cd'; g.beginPath(); g.ellipse(s * .48, 1.35, .33, .115, 0, 0, 6.283); g.fill();
      g.fillStyle = '#f6efe0'; for (const k of [-.2, 0, .2]) { g.beginPath(); g.moveTo(s * .48 + k - .045, 1.39); g.lineTo(s * .48 + k + .045, 1.39); g.lineTo(s * .48 + k + s * .03, 1.51); g.fill(); }
    }
    if (o.front) { // 背上的冰刺从肩后露出来
      for (const [x, y, h, a] of [[-.5, -.62, .5, -.5], [.5, -.62, .5, .5], [-.72, -.3, .4, -.9], [.72, -.3, .4, .9]]) shard(g, x, y, h, a);
      yetiHorn(g, -1); yetiHorn(g, 1);
    } else o.hands.forEach((h, i) => yetiArm(g, i ? 1 : -1, ...h));
    // 身体：深色打底，往里一层比一层亮
    tufts(g, 0, .36, .9, 1, 30, .13, FUR[0], 1); tufts(g, 0, .33, .85, .95, 28, .12, FUR[1], 2); tufts(g, -.05, .24, .66, .78, 24, .14, FUR[2], 3);
    const rows = []; for (let r = 0; r < 6; r++) for (let i = -3; i <= 3; i++) { const x = (i + (r & 1 ? .5 : 0)) * .2, y = -.42 + r * .24; if (Math.abs(x) < .68 - Math.abs(r - 2.5) * .07) rows.push([x + sway, y, .72 + .3 * hash(r * 7 + i), .03 * Math.sign(x || 1) + sway * .4, (r + i + 9) % 3]); }
    locks(g, '#a9c6e6', rows.filter(r => r[4] === 0).map(([x, y, s, w]) => [x + .02, y + .05, s, w])); locks(g, FUR[3], rows.filter(r => r[4] !== 0));
    if (o.front) { // 肚皮
      const l = g.createRadialGradient(0, .5, .1, 0, .55, .55); l.addColorStop(0, '#9fc0ec'); l.addColorStop(1, '#6d90c9'); g.fillStyle = l; g.beginPath(); g.ellipse(0, .58, .42, .5, 0, 0, 6.283); g.fill(); tufts(g, 0, .02, .5, .2, 16, .5, FUR[2], 8); locks(g, FUR[3], [[-.36, .06, 1], [-.18, .1, 1.15], [0, .12, 1.25], [.18, .1, 1.15], [.36, .06, 1]]);
      g.strokeStyle = 'rgba(60,90,145,.5)'; g.lineWidth = .025; g.lineCap = 'round'; g.beginPath(); g.moveTo(-.03, .84); g.lineTo(.03, .9); g.moveTo(.03, .84); g.lineTo(-.03, .9); g.stroke();
    } else for (const [x, y, h, a] of [[0, -.28, .5, 0], [-.2, .02, .42, -.35], [.2, .02, .42, .35], [0, .3, .46, 0], [-.18, .62, .34, -.3], [.18, .62, .34, .3]]) shard(g, x + sway, y, h, a);
    // 头
    g.save(); g.translate(sway * 1.4, Math.abs(o.step) * -.03); g.translate(0, -.5); g.rotate(sway * 1.2); g.translate(0, .5);
    if (!o.front) { yetiHorn(g, -1); yetiHorn(g, 1); for (const s of [-1, 1]) { g.fillStyle = '#41619c'; g.beginPath(); g.ellipse(s * .55, -.88, .15, .1, s * -.5, 0, 6.283); g.fill(); g.fillStyle = '#6f93cd'; g.beginPath(); g.ellipse(s * .56, -.89, .1, .06, s * -.5, 0, 6.283); g.fill(); } }
    tufts(g, 0, -.8, .55, .52, 20, .24, FUR[0], 11); tufts(g, 0, -.83, .52, .49, 20, .2, FUR[1], 12); tufts(g, -.03, -.88, .43, .4, 17, .2, FUR[2], 13);
    if (o.front) yetiFace(g, o.roar, t);
    else locks(g, FUR[3], [[-.32, -.98, .9, -.04], [-.12, -1.08, 1.05, -.02], [.1, -1.08, 1.05, .02], [.3, -.98, .9, .04], [-.24, -.76, 1, -.03], [0, -.82, 1.1], [.22, -.76, 1, .03], [-.12, -.54, .9], [.12, -.54, .9]]);
    for (const [x, h, w, c] of [[.17, .16, .2, 2], [-.17, .24, .16, 2], [.07, .27, .24, 3], [-.08, .33, .2, 3], [0, .2, .1, 3]]) { g.fillStyle = FUR[c]; g.beginPath(); g.moveTo(x - .11, -1.12); g.bezierCurveTo(x - .12, -1.22 - h * .5, x + w * .3, -1.2 - h, x + w, -1.18 - h * .85); g.bezierCurveTo(x + w * .5, -1.2 - h * .6, x + .12, -1.2, x + .1, -1.1); g.quadraticCurveTo(x, -1.02, x - .11, -1.12); g.fill(); } // 头顶一撮甩向一边的毛
    g.restore();
    if (o.front) o.hands.forEach((h, i) => { yetiArm(g, i ? 1 : -1, ...h); if (i && o.hold) { caughtSanta(g, t, h[0] + .06, h[1] + .26); yetiHand(g, h[0] + .02, h[1] - .12, .35, -1, .95); } });
  }
  function shard(g, x, y, h, a) { // 冰刺
    g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#4fa9dc'; g.beginPath(); g.moveTo(-h * .26, .04); g.lineTo(-h * .2, -h * .55); g.lineTo(0, -h); g.lineTo(0, .06); g.fill(); g.fillStyle = '#a9e6ff'; g.beginPath(); g.moveTo(h * .26, .04); g.lineTo(h * .2, -h * .5); g.lineTo(0, -h); g.lineTo(0, .06); g.fill(); g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.moveTo(h * .05, 0); g.lineTo(h * .07, -h * .72); g.lineTo(h * .13, -h * .55); g.lineTo(h * .12, 0); g.fill(); g.restore();
  }
  function caughtSanta(g, t, x, y) { // 被拎着后领、手脚乱蹬的圣诞老人
    const k = Math.sin(t * 16), w = Math.sin(t * 5) * .12; g.save(); g.translate(x, y); g.rotate(w); g.scale(.8, .8); g.lineCap = 'round';
    const st = (c, lw, ...p) => { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); p.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.stroke(); }, d = (a, b, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(a, b, r, 0, 6.283); g.fill(); };
    for (const s of [-1, 1]) { const lx = s * (.17 + .06 * k * s), ly = .98 + .05 * k * s; st('#a51525', .19, [s * .12, .66], [lx, ly]); st('#fff', .2, [lx, ly], [lx, ly + .02]); st('#22222b', .17, [lx, ly + .1], [lx + s * .08, ly + .13]); const ax = s * .48, ay = .2 - .16 * k * s; st('#c3202f', .16, [s * .24, .3], [ax, ay]); d(ax, ay, .1, '#fff'); d(ax + s * .06, ay - .04, .085, '#1e5b3a'); }
    g.fillStyle = '#d3283a'; g.beginPath(); g.moveTo(-.2, .12); g.bezierCurveTo(-.4, .4, -.38, .76, 0, .78); g.bezierCurveTo(.38, .76, .4, .4, .2, .12); g.fill(); st('#fff', .1, [-.27, .74], [.27, .74]); st('#1d1d24', .09, [-.33, .54], [.33, .54]); g.strokeStyle = '#f2c53d'; g.lineWidth = .03; g.strokeRect(-.07, .49, .14, .1);
    d(0, 0, .22, '#f5c3a2'); for (const [a, b, r] of [[-.17, .1, .11], [.17, .1, .11], [-.08, .19, .12], [.08, .19, .12], [0, .24, .11]]) d(a, b, r, '#fff'); d(0, .1, .045, '#7a2030'); d(0, .03, .045, '#f09a86'); for (const s of [-1, 1]) { d(s * .08, -.05, .042, '#fff'); d(s * .08, -.05, .022, '#22222b'); }
    g.fillStyle = '#d3283a'; g.beginPath(); g.moveTo(-.22, -.12); g.quadraticCurveTo(-.12, -.44, .1, -.46); g.quadraticCurveTo(.32, -.42, .36, -.2 + .03 * k); g.quadraticCurveTo(.26, -.28, .2, -.12); g.fill(); st('#fff', .1, [-.21, -.13], [.21, -.13]); d(.36, -.16 + .03 * k, .075, '#fff'); g.restore();
  }
  // 醒来时正脸吼一声再转身；追的时候在屏幕下方，越近露出来越多；抓到人就转过来炫耀
  function drawYeti(t) {
    if (!G.awake) return;
    const c = state === 'caught' || state === 'over', near = clamp(1 - G.gap / 22, 0, 1) ** .7, step = Math.sin(t * 11), R = U * (H < 480 ? 1.4 : 1.75); // 横屏矮，画小一点，别挡住雪橇
    let x = px(G.yx, PZ - 2), y, R2 = R, turn = 1, o;
    if (c) {
      const e = G.endT, k = clamp(e / .5, 0, 1), foot = py(0, PZ) + U * .5, r = Math.min(R, (foot - H * .1) / 3.2); R2 = lerp(R, r, k);
      x = lerp(x, clamp(px(G.x, PZ), r * 1.45, W - r * 1.7), k); y = lerp(H + R * 1.25 - near * R * 1.1, foot - r * 1.45, k) - Math.sin(k * Math.PI) * U * 1.1;
      turn = Math.cos(clamp((e - .55) / .28, 0, 1) * Math.PI); // 半圈转身
      if (e < .69) o = { step: 0, legs: k > .3, hands: [[-.75, -1.25, .3, .1], [.75, -1.25, -.3, .1]] };
      else { const l = Math.sin(t * 13); y += Math.abs(l) * R2 * .035; o = { front: true, step: l * .5, roar: .55 + .3 * Math.abs(l), legs: true, hold: true, hands: [[-1.02, .42, -2.5, .5], [1.2, -.95 + .05 * l, .2, .8]] }; }
    } else if (G.wakeT > 0) { // 从屏幕下面冒出来吼
      const k = 2 - G.wakeT, up = Math.min(clamp(k / .3, 0, 1), clamp((2 - k) / .45, 0, 1)), l = Math.sin(t * 40) * .02; turn = -Math.cos(clamp((k - 1.45) / .25, 0, 1) * Math.PI);
      x = W / 2 + l * R; y = H + R * (1.9 - 1.75 * Math.sin(up * 1.571)); o = k < 1.575 ? { front: true, step: l * 8, roar: clamp((k - .2) / .2, .1, 1), hands: [[-1.12, -.95 + l, -.35, .2], [1.12, -.95 - l, .35, .2]] } : { step, hands: [[-.8, -1.1, .2, .3], [.8, -1.1, -.2, .3]] };
    } else {
      if (near <= 0) return;
      y = H + R * 1.95 - near * R * 1.75 + Math.abs(step) * R * .05; o = { step, hands: [[-.82 + .06 * step, -1.12 + .16 * step, .25, .35 + .3 * step], [.82 + .06 * step, -1.12 - .16 * step, -.25, .35 - .3 * step]] };
    }
    if (c) { ctx.fillStyle = 'rgba(20,45,90,.25)'; ctx.beginPath(); ctx.ellipse(x, py(0, PZ) + U * .5, R2 * 1.05, R2 * .16, 0, 0, 6.283); ctx.fill(); }
    ctx.save(); ctx.translate(x, y); ctx.scale(R2 * Math.max(.06, Math.abs(turn)), R2); yeti(ctx, t, o); ctx.restore();
  }
  function drawFx(t, dt) {
    ctx.fillStyle = '#fff'; const v = state === 'pause' || state === 'over' ? 2 : G.v;
    for (const f of flakes) {
      f.z -= v * dt; f.y -= dt * 1.2; if (f.z < 1.4 || f.y < 0) { f.z = f.z < 1.4 ? 40 : rand(6, 40); f.x = rand(-9, 9); f.y = rand(1, 12); }
      const s = scaleAt(f.z), x = W / 2 + f.x * s, y = HZp + (camH - f.y) * s; ctx.globalAlpha = clamp((40 - f.z) / 12, 0, .8); ctx.beginPath(); ctx.arc(x, y, clamp(s * .035, .8, 5), 0, 6.283); ctx.fill();
    }
    const fast = G.dashT > 0 ? .55 : G.boostT > 0 ? .3 : state === 'play' && slope(G.d) < -.22 && G.v > 15 ? .2 : 0; // 陡坡上也有风的线条
    if (fast && dt) { ctx.strokeStyle = '#fff'; ctx.globalAlpha = fast; const cx = W / 2, cy = HZ + H * .1, R = Math.hypot(W, H) / 2; for (let i = 0; i < 22; i++) { const a = Math.random() * 6.283, r = R * rand(.62, .85), q = r + R * .3; ctx.lineWidth = rand(1, 3); ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); ctx.stroke(); } }
    for (const s of sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 620 * dt; s.life -= dt * 1.7; ctx.globalAlpha = Math.max(0, s.life); ctx.fillStyle = s.color; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill(); }
    sparks = sparks.filter(s => s.life > 0);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(12,36,72,.85)';
    ctx.lineWidth = 5; ctx.font = '21px "ZCOOL KuaiLe","PingFang SC","Microsoft YaHei",sans-serif';
    pops.forEach((p, i) => { p.y -= 55 * dt; p.life -= dt * 1.15; const x = clamp(p.x, 80, W - 80), y = p.y - (pops.length - 1 - i) * 4; ctx.globalAlpha = clamp(p.life * 1.6, 0, 1); ctx.strokeText(p.text, x, y); ctx.fillStyle = p.color; ctx.fillText(p.text, x, y); });
    pops = pops.filter(p => p.life > 0).slice(-5);
    if (banner && state !== 'over') {
      banner.life -= dt; ctx.globalAlpha = clamp(banner.life * 2, 0, 1); ctx.font = `${Math.min(30, W / 14)}px "ZCOOL KuaiLe","PingFang SC","Microsoft YaHei",sans-serif`; ctx.lineWidth = 7; const y = Math.max(HZ * .72, 128);
      ctx.strokeText(banner.text, W / 2, y, W - 24); ctx.fillStyle = '#fff'; ctx.fillText(banner.text, W / 2, y, W - 24); if (banner.life <= 0) banner = null;
    }
    ctx.globalAlpha = 1;
  }

  let last = performance.now(), t = 0, musRate = 1;
  function loop(now) {
    const gapT = now - last, real = clamp(gapT / 1000, 0, .05); last = now;
    if (state === 'play' && gapT < 120) { // 连续掉帧约两秒，就把清晰度降一档
      slow = Math.max(0, slow + (gapT > 21 ? 1 : -1.5)); if (slow > 70 && quality > .55) { quality -= .2; slow = 0; resize(); }
    }
    const run = state !== 'pause' && state !== 'over', dt = run ? real : 0; t += dt;
    if (state === 'play' || state === 'caught') { update(dt / 2); if (state === 'play' || state === 'caught') update(dt / 2); } else if (state === 'menu') autopilot(dt);
    camY = G.h * .36; // 跳起来时镜头跟着升高，横屏也不会飞出画面
    camX += (G.x * .7 - camX) * Math.min(1, dt * 9); bend = Math.sin(G.d / 190);
    // 镜头跟着坡度低头、抬头
    pitch += (clamp(slope(G.d + 5) * .8, -(HZ * .86) / F, .15) - pitch) * Math.min(1, dt * 3); gd = ht(G.d); HZp = HZ + pitch * F;
    shake = Math.max(0, shake - dt * 2.4);
    // 背景音乐跟着雪橇的速度走：撞了会慢下来，加速、冲刺时越来越快；不在滑的时候回到原速
    const beat = state === 'play' || state === 'caught' ? clamp(.62 + G.v * .0225, .72, 1.5) : 1; musRate += (beat - musRate) * Math.min(1, real * 2.2);
    snd.rate(Math.round(musRate * 50) / 50);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.save(); if (shake > 0) ctx.translate(rand(-9, 9) * shake, rand(-9, 9) * shake);
    drawSky(t); drawWorld(t);
    drawYeti(t); ctx.restore();
    drawFx(t, dt);
    requestAnimationFrame(loop);
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 250));
  { const g = $('yetiIcon').getContext('2d'); g.translate(33, 74); g.scale(33, 33); yeti(g, 0, { front: true, step: 0, roar: .8, hands: [] }); }
  resize(); showMenu(); snd.open(6);
  requestAnimationFrame(loop);
}
