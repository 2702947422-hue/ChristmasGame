// 暴力摩托的模型和风景：摩托、车手、路上的车、五条路的地形和路边的东西。都是代码搭出来的，没有外部素材。
window.MotoArt = (() => {
  'use strict';
  const { mul, mat, move, rotX, rotY, rotZ, at, cross, sub, dot, norm, rgb, shade, Build, CLOTH, PAINT, SHINE, GLOW } = MotoGL;
  const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }, TAU = Math.PI * 2;
  const col = h => rgb(h).map(v => v / 255);

  // ---------- 牌子上的字：全画在一张 1024×1024 的图上，SIGN[名字] 是它在图里的位置 ----------
  const ROAD = ['前方急弯', '慢点骑', '请勿打架', '连续下坡', '小心对向来车', '头盔戴好', '前方测速', '拳头别伸过线'];
  const NEON = [['火锅', '#ff4438'], ['夜宵', '#ffb42e'], ['修车', '#35d8ff'], ['面馆', '#ff7a2e'], ['旅馆', '#ff5fae'], ['烧烤', '#ff3d3d'], ['网吧', '#5ee06a'], ['茶楼', '#ffd84a']];
  const ADS = [['摔车？找老炮', '#c8281e', '#fff'], ['头盔第二顶半价', '#ffc629', '#17181c'], ['跌打药酒', '#1c6b45', '#fff3c4'], ['此路拳风较大', '#17181c', '#ffc629']];
  const BACK = ['暴', '铁', '红', '镜', '炮', '椒', '租', '闷'], SIGN = {}, FONT = '"ZCOOL QingKe HuangYou","PingFang SC","Microsoft YaHei",sans-serif';
  function atlas() {
    const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
    const cell = (k, x, y, w, h) => { SIGN[k] = [(x + 2) / 1024, (y + 2) / 1024, (x + w - 2) / 1024, (y + h - 2) / 1024]; return [x, y, w, h]; };
    const text = (t, x, y, w, h, color, max = 84) => { g.fillStyle = color; let z = max; do g.font = `${z}px ${FONT}`; while (g.measureText(t).width > w - 26 && (z -= 2) > 10); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x + w / 2, y + h / 2 + z * .04); };
    const board = (k, t, x, y, bg, fg, line) => { const [, , w, h] = cell(k, x, y, 256, 128); g.fillStyle = bg; g.fillRect(x, y, w, h); if (line) { g.strokeStyle = fg; g.lineWidth = 5; g.strokeRect(x + 9, y + 9, w - 18, h - 18); } text(t, x, y, w, h, fg); };
    const gate = (k, t, x) => { cell(k, x, 0, 512, 128); for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#f4f4f0' : '#17181c'; g.fillRect(x + i * 32, j * 32, 32, 32); } g.fillStyle = '#ffc629'; g.fillRect(x + 96, 0, 320, 128); text(t, x + 96, 0, 320, 128, '#17181c', 112); };
    gate('end', '终点', 0); gate('go', '起点', 512);
    ROAD.forEach((t, i) => board('road' + i, t, i % 4 * 256, 128 + (i >> 2) * 128, i % 3 === 2 ? '#0f5f3c' : '#1550a5', '#ffffff', 1));
    NEON.forEach(([t, c2], i) => { const x = i % 4 * 256, y = 384 + (i >> 2) * 128; cell('neon' + i, x, y, 256, 128); g.fillStyle = '#120d1c'; g.fillRect(x, y, 256, 128); g.save(); g.beginPath(); g.rect(x, y, 256, 128); g.clip(); g.shadowColor = c2; g.shadowBlur = 24; g.strokeStyle = c2; g.lineWidth = 6; g.strokeRect(x + 12, y + 12, 232, 104); text(t, x, y, 256, 128, c2, 92); text(t, x, y, 256, 128, c2, 92); g.restore(); });
    ADS.forEach(([t, bg, fg], i) => board('ad' + i, t, i * 256, 640, bg, fg));
    BACK.forEach((t, i) => { const x = i * 128; cell('back' + i, x, 768, 128, 128); text(t, x - 13, 768, 154, 128, i === 6 ? '#c8281e' : '#fff6dc', 124); });
    cell('turn', 0, 896, 128, 128); g.fillStyle = '#ffc629'; g.fillRect(0, 896, 128, 128); g.fillStyle = '#17181c'; g.beginPath(); for (const x of [10, 66]) { g.moveTo(x, 910); g.lineTo(x + 24, 910); g.lineTo(x + 54, 960); g.lineTo(x + 24, 1010); g.lineTo(x, 1010); g.lineTo(x + 28, 960); } g.fill();
    cell('limit', 128, 896, 128, 128); g.fillStyle = '#fff'; g.beginPath(); g.arc(192, 960, 60, 0, TAU); g.fill(); g.strokeStyle = '#d3252f'; g.lineWidth = 14; g.beginPath(); g.arc(192, 960, 53, 0, TAU); g.stroke(); text('60', 128, 896, 128, 128, '#17181c', 78);
    cell('cop', 256, 896, 128, 128); text('交警', 243, 896, 154, 128, '#ffffff', 66);
    cell('taxi', 384, 896, 128, 128); g.fillStyle = '#ffc629'; g.fillRect(384, 896, 128, 128); text('出租', 384, 896, 128, 128, '#17181c', 60);
    cell('food', 512, 896, 128, 128); text('外卖', 499, 896, 154, 128, '#17181c', 70);
    return c;
  }
  atlas(); // 先占好位置；字体到了再画一次真的
  // 一块牌子：c 是中心，w、h 大小，right 和 up 是牌子的横竖方向
  function sign(b, key, c, w, h, right = [1, 0, 0], up = [0, 1, 0], lit = 0, flip = false) {
    const [u0, v0, u1, v1] = SIGN[key], q = (x, y) => [0, 1, 2].map(i => c[i] + right[i] * x * w / 2 + up[i] * y * h / 2), [l, r] = flip ? [u1, u0] : [u0, u1], n = cross(up, right);
    b.quad(q(-1, 1), q(1, 1), q(1, -1), q(-1, -1), [255, 255, 255], lit ? GLOW : 0, [c[0] + n[0], c[1] + n[1], c[2] + n[2]].map((v, i) => 2 * c[i] - v), [[l, v0], [r, v0], [r, v1], [l, v1]]);
  }

  // ---------- 摩托：hip 坐在哪，lean 上身前倾，hand 手把，foot 脚踏，w 轮子 [前轮 z, 前轮半径, 后轮 z, 后轮半径, 后胎宽] ----------
  const METAL = '#a9b0ba', DARK = '#23252b', BLACK = '#15161a';
  const SHAPES = {
    scooter: { hip: [0, .8, -.36], lean: .1, hand: [.3, 1.02, .3], foot: [.17, .36, .2], w: [.66, .25, -.6, .25, .13] },
    naked: { hip: [0, .86, -.32], lean: .42, hand: [.36, 1.06, .4], foot: [.23, .4, -.22], w: [.74, .32, -.7, .32, .19] },
    dirt: { hip: [0, .98, -.3], lean: .3, hand: [.42, 1.2, .36], foot: [.23, .44, -.12], w: [.8, .37, -.72, .35, .15] },
    cruiser: { hip: [0, .7, -.4], lean: .02, hand: [.42, 1.08, .28], foot: [.3, .36, .4], w: [.98, .32, -.78, .33, .26] },
    sport: { hip: [0, .9, -.42], lean: .86, hand: [.31, .93, .4], foot: [.22, .46, -.4], w: [.76, .32, -.72, .33, .23] },
  };
  function bikeMesh(kind) {
    const b = new Build(), S = SHAPES[kind], [zf, rf, zr, rr] = S.w, W = '#ffffff';
    const pair = f => { f(-1); f(1); }, pipe = (a, c, r, co = METAL, al = SHINE, n = 6) => pair(s => b.cyl([a[0] * s, a[1], a[2]], [c[0] * s, c[1], c[2]], r, r, co, al, n));
    const tail = (y, z, w = .16) => { b.box(0, y, z, w, .06, .05, '#ff2418', GLOW); b.box(0, y - .2, z - .02, .2, .14, .02, '#f0f0ea'); b.box(0, y - .24, z + .06, .1, .26, .05, BLACK); };
    if (kind === 'scooter') { // 买菜踏板：后座绑着外卖箱
      b.loft([[-.86, .62, .1, .08], [-.7, .6, .19, .16], [-.3, .56, .19, .18], [-.08, .48, .15, .14]], W, PAINT); b.loft([[-.74, .77, .14, .05], [-.3, .78, .17, .06], [-.04, .74, .12, .05]], '#3a2a24');
      b.box(0, .3, .16, .4, .08, .52, DARK); b.loft([[.36, .62, .23, .3], [.47, .64, .2, .33], [.55, .62, .1, .26]], W, PAINT); b.loft([[.5, .3, .09, .07], [.7, .52, .1, .05], [.92, .4, .07, .05]], W, PAINT);
      b.loft([[.26, 1.0, .16, .07], [.42, 1.02, .17, .1], [.52, 1, .1, .08]], W, PAINT); b.ball(0, 1.0, .5, .08, .07, .05, '#fff6d8', GLOW, 8, 5); pipe([.11, .85, .5], [.11, .28, zf], .025); b.cyl([-.34, 1.03, .3], [.34, 1.03, .3], .018, .018, BLACK, 0, 6);
      pair(s => { b.cyl([s * .27, 1.05, .33], [s * .33, 1.24, .32], .01, .01, BLACK, 0, 4); b.ball(s * .34, 1.27, .32, .06, .045, .015, METAL, SHINE, 7, 4); });
      b.box(0, .82, -.84, .46, .42, .42, '#ffc629'); b.box(0, 1.24, -.84, .48, .04, .44, '#e0a512'); b.box(0, .74, -.76, .3, .06, .3, METAL, SHINE); tail(.64, -.89, .2); b.cyl([.2, .34, -.3], [.22, .36, -.82], .05, .055, METAL, SHINE, 8);
      return b;
    }
    pipe([.11, S.hand[1] - .06, zf - .28], [.11, rf, zf], .032); b.cyl([-S.hand[0], S.hand[1], S.hand[2]], [S.hand[0], S.hand[1], S.hand[2]], .018, .018, BLACK, 0, 6); pipe([.1, .42, -.12], [.12, rr, zr], .034, DARK, 0);
    if (kind !== 'dirt') pair(s => { b.cyl([s * S.hand[0] * .8, S.hand[1], S.hand[2] + .04], [s * (S.hand[0] + .03), S.hand[1] + .17, S.hand[2] + .06], .01, .01, BLACK, 0, 4); b.ball(s * (S.hand[0] + .05), S.hand[1] + .2, S.hand[2] + .06, .075, .045, .015, DARK, SHINE, 7, 4); });
    if (kind === 'naked') {
      b.loft([[-.14, .84, .1, .07], [.0, .92, .17, .12], [.24, .95, .18, .13], [.42, .88, .1, .08]], W, PAINT); b.loft([[-.94, .98, .05, .04], [-.7, .9, .11, .06], [-.12, .82, .13, .06]], '#26221f'); b.loft([[-.96, .94, .05, .035], [-.6, .82, .13, .05], [-.2, .76, .12, .05]], W, PAINT);
      b.box(0, .34, .08, .34, .34, .4, DARK, 0, { tx: .8 }); pair(s => { for (let i = 0; i < 3; i++) b.box(s * .16, .42 + i * .08, .08, .06, .03, .34, METAL, SHINE); }); b.cyl([-.18, .44, -.06], [.18, .44, -.06], .1, .1, METAL, SHINE, 10);
      b.ball(0, .98, .56, .12, .12, .1, DARK, SHINE); b.ball(0, .98, .6, .1, .1, .08, '#fff6d8', GLOW); b.cyl([.12, .36, .22], [.17, .32, -.2], .03, .03, METAL, SHINE); b.cyl([.18, .34, -.25], [.23, .5, -.85], .055, .07, METAL, SHINE, 10); b.loft([[zf - .22, rf + .33, .08, .02], [zf, rf + .39, .085, .02], [zf + .2, rf + .32, .08, .02]], W, PAINT); tail(.96, -.96);
    } else if (kind === 'dirt') {
      b.loft([[-.02, .96, .1, .08], [.2, 1.02, .15, .1], [.42, 1.0, .1, .08]], W, PAINT); b.loft([[-.82, 1.05, .08, .035], [-.3, 1.0, .11, .05], [.2, 1.08, .1, .05]], BLACK); b.loft([[-1.08, 1.12, .07, .02], [-.7, 1.0, .1, .03], [-.4, .94, .1, .04]], W, PAINT); b.loft([[.44, .98, .08, .02], [.8, .97, .1, .02], [1.14, .88, .07, .02]], W, PAINT);
      pair(s => b.box(s * .15, .78, .28, .03, .28, .34, '#f4f4f0', 0, { tz: .6 })); b.box(0, 1.02, .52, .24, .26, .03, '#ffd23e', 0, { tx: 1.1 }); b.box(0, .4, .08, .26, .36, .32, DARK); b.cyl([.12, .6, .22], [.2, .66, -.2], .028, .028, METAL, SHINE); b.cyl([.18, .74, -.3], [.2, .9, -.82], .05, .055, METAL, SHINE, 9); tail(1.02, -1.0, .1);
      pair(s => b.box(s * .42, 1.14, .42, .16, .12, .05, W, PAINT));
    } else if (kind === 'cruiser') {
      b.loft([[-.22, .72, .1, .06], [.0, .82, .19, .11], [.34, .9, .18, .12], [.56, .88, .08, .06]], W, PAINT); b.loft([[-.74, .74, .13, .05], [-.46, .67, .2, .06], [-.2, .68, .15, .05]], '#2a1c17'); b.loft([[zr - .36, .56, .15, .04], [zr - .14, .72, .16, .05], [zr + .2, .68, .16, .05]], W, PAINT); b.loft([[zf - .24, rf + .28, .1, .025], [zf, rf + .38, .11, .025], [zf + .24, rf + .26, .1, .025]], W, PAINT);
      b.box(0, .26, .06, .32, .22, .5, DARK); for (const [z, a] of [[-.06, -.14], [.2, .16]]) { b.cyl([0, .44, z], [0, .74, z + a * .6], .12, .11, METAL, SHINE, 9); b.cyl([0, .52, z + a * .14], [0, .56, z + a * .2], .15, .15, DARK, 0, 9); }
      pair(s => { b.cyl([s * .16, .38, .2], [s * .24, .3, -.2], .035, .035, METAL, SHINE); b.cyl([s * .24, .3, -.2], [s * .26, .34, -1.05], .055, .075, METAL, SHINE, 10); b.ball(s * .2, .97, .62, .06, .06, .06, '#ffd9a0', GLOW, 7, 5); b.box(s * .27, .42, -.72, .13, .28, .42, '#2a1c17'); });
      b.ball(0, .98, .66, .13, .13, .11, METAL, SHINE); b.ball(0, .98, .7, .11, .11, .09, '#fff6d8', GLOW); pipe([.1, .7, -.72], [.08, 1.16, -.86], .014); b.box(0, 1.0, -.86, .2, .2, .05, '#2a1c17'); tail(.68, -1.14, .2);
    } else { // sport 仿赛
      b.loft([[.98, .74, .04, .03], [.86, .8, .16, .1], [.6, .82, .22, .2], [.36, .72, .24, .28], [.02, .58, .2, .26], [-.2, .52, .12, .16]], W, PAINT); b.loft([[.78, .93, .12, .05], [.56, 1.04, .15, .1], [.4, 1.0, .13, .06]], '#3b4a5c', SHINE); pair(s => { b.box(s * .1, .77, .93, .1, .045, .06, '#fff6d8', GLOW); b.box(s * .225, .58, .2, .03, .1, .5, '#f4f4f0', 0, { tz: .5 }); });
      b.loft([[-.22, .84, .1, .06], [-.04, .94, .18, .13], [.2, .98, .19, .14], [.4, .92, .12, .08]], W, PAINT); b.loft([[-.5, .9, .13, .04], [-.2, .84, .14, .05]], '#1c1d22'); b.loft([[-1.04, 1.1, .05, .03], [-.86, 1.04, .1, .07], [-.52, .9, .13, .09], [-.3, .8, .1, .08]], W, PAINT);
      pair(s => { b.cyl([s * .16, .42, -.3], [s * .2, .5, -.52], .035, .035, METAL, SHINE); b.cyl([s * .2, .5, -.5], [s * .22, .66, -1.0], .06, .075, '#c9ced6', SHINE, 10); }); b.loft([[zf - .2, rf + .3, .08, .02], [zf, rf + .38, .085, .02], [zf + .24, rf + .27, .07, .02]], W, PAINT); tail(1.0, -1.04, .2);
    }
    return b;
  }
  function wheelMesh() { // 半径 1、宽 1，用的时候再缩放
    const b = new Build(); b.cyl([-.42, 0, 0], [.42, 0, 0], 1, 1, '#1a1a1f', 0, 18, false); for (const s of [-1, 1]) { b.cyl([s * .42, 0, 0], [s * .5, 0, 0], 1, .84, '#121216', 0, 18); b.cyl([s * .44, 0, 0], [s * .52, 0, 0], .74, .7, '#d8dce2', SHINE, 14); b.cyl([s * .46, 0, 0], [s * .53, 0, 0], .6, .6, '#1b1c21', 0, 14); for (let k = 0; k < 5; k++) { b.m = rotX(k / 5 * TAU); b.box(s * .52, .05, 0, .08, .6, .15, '#d8dce2', SHINE); } b.m = null; }
    for (let k = 0; k < 9; k++) { b.m = rotX(k / 9 * TAU); b.box(0, .985, 0, .5, .025, .1, '#2c2c33'); } b.m = null; return b;
  }

  // ---------- 车手 ----------
  const HEADS = {
    helmet: b => { b.ball(0, .15, 0, .155, .165, .175, '#ffffff', PAINT, 12, 8); b.ball(0, .15, .045, .13, .085, .145, '#1b2632', SHINE, 10, 6); b.box(0, .02, .08, .16, .07, .13, '#ffffff', PAINT, { tx: .9 }); b.box(0, .295, -.02, .05, .03, .2, '#f4f4f0'); },
    ponytail: b => { HEADS.helmet(b); b.cyl([0, .08, -.15], [0, -.12, -.27], .06, .05, '#20120e', 0, 7); b.cyl([0, -.12, -.27], [0, -.34, -.3], .05, .012, '#20120e', 0, 7); },
    bald: b => { b.ball(0, .14, 0, .125, .155, .135, '#e0a578', 0, 11, 8); b.cyl([0, .17, 0], [0, .215, 0], .138, .134, '#c8281e', 0, 12); b.box(0, .15, -.17, .04, .05, .08, '#c8281e'); b.box(.03, .05, -.17, .03, .13, .02, '#c8281e'); b.box(0, .12, .11, .17, .045, .05, '#15161a', SHINE); b.ball(0, .03, .09, .05, .03, .05, '#8a5a3c', 0, 6, 4); },
    glasses: b => { HEADS.helmet(b); for (const s of [-1, 1]) b.cyl([s * .068, .16, .15], [s * .068, .16, .21], .062, .062, '#e9eef2', 0, 10); for (const s of [-1, 1]) b.cyl([s * .068, .16, .2], [s * .068, .16, .215], .046, .046, '#4fb3d9', SHINE, 10); },
    beard: b => { b.ball(0, .14, 0, .125, .15, .135, '#d99c70', 0, 10, 7); b.ball(0, .17, -.01, .15, .135, .16, '#2b2d33', SHINE, 10, 5, 0, .52); b.box(0, .165, .15, .2, .02, .1, '#2b2d33', SHINE); b.ball(0, .02, .07, .11, .12, .1, '#cfd2d4', 0, 8, 6); b.box(0, .125, .115, .18, .05, .05, '#15161a', SHINE); },
    mohawk: b => { HEADS.helmet(b); for (let i = 0; i < 6; i++) { const a = -.9 + i * .38, y = .15 + Math.cos(a) * .15, z = -Math.sin(-a) * -.16; b.cyl([0, y, -z], [0, y + Math.cos(a) * .15, -z - Math.sin(a) * -.13], .04, 0, '#57e05a', 0, 5); } },
    straw: b => { b.ball(0, .14, 0, .125, .15, .135, '#e0a578', 0, 10, 7); b.cyl([0, .21, 0], [0, .225, 0], .32, .3, '#e2bf6e', 0, 14); b.cyl([0, .22, 0], [0, .34, 0], .15, .11, '#ecca7c', 0, 12); b.cyl([0, .225, 0], [0, .255, 0], .156, .152, '#c8281e', 0, 12); b.cyl([.05, .09, .12], [.09, .08, .22], .012, .012, '#f4f4f0', 0, 5); },
    horns: b => { HEADS.helmet(b); for (const s of [-1, 1]) { b.cyl([s * .12, .22, 0], [s * .22, .3, 0], .045, .032, '#f1e6cf', 0, 7); b.cyl([s * .22, .3, 0], [s * .24, .42, .03], .032, 0, '#f1e6cf', 0, 7); } },
    cop: b => { HEADS.helmet(b); b.cyl([0, .16, 0], [0, .2, 0], .168, .165, '#1e4fb0', 0, 12); b.ball(0, .24, .14, .035, .035, .02, '#ffd23e', SHINE, 6, 4); },
  };
  const WEAPONS = {
    bat: b => { b.cyl([0, -.12, 0], [0, .2, 0], .022, .026, '#8a5a30', 0, 7); b.cyl([0, .2, 0], [0, .82, 0], .028, .055, '#c99556', 0, 8); b.ball(0, .82, 0, .055, .03, .055, '#c99556', 0, 8, 4); },
    chain: b => { for (let i = 0; i < 9; i++) { const y = i * .1; b.box(i % 2 ? .012 : -.012, y, 0, i % 2 ? .07 : .035, .1, i % 2 ? .035 : .07, i % 2 ? '#c7ccd4' : '#8e95a0', SHINE); } b.box(0, .9, 0, .11, .13, .09, '#d9a520', SHINE); },
    wrench: b => { b.box(0, -.1, 0, .06, .7, .03, '#b9c0ca', SHINE); for (const s of [-1, 1]) b.box(s * .06, .58, 0, .06, .17, .04, '#b9c0ca', SHINE); b.box(0, .54, 0, .17, .08, .04, '#b9c0ca', SHINE); },
    slipper: b => { b.loft([[-.03, .16, .06, .2], [.03, .16, .06, .2]], '#2f8fe0', 0, .75); b.loft([[-.035, .3, .055, .05], [-.1, .28, .05, .04]], '#f4f4f0', 0, .7); },
    pan: b => { b.cyl([0, -.1, 0], [0, .34, 0], .02, .024, '#2a2b30', 0, 6); b.cyl([0, .52, -.03], [0, .52, .03], .2, .23, '#33353b', SHINE, 14); b.cyl([0, .52, .02], [0, .52, .035], .18, .19, '#55585f', SHINE, 14); },
    baton: b => { b.cyl([0, -.1, 0], [0, .62, 0], .026, .03, '#1b1c21', SHINE, 7); b.cyl([0, .42, 0], [0, .56, 0], .034, .034, '#ff5a2a', GLOW, 7); },
  };
  let R = null, M = null;
  function init(render) { // 所有模型只搭一次
    R = render; const one = f => { const b = new Build(); f(b); return R.mesh(b); }, all = (o, f) => Object.fromEntries(Object.keys(o).map(k => [k, f(k)]));
    M = {
      bike: all(SHAPES, k => R.mesh(bikeMesh(k))), wheel: R.mesh(wheelMesh()), head: all(HEADS, k => one(HEADS[k])), weapon: all(WEAPONS, k => one(WEAPONS[k])),
      limb: one(b => b.cyl([0, 0, 0], [0, 1, 0], 1, .78, '#ffffff', CLOTH, 8)), joint: one(b => b.ball(0, 0, 0, 1, 1, 1, '#ffffff', CLOTH, 7, 5)),
      torso: one(b => { b.m = new Float32Array([1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1]); b.loft([[-.06, 0, .15, .11], [.12, 0, .155, .115], [.34, 0, .215, .135], [.48, 0, .2, .11], [.55, 0, .08, .07]], '#ffffff', CLOTH, .6); b.loft([[.02, 0, .162, .122], [.055, 0, .162, .122]], '#17181c', 0, .6); b.loft([[.385, 0, .218, .137], [.42, 0, .216, .134]], '#f4f4f0', 0, .6); }),
      boot: one(b => { b.loft([[-.09, .03, .05, .05], [.02, .035, .055, .06], [.15, .015, .045, .035]], '#17181c', SHINE); }),
      siren: one(b => { b.cyl([0, 1.0, -1.02], [0, 1.34, -1.02], .012, .012, METAL, SHINE, 5); }), lightR: one(b => b.box(-.07, 1.32, -1.02, .13, .1, .1, '#ff2418', GLOW)), lightB: one(b => b.box(.07, 1.32, -1.02, .13, .1, .1, '#2a6bff', GLOW)),
      blade: one(b => { for (let k = 0; k < 3; k++) { b.m = rotZ(k / 3 * TAU); b.box(0, .6, 0, 1, 17, .35, '#f6f8fa', 0, { tx: .25 }); } b.m = null; b.ball(0, 0, -.4, 1.1, 1.1, 1.2, '#eef1f4', 0, 8, 6); }),
      car: all(CARS, k => one(CARS[k].make)), water: null,
    };
    M.sign = {}; redraw(); return M;
  }
  function redraw() { R.texture(atlas()); for (const k of ['cop', ...BACK.map((_, i) => 'back' + i)]) { if (M.sign[k]) R.free(M.sign[k]); const b = new Build(); sign(b, k, [0, .2, -.15], .26, .26, [1, 0, 0], [0, 1, 0]); M.sign[k] = R.mesh(b); } for (const k of ['taxi', 'food']) { if (M.sign[k]) R.free(M.sign[k]); const b = new Build(); if (k === 'food') sign(b, k, [0, 1.03, -1.056], .34, .34); else sign(b, k, [0, 1.56, -.46], .5, .2); M.sign[k] = R.mesh(b); } }

  const limbM = (a, b, r) => { const d = sub(b, a), l = Math.hypot(...d) || .01, y = [d[0] / l, d[1] / l, d[2] / l], x = norm(cross(y, Math.abs(y[2]) > .9 ? [1, 0, 0] : [0, 0, 1])), z = cross(x, y); return mat(x.map(v => v * r), d, z.map(v => v * r), a); };
  const mid3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  function knee(a, c, l1, l2, pole) { // 两节肢体中间的关节该在哪
    const v = sub(c, a), d = Math.max(.05, Math.hypot(...v)), y = v.map(q => q / d); if (d >= l1 + l2) return mid3(a, c, l1 / (l1 + l2));
    const k = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - k * k)), pp = dot(pole, y), p = norm(pole.map((q, i) => q - y[i] * pp)); return a.map((q, i) => q + y[i] * k + p[i] * h);
  }
  const SKIN = col('#e0a578'), GLOVE = col('#1c1d22');
  // 画一个车手。B 是车（或人站着的地方）的矩阵；look 是穿着；o 里放动作：
  // atk {k, side, w 蓄力 0-1, e 出手 0-1}、weapon、hurt、run 跑步的相位、fall 翻滚的相位
  function rider(B, shape, look, o, plane, lamp) {
    const S = SHAPES[shape], ride = o.run == null && o.fall == null, put = (m, L, t) => R.add(m, mul(B, L), t, plane, 0, 0, lamp), far = o.far;
    const J = look.jc || (look.jc = { a: col(look.jacket), p: col(look.pants), h: col(look.helmet), s: look.bare ? SKIN : col(look.jacket) });
    let hip = S.hip.slice(), lean = S.lean, sway = 0, hands, feet, twist = 0; const atk = o.atk;
    if (ride) { hands = [-1, 1].map(s => [s * S.hand[0], S.hand[1] + .03, S.hand[2] - .02]); feet = [-1, 1].map(s => [s * S.foot[0], S.foot[1], S.foot[2]]); lean += (o.tuck || 0) - (o.hurt || 0) * .35; sway = (o.hurt || 0) * (o.hurtSide || 1) * .2; }
    else if (o.run != null) { const p = o.run; hip = [0, .92 + Math.abs(Math.sin(p)) * .05, 0]; lean = .22; hands = [-1, 1].map(s => [s * .27, 1.08 + Math.sin(p) * s * .1, .1 + Math.sin(p) * s * .34]); feet = [-1, 1].map(s => [s * .1, .06 + Math.max(0, -Math.cos(p) * s) * .28, -Math.sin(p) * s * .42]); }
    else { const p = o.fall; hip = [0, .1, 0]; lean = .3 + Math.sin(p * 1.3) * .5; hands = [-1, 1].map(s => [s * (.5 + Math.sin(p + s) * .15), .5 + Math.cos(p * 1.7 + s) * .35, .3 + Math.sin(p * 1.4 + s) * .3]); feet = [-1, 1].map(s => [s * .28, -.4 + Math.sin(p * 1.5 + s * 2) * .3, .3 + Math.cos(p * 1.2 + s) * .35]); }
    let wh = 1, wd = [.18, .8, -.56];
    if (atk) {
      const s = atk.side, i = s > 0 ? 1 : 0, w = atk.w, e = atk.e, sh = hip[1] + Math.cos(lean) * .46;
      if (atk.k === 'kick') { feet[i] = mid3(mid3(feet[i], [s * .3, hip[1] - .12, .02], w), [s * 1.0, hip[1] - .22, .1], e); sway -= s * .16 * Math.max(w * .5, e); }
      else if (atk.k === 'punch') { hands[i] = mid3(mid3(hands[i], [s * .34, sh - .06, -.22], w), [s * .92, sh + .06, .2], e); sway += s * (.12 * e - .04 * w); twist = s * .35 * e; }
      else { hands[i] = mid3(mid3(hands[i], [s * .42, sh + .42, -.2], w), [s * .8, sh, .22], e); sway += s * (.13 * e - .05 * w); wh = i; wd = norm(mid3(mid3(wd, [s * .15, .75, -.7], w), [s * .95, .12, .28], e)); }
    }
    const nk = [hip[0] + Math.sin(sway) * .55, hip[1] + Math.cos(lean) * .52, hip[2] + Math.sin(lean) * .52], y = norm(sub(nk, hip)), x = norm([Math.cos(twist) - y[0] * y[0], -y[0] * y[1], -Math.sin(twist) - y[0] * y[2]]), z = cross(x, y);
    const T = mat(x, y, z, hip); put(M.torso, T, J.a); if (!far && look.back != null) R.add(M.sign[look.back === 'cop' ? 'cop' : 'back' + look.back], mul(B, T), undefined, null, 3, 0, lamp);
    const look0 = o.look || 0, tip = ride ? lean * .35 : lean * .5; put(M.head[look.head], mul(mul(move(nk[0] + y[0] * .03, nk[1] + y[1] * .03, nk[2] + y[2] * .03), rotY(look0)), rotX(-tip + (o.hurt || 0) * .5)), J.h);
    for (const i of [0, 1]) {
      const s = i ? 1 : -1, sh = at(T, s * .2, .42, 0), th = at(T, s * .1, 0, 0), el = knee(sh, hands[i], .29, .29, [s * .8, -.6, -.5]), kn = knee(th, feet[i], .44, .44, ride ? [s * .45, .5, .8] : [0, .2, 1]);
      put(M.limb, limbM(sh, el, .068), J.a); put(M.limb, limbM(el, hands[i], .056), J.s); put(M.limb, limbM(th, kn, .092), J.p); put(M.limb, limbM(kn, feet[i], .07), J.p);
      put(M.boot, move(feet[i][0], feet[i][1] - .04, feet[i][2]), undefined); if (!far) { put(M.joint, move(...hands[i], .062), look.bare ? SKIN : GLOVE); put(M.joint, move(...kn, .084), J.p); put(M.joint, move(...sh, .084), J.a); }
    }
    if (o.weapon && ride) { const g = hands[wh], yy = norm(wd), xx = norm(cross(yy, [0, 0, 1])), zz = cross(xx, yy); put(M.weapon[o.weapon], mat(xx, yy, zz, g)); }
    return at(B, nk[0], nk[1] + .2, nk[2]); // 头在哪，挂名字用
  }
  function bike(B, shape, tint, spin, steer, plane, lamp, brake) {
    const [zf, rf, zr, rr, w] = SHAPES[shape].w, X = rotX(-spin); R.add(M.bike[shape], B, tint, plane, 0, brake ? .25 : 0, lamp);
    const wh = (z, r, q, st) => { let L = mul(rotY(st), mul(X, move(0, 0, 0, q, r, r))); L[12] = 0; L[13] = r; L[14] = z; R.add(M.wheel, mul(B, L), undefined, plane, 0, 0, lamp); }; wh(zf, rf, Math.min(w, .15), steer); wh(zr, rr, w, 0);
  }

  // ---------- 路上的车：hw 半宽，hl 半长，h 高度；ramp 是能飞过去的坡板车 ----------
  const lights = (b, w, y, zf, zr) => { for (const s of [-1, 1]) { b.box(s * w, y, zf, .3, .14, .06, '#fff3cf', GLOW); b.box(s * w, y, zr, .3, .15, .06, '#ff2a1e', GLOW); } };
  const wheels = (b, x, r, zs, w = .24) => { for (const z of zs) for (const s of [-1, 1]) { b.cyl([s * x, r, z], [s * (x + w), r, z], r, r, '#17171b', 0, 11); b.cyl([s * (x + w * .8), r, z], [s * (x + w + .02), r, z], r * .58, r * .52, '#b9bec6', SHINE, 9); } };
  const glassCab = (b, z0, z1, y, h, w) => b.loft([[z1, y, w, .05], [z1 - .75, y + h * .5, w * .95, h * .5], [z0 + .55, y + h * .52, w * .95, h * .5], [z0, y + .02, w * .95, .08]], '#1d2a36', SHINE, .82);
  const CARS = {
    sedan: { hw: .93, hl: 2.25, h: 1.35, make: b => { b.loft([[2.25, .52, .74, .16], [2.1, .56, .88, .24], [.9, .64, .93, .3], [-1.6, .66, .93, .31], [-2.1, .66, .88, .26], [-2.25, .62, .76, .18]], '#ffffff', PAINT, .84); glassCab(b, -1.85, 1.2, .86, .52, .78); b.loft([[.3, 1.385, .7, .03], [-1.1, 1.395, .7, .03]], '#ffffff', PAINT, .9); wheels(b, .72, .32, [1.35, -1.35]); lights(b, .66, .6, 2.2, -2.23); b.box(0, .46, -2.26, .5, .15, .03, '#2f6fd8'); } },
    taxi: { hw: .93, hl: 2.25, h: 1.35, make: b => { CARS.sedan.make(b); b.box(0, 1.42, -.4, .52, .22, .2, '#ffe08a', GLOW); b.loft([[1.6, .62, .95, .07], [-1.8, .64, .95, .07]], '#f4f4f0', 0, .9); } },
    van: { hw: .98, hl: 2.4, h: 2.0, make: b => { b.loft([[2.4, .62, .82, .22], [2.25, .72, .94, .36], [1.5, .95, .97, .5], [.9, 1.2, .97, .78], [-2.3, 1.2, .97, .8], [-2.42, 1.18, .9, .72]], '#ffffff', PAINT, .86); b.loft([[1.98, 1.12, .8, .12], [1.2, 1.62, .82, .28]], '#1d2a36', SHINE, .85); for (const s of [-1, 1]) b.box(s * .975, 1.3, -.4, .03, .42, 2.2, '#1d2a36', SHINE); b.box(0, 1.28, -2.43, 1.5, .48, .04, '#1d2a36', SHINE); wheels(b, .76, .34, [1.5, -1.45]); lights(b, .74, .7, 2.32, -2.42); } },
    truck: { hw: 1.25, hl: 4.1, h: 3.3, make: b => { b.box(0, .7, 3.05, 2.3, 1.9, 1.9, '#ffffff', PAINT, { tz: .86, sz: -.1 }); b.box(0, 1.6, 3.96, 2.0, .75, .06, '#1d2a36', SHINE); b.box(0, .55, -.9, 2.3, .3, 6.2, DARK); b.box(0, .85, -1.0, 2.5, 2.4, 6.1, '#e4e2d8'); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) b.box(s * 1.26, .85, -3.7 + i * .92, .05, 2.4, .1, '#bdbbb0'); b.box(0, .9, -4.07, 2.3, 2.25, .05, '#c8c6ba'); b.box(0, .92, -4.1, .06, 2.2, .06, '#7c7a70'); for (let i = 0; i < 8; i++) b.box(-1.05 + i * .3, .62, -4.09, .3, .13, .05, i % 2 ? '#f4f4f0' : '#d3252f'); wheels(b, .86, .5, [2.9, -1.9, -3.0], .34); lights(b, .95, .52, 4.0, -4.12); } },
    bus: { hw: 1.28, hl: 5.2, h: 3.1, make: b => { b.loft([[5.2, 1.7, 1.18, 1.2], [5.0, 1.72, 1.26, 1.32], [-5.05, 1.72, 1.26, 1.32], [-5.2, 1.7, 1.2, 1.24]], '#ffffff', PAINT, .92); for (const s of [-1, 1]) for (let i = 0; i < 8; i++) b.box(s * 1.27, 1.7, -4.3 + i * 1.2, .03, .85, 1.05, '#1d2a36', SHINE); b.box(0, 1.5, 5.2, 2.1, 1.2, .05, '#1d2a36', SHINE); b.box(0, 1.85, -5.21, 2.0, .8, .05, '#1d2a36', SHINE); b.box(0, .95, 0, 2.55, .22, 10.1, '#f4f4f0'); wheels(b, .92, .48, [3.4, -3.2], .32); lights(b, 1.0, .8, 5.2, -5.22); } },
    trike: { hw: .78, hl: 1.6, h: 1.9, make: b => { b.box(0, .5, -.6, 1.5, .5, 1.9, '#2f6fb5'); b.box(0, .62, -.6, 1.4, .4, 1.8, '#8a6a2e'); b.ball(0, 1.05, -.6, .85, .75, 1.0, '#d9b04c', 0, 9, 6); b.box(0, .4, .75, .16, .25, 1.2, DARK); b.ball(0, .95, .7, .2, .3, .17, '#4a5a42', 0, 8, 6); b.ball(0, 1.36, .72, .13, .15, .14, '#d99c70', 0, 8, 6); b.cyl([0, 1.44, .72], [0, 1.6, .72], .27, .02, '#e2bf6e', 0, 10); b.cyl([0, .3, 1.4], [0, .95, 1.15], .035, .035, METAL, SHINE); b.cyl([-.3, .97, 1.12], [.3, .97, 1.12], .02, .02, BLACK); wheels(b, .56, .3, [-.75], .14); b.cyl([-.06, .3, 1.4], [.06, .3, 1.4], .3, .3, '#17171b', 0, 11); lights(b, .55, .55, 1.0, -1.57); } },
    ramp: { hw: 1.3, hl: 4.0, h: 2.0, ramp: true, make: b => { b.box(0, .7, 3.1, 2.3, 1.75, 1.7, '#ffffff', PAINT, { tz: .86 }); b.box(0, 1.5, 3.93, 2.0, .7, .05, '#1d2a36', SHINE); b.box(0, 1.5, 2.22, 1.9, .6, .04, '#1d2a36', SHINE); const a = [-1.25, .22, -4.1], c = [-1.25, 1.75, 1.9]; b.quad(a, [1.25, .22, -4.1], [1.25, 1.75, 1.9], c, '#6c727c', SHINE, [0, 0, 0]); for (let i = 0; i < 6; i++) { const y0 = lerp(.22, 1.75, i / 6) + .02, y1 = lerp(.22, 1.75, (i + .5) / 6) + .02, z0 = lerp(-4.1, 1.9, i / 6), z1 = lerp(-4.1, 1.9, (i + .5) / 6); b.quad([-1.2, y0, z0], [0, y1, z1], [0, y1 + .13, z1 + .5], [-1.2, y0 + .13, z0 + .5], '#ffc629', 0, [0, -5, 0]); b.quad([1.2, y0, z0], [0, y1, z1], [0, y1 + .13, z1 + .5], [1.2, y0 + .13, z0 + .5], '#ffc629', 0, [0, -5, 0]); } for (const s of [-1, 1]) { b.quad([s * 1.25, .15, -4.1], [s * 1.25, .15, 1.9], [s * 1.25, 1.75, 1.9], [s * 1.25, .22, -4.1], '#d3252f', 0, [0, .5, 0]); b.box(s * 1.05, .3, -4.13, .3, .15, .05, '#ff2a1e', GLOW); } wheels(b, .86, .46, [2.9, -.6, -1.8], .34); } },
  };

  // ---------- 路边的东西：每个都往 b 里加模型，原点在地面 ----------
  const leaf = (b, p, q, r, c) => { c = rgb(c); b.tri(p, q, r, c); b.tri(p, r, q, c); };
  const PROPS = {
    palm: (b, r) => { let p = [0, 0, 0]; const bend = .5 + r() * 1.2, h = 6 + r() * 3; for (let i = 1; i <= 5; i++) { const q = [bend * (i / 5) ** 2, h * i / 5, 0]; b.cyl(p, q, .24 - i * .02, .22 - i * .02, i % 2 ? '#a0815c' : '#8f7250', 0, 6, false); p = q; } for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + r() * .3, c = Math.cos(a), s = Math.sin(a), g = k % 2 ? '#3f8f3e' : '#2f7a38', w = .45, L = 2.8 + r() * .8, m1 = [p[0] + c * L * .5, p[1] + .55, p[2] + s * L * .5], e = [p[0] + c * L, p[1] - 1.1, p[2] + s * L]; for (const t of [-1, 1]) { const o = [m1[0] - s * w * t, m1[1] - .22, m1[2] + c * w * t]; leaf(b, p, m1, o, g); leaf(b, m1, e, o, shade(g, .86)); } } for (let k = 0; k < 3; k++) b.ball(p[0] + Math.cos(k * 2.1) * .25, p[1] - .2, Math.sin(k * 2.1) * .25, .17, .19, .17, '#6b4a24', 0, 6, 4); },
    umbrella: (b, r) => { const c = ['#ff5a4e', '#ffc629', '#2fa8e0'][r() * 3 | 0]; b.cyl([0, 0, 0], [0, 2.3, 0], .04, .04, '#f4f4f0', 0, 5); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, e = (k + 1) / 8 * TAU; leaf(b, [0, 2.6, 0], [Math.cos(a) * 1.7, 2, Math.sin(a) * 1.7], [Math.cos(e) * 1.7, 2, Math.sin(e) * 1.7], k % 2 ? c : '#fbf7ec'); } b.box(.9, .2, .3, .7, .12, 1.8, '#fbf7ec'); },
    bush: (b, r, T) => { for (let i = 0; i < 3; i++) b.ball(r() * 1.4 - .7, .35, r() * 1.4 - .7, .6 + r() * .4, .5 + r() * .35, .6 + r() * .4, shade(T.leaf, .8 + r() * .4), 0, 6, 4); },
    rock: (b, r, T) => { for (let i = 0; i < 2; i++) { const s = .5 + r() * 1.1; b.ball(r() * 1.5 - .7, s * .25, r() * 1.5 - .7, s, s * (.5 + r() * .4), s * (.7 + r() * .5), shade(T.rock, .85 + r() * .3), 0, 5, 3); if (T.id === 'snow') b.ball(0, s * .5, 0, s * .8, s * .4, s * .8, '#f4f8ff', 0, 6, 3); } },
    tree: (b, r, T) => { const h = 2 + r() * 1.6; b.cyl([0, 0, 0], [0, h + 1, 0], .2, .12, T.trunk, 0, 6, false); for (let i = 0; i < 4; i++) { const a = r() * TAU, d = i ? .95 : 0; b.ball(Math.cos(a) * d, h + 1.2 + (i ? r() * .9 : 1), Math.sin(a) * d, 1.35 + r() * .4, 1.15 + r() * .4, 1.35 + r() * .4, shade(T.leaf, .82 + r() * .36), 0, 7, 5); } },
    pine: (b, r) => { const s = .8 + r() * .9; b.cyl([0, 0, 0], [0, 1.6 * s, 0], .22 * s, .2 * s, '#5b4334', 0, 6, false); for (let i = 0; i < 4; i++) { const y = (1.1 + i * 1.45) * s, w = (2.1 - i * .43) * s; b.cyl([0, y, 0], [0, y + 2.3 * s, 0], w, 0, shade('#2c5b4b', .85 + i * .1), 0, 8); b.cyl([0, y + .75 * s, 0], [0, y + 2.36 * s, 0], w * .7, 0, '#eef5ff', 0, 8, false); } },
    yurt: b => { b.cyl([0, 0, 0], [0, 2, 0], 2.8, 2.8, '#f7f5ee', 0, 14, false); b.cyl([0, 2, 0], [0, 3.3, 0], 3, .6, '#ebe7da', 0, 14); b.cyl([0, 1.7, 0], [0, 2, 0], 2.86, 2.86, '#2f6fb5', 0, 14, false); b.cyl([0, .5, 0], [0, .6, 0], 2.85, 2.85, '#c8281e', 0, 14, false); b.box(0, 0, -2.75, 1, 1.6, .2, '#c8281e'); },
    sheep: (b, r) => { for (let i = 0; i < 4; i++) { const x = r() * 7 - 3.5, z = r() * 7 - 3.5, a = r() * TAU, c = Math.cos(a), s = Math.sin(a); b.ball(x, .62, z, .5, .38, .5, '#f6f3ea', 0, 7, 5); b.ball(x + c * .55, .72, z + s * .55, .17, .2, .17, '#2c2826', 0, 6, 4); for (const [u, v] of [[.25, .25], [-.25, .25], [.25, -.25], [-.25, -.25]]) b.box(x + u, 0, z + v, .08, .4, .08, '#2c2826'); } },
    hay: b => { b.cyl([-.75, .85, 0], [.75, .85, 0], .85, .85, '#d9b653', 0, 12); for (const s of [-1, 1]) b.cyl([s * .75, .85, 0], [s * .78, .85, 0], .55, .5, '#b8943a', 0, 10); },
    turbine: b => { b.cyl([0, 0, 0], [0, 34, 0], 1.05, .6, '#f1f4f6', 0, 10, false); b.box(0, 33.4, .8, 1.5, 1.5, 3.6, '#f1f4f6'); },
    yardang: (b, r) => { const h = 4 + r() * 8, w = 4 + r() * 6; let y = 0; for (let i = 0; i < 5; i++) { const k = 1 - i * .11 + (r() - .5) * .16; b.box((r() - .5) * .8, y, (r() - .5) * .8, w * k, h / 5, w * 1.7 * k, i % 2 ? '#c27a45' : '#d69159', 0, { tx: .92, tz: .95 }); y += h / 5; } },
    poplar: (b, r) => { b.cyl([0, 0, 0], [.4, 2.4, .2], .42, .24, '#6e5136', 0, 7, false); b.cyl([.4, 2.4, .2], [-.3, 4, 0], .22, .1, '#6e5136', 0, 6, false); for (let i = 0; i < 5; i++) b.ball(r() * 2.4 - 1.2, 3.4 + r() * 1.5, r() * 2.4 - 1.2, 1.1, .8, 1.1, shade('#f0a92a', .85 + r() * .3), 0, 7, 4); },
    camel: b => { b.ball(0, 1.6, 0, .45, .5, .95, '#b98549', 0, 8, 6); for (const z of [-.35, .35]) b.ball(0, 2.15, z, .25, .4, .28, '#a87740', 0, 7, 5); b.cyl([0, 1.7, .8], [0, 2.4, 1.35], .18, .13, '#b98549', 0, 7); b.ball(0, 2.48, 1.5, .15, .16, .3, '#b98549', 0, 7, 5); for (const [x, z] of [[-.25, -.6], [.25, -.6], [-.25, .6], [.25, .6]]) b.cyl([x, 0, z], [x, 1.4, z], .07, .1, '#a87740', 0, 5, false); },
    beacon: b => { b.box(0, 0, 0, 8, 8, 8, '#b9804a', 0, { tx: .78, tz: .78 }); for (const x of [-1, 0, 1]) for (const z of [-1, 1]) { b.box(x * 2.5, 8, z * 2.8, 1.1, .9, .6, '#a8703e'); b.box(z * 2.8, 8, x * 2.5, .6, .9, 1.1, '#a8703e'); } b.box(1.5, 0, -4.1, 1.4, 2.2, .8, '#5e3a20'); },
    pole: b => { b.cyl([0, 0, 0], [0, 7.4, 0], .13, .1, '#6a4a33', 0, 6, false); b.box(0, 6.7, 0, 2, .14, .14, '#6a4a33'); for (const x of [-.85, .85]) b.cyl([x, 6.84, 0], [x, 7.05, 0], .06, .05, '#dfe6e4', 0, 5); },
    cabin: b => { b.box(0, 0, 0, 5, 2.6, 6, '#7a4c30'); for (let i = 0; i < 4; i++) b.box(0, .3 + i * .62, 0, 5.1, .1, 6.1, '#5e3823'); for (const s of [-1, 1]) b.quad([0, 4.9, -3.6], [0, 4.9, 3.6], [s * 3.3, 2.3, 3.6], [s * 3.3, 2.3, -3.6], '#f2f7ff', 0, [0, 1, 0]); for (const z of [-3, 3]) { b.tri([-2.5, 2.6, z], [2.5, 2.6, z], [0, 4.7, z], rgb('#7a4c30'), 0, [0, 3, 0]); } b.box(-1, 1, -3.02, 1, .9, .1, '#ffd98a', GLOW); b.box(1.1, 0, -3.02, 1.1, 2, .1, '#3e2417'); b.box(1.6, 3, 1, .7, 2.4, .7, '#6d6a68'); },
    lighthouse: b => { b.cyl([0, 0, 0], [0, 17, 0], 2.4, 1.5, '#fbf7ec', 0, 14, false); for (const y of [3, 9]) b.cyl([0, y, 0], [0, y + 3, 0], 2.36 - y * .05, 2.2 - y * .05, '#d3392f', 0, 14, false); b.cyl([0, 17, 0], [0, 17.4, 0], 2.1, 2.1, '#d3392f', 0, 14); b.cyl([0, 17.4, 0], [0, 19.2, 0], 1.1, 1.1, '#fff0b8', GLOW, 10); b.cyl([0, 19.2, 0], [0, 20.6, 0], 1.6, 0, '#d3392f', 0, 12); },
    fan: (b, r) => { const c = ['#d3392f', '#2f6fb5', '#ffc629', '#1f9d6b', '#8a4fc0'][r() * 5 | 0], a = r(); b.cyl([-.1, 0, 0], [-.1, .8, 0], .09, .1, '#2c3550', 0, 5); b.cyl([.1, 0, 0], [.1, .8, 0], .09, .1, '#2c3550', 0, 5); b.cyl([0, .75, 0], [0, 1.4, 0], .22, .25, c, 0, 7); b.ball(0, 1.62, 0, .14, .16, .14, '#e0a578', 0, 7, 5); for (const s of [-1, 1]) b.cyl([s * .24, 1.32, 0], [s * (.42 + a * .1), 1.95 + a * .15, 0], .06, .05, '#e0a578', 0, 5); },
  };

  // ---------- 五条路：天光、颜色、地形、路边放什么 ----------
  // sun 是太阳的方向；land(x, n) 是离路 x 米（左负右正）的地方比路面高多少，n 是 0 到 1 的起伏；mix 是每隔几米放什么：[名字, 权重, 最近, 最远]
  const E = (o, c) => { for (const k in c) o[k] = col(c[k]); o.sun = norm(o.sun); return o; };
  const THEMES = {
    coast: { id: 'coast', env: E({ sun: [-.62, .42, .55], fog: .0014, cloud: .62 }, { skyT: '#2f7fd0', skyH: '#ffe2bd', fogS: '#ffc987', sunC: '#ffd9a6', ambS: '#8fa9c9', ambG: '#6b6250', roadC: '#75726f', cloudC: '#fff6ea' }), ground: ['#93a95c', '#6f9150', '#5f8a4c'], sand: '#ecd3a0', leaf: '#5d9a48', trunk: '#7a5c42', rock: '#a59a8a', sea: 1, rail: s => s < 0,
      land: (x, n) => x < 0 ? 0 : ease((x - 11) / 60) * (3 + n * 40), amp: [5, 3], bend: .0062, step: 9, mix: [['palm', 5, 10.5, 20], ['bush', 4, 10.5, 40], ['tree', 3, 18, 60], ['rock', 2, 11, 40], ['umbrella', 1.5, 11, 16]], far: { c: '#6f8fb0', h: 90, cap: 0, a: .62, only: 1 } },
    grass: { id: 'grass', env: E({ sun: [.45, .72, -.3], fog: .0011, cloud: .72 }, { skyT: '#2272d6', skyH: '#cfe9fb', fogS: '#e6f3fb', sunC: '#c4b592', ambS: '#7f9cbc', ambG: '#5f6a4a', roadC: '#6f7073', cloudC: '#ffffff' }), ground: ['#8dbb4e', '#7cb045', '#6da33f'], leaf: '#6fa83e', trunk: '#d9d5c9', rock: '#9b9a90', rail: () => 0,
      land: (x, n) => ease((Math.abs(x) - 11) / 70) * (n * 34 - 11), amp: [9.5, 7], bend: .0046, step: 13, mix: [['bush', 3, 11, 50], ['tree', 3, 14, 80], ['hay', 2.5, 10.8, 40], ['sheep', 2.5, 16, 50], ['yurt', .8, 24, 60], ['rock', 1, 11, 40]], spin: 1, far: { c: '#6d9a78', h: 70, cap: 0, a: .5 } },
    desert: { id: 'desert', env: E({ sun: [.7, .3, .5], fog: .0013, cloud: .5, star: .25 }, { skyT: '#3a4d94', skyH: '#ffab72', fogS: '#ffd08a', sunC: '#ffb06a', ambS: '#8f8cb8', ambG: '#8a5a48', roadC: '#7c6d68', cloudC: '#ffb9a0' }), ground: ['#d19a62', '#c98d55', '#d7a56c'], leaf: '#a8a04a', trunk: '#6e5136', rock: '#b56f42', rail: () => 0,
      land: (x, n) => ease((Math.abs(x) - 11) / 50) * (n * 22 - 5), amp: [5, 5], bend: .0052, step: 12, mix: [['yardang', 3, 24, 95], ['bush', 4, 10.8, 40], ['rock', 3, 10.8, 45], ['poplar', 2, 13, 45], ['camel', .9, 16, 40], ['beacon', .35, 34, 70]], pole: 1, far: { c: '#8a5a5a', h: 120, cap: 0, a: .45 } },
    city: { id: 'city', env: E({ sun: [.2, .8, .4], fog: .0032, cloud: .85, night: 1, wet: 1 }, { skyT: '#090b1e', skyH: '#3a2550', fogS: '#5a2f58', sunC: '#1c2238', ambS: '#5a68a0', ambG: '#5a4670', roadC: '#6c6e7a', cloudC: '#2c2146' }), ground: ['#4c4d5a', '#454653', '#4a4b58'], leaf: '#2f5a45', trunk: '#3b3340', rock: '#555666', rail: () => 1,
      land: () => 0, amp: [7, 4], bend: .006, step: 0, mix: [], lamp: 1, far: { c: '#241c3e', h: 110, cap: 0, a: .35 } },
    snow: { id: 'snow', env: E({ sun: [.6, .46, -.35], fog: .0013, cloud: .6 }, { skyT: '#2f6cc4', skyH: '#e6eefb', fogS: '#ffe0cf', sunC: '#a8927c', ambS: '#8198c4', ambG: '#6c7a9c', roadC: '#64676f', cloudC: '#ffffff' }), ground: ['#eef4fd', '#e2ebf8', '#f6f9ff'], leaf: '#dfeaf6', trunk: '#5b4334', rock: '#7c8494', rail: s => s > 0,
      land: (x, n) => x < 0 ? ease((-x - 11) / 60) * (12 + n * 70) : -ease((x - 12) / 45) * (16 + n * 26), amp: [9, 5], bend: .0076, step: 7, mix: [['pine', 9, 11, 70], ['rock', 2, 10.8, 40], ['cabin', .3, 18, 34]], far: { c: '#6b7fa6', h: 330, cap: .45, a: .3 } },
  };

  // ---------- 把一条路算出来 ----------
  const DS = 4, CH = 50; // 每 4 米一个点，每 50 个点（200 米）一块
  const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j); return lerp(lerp(h2(i, j), h2(i + 1, j), u), lerp(h2(i, j + 1), h2(i + 1, j + 1), u), v); };
  const COLS = [11, 14, 20, 32, 54, 92, 150, 230];
  function makeTrack(route) {
    const T = THEMES[route.theme], rnd = Kit.rng(route.seed), L = route.len, n = Math.ceil((L + 900) / DS) + 2, X = new Float64Array(n), Y = new Float64Array(n), Z = new Float64Array(n), H = new Float64Array(n), K = new Float64Array(n), SL = new Float64Array(n);
    let k = 0, tk = 0, left = 55, h = 0; const [a1, a2] = T.amp, f1 = rnd() * 9, f2 = rnd() * 9, l1 = 58 + rnd() * 10, l2 = 27 + rnd() * 4;
    for (let i = 0; i < n; i++) {
      const s = i * DS;
      if (--left <= 0) { const big = rnd(); if (tk && rnd() < .45) { tk = 0; left = 14 + rnd() * 30; } else { tk = (Math.abs(h) > .35 ? -Math.sign(h) : rnd() < .5 ? -1 : 1) * T.bend * (.35 + big * .65); left = 22 + rnd() * 34; } }
      if (s > L - 160) tk = 0; if (h * tk > 0 && Math.abs(h) > .68) { tk = 0; left = 6; }
      k += (tk - k) * .1; K[i] = k; H[i] = h; h += k * DS;
      const on = ease((s - 90) / 220) * (1 - ease((s - L + 260) / 200)); Y[i] = on * (a1 * Math.sin(s / l1 + f1) + a2 * Math.sin(s / l2 + f2)) + 20;
      if (i) { X[i] = X[i - 1] + Math.sin(H[i - 1]) * DS; Z[i] = Z[i - 1] + Math.cos(H[i - 1]) * DS; SL[i - 1] = (Y[i] - Y[i - 1]) / DS; }
    }
    SL[n - 1] = SL[n - 2]; const seaY = Math.min(...Y) - 7;
    const wrap = s => { const q = clamp(s / DS, 0, n - 1.001), i = Math.floor(q); return [i, q - i]; }, get = (A, s) => { const [i, t] = wrap(s); return A[i] + (A[i + 1] - A[i]) * t; };
    const point = (s, x, up = 0) => { const h = get(H, s); return [get(X, s) + Math.cos(h) * x, get(Y, s) + up, get(Z, s) - Math.sin(h) * x]; };
    const frame = s => { const h = get(H, s), sl = get(SL, s), c = Math.cos(h), q = Math.sin(h), l = Math.hypot(1, sl), r = [c, 0, -q], f = [q / l, sl / l, c / l]; return { r, f, u: cross(f, r), h, sl }; };
    // 弯道内侧离圆心太近的地面会叠在一起，把它往路边收
    const reach = (i, x) => { let m = 0; for (let j = -10; j <= 10; j += 5) m = Math.max(m, K[clamp(i + j, 0, n - 1)] * Math.sign(x)); return m > .0005 ? Math.sign(x) * Math.min(Math.abs(x), .9 / m) : x; };
    const landY = (i, x) => {
      const ax = Math.abs(x), y = Y[i]; if (ax <= 11) return y - Math.max(0, ax - 7) * .04; const wx = X[i] + Math.cos(H[i]) * x, wz = Z[i] - Math.sin(H[i]) * x;
      if (T.sea && x < 0) return lerp(y - .16, seaY - 4, ease((ax - 11) / 26)); return y - .16 + T.land(x, noise(wx * .011 + 40, wz * .011) * .75 + noise(wx * .04, wz * .04) * .25);
    };
    const spot = (i, x) => { i = clamp(i, 0, n - 1); return [X[i] + Math.cos(H[i]) * x, landY(i, x), Z[i] - Math.sin(H[i]) * x]; };
    const G = T.ground.map(rgb), sand = T.sand && rgb(T.sand), snowy = T.id === 'snow', total = Math.floor((n - 1) / CH), obs = new Map(), spins = [], chunks = [];
    const hit = (s, x, r) => { if (Math.abs(x) - r > 13.4) return; const q = Math.floor(s / 40); if (!obs.has(q)) obs.set(q, []); obs.get(q).push({ s, x, r }); };
    function build(c) { // 搭第 c 块：路、地面、路边的东西、牌子
      const r = Kit.rng(route.seed * 131 + c * 17 + 1), road = new Build(), ground = new Build(), solid = new Build(), sg = new Build(), i0 = c * CH, i1 = i0 + CH;
      for (let i = i0; i < i1; i++) {
        const s = i * DS, e = s + DS, up = [0, 1, 0], p = (j, x, dy = 0) => [X[j] + Math.cos(H[j]) * x, Y[j] + dy, Z[j] - Math.sin(H[j]) * x], nn = j => frame(j * DS).u, a = nn(i), b = nn(i + 1);
        road.quad(p(i, -7), p(i + 1, -7), p(i + 1, 7), p(i, 7), [255, 255, 255], 0, p(i, 0, -9), [[-7, s], [-7, e], [7, e], [7, s]], [a, b, b, a]);
        for (const sd of [-1, 1]) {
          let px = 7, q0 = p(i, sd * 7), q1 = p(i + 1, sd * 7); const edge = snowy ? [214, 224, 238] : T.id === 'city' ? [96, 97, 110] : T.id === 'desert' ? [196, 146, 98] : [158, 146, 120];
          for (const cx of [9, ...COLS]) {
            const w0 = spot(i, reach(i, sd * cx)), w1 = spot(i + 1, reach(i + 1, sd * cx)), t = h2(i * .7, cx), base = cx === 9 ? edge : sand && sd < 0 ? (cx < 30 ? sand : [150, 170, 140]) : sand && cx < 15 ? sand : G[t * 3 | 0];
            ground.quad(q0, q1, w1, w0, base.map(v => v * (.95 + t * .1)), 0, [q0[0], q0[1] - 500, q0[2]]); q0 = w0; q1 = w1; px = cx;
          }
          if (T.rail(sd)) { // 护栏
            const A = p(i, sd * 8.9), Bp = p(i + 1, sd * 8.9), o = p(i, sd * 12, .6), o2 = p(i, 0, .6);
            if (T.id === 'city') { const co = i % 2 ? '#e9e6dc' : '#d3392f'; solid.quad([A[0], A[1] - .2, A[2]], [Bp[0], Bp[1] - .2, Bp[2]], [Bp[0], Bp[1] + .8, Bp[2]], [A[0], A[1] + .8, A[2]], co, 0, o); }
            else { const c2 = snowy ? '#c94a3c' : '#e8ebee'; for (const [y0, y1] of [[.45, .78]]) { solid.quad([A[0], A[1] + y0, A[2]], [Bp[0], Bp[1] + y0, Bp[2]], [Bp[0], Bp[1] + y1, Bp[2]], [A[0], A[1] + y1, A[2]], c2, SHINE, o); solid.quad([A[0], A[1] + y0, A[2]], [Bp[0], Bp[1] + y0, Bp[2]], [Bp[0], Bp[1] + y1, Bp[2]], [A[0], A[1] + y1, A[2]], shade(c2, .7), 0, o2); } solid.box(A[0], A[1] - .3, A[2], .14, 1, .14, '#8d9299'); }
          }
        }
        const bend = K[i]; if (Math.abs(bend) > T.bend * .55 && i % 7 === 0) { const x = -Math.sign(bend) * 10.1, q = spot(i, x), f = frame(s); solid.m = null; solid.cyl(q, [q[0], q[1] + 1.2, q[2]], .05, .05, '#8d9299', 0, 5); sign(sg, 'turn', [q[0], q[1] + 1.65, q[2]], 1.1, 1.1, f.r, up, 0, bend < 0); hit(s, x, .35); }
      }
      const put = (name, i, x, sc = 1, ry = r() * TAU, solidR = 0) => { const q = spot(i, x); solid.m = mul(move(q[0], q[1] - .08, q[2]), mul(rotY(ry), move(0, 0, 0, sc))); PROPS[name](solid, r, T); solid.m = null; if (solidR) hit(i * DS, x, solidR); return q; };
      const R0 = { palm: .4, tree: .4, pine: .4, rock: .9, hay: .9, poplar: .5, umbrella: .3 };
      if (T.step) for (let s = i0 * DS + r() * T.step; s < i1 * DS; s += T.step * (.5 + r())) for (const sd of [-1, 1]) {
        if (r() < .25) continue; let w = r() * T.mix.reduce((a, m) => a + m[1], 0), m = T.mix[0]; for (m of T.mix) if ((w -= m[1]) <= 0) break;
        const x = sd * (m[2] + (m[3] - m[2]) * r() ** 1.5), i = Math.floor(s / DS); if (T.sea && sd < 0 && (Math.abs(x) > 17 || m[0] === 'tree')) continue; if (s < 60 && Math.abs(x) < 16) continue;
        put(m[0], i, reach(i, x), .85 + r() * .4, undefined, R0[m[0]] || 0);
      }
      if (T.sea && c % 9 === 4) { const i = i0 + 20, q = [X[i] - Math.cos(H[i]) * 90, seaY - 2, Z[i] + Math.sin(H[i]) * 90]; solid.m = move(q[0], q[1], q[2], 1.3); solid.ball(0, 0, 0, 12, 5, 10, '#8d8578', 0, 9, 5); solid.m = move(q[0], q[1] + 5, q[2], 1.3); PROPS.lighthouse(solid); solid.m = null; }
      if (T.spin && c % 2) { const i = i0 + (r() * 40 | 0), x = (r() < .5 ? -1 : 1) * (45 + r() * 45), q = put('turbine', i, x, 1, H[i]); spins.push({ s: i * DS, p: [q[0], q[1] + 34.1, q[2]], h: H[i], o: r() * 9 }); }
      if (T.pole) for (let i = i0; i < i1; i += 10) { const q = put('pole', i, 14.5, 1, H[i]), w = spot(i + 10, 14.5), f = frame(i * DS).r, g = frame(i * DS + 40).r; for (const d of [-.85, .85]) { const A = [q[0] + f[0] * d, q[1] + 6.95, q[2] + f[2] * d], Bp = [w[0] + g[0] * d, w[1] + 6.95, w[2] + g[2] * d], m = mid3(A, Bp, .5); m[1] -= .9; solid.cyl(A, m, .025, .025, '#3a2c28', 0, 3, false); solid.cyl(m, Bp, .025, .025, '#3a2c28', 0, 3, false); } }
      if (T.lamp) city(r, i0, i1, solid, sg, put);
      // 牌子
      const bi = i0 + 12 + (r() * 24 | 0), bf = frame(bi * DS), stand = (key, x, w, h, y, lit) => { const q = spot(bi, x); for (const d of [-.35, .35]) solid.cyl([q[0] + bf.r[0] * w * d, q[1] - .3, q[2] + bf.r[2] * w * d], [q[0] + bf.r[0] * w * d, q[1] + y, q[2] + bf.r[2] * w * d], .07, .07, '#8d9299', 0, 6); const b2 = [q[0] + bf.f[0] * .06, q[1] + y + h / 2, q[2] + bf.f[2] * .06]; solid.quad(...[[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => [b2[0] + bf.r[0] * a * w / 2, b2[1] + b * h / 2, b2[2] + bf.r[2] * a * w / 2]), '#70757d', 0, q.map((v, i) => i === 1 ? b2[1] : b2[i] - bf.f[i])); sign(sg, key, [q[0], q[1] + y + h / 2, q[2]], w, h, bf.r, [0, 1, 0], lit); hit(bi * DS, x, .8); };
      if (c && c * CH * DS < L - 100) { if (c % 3 === 1) stand('road' + (r() * 8 | 0), 10.9, 3.4, 1.7, 1.9); else if (c % 3 === 2 && !T.lamp) stand('ad' + (r() * 4 | 0), T.sea ? 13 : (r() < .5 ? -1 : 1) * 14.5, 6.4, 3.2, 2.2); else if (c % 3 === 0) stand('limit', 10.2, 1.2, 1.2, 1.7); }
      // 起点和终点的门，还有看热闹的人
      for (const [s, key] of [[64, 'go'], [L, 'end']]) { const i = Math.round(s / DS); if (i < i0 || i >= i1) continue; const f = frame(s); for (const d of [-1, 1]) { const q = spot(i, d * 9.8); solid.m = mul(move(q[0], q[1] - .2, q[2]), rotY(f.h)); solid.box(0, 0, 0, .7, 7.6, .7, '#ffc629'); for (let y = 0; y < 4; y++) solid.box(0, .4 + y * 1.8, 0, .74, .8, .74, '#17181c'); solid.m = null; hit(s, d * 9.8, .7); for (let j = 0; j < 14; j++) put('fan', i + (r() * 12 - 4 | 0), d * (11.2 + r() * 3.4), 1.05, H[i] + (d > 0 ? -1.4 : 1.4) + r() - .5); } const q = point(s, 0, 6.6); sign(sg, key, q, 20, 2.6, f.r, [0, 1, 0], 1); solid.m = mul(move(q[0], q[1] - 1.3, q[2] + .0), rotY(f.h)); solid.box(0, 0, .2, 20, 2.6, .3, '#2a2c33'); solid.m = null; }
      return { road: R.mesh(road), ground: R.mesh(ground), solid: R.mesh(solid), sign: R.mesh(sg) };
    }
    function city(r, i0, i1, b, sg, put) { // 山城：临街的楼、霓虹招牌、路灯和立交
      for (let i = i0 + 5; i < i1; i += 10) for (const d of [-1, 1]) { const q = spot(i, d * 9.6), f = frame(i * DS); b.m = mul(move(q[0], q[1], q[2]), rotY(f.h)); b.cyl([0, 0, 0], [0, 7.4, 0], .1, .07, '#5a5c6c', 0, 6, false); b.cyl([0, 7.4, 0], [-d * 2.6, 7.8, 0], .06, .05, '#5a5c6c', 0, 5); b.box(-d * 2.6, 7.62, 0, .9, .1, .34, '#ffd9a0', GLOW); b.m = null; hit(i * DS, d * 9.6, .25); }
      for (const d of [-1, 1]) for (let i = i0 + 1; i < i1 - 2;) {
        const w = 10 + r() * 12, dp = 12 + r() * 8, tall = 12 + r() ** 2 * 60, st = Math.ceil(w / DS), j = Math.min(i1 - 1, i + (st >> 1)), x = d * (15 + dp / 2 + r() * 4), q = spot(j, x), h = H[j], c = ['#3d3a55', '#4a3b4d', '#36435c', '#54464a', '#3c4a52'][r() * 5 | 0];
        b.m = mul(move(q[0], q[1] - 3, q[2]), rotY(h)); b.box(0, 0, 0, dp, tall, w - 1.2, c, 0, { win: 2.6, seed: 1 + (r() * 30 | 0), bottom: false }); b.box(0, tall, 0, dp * .5, 2, w * .4, shade(c, .8)); b.box(0, 3, 0, dp + .3, 3.4, w - .9, shade(c, .55)); { const lit = ['#d99a4e', '#c9a878', '#5f9dbd'][r() * 3 | 0], m = Math.floor((w - 2.4) / 2.5); for (let k = 0; k < m; k++) b.box(-d * (dp / 2 + .2), 3.3, (k - (m - 1) / 2) * 2.5, .1, 2, 2.05, shade(lit, .6 + r() * .45), GLOW); } b.m = null;
        if (r() < .8) { const f = frame(j * DS), y = 5.4 + r() * 5, edge = x - d * (dp / 2 + 1.5), e = [X[j] + Math.cos(h) * edge, q[1] + y, Z[j] - Math.sin(h) * edge]; for (let k = 0; k < 3; k++) e[k] -= f.f[k] * (w / 2 - 1.5); const K8 = 'neon' + (r() * 8 | 0); sign(sg, K8, e, 3.4, 1.7, f.r, [0, 1, 0], 1); b.m = mul(move(e[0] + f.f[0] * .12, e[1] - .9, e[2] + f.f[2] * .12), rotY(h)); b.box(0, 0, 0, 3.5, 1.8, .12, '#17131f'); b.m = null; }
        if (tall > 34 && r() < .6) { b.m = move(q[0], q[1] - 3 + tall, q[2]); b.cyl([0, 2, 0], [0, 8, 0], .12, .05, '#777', 0, 5); b.ball(0, 8, 0, .35, .35, .35, '#ff2a1e', GLOW, 6, 4); b.m = null; }
        i += st + (r() < .15 ? 3 : 0);
      }
      if (i0 && i0 % 150 === 0) { const i = i0 + 24, p = point(i * DS, 0), f = frame(i * DS); b.m = mul(move(p[0], p[1], p[2]), rotY(f.h + .16)); b.box(0, 8.4, 0, 70, 1.3, 8, '#5c5d70'); b.box(0, 9.7, -3.9, 70, .8, .2, '#74758a'); b.box(0, 9.7, 3.9, 70, .8, .2, '#74758a'); for (const x of [-12.8, 12.8]) b.box(x, 0, 0, 1.8, 8.4, 3, '#4c4d5e'); b.box(0, 8.3, -4.05, 40, .12, .06, '#35d8ff', GLOW); for (let k = 0; k < 4; k++) { b.box(-18 + k * 9.4, 9.9, -1, 9, 2.9, 2.7, '#e8e4d8'); b.box(-18 + k * 9.4, 11, -2.36, 8.4, 1.1, .05, '#ffe9b0', GLOW); b.box(-18 + k * 9.4, 10.2, -2.37, 9, .4, .05, '#d3392f'); } b.m = null; }
    }
    return {
      T, L, route, seaY, point, frame, obs, spins, chunks, total, K: s => get(K, s), Y: s => get(Y, s), slope: s => get(SL, s), rail: sd => T.rail(sd),
      ready(c) { if (c >= 0 && c < total && !chunks[c]) { chunks[c] = build(c); return true; } return false; },
      drop() { for (const c of chunks) if (c) for (const k in c) R.free(c[k]); chunks.length = 0; R.free(this.back); },
      back: backdrop(T, route.seed),
    };
  }
  const facing = (j, n) => norm([-Math.cos(j / n * TAU), 1.1, -Math.sin(j / n * TAU)]);
  function backdrop(T, seed) { // 天边的山：一圈轮廓，跟着镜头走
    const b = new Build(), F = T.far, n = 96, base = rgb(F.c), ns = i => [facing(i, n), facing(i + 1, n), facing(i + 1, n), facing(i, n)];
    for (const [R1, kh, dark] of [[1500, 1, 1], [1100, .55, .82]]) {
      const hh = i => { i = (i + n) % n; const a = i / n * TAU, v = Math.abs(noise(Math.cos(a) * 3.2 + seed + R1, Math.sin(a) * 3.2 + 9) - .5) * 1.1 + noise(Math.cos(a) * 11 + 5, Math.sin(a) * 11 + seed + R1) * .55; return F.h * kh * (.25 + v) * (F.only ? ease((Math.cos(a) + .55) * 1.6) * .95 + .02 : 1); };
      for (let i = 0; i < n; i++) {
        const P = (j, y) => { const a = j / n * TAU; return [Math.cos(a) * R1, y, Math.sin(a) * R1]; }, y0 = hh(i), y1 = hh(i + 1), m0 = y0 * (.45 + .3 * h2(i, 3)), m1 = y1 * (.45 + .3 * h2((i + 1) % n, 3)), c = base.map(v => v * dark * (.92 + h2(i, R1) * .16)), cap = F.cap ? [246, 249, 255] : c, al = F.a * 255 * (kh < 1 ? .8 : 1);
        b.quad(P(i, -40), P(i + 1, -40), P(i + 1, m1), P(i, m0), c, al, [0, -9e3, 0], [[-1, 1], [-1, 1], [-1, .25], [-1, .25]], ns(i)); b.quad(P(i, m0), P(i + 1, m1), P(i + 1, y1), P(i, y0), cap, al, [0, -9e3, 0], [[-1, .25], [-1, .25], [-1, 0], [-1, 0]], ns(i));
      }
    }
    return R.mesh(b);
  }
  const seaMesh = () => { const b = new Build(), n = 24, q = (i, j) => { const f = v => Math.sign(v) * (Math.abs(v) ** 2.2) * 2200; return [f(i / n * 2 - 1), 0, f(j / n * 2 - 1)]; }; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) b.quad(q(i, j), q(i + 1, j), q(i + 1, j + 1), q(i, j + 1), '#1f7fa0', 0, [0, -1e6, 0]); return R.mesh(b); };

  return { SHAPES, CARS, THEMES, init, redraw, rider, bike, makeTrack, seaMesh, col, get M() { return M; } };
})();
