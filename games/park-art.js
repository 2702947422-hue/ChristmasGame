// 小镇停车场的画：车、雪堆、房子、企鹅和看车的雪人。都用代码画，单位是米，车头朝右。
(() => {
  'use strict';
  const TAU = Math.PI * 2;
  const shade = (hex, k) => '#' + [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)).toString(16).padStart(2, '0'); }).join('');

  // 四个场景的颜色：out 场地外的雪，road 地面，dust 地上的薄雪，line 车位线，snow 雪堆亮面和暗面，sh 影子，dark 天有多黑
  const LOOK = {
    day: { out: '#e3ecf7', out2: '#cfdcec', road: '#77849a', dust: '#a9b5c7', line: '#ffffff', snow: ['#ffffff', '#c6d5e8'], sh: 'rgba(28,42,72,.28)', dark: 0, tree: '#2f7d5b', fall: .35 },
    dusk: { out: '#e9c9c4', out2: '#d3a9b4', road: '#5f5a7c', dust: '#8a7f9e', line: '#ffe9c9', snow: ['#fff0e2', '#d2a7b6'], sh: 'rgba(40,20,60,.34)', dark: .1, tree: '#3a6a63', fall: .5 },
    lake: { out: '#d7ecf0', out2: '#b9d9e1', road: '#5d7f8e', dust: '#8fb0bb', line: '#f2fdff', snow: ['#ffffff', '#b3d3de'], sh: 'rgba(16,48,66,.3)', dark: 0, tree: '#24716a', fall: .8 },
    night: { out: '#7c8dba', out2: '#6376a6', road: '#46517a', dust: '#6a76a2', line: '#dfe6ff', snow: ['#c3d0f2', '#7f90bf'], sh: 'rgba(6,10,34,.45)', dark: .66, tree: '#2b5a62', fall: .6 },
  };

  const rr = (g, x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); };
  // 顺着一串点画圆滑的曲线，用在积雪的边上
  const flow = (g, pts) => { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = pts[i], [c, d] = pts[i + 1]; g.quadraticCurveTo(a, b, (a + c) / 2, (b + d) / 2); } g.lineTo(...pts[pts.length - 1]); };
  const disc = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };

  // ---------- 车 ----------
  // kind 见 ParkCore.CARS；o.st 前轮角度，o.brake 刹车灯，o.back 倒车灯，o.lit 开着大灯，o.mine 是玩家的车，o.snow 顶上积雪
  function car(g, kind, tint, o = {}) {
    const K = ParkCore.CARS[kind], l = K.l, w = K.w, p = l / 2, q = w / 2, rear = -p + K.ro, front = rear + K.wb;
    g.fillStyle = '#1b2030';
    for (const [x, a] of [[rear, 0], [front, o.st || 0]]) for (const s of [-1, 1]) { g.save(); g.translate(x, s * (q - .1)); g.rotate(a); rr(g, -.34, -.13, .68, .26, .08); g.fill(); g.restore(); }
    const paint = g.createLinearGradient(0, -q, 0, q); paint.addColorStop(0, shade(tint, .28)); paint.addColorStop(.45, tint); paint.addColorStop(1, shade(tint, -.26));
    const nose = kind === 'bus' ? .35 : kind === 'van' ? .5 : .72;
    g.beginPath(); // 车身：车头比车尾圆一点
    g.moveTo(-p + .28, -q); g.lineTo(p - nose, -q); g.quadraticCurveTo(p, -q, p, -q + nose * .75); g.lineTo(p, q - nose * .75); g.quadraticCurveTo(p, q, p - nose, q);
    g.lineTo(-p + .28, q); g.quadraticCurveTo(-p, q, -p, q - .3); g.lineTo(-p, -q + .3); g.quadraticCurveTo(-p, -q, -p + .28, -q); g.closePath();
    g.fillStyle = paint; g.fill(); g.strokeStyle = shade(tint, -.5); g.lineWidth = .06; g.stroke();
    // 灯
    g.fillStyle = o.lit ? '#fff6c9' : '#eef2f7'; for (const s of [-1, 1]) { rr(g, p - .3, s * (q - .36) - .17, .22, .34, .1); g.fill(); }
    g.fillStyle = o.brake ? '#ff3b30' : '#a02a30'; for (const s of [-1, 1]) { rr(g, -p + .03, s * (q - .32) - .2, .17, .4, .07); g.fill(); }
    if (o.back) { g.fillStyle = '#fff'; for (const s of [-1, 1]) { rr(g, -p + .03, s * (q - .68) - .11, .17, .22, .05); g.fill(); } }
    const glass = '#26344e', shine = 'rgba(190,220,255,.5)';
    if (kind === 'bus' || kind === 'van') {
      const f = kind === 'bus' ? .28 : .95; // 挡风玻璃离车头多远
      g.fillStyle = glass; g.beginPath(); g.moveTo(p - f, -q + .3); g.lineTo(p - f, q - .3); g.lineTo(p - f - .62, q - .2); g.lineTo(p - f - .62, -q + .2); g.fill();
      g.fillStyle = shine; g.beginPath(); g.moveTo(p - f - .06, -q + .42); g.lineTo(p - f - .06, -q + .8); g.lineTo(p - f - .56, -q + .62); g.lineTo(p - f - .56, -q + .3); g.fill();
      const x0 = -p + .16, x1 = p - f - .72; g.fillStyle = kind === 'van' ? '#f4f0e6' : shade(tint, .2); rr(g, x0, -q + .13, x1 - x0, w - .26, .16); g.fill(); g.strokeStyle = 'rgba(20,24,50,.25)'; g.lineWidth = .05; g.stroke();
      if (kind === 'bus') {
        g.fillStyle = '#fff'; g.globalAlpha = .85; g.fillRect(x0 + .3, -.16, x1 - x0 - .6, .32); g.globalAlpha = 1;
        for (const x of [-2.4, 1]) { g.fillStyle = shade(tint, -.12); rr(g, x - .65, -.62, 1.3, 1.24, .15); g.fill(); g.stroke(); }
      } else { // 送货车顶上一条红丝带
        g.fillStyle = '#d8323c'; g.fillRect((x0 + x1) / 2 - .16, -q + .13, .32, w - .26); g.fillRect(x0, -.14, x1 - x0, .28);
        const m = (x0 + x1) / 2; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(m + s * .34, s * .02, .34, .2, s * .5, 0, TAU); g.fill(); } g.fillStyle = '#a81f2a'; disc(g, m, 0, .15); g.fill();
      }
    } else {
      const c = kind === 'mini' ? -.12 : -.3, h = kind === 'mini' ? 1.95 : 2.3; // 座舱中心和长度
      g.fillStyle = glass; rr(g, c - h / 2, -q + .17, h, w - .34, .34); g.fill();
      g.fillStyle = shine; g.beginPath(); g.moveTo(c + h / 2 - .08, -q + .42); g.lineTo(c + h / 2 - .08, -q + .8); g.lineTo(c + h / 2 - .46, -q + .7); g.lineTo(c + h / 2 - .46, -q + .4); g.fill();
      const roof = g.createLinearGradient(0, -q, 0, q); roof.addColorStop(0, shade(tint, .42)); roof.addColorStop(1, shade(tint, -.06));
      g.fillStyle = roof; rr(g, c - h / 2 + .34, -q + .27, h - .9, w - .54, .22); g.fill();
      g.strokeStyle = shade(tint, -.22); g.lineWidth = .04; g.beginPath(); g.moveTo(p - .5, -q + .42); g.lineTo(c + h / 2 + .12, -q + .34); g.moveTo(p - .5, q - .42); g.lineTo(c + h / 2 + .12, q - .34); g.stroke();
    }
    g.fillStyle = shade(tint, -.3); for (const s of [-1, 1]) { rr(g, (kind === 'bus' ? p - .5 : front - .95), s * (q + .08) - .09, .22, .18, .06); g.fill(); } // 后视镜
    if (o.snow) { g.fillStyle = 'rgba(255,255,255,.9)'; const h = l * .3; g.beginPath(); g.ellipse(-l * .09, o.snow, h, q * .52, .08, 0, TAU); g.fill(); g.beginPath(); g.ellipse(-l * .09 + h * .5, -o.snow, h * .55, q * .42, -.1, 0, TAU); g.fill(); }
    if (o.mine && kind === 'sedan') tied(g, -.35);
    if (o.mine && kind === 'mini') { g.save(); g.translate(-.18, 0); g.fillStyle = '#2f9d63'; rr(g, -.42, -.42, .84, .84, .08); g.fill(); g.fillStyle = '#ffe08a'; g.fillRect(-.09, -.42, .18, .84); g.fillRect(-.42, -.09, .84, .18); g.fillStyle = '#ffd04a'; disc(g, 0, 0, .15); g.fill(); g.restore(); }
  }
  // 车顶绑着一棵圣诞树
  function tied(g, x) {
    g.save(); g.translate(x, 0); g.fillStyle = '#7a4b2a'; g.fillRect(-1.45, -.09, .4, .18);
    for (const [a, b, s, c] of [[-1.15, .62, .3, '#1f6b46'], [-.5, .5, .24, '#27835a'], [.15, .38, .18, '#319a69']]) { g.fillStyle = c; g.beginPath(); g.moveTo(a, -b); g.lineTo(a + s, -b * .55); g.lineTo(a + 1.15, 0); g.lineTo(a + s, b * .55); g.lineTo(a, b); g.closePath(); g.fill(); }
    g.strokeStyle = '#ffe08a'; g.lineWidth = .07; g.beginPath(); g.moveTo(-.7, -.68); g.lineTo(-.7, .68); g.moveTo(.35, -.68); g.lineTo(.35, .68); g.stroke(); g.restore();
  }

  // ---------- 场地里的东西 ----------
  // 影子单独先画，落在地上；d 是影子往哪边偏
  function shadow(g, o, d, L) {
    g.fillStyle = L.sh; const k = o.t === 'house' ? 1.5 : o.t === 'stall' ? 1.1 : o.t === 'tree' ? 1.2 : o.t === 'cone' || o.t === 'peng' ? .5 : o.kind === 'bus' || o.kind === 'van' ? 1 : .7;
    g.save(); g.translate(o.x + d[0] * k, o.y + d[1] * k); if (o.a) g.rotate(o.a);
    if (o.r) { disc(g, 0, 0, o.r); g.fill(); } else { rr(g, -o.l / 2, -o.w / 2, o.l, o.w, o.t === 'house' ? .1 : .4); g.fill(); } g.restore();
  }
  function blob(g, r, n, wob, R) { g.beginPath(); for (let i = 0; i <= n; i++) { const a = i / n * TAU, k = r * (1 - wob * (.5 + .5 * Math.sin(a * 3 + R * 9)) * .8); i ? g.lineTo(Math.cos(a) * k, Math.sin(a) * k) : g.moveTo(k, 0); } g.closePath(); }
  function fir(g, r, c, L) { // 从正上方看的松树
    for (let i = 0; i < 4; i++) { const k = r * (1 - i * .24), n = 9; g.fillStyle = shade(c, -.3 + i * .16); g.beginPath(); for (let j = 0; j < n * 2; j++) { const a = j / n / 2 * TAU + i * .4, q = j % 2 ? k * .7 : k; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fill(); }
    g.fillStyle = L.snow[0]; for (let i = 0; i < 6; i++) { const a = i * 1.05 + .3; g.beginPath(); g.ellipse(Math.cos(a) * r * .55, Math.sin(a) * r * .55, r * .2, r * .11, a, 0, TAU); g.fill(); }
    disc(g, 0, 0, r * .14); g.fill();
  }
  function thing(g, o, L) {
    g.save(); g.translate(o.x, o.y); if (o.a) g.rotate(o.a);
    if (o.t === 'car') car(g, o.kind, o.tint, { snow: (Math.sin(o.x * 7 + o.y * 3) > -.2 ? .12 : 0), lit: false });
    else if (o.t === 'pile') {
      const s = g.createRadialGradient(-o.r * .3, -o.r * .3, 0, 0, 0, o.r); s.addColorStop(0, L.snow[0]); s.addColorStop(.5, L.snow[0]); s.addColorStop(1, L.snow[1]);
      g.fillStyle = s; blob(g, o.r, 40, .1, o.x); g.fill(); g.strokeStyle = L.snow[1]; g.lineWidth = .08; g.lineCap = 'round';
      for (const [x, y, r] of [[.2, .1, .34], [-.25, .35, .22], [.1, -.4, .24]]) { g.beginPath(); g.arc(x * o.r, y * o.r, r * o.r, .2, 1.9); g.stroke(); }
    } else if (o.t === 'tree') fir(g, o.r, L.tree, L);
    else if (o.t === 'cone') { g.fillStyle = '#c4501c'; rr(g, -.29, -.29, .58, .58, .08); g.fill(); g.fillStyle = '#ff7b2e'; disc(g, 0, 0, .24); g.fill(); g.fillStyle = '#fff'; disc(g, 0, 0, .16); g.fill(); g.fillStyle = '#ff7b2e'; disc(g, 0, 0, .09); g.fill(); }
    else if (o.t === 'lamp') { g.fillStyle = '#2b3350'; disc(g, 0, 0, .28); g.fill(); g.fillStyle = L.dark ? '#ffe9a8' : '#d9dfea'; disc(g, 0, 0, .16); g.fill(); }
    else if (o.t === 'house') { // 两面坡的屋顶，屋脊沿着长边
      const p = o.l / 2, q = o.w / 2, wide = o.l >= o.w; g.fillStyle = o.tint; g.fillRect(-p, -q, o.l, o.w); g.fillStyle = 'rgba(0,0,0,.2)'; wide ? g.fillRect(-p, 0, o.l, q) : g.fillRect(0, -q, p, o.w);
      g.strokeStyle = 'rgba(0,0,0,.13)'; g.lineWidth = .07; g.beginPath(); const n = wide ? q : p; for (let k = .55; k < n; k += .55) for (const s of [-1, 1]) wide ? (g.moveTo(-p, s * k), g.lineTo(p, s * k)) : (g.moveTo(s * k, -q), g.lineTo(s * k, q)); g.stroke();
      g.fillStyle = L.snow[0]; const e = .5, m = wide ? o.l : o.w, half = wide ? q : p, U = (u, v) => wide ? [u, v] : [v, u]; // 屋顶上化了一半的雪
      g.beginPath(); g.moveTo(...U(-m / 2, -half)); flow(g, Array.from({ length: 15 }, (_, i) => U(-m / 2 + m * i / 14, -half * (.45 + .1 * Math.sin(i * 1.3 + o.x) + .07 * Math.sin(i * 2.9))))); g.lineTo(...U(m / 2, -half)); g.fill();
      g.fillStyle = L.snow[1]; g.beginPath(); g.moveTo(...U(-m / 2, half)); flow(g, Array.from({ length: 15 }, (_, i) => U(-m / 2 + m * i / 14, half * (.68 + .08 * Math.sin(i * 1.2 + o.y) + .06 * Math.sin(i * 2.7))))); g.lineTo(...U(m / 2, half)); g.fill();
      g.fillStyle = '#8b4a3c'; g.fillRect(p * .45, -q * .3, .95, .95); g.fillStyle = '#3a2028'; g.fillRect(p * .45 + .2, -q * .3 + .2, .55, .55);
      g.strokeStyle = L.snow[1]; g.lineWidth = .12; g.strokeRect(-p + e * .1, -q + e * .1, o.l - e * .2, o.w - e * .2);
    } else if (o.t === 'stall') { // 集市摊位的条纹棚子
      const p = o.l / 2, q = o.w / 2, n = Math.round(o.l / .6), s = o.l / n; for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? '#fff4e4' : o.tint; g.fillRect(-p + i * s, -q, s + .01, o.w); disc(g, -p + (i + .5) * s, q, s / 2); g.fill(); }
      g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(-p, 0, o.l, q); g.fillStyle = L.snow[0]; g.beginPath(); g.moveTo(-p, -q); flow(g, Array.from({ length: 11 }, (_, i) => [-p + o.l * i / 10, -q + .5 + .14 * Math.sin(i * 1.4 + o.x)])); g.lineTo(p, -q); g.fill();
      ['#ffd24a', '#ff6b5e', '#7be0a0', '#6cc6ff'].forEach((c, i, a) => { g.fillStyle = c; disc(g, -p + o.l * (i + .5) / a.length, q + .2, .13); g.fill(); });
    }
    g.restore();
  }
  function ice(g, e) {
    const s = g.createLinearGradient(e.x - e.rx, e.y - e.ry, e.x + e.rx, e.y + e.ry); s.addColorStop(0, '#dff6ff'); s.addColorStop(.5, '#a9dcf0'); s.addColorStop(1, '#cdeefb');
    g.save(); g.globalAlpha = .88; g.fillStyle = s; g.beginPath(); g.ellipse(e.x, e.y, e.rx, e.ry, 0, 0, TAU); g.fill(); g.globalAlpha = 1; g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = .12; g.stroke(); g.clip();
    g.lineWidth = .3; g.strokeStyle = 'rgba(255,255,255,.6)'; for (const k of [-.55, -.35, .3]) { g.beginPath(); g.moveTo(e.x + e.rx * k - 1, e.y + e.ry); g.lineTo(e.x + e.rx * k + 1.2, e.y - e.ry); g.stroke(); }
    g.lineWidth = .05; g.strokeStyle = 'rgba(70,130,160,.5)'; g.beginPath(); g.moveTo(e.x - e.rx * .3, e.y + e.ry * .2); g.lineTo(e.x, e.y + e.ry * .35); g.lineTo(e.x + e.rx * .25, e.y + e.ry * .1); g.moveTo(e.x, e.y + e.ry * .35); g.lineTo(e.x + e.rx * .1, e.y + e.ry * .7); g.stroke(); g.restore();
  }
  function peng(g, o, t) { // 正上方看的企鹅，走起来左右摇
    g.save(); g.translate(o.x, o.y); g.scale(1.15, 1.15); g.rotate(Math.atan2(o.y2 - o.y1, o.x2 - o.x1) + (o.dir < 0 ? Math.PI : 0) + (o.go ? Math.sin(t * 11) * .22 : 0));
    g.fillStyle = '#ff9a2e'; const s = o.go ? Math.sin(t * 11) * .14 : 0; for (const k of [-1, 1]) { g.beginPath(); g.ellipse(.22 + s * k, k * .17, .17, .1, 0, 0, TAU); g.fill(); }
    g.fillStyle = '#20283d'; g.beginPath(); g.ellipse(-.02, 0, .36, .4, 0, 0, TAU); g.fill(); for (const k of [-1, 1]) { g.beginPath(); g.ellipse(-.06, k * .4, .22, .08, k * .35, 0, TAU); g.fill(); }
    g.fillStyle = '#e0353f'; g.beginPath(); g.ellipse(.06, 0, .27, .3, 0, 0, TAU); g.fill(); g.fillStyle = '#2b3550'; disc(g, .1, 0, .23); g.fill(); // 红围巾和脑袋
    g.fillStyle = '#ffb02e'; g.beginPath(); g.moveTo(.3, -.08); g.lineTo(.48, 0); g.lineTo(.3, .08); g.fill(); g.fillStyle = '#fff'; for (const k of [-1, 1]) { disc(g, .2, k * .12, .05); g.fill(); } g.restore();
  }
  function plow(g, o, t) { // 铲雪车：前面一块大铲子，顶上黄灯闪
    g.save(); g.translate(o.x, o.y); g.rotate(o.a); g.fillStyle = '#1b2030'; for (const x of [-1.5, .9]) for (const s of [-1, 1]) { rr(g, x - .45, s * .95 - .2, .9, .4, .1); g.fill(); }
    g.fillStyle = '#f2a51e'; rr(g, -2.4, -.92, 4, 1.84, .25); g.fill(); g.strokeStyle = '#9a6106'; g.lineWidth = .06; g.stroke(); g.fillStyle = '#7f8798'; rr(g, -2.25, -.78, 2, 1.56, .15); g.fill(); g.fillStyle = '#f6f9ff'; g.beginPath(); g.ellipse(-1.25, 0, .85, .62, 0, 0, TAU); g.fill();
    g.fillStyle = '#26344e'; rr(g, .5, -.72, .55, 1.44, .12); g.fill(); g.fillStyle = '#c8d2e2'; g.beginPath(); g.moveTo(1.75, -1.1); g.quadraticCurveTo(2.1, 0, 1.75, 1.1); g.lineTo(2.2, 1.1); g.quadraticCurveTo(2.62, 0, 2.2, -1.1); g.fill(); g.stroke();
    g.fillStyle = Math.sin(t * 9) > 0 ? '#fff3b0' : '#ff8c1a'; disc(g, .1, 0, .2); g.fill(); g.restore();
  }

  // ---------- 看车的雪人（菜单和结算面板里用的 svg） ----------
  // mood：happy 高兴，ok 一般，no 摇头
  const keeper = (mood = 'ok') => `<svg class="keeper" viewBox="0 0 120 120" aria-hidden="true"><ellipse cx="60" cy="112" rx="40" ry="6" fill="#0a1024" opacity=".3"/><circle cx="60" cy="86" r="28" fill="#eef4fd"/><path d="M36 100a28 28 0 0 0 48 0 34 34 0 0 1-48 0z" fill="#c5d5ea"/><circle cx="60" cy="46" r="23" fill="#fff"/><path d="M40 57a23 23 0 0 0 40 0 28 28 0 0 1-40 0z" fill="#d3e0f1"/>
    <path d="M36 34q24-10 48 0l-3-15q-21-9-42 0z" fill="#2c4a86"/><path d="M33 35q27-11 54 0 2 5-3 5-24-9-48 0-5 0-3-5z" fill="#1c3162"/><circle cx="60" cy="24" r="4.500" fill="#ffd24a"/>
    ${mood === 'happy' ? '<path d="M46 46q4-5 8 0M66 46q4-5 8 0" fill="none" stroke="#26304a" stroke-width="3" stroke-linecap="round"/>' : `<circle cx="50" cy="46" r="3" fill="#26304a"/><circle cx="70" cy="46" r="3" fill="#26304a"/>${mood === 'no' ? '<path d="M44 38l9 3M76 38l-9 3" stroke="#26304a" stroke-width="2.500" stroke-linecap="round"/>' : ''}`}
    <path d="M59 49l18 5-18 3z" fill="#ff8c2e"/><path d="${mood === 'happy' ? 'M50 58q9 8 18 0' : mood === 'no' ? 'M52 63q8-6 15 0' : 'M52 61h14'}" fill="none" stroke="#26304a" stroke-width="2.600" stroke-linecap="round"/>
    <path d="M40 66q20 9 40 0l1 7q-21 9-42 0z" fill="#d8323c"/><path d="M72 71l5 17 8-3-6-16z" fill="#b3232d"/><circle cx="60" cy="86" r="2.500" fill="#26304a"/><circle cx="60" cy="97" r="2.500" fill="#26304a"/>
    <path d="M87 84${mood === 'no' ? 'q14 4 18-8' : 'q15-8 18-24'}" fill="none" stroke="#7a4b2a" stroke-width="4" stroke-linecap="round"/><path d="M33 84q-12 4-15 14" fill="none" stroke="#7a4b2a" stroke-width="4" stroke-linecap="round"/><path d="M84 76l12 0 1 10-11 2z" fill="#d8323c"/>
    <g transform="translate(105 ${mood === 'no' ? 70 : 46}) rotate(12)"><circle r="12" fill="#2f6df0" stroke="#fff" stroke-width="2"/><path d="M-3.500 6.500v-13h5a4 4 0 0 1 0 8h-5" fill="none" stroke="#fff" stroke-width="3"/></g></svg>`;

  window.ParkArt = { LOOK, shade, rr, disc, car, shadow, thing, fir, ice, peng, plow, keeper };
})();
