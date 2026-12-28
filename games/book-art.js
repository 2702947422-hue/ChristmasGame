// 旧书店夜战的角色：全部原创，用画布现画，没有图片文件。
// 每个角色 draw(c, t, s)：原点在脚底中间，高约 80；t 是秒；s.act 动作进度 0→1，s.hurt 挨打 1→0，s.hp 剩余 1→0
// s.g 为真是在游戏里（敌人在上方）：朝上出招，飞出去的东西由 book.js 画；s.one 是只画逗号帮里的第几个
(() => {
  'use strict';
  const INK = '#2a1b3d', TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos;
  const bump = p => sin(Math.max(0, Math.min(1, p)) * Math.PI);
  const seg = (p, a, b) => Math.max(0, Math.min(1, (p - a) / (b - a)));

  // ---------- 画笔 ----------
  function fs(c, fill, w = 4) { if (fill) { c.fillStyle = fill; c.fill(); } if (w) { c.strokeStyle = INK; c.lineWidth = w; c.lineJoin = c.lineCap = 'round'; c.stroke(); } }
  function box(c, x, y, w, h, r, fill, lw) { c.beginPath(); c.roundRect(x, y, w, h, r); fs(c, fill, lw); }
  function oval(c, x, y, rx, ry, fill, lw, a = 0) { c.beginPath(); c.ellipse(x, y, rx, ry, a, 0, TAU); fs(c, fill, lw); }
  function poly(c, pts, fill, lw) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); fs(c, fill, lw); }
  function line(c, pts, col, w) { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.stroke(); }
  function at(c, x, y, a, f, sx = 1, sy = sx) { c.save(); c.translate(x, y); c.rotate(a); c.scale(sx, sy); f(); c.restore(); }
  const shine = (c, x, y, w, h, a = 0) => { c.save(); c.globalAlpha *= .5; oval(c, x, y, w, h, '#fff', 0, a); c.restore(); };
  const shadow = (c, w) => { c.save(); c.globalAlpha *= .22; oval(c, 0, 1, w, w * .2, '#1a0f2a', 0); c.restore(); };

  // 眼睛：lx、ly 看的方向；lid 上眼皮盖住多少；dizzy 转圈圈；shut 挤成一条线
  function eye(c, x, y, r, o = {}) {
    const { lx = 0, ly = 0, pup = .42, lid = 0, dizzy, shut, skin = '#fff', t = 0 } = o;
    if (shut) { const d = shut > 0 ? 1 : -1; line(c, [[x - r * .6 * d, y - r * .55], [x + r * .5 * d, y], [x - r * .6 * d, y + r * .55]], INK, 3.6); return; }
    oval(c, x, y, r, r * 1.08, '#fff', 3.4);
    if (dizzy) { c.beginPath(); for (let i = 0; i < 26; i++) { const a = i * .5 + t * 9, q = r * .75 * i / 26; c.lineTo(x + cos(a) * q, y + sin(a) * q); } c.strokeStyle = INK; c.lineWidth = 2; c.stroke(); return; }
    const px = x + lx * r * .5, py = y + ly * r * .5;
    oval(c, px, py, r * pup, r * pup * 1.08, INK, 0); oval(c, px - r * .14, py - r * .16, r * .14, r * .14, '#fff', 0);
    if (lid > 0) { c.save(); c.beginPath(); c.ellipse(x, y, r, r * 1.08, 0, 0, TAU); c.clip(); c.fillStyle = skin; c.fillRect(x - r - 2, y - r * 1.2, r * 2 + 4, r * 2.2 * lid); line(c, [[x - r, y - r * 1.2 + r * 2.2 * lid], [x + r, y - r * 1.2 + r * 2.2 * lid]], INK, 3); c.restore(); oval(c, x, y, r, r * 1.08, null, 3.4); }
  }
  const brow = (c, x, y, w, tilt, lw = 4.6) => line(c, [[x - w, y - tilt], [x + w, y + tilt]], INK, lw);
  // 嘴：open 张多大，smile 正数笑、负数哭
  function mouth(c, x, y, w, open, smile = 0, tongue = true) {
    if (open < .08) { c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x, y + smile * w, x + w, y); c.strokeStyle = INK; c.lineWidth = 3.6; c.lineCap = 'round'; c.stroke(); return; }
    const h = w * 1.7 * open; c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x, y - smile * w * .4, x + w, y); c.quadraticCurveTo(x + w * .9, y + h, x, y + h); c.quadraticCurveTo(x - w * .9, y + h, x - w, y); c.closePath(); fs(c, '#6b1033', 3.4);
    if (tongue) { c.save(); c.clip(); oval(c, x, y + h, w * .7, h * .45, '#ff6f91', 0); c.restore(); }
  }
  const sweat = (c, x, y, k) => { c.save(); c.globalAlpha *= 1 - k; c.beginPath(); c.moveTo(x, y + k * 14 - 7); c.quadraticCurveTo(x + 6, y + k * 14 + 4, x, y + k * 14 + 5); c.quadraticCurveTo(x - 6, y + k * 14 + 4, x, y + k * 14 - 7); fs(c, '#7fdcff', 2.2); c.restore(); };
  const foot = (c, x, y, col, a = 0) => oval(c, x, y, 9, 5.5, col, 3.4, a);

  // ---------- 文具 ----------
  const TOOLS = {
    stapler: { // 订书机：上半截是会张开的大嘴，发射前往后仰
      n: '钉钉', what: '订书机', role: '输出', col: '#ff4d5e', d: '斗鸡眼，瞄半天。往后一仰，“咔嚓”喷出一排钉子。', say: '咔嚓！',
      draw(c, t, s) {
        const p = s.act, back = bump(seg(p, 0, .4)), snap = bump(seg(p, .38, .62)), a = -.1 - back * .5 + snap * .12 + sin(t * 3) * .025;
        shadow(c, 38);
        at(c, 0, 0, s.hurt * sin(t * 40) * .06 - (s.g && p ? bump(seg(p, .2, 1)) * .6 : 0), () => {
          foot(c, -20, -3, '#ffb52e'); foot(c, 18, -3, '#ffb52e');
          box(c, -36, -22, 74, 15, 7, '#8b2fc9'); box(c, -30, -28, 66, 9, 3, '#dfe6f5', 3.4);
          for (let i = 0; i < 7; i++) line(c, [[-20 + i * 8, -27], [-20 + i * 8, -21]], '#8d9ab8', 2);
          at(c, -28, -27, a, () => {
            c.beginPath(); c.moveTo(-8, 4); c.lineTo(-8, -20); c.quadraticCurveTo(-6, -40, 18, -40); c.lineTo(48, -36); c.quadraticCurveTo(68, -32, 68, -14); c.lineTo(68, 0); c.closePath(); fs(c, '#ff4d5e');
            shine(c, 18, -34, 17, 3.2, .04);
            c.beginPath(); c.moveTo(58, 0); c.lineTo(58, 8); c.lineTo(66, 8); c.lineTo(66, 0); fs(c, '#dfe6f5', 3);
            const lx = .95, blink = sin(t * 1.7) > .985;
            eye(c, 23, -33, 13, { lx, ly: .2, shut: s.hurt > .3 ? 1 : 0, lid: blink ? 1 : back * .45, skin: '#ff4d5e' });
            eye(c, 47, -31, 11, { lx: -lx, ly: .2, shut: s.hurt > .3 ? -1 : 0, lid: blink ? 1 : back * .45, skin: '#ff4d5e' });
            brow(c, 21, -51 - back * 3, 9, 3); brow(c, 48, -48 - back * 3, 8, -3);
          });
          if (p > .42 && !s.g) { const k = seg(p, .42, 1); c.save(); c.globalAlpha *= 1 - k * k; for (let i = 0; i < 3; i++) at(c, 52 + k * (60 + i * 15), -24 - i * 5 + i * 7 * k, k * 5 + i, () => { line(c, [[-5, 5], [-5, -4], [5, -4], [5, 5]], INK, 6); line(c, [[-5, 5], [-5, -4], [5, -4], [5, 5]], '#e9eefb', 2.6); }); c.restore(); }
        });
      },
    },
    eraser: { // 橡皮：被啃一口少一块，越少越慌
      n: '老橡', what: '橡皮', role: '挡路', col: '#ff8fc0', d: '一开始很拽。被啃一口少一块，越啃越慌，最后抱头哭。', say: '别啃我呀！',
      draw(c, t, s) {
        const hp = s.hp, scared = 1 - hp, sh = (scared * 1.2 + s.hurt * 3) * sin(t * 42);
        shadow(c, 34); foot(c, -15, -3, '#3b7bff'); foot(c, 15, -3, '#3b7bff');
        at(c, sh, -6, 0, () => {
          const sq = 1 + sin(t * 2.6) * .02, top = -76;
          c.scale(1 / sq, sq); c.beginPath(); c.moveTo(-28, 0); c.lineTo(-28, top + 10); c.quadraticCurveTo(-28, top, -18, top);
          if (hp > .75) c.lineTo(18, top), c.quadraticCurveTo(28, top, 28, top + 10);
          else { c.lineTo(-2, top); c.quadraticCurveTo(-3, top + 11, 8, top + 10); c.quadraticCurveTo(8, top + 21, 19, top + 19); c.quadraticCurveTo(19, top + 28, 28, top + 27); }
          if (hp < .4) { c.lineTo(28, -34); c.quadraticCurveTo(17, -34, 18, -26); c.quadraticCurveTo(12, -20, 20, -16); c.quadraticCurveTo(20, -8, 28, -9); }
          c.lineTo(28, 0); c.closePath(); fs(c, '#ff8fc0');
          c.save(); c.clip(); c.fillStyle = '#3b7bff'; c.fillRect(-30, -24, 60, 26); c.fillStyle = '#fff'; c.fillRect(-30, -28, 60, 5); line(c, [[-30, -28], [30, -28]], INK, 3); shine(c, -20, -56, 3.4, 13); c.restore();
          const wide = 11 + scared * 4, cool = hp > .75;
          eye(c, -11, -50, wide, { lx: cool ? .3 : sin(t * 9) * .7, ly: cool ? 0 : -.2, pup: .42 - scared * .2, lid: cool ? .42 : 0, skin: '#ff8fc0', shut: s.hurt > .5 ? 1 : 0 });
          eye(c, 12, -50, wide, { lx: cool ? .3 : sin(t * 9) * .7, ly: cool ? 0 : -.2, pup: .42 - scared * .2, lid: cool ? .42 : 0, skin: '#ff8fc0', shut: s.hurt > .5 ? -1 : 0 });
          if (cool) mouth(c, 3, -34, 8, 0, .5); else mouth(c, 0, -35, 9 + scared * 3, .4 + scared * .5, -.8);
          if (!cool) { sweat(c, -33, -56, t * 1.3 % 1); sweat(c, 34, -40, (t * 1.3 + .5) % 1); }
          const up = scared > .5 ? 1 : 0; line(c, [[-28, -30], [-38, up ? -52 : -24], [up ? -24 : -28, up ? -72 : -16]], INK, 5); line(c, [[28, -30], [38, up ? -52 : -24], [up ? 24 : 28, up ? -66 : -16]], INK, 5);
        });
      },
    },
    glue: { // 胶水：感冒了，鼻涕就是胶水，把敌人粘住
      n: '黏黏', what: '胶水瓶', role: '减速', col: '#35d0c0', d: '常年感冒，鼻涕就是胶水。一个喷嚏，敌人全粘在地上走不动。', say: '阿——嚏！',
      draw(c, t, s) {
        const p = s.act, inh = bump(seg(p, 0, .55)), out = bump(seg(p, .45, .75)), sx = 1 + inh * .13 - out * .1, sy = 1 + inh * .08 - out * .16;
        shadow(c, 30); foot(c, -12, -3, '#ff9d2e'); foot(c, 12, -3, '#ff9d2e');
        at(c, s.hurt * sin(t * 40) * 3, -5, out * .14, () => {
          box(c, -26, -56, 52, 56, 15, '#35d0c0'); box(c, -20, -20, 40, 14, 5, '#fffbe6', 3); shine(c, -18, -40, 3.4, 10);
          poly(c, [[-14, -56], [14, -56], [7, -70], [-7, -70]], '#ffd23e'); oval(c, 0, -73, 7, 5, '#fff', 3.4);
          const sh = out > .2 || s.hurt > .3; eye(c, -11, -42, 10.5, { ly: -.3 - inh * .5, lid: .3 - inh * .3, skin: '#35d0c0', shut: sh ? 1 : 0 }); eye(c, 11, -42, 10.5, { ly: -.3 - inh * .5, lid: .3 - inh * .3, skin: '#35d0c0', shut: sh ? -1 : 0 });
          oval(c, 0, -32, 6.5, 5, '#ff6f61', 3); mouth(c, 0, -24, 6 + out * 4, inh * .7 + out * .8, -.3);
          const drip = 6 + (t * 7 % 9) * (1 - inh); c.beginPath(); c.moveTo(2, -29); c.lineTo(2, -29 + drip); c.arc(4.5, -29 + drip, 2.5, Math.PI, 0, true); c.lineTo(7, -29); fs(c, '#eaffef', 2.2);
        }, sx, sy);
        if (p > .48 && !s.g) { const k = seg(p, .48, 1); c.save(); c.globalAlpha *= 1 - k * k; for (let i = 0; i < 7; i++) { const a = -.5 + i * .16; oval(c, 26 + cos(a) * k * 72, -34 + sin(a) * k * 52 + k * k * 22, 5 + (i * 7 % 4), 5 + (i * 5 % 4), '#eaffef', 2.6); } c.restore(); }
      },
    },
    pins: { // 图钉盒：气鼓鼓，炸开
      n: '炸毛', what: '图钉盒', role: '爆炸', col: '#ffc21a', d: '一肚子火，脸憋得通红。数到三，图钉炸得到处都是。', say: '气死我了！',
      draw(c, t, s) {
        const p = s.act, puff = seg(p, 0, .5), boom = seg(p, .5, 1), rage = p < .5 ? puff : 0, sh = sin(t * 60) * (rage * 3 + s.hurt * 3), k = 1 + rage * .28;
        shadow(c, 32);
        if (p >= .5 && boom < .7) {
          const q = boom / .7; c.save(); c.globalAlpha *= 1 - q * q; const pts = []; for (let i = 0; i < 24; i++) { const r = (i % 2 ? 26 : 50) * (.5 + q * .8); pts.push([cos(i / 24 * TAU) * r, -36 + sin(i / 24 * TAU) * r]); } poly(c, pts, '#ff7a1a'); poly(c, pts.map(([x, y]) => [x * .6, -36 + (y + 36) * .6]), '#fff2a0', 0);
          for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + .3, r = 20 + q * 55; at(c, cos(a) * r, -36 + sin(a) * r, a + 1.57, () => pin(c, i)); } c.restore(); if (boom < .55) return;
        }
        const back = p >= .5 ? seg(boom, .55, 1) : 1;
        at(c, sh, -4, 0, () => {
          foot(c, -14, 0, '#2fb457'); foot(c, 14, 0, '#2fb457');
          for (let i = 0; i < 5; i++) at(c, -20 + i * 10, -48 - rage * 7 - (i % 2) * 4 + sin(t * 8 + i) * (1 + rage * 2), (i - 2) * .22, () => pin(c, i));
          const body = rage > .1 ? `rgb(255,${194 - rage * 120 | 0},${26 + rage * 20 | 0})` : '#ffc21a';
          box(c, -30, -48, 60, 48, 11, body); box(c, -34, -52, 68, 11, 5, '#ff7a1a'); shine(c, -22, -26, 3, 9);
          eye(c, -12, -27, 10, { pup: .42 - rage * .2, lx: .2 }); eye(c, 12, -27, 10, { pup: .42 - rage * .2, lx: -.2 }); brow(c, -13, -38, 10, 4.5, 5.4); brow(c, 13, -38, 10, -4.5, 5.4);
          c.save(); c.globalAlpha *= .4 + rage * .5; oval(c, -23, -14, 5, 3.4, '#ff3a3a', 0); oval(c, 23, -14, 5, 3.4, '#ff3a3a', 0); c.restore();
          box(c, -11, -14, 22, 8, 3, '#fff', 3); for (const x of [-4, 3]) line(c, [[x, -14], [x, -6]], INK, 2.4);
          if (rage > .2) for (const d of [-1, 1]) { const q = t * 2.4 % 1; c.save(); c.globalAlpha *= 1 - q; oval(c, d * (38 + q * 14), -38 - q * 14, 5 + q * 5, 5 + q * 4, '#fff', 2.6); c.restore(); }
        }, k * back);
      },
    },
    lamp: { // 台灯：平时打瞌睡，来活了瞪眼照一整列
      n: '亮哥', what: '台灯', role: '照一整列', col: '#33c26b', d: '平时打瞌睡，鼻泡一鼓一鼓。猛一睁眼，一道强光照穿整列。', say: '谁？！',
      draw(c, t, s) {
        const p = s.act, on = p > .3 && p < .9 ? 1 : 0, nod = on ? 0 : (sin(t * 1.6) + 1) * .5, a = on ? (s.g ? -1.1 : -.14) : .12 + nod * .2;
        shadow(c, 30); oval(c, -8, -6, 24, 8, '#8b2fc9'); line(c, [[-10, -8], [-24, -34], [-6, -58]], INK, 11); line(c, [[-10, -8], [-24, -34], [-6, -58]], '#ffc21a', 5); oval(c, -24, -34, 5.5, 5.5, '#ff4d5e', 3);
        at(c, -4 + s.hurt * sin(t * 40) * 3, -58 + (on ? -5 : nod * 5), a, () => {
          if (on && !s.g) { const g = c.createLinearGradient(20, 0, 110, 0); g.addColorStop(0, 'rgba(255,240,130,.95)'); g.addColorStop(1, 'rgba(255,240,130,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(26, -17); c.lineTo(112, -34 + sin(t * 30) * 2); c.lineTo(112, 38 + sin(t * 30) * 2); c.lineTo(26, 21); c.fill(); }
          oval(c, 28, 2, 9, 19, on ? '#fffbd0' : '#d9cf9a'); c.beginPath(); c.moveTo(28, -21); c.quadraticCurveTo(-4, -25, -16, -10); c.quadraticCurveTo(-20, 2, -16, 12); c.quadraticCurveTo(-4, 28, 28, 25); c.quadraticCurveTo(18, 2, 28, -21); fs(c, '#33c26b'); shine(c, 2, -15, 11, 2.6, -.12);
          const hurt = s.hurt > .3; eye(c, -3, -3, on ? 12 : 9.5, { lx: .5, pup: on ? .25 : .4, lid: on ? 0 : .72, skin: '#33c26b', shut: hurt ? 1 : 0 }); eye(c, 15, -3, on ? 11 : 9, { lx: .5, pup: on ? .25 : .4, lid: on ? 0 : .72, skin: '#33c26b', shut: hurt ? -1 : 0 });
          if (on) { brow(c, -5, -25, 7, -2); brow(c, 14, -25, 7, 2); mouth(c, 7, 12, 6, .5, -.4); } else { mouth(c, 6, 14, 5, 0, .3); const b = 4 + nod * 6; oval(c, 15 + b * .4, 13 + b * .4, b, b, 'rgba(190,240,255,.75)', 2.2); }
        });
        if (!on) { c.fillStyle = INK; c.font = '900 13px sans-serif'; const q = t * .6 % 1; c.save(); c.globalAlpha *= 1 - q; c.fillText('Z', 24 + q * 10, -84 - q * 14); c.restore(); }
      },
    },
    ruler: { // 尺子：往后弯，啪地弹回去
      n: '弹弹', what: '尺子', role: '弹飞', col: '#ff9d2e', d: '身板软。整个人往后弯成一张弓，“啪”地把敌人弹回老远。', say: '走你！',
      draw(c, t, s) {
        const p = s.act, back = bump(seg(p, 0, .7)) * (p < .42 ? 1 : 0), hit = p >= .42 ? Math.exp(-(p - .42) * 7) * cos((p - .42) * 34) : 0, bend = -back * 44 + hit * 46 + sin(t * 2.4) * 3 + s.hurt * sin(t * 40) * 6;
        shadow(c, 26); foot(c, -10, -3, '#3b7bff'); foot(c, 12, -3, '#3b7bff');
        const N = 14, H = 86, L = [], R = []; for (let i = 0; i <= N; i++) { const u = i / N, x = bend * u * u, a = 2 * bend * u / H, y = -6 - H * u + Math.abs(bend) * .3 * u * u; L.push([x - 14 * cos(a), y - 14 * sin(a)]); R.push([x + 14 * cos(a), y + 14 * sin(a)]); }
        poly(c, L.concat(R.slice().reverse()), '#ff9d2e'); for (let i = 1; i < N; i++) { const q = i % 2 ? .25 : .42; line(c, [L[i], [L[i][0] + (R[i][0] - L[i][0]) * q, L[i][1] + (R[i][1] - L[i][1]) * q]], INK, 2.4); }
        const m = 10, x = (L[m][0] + R[m][0]) / 2 + 3, y = (L[m][1] + R[m][1]) / 2, a = 2 * bend * (m / N) / H;
        at(c, x, y, a, () => { const h = s.hurt > .3; eye(c, -7, 0, 9.5, { lx: back ? -.7 : .6, shut: h || hit > .3 ? 1 : 0 }); eye(c, 10, 0, 9.5, { lx: back ? -.7 : .6, shut: h || hit > .3 ? -1 : 0 }); mouth(c, 2, 13, 7, back * .3 + Math.abs(hit) * .8, .7); });
        if (hit > .25) { const q = [[52, -92], [66, -70], [60, -46]]; q.forEach(([a1, b1]) => line(c, [[a1, b1], [a1 + 16, b1 + (b1 + 70) * .3]], '#ff4d5e', 5)); }
      },
    },
  };
  const PIN = ['#ff4d5e', '#3b7bff', '#33c26b', '#ff8fc0', '#8b2fc9'];
  function pin(c, i) { line(c, [[0, 0], [0, 12]], INK, 4); box(c, -5, -8, 10, 9, 3, PIN[i % 5], 2.8); oval(c, 0, -9, 7, 3.6, PIN[i % 5], 2.8); }

  // ---------- 墨水怪 ----------
  // 一滩会走的墨水：r 半宽，h 高
  function blob(c, r, h, col, t, wob = 1) {
    const w = i => sin(t * 5 + i) * 1.8 * wob; c.beginPath(); c.moveTo(-r, -4); c.bezierCurveTo(-r - 5 + w(0), -h * .55, -r * .8, -h + w(1), 0, -h + w(2)); c.bezierCurveTo(r * .8, -h + w(1), r + 5 + w(3), -h * .55, r, -4);
    const n = 4, st = r * 2 / n; for (let i = 0; i < n; i++) { const x = r - st * i; c.quadraticCurveTo(x - st * .25, 7 + w(i), x - st * .5, 1); c.quadraticCurveTo(x - st * .75, -5, x - st, i === n - 1 ? -4 : -1); } c.closePath(); fs(c, col);
  }
  const step = (c, t, w, col, sp = 7) => { for (const d of [-1, 1]) { const q = sin(t * sp + (d > 0 ? Math.PI : 0)); foot(c, d * w + q * 5, -3 - Math.max(0, cos(t * sp + (d > 0 ? Math.PI : 0))) * 6, col); } };
  const drool = (c, x, y, t) => { const l = 6 + (sin(t * 3) + 1) * 5; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + l); c.arc(x + 2.5, y + l, 2.5, Math.PI, 0, true); c.lineTo(x + 5, y); fs(c, '#a8ecff', 2); };

  const FOES = {
    blot: { // 墨团：眼睛各看各的，吐着舌头
      n: '墨团', what: '普通小怪', role: '成群来', col: '#5b6cff', d: '两只眼各看各的，舌头收不回去。走着走着会被自己绊一跤。', say: '啊吧啊吧',
      draw(c, t, s) {
        const trip = bump(seg(s.act, .1, .8)); shadow(c, 30); step(c, t, 12, '#3a2bb0');
        at(c, trip * 10, -5 - sin(Math.abs(sin(t * 7))) * 3, sin(t * 7) * .09 + trip * .8, () => {
          blob(c, 27, 54, '#5b6cff', t); shine(c, -14, -40, 5, 8, .5);
          eye(c, -10, -36, 12, { lx: -.7 + sin(t * 2) * .2, ly: -.5, dizzy: s.hurt > .2, t }); eye(c, 13, -33, 9, { lx: .8, ly: .6 + sin(t * 3) * .2, dizzy: s.hurt > .2, t });
          mouth(c, 1, -20, 11, .5 + trip * .4, .5); c.beginPath(); c.moveTo(1, -13); c.quadraticCurveTo(1, 2 + sin(t * 7) * 3, 9, 2 + sin(t * 7) * 4); c.quadraticCurveTo(17, 0, 11, -13); c.closePath(); fs(c, '#ff6f91', 3); drool(c, -9, -16, t);
        }, 1 + s.hurt * .15, 1 - s.hurt * .2);
      },
    },
    comma: { // 逗号：一串小不点
      n: '逗号帮', what: '小不点', role: '跑得快', col: '#ff5fb0', d: '一来就是一串，前面的急刹车，后面的全撞上去。', say: '让让让让！',
      draw(c, t, s) {
        shadow(c, s.one != null ? 13 : 36); const crash = bump(seg(s.act, .15, .75));
        [[-28, 0, '#ff5fb0'], [0, 1, '#ffc21a'], [27, 2, '#35d0c0']].forEach(([x, i, col]) => {
          if (s.one != null) { if (s.one !== i) return; x = 0; }
          const hop = Math.abs(sin(t * 9 + i * 1.1)) * 12 * (1 - crash), xx = x * (1 - crash * .5) + (s.hurt ? sin(t * 40 + i) * 3 : 0);
          at(c, xx, -20 - hop, crash * (i - 1) * .4 + sin(t * 9 + i) * .15, () => {
            c.beginPath(); c.moveTo(-13, 0); c.arc(0, -2, 14, Math.PI, .5); c.quadraticCurveTo(6, 16, -10, 21); c.quadraticCurveTo(-1, 13, -3, 11); c.quadraticCurveTo(-13, 9, -13, 0); fs(c, col, 3.6);
            eye(c, -4, -5, 7, { lx: .5, pup: .36, dizzy: s.hurt > .2, t }); eye(c, 7, -4, 5.5, { lx: .5, pup: .36, dizzy: s.hurt > .2, t }); mouth(c, 2, 4, 4.5, .4 + crash * .6, .3, false);
          });
        });
      },
    },
    dict: { // 字典怪：抱着大字典当盾牌，看不见路
      n: '字典怪', what: '抱着大字典', role: '耐打', col: '#a04be0', d: '抱着大字典挡子弹，结果自己看不见路。字典被打掉就一脸懵。', say: '前面有人吗？',
      draw(c, t, s) {
        const lost = s.hp < .5, peek = bump(seg(s.act, .1, .9)); shadow(c, 34); step(c, t, 12, '#5a1f94', 5);
        at(c, 0, -5, sin(t * 5) * .06, () => {
          blob(c, 28, 60, '#a04be0', t); shine(c, -14, -46, 5, 8, .5);
          eye(c, -11, -44, lost ? 13 : 11, { lx: lost ? 0 : .4, ly: lost ? 0 : -.3, pup: lost ? .2 : .42, dizzy: s.hurt > .5 && lost, t }); eye(c, 13, -44, lost ? 13 : 11, { lx: lost ? 0 : .4, ly: lost ? 0 : -.3, pup: lost ? .2 : .42, dizzy: s.hurt > .5 && lost, t });
          if (lost) { mouth(c, 1, -26, 6, .5, -.2, false); line(c, [[-26, -26], [-37, -18]], INK, 5); line(c, [[26, -26], [37, -18]], INK, 5); }
          else at(c, 4 + s.hurt * sin(t * 40) * 3, -20 + peek * 17, -.06 + sin(t * 5) * .03, () => { box(c, -29, -25, 58, 44, 4, '#e23b4e'); box(c, -25, 13, 52, 8, 2, '#fff7dc', 3); line(c, [[-20, -25], [-20, 13]], INK, 3); box(c, -11, -17, 32, 17, 3, '#ffd23e', 3); c.fillStyle = INK; c.font = '900 14px "Microsoft YaHei",sans-serif'; c.textAlign = 'center'; c.fillText('字典', 5, -3.5); oval(c, -29, -2, 6, 7, '#a04be0', 3.4); oval(c, 29, -2, 6, 7, '#a04be0', 3.4); });
        });
      },
    },
    plane: { // 飞机怪：坐纸飞机，怕高
      n: '飞机怪', what: '坐纸飞机', role: '飞过来', col: '#2fb4ff', d: '坐着纸飞机从头顶飞过。可它恐高，全程闭眼尖叫。', say: '我要下去！！',
      draw(c, t, s) {
        shadow(c, 24); const y = -34 + sin(t * 3) * 5, dip = bump(seg(s.act, .1, .8));
        at(c, 0, y + dip * 14, sin(t * 3 + 1) * .1 + dip * .35, () => {
          poly(c, [[-42, -10], [46, 4], [-20, 4]], '#cfd9f2'); at(c, -4, -6, sin(t * 20) * .04, () => {
            blob(c, 18, 40, '#2fb4ff', t, 1.4); const peep = s.act > .3 && s.act < .55; if (peep) { eye(c, -7, -26, 10, { ly: .8, pup: .2 }); eye(c, 9, -26, 10, { ly: .8, pup: .2 }); } else { eye(c, -7, -26, 8, { shut: 1 }); eye(c, 9, -26, 8, { shut: -1 }); }
            mouth(c, 1, -17, 8, .75 + sin(t * 24) * .12, -.5); line(c, [[-16, -18], [-24, -34 + sin(t * 22) * 4]], INK, 4.6); line(c, [[17, -18], [25, -34 - sin(t * 22) * 4]], INK, 4.6);
          });
          poly(c, [[-42, -10], [46, 4], [-26, 16]], '#fff'); line(c, [[-34, 3], [46, 4]], '#9fb0d8', 2.6); line(c, [[-20, -1], [6, 2]], '#ff4d5e', 2.6);
        });
        for (let i = 0; i < 2; i++) sweat(c, -26 + i * 48, y - 34, (t * 1.6 + i * .5) % 1);
      },
    },
    quest: { // 问号怪：迷路，老换道
      n: '问号怪', what: '迷路的', role: '乱换道', col: '#ff8a1f', d: '永远在迷路，走两步换一条道，有时还会掉头走回去。', say: '这是哪儿？',
      draw(c, t, s) {
        const turn = seg(s.act, .15, .85), sx = cos(turn * TAU); shadow(c, 26); step(c, t, 9, '#b14a00', 6);
        at(c, sin(t * 3) * 4, -8, sin(t * 6) * .07, () => {
          c.save(); c.scale(Math.abs(sx) < .15 ? .15 : sx, 1);
          c.beginPath(); c.moveTo(-26, -52); c.bezierCurveTo(-28, -84, 30, -86, 29, -52); c.bezierCurveTo(28, -34, 12, -34, 11, -21); c.lineTo(-10, -21); c.bezierCurveTo(-11, -40, 6, -42, 6, -52); c.bezierCurveTo(6, -62, -7, -62, -7, -52); c.closePath(); fs(c, '#ff8a1f'); shine(c, -12, -70, 8, 3.4, -.5); c.restore();
          oval(c, 0, -5, 12, 10, '#ff8a1f'); mouth(c, 0, -7, 5, .4 + s.hurt * .5, -.3, false);
          const lx = sin(t * 2.2); eye(c, -13 * sx, -64, 10.5, { lx, pup: .34, dizzy: s.hurt > .2, t }); eye(c, 14 * sx, -64, 10.5, { lx, pup: .34, dizzy: s.hurt > .2, t }); brow(c, -14 * sx, -80, 7, -3); brow(c, 15 * sx, -83, 7, -2);
        });
      },
    },
    king: { // 首领：打翻的墨水瓶，自封大王
      n: '墨水大王', what: '首领', role: '每 10 波', col: '#6a35d9', d: '戴着揉皱的纸皇冠，放狠话放到一半总打嗝，一嗝喷出一群墨团。', say: '本大王——嗝！',
      draw(c, t, s) {
        const p = s.act, sw = bump(seg(p, 0, .5)), hic = bump(seg(p, .45, .7)); shadow(c, 48); step(c, t, 20, '#2b1a70', 3.4);
        at(c, s.hurt * sin(t * 40) * 3, -6 - hic * 12, sin(t * 3.4) * .04, () => {
          c.beginPath(); c.moveTo(-20, -74); c.quadraticCurveTo(-46, -68, -45, -44); c.lineTo(-43, -8); c.quadraticCurveTo(-42, 0, -32, 0); c.lineTo(32, 0); c.quadraticCurveTo(42, 0, 43, -8); c.lineTo(45, -44); c.quadraticCurveTo(46, -68, 20, -74); c.closePath(); fs(c, '#bfe3ff', 4.6);
          c.save(); c.clip(); c.beginPath(); c.moveTo(-50, 4); for (let x = -50; x <= 50; x += 5) c.lineTo(x, -50 + sin(x * .12 + t * 4) * 3 - sw * 8); c.lineTo(50, 4); c.closePath(); fs(c, '#6a35d9', 3.4); c.restore(); shine(c, -34, -36, 3.6, 15);
          box(c, -23, -86, 46, 14, 5, '#2f3c8f'); const j = hic * 12;
          at(c, 3, -86 - j, .08 + sin(t * 3.4) * .05, () => { poly(c, [[-24, 0], [-28, -23], [-14, -12], [-2, -28], [9, -12], [25, -24], [23, 0]], '#ffe14d'); line(c, [[-16, -4], [-9, -9], [-2, -4]], '#d99a00', 2.6); line(c, [[7, -4], [13, -9]], '#d99a00', 2.6); oval(c, -1, -10, 4, 4, '#ff4d5e', 2.6); });
          const d = hic > .2 || s.hurt > .4; eye(c, -17, -46, 14, { lx: .1, pup: d ? .16 : .4, lid: d ? 0 : .28, skin: '#a893f0' }); eye(c, 18, -46, 14, { lx: -.1, pup: d ? .16 : .4, lid: d ? 0 : .28, skin: '#a893f0' }); if (!d) { brow(c, -18, -61, 13, 5, 6); brow(c, 19, -61, 13, -5, 6); }
          mouth(c, 0, -27, 15 - hic * 5, .3 + sw * .35 + hic * .3, d ? -.3 : .6); if (!d) { poly(c, [[-8, -27], [-2, -27], [-5, -20]], '#fff', 2.4); }
        });
        if (p > .5 && !s.g) { const k = seg(p, .5, 1); c.save(); c.globalAlpha *= 1 - k * k; for (let i = 0; i < 4; i++) { const a = -2.5 + i * .62; oval(c, cos(a) * (20 + k * 60), -36 + sin(a) * k * 50 + k * k * 40, 8 - i % 2 * 2, 8 - i % 2 * 2, '#5b6cff', 3); } c.restore(); }
      },
    },
  };
  window.BookArt = { TOOLS, FOES, INK };
})();
