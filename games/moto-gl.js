// 暴力摩托的 3D 底子：矩阵、搭模型的小工具、着色器和画面。不依赖任何外部库，要求浏览器支持 WebGL2。
// 坐标：x 向右，y 向上，z 向前，单位是米。
window.MotoGL = (() => {
  'use strict';

  // ---------- 矩阵（按列存的 4×4） ----------
  const mul = (a, b, o = new Float32Array(16)) => {
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  };
  const mat = (x, y, z, p) => new Float32Array([x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, p[0], p[1], p[2], 1]);
  const move = (x, y, z, s = 1, sy = s, sz = s) => new Float32Array([s, 0, 0, 0, 0, sy, 0, 0, 0, 0, sz, 0, x, y, z, 1]);
  const rotX = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0, 0, 0, 0, 1]); }; // 正数：车头抬起
  const rotY = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); }; // 正数：朝右转
  const rotZ = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }; // 正数：往右倒
  const at = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
  const dir = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const rgb = h => typeof h === 'string' ? [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) : h;
  const shade = (h, k) => rgb(h).map(v => Math.max(0, Math.min(255, v * k)));

  // ---------- 搭模型：往里加盒子、圆柱、球和放样体，最后变成一份顶点数据 ----------
  // 颜色的第四位说明材质：0 哑光，CLOTH 会换色的布料和皮肤，PAINT 会换色的车漆，SHINE 有反光（玻璃、金属），GLOW 自己发光
  const CLOTH = 64, PAINT = 128, SHINE = 178, GLOW = 255;
  class Build {
    constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.m = null; }
    vert(q, n, col, al, u, v) {
      if (this.m) { q = at(this.m, q[0], q[1], q[2]); n = norm(dir(this.m, n[0], n[1], n[2])); }
      this.p.push(q[0], q[1], q[2]); this.n.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); this.c.push(Math.min(255, col[0]), Math.min(255, col[1]), Math.min(255, col[2]), al); this.u.push(u, v);
    }
    // ref 是物体里面的一点，用来判断哪面朝外；ns 是三个顶点各自的法线（圆滑的表面才需要）
    tri(a, b, c, col, al = 0, ref, uv, ns) {
      let n = norm(cross(sub(b, a), sub(c, a)));
      if (ref && dot(n, sub(a, ref)) < 0) { [b, c] = [c, b]; n = n.map(v => -v); if (uv) uv = [uv[0], uv[2], uv[1]]; if (ns) ns = [ns[0], ns[2], ns[1]]; }
      [a, b, c].forEach((q, i) => this.vert(q, ns ? ns[i] : n, col, al, uv ? uv[i][0] : -1, uv ? uv[i][1] : 0));
    }
    quad(a, b, c, d, col, al = 0, ref, uv, ns) {
      col = rgb(col);
      this.tri(a, b, c, col, al, ref, uv && [uv[0], uv[1], uv[2]], ns && [ns[0], ns[1], ns[2]]); this.tri(a, c, d, col, al, ref, uv && [uv[0], uv[2], uv[3]], ns && [ns[0], ns[2], ns[3]]);
    }
    // 盒子：y 是底面高度；tx、tz 是顶面相对底面的比例，可以做成梯形；sz 是顶面往前挪多少；win 有值时四面开窗（每格多大）
    box(x, y, z, w, h, d, col, al = 0, { tx = 1, tz = 1, sz = 0, win = 0, seed = 0, bottom = true } = {}) {
      const W = w / 2, D = d / 2, f = (sx, sy, s) => [x + sx * W * (sy ? tx : 1), y + sy * h, z + s * D * (sy ? tz : 1) + (sy ? sz : 0)], r = [x, y + h / 2, z + (sz / 2)];
      const wall = (a, b, len) => { const nu = Math.max(1, Math.round(len / (win || 1))), nv = Math.max(1, Math.round(h / (win || 1))), s = 1 + seed * 40; this.quad([...f(a[0], 0, a[1])], f(b[0], 0, b[1]), f(b[0], 1, b[1]), f(a[0], 1, a[1]), col, al, r, win ? [[s, 0], [s + nu, 0], [s + nu, nv], [s, nv]] : null); };
      wall([-1, -1], [1, -1], w); wall([-1, 1], [1, 1], w); wall([-1, -1], [-1, 1], d); wall([1, -1], [1, 1], d);
      this.quad(f(-1, 1, -1), f(1, 1, -1), f(1, 1, 1), f(-1, 1, 1), col, al, r); if (bottom) this.quad(f(-1, 0, -1), f(1, 0, -1), f(1, 0, 1), f(-1, 0, 1), col, al, r);
    }
    // 从 a 到 b 的圆柱或圆锥，两头半径可以不一样
    cyl(a, b, r0, r1, col, al = 0, n = 8, caps = true) {
      col = rgb(col); const y = norm(sub(b, a)), t = Math.abs(y[2]) > .9 ? [1, 0, 0] : [0, 0, 1], x = norm(cross(y, t)), z = cross(x, y), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
      const ring = (c, r, k) => { const g = k / n * Math.PI * 2, u = Math.cos(g), v = Math.sin(g); return [[c[0] + (x[0] * u + z[0] * v) * r, c[1] + (x[1] * u + z[1] * v) * r, c[2] + (x[2] * u + z[2] * v) * r], norm([x[0] * u + z[0] * v, x[1] * u + z[1] * v, x[2] * u + z[2] * v])]; };
      for (let k = 0; k < n; k++) {
        const [p, n0] = ring(a, r0, k), [q, n1] = ring(a, r0, k + 1), [s] = ring(b, r1, k + 1), [w] = ring(b, r1, k), ns = [n0, n1, n1, n0];
        if (r1 > 0) this.quad(p, q, s, w, col, al, mid, null, ns); else this.tri(p, q, b, col, al, mid, null, [n0, n1, norm([n0[0] + n1[0], n0[1] + n1[1], n0[2] + n1[2]])]);
        if (caps) { if (r0 > 0) this.tri(a, p, q, col, al, mid); if (r1 > 0) this.tri(b, w, s, col, al, mid); }
      }
    }
    ball(x, y, z, rx, ry, rz, col, al = 0, nu = 8, nv = 6, v0 = 0, v1 = 1) { // v0、v1：只要从上往下的一段（半球用）
      col = rgb(col); const f = (i, j) => { const a = i / nu * Math.PI * 2, b = (v0 + (v1 - v0) * j / nv) * Math.PI, s = Math.sin(b), q = [Math.cos(a) * s, Math.cos(b), Math.sin(a) * s]; return [[x + q[0] * rx, y + q[1] * ry, z + q[2] * rz], norm([q[0] / rx, q[1] / ry, q[2] / rz])]; };
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
        const a = f(i, j), b = f(i + 1, j), c = f(i + 1, j + 1), d = f(i, j + 1), r = [x, y, z];
        if (j || v0 > 0) this.tri(a[0], b[0], c[0], col, al, r, null, [a[1], b[1], c[1]]); if (j < nv - 1 || v1 < 1) this.tri(a[0], c[0], d[0], col, al, r, null, [a[1], c[1], d[1]]);
      }
    }
    // 放样体：沿 z 方向一片一片的八边形截面连起来，做油箱、整流罩、车身都靠它。每片是 [z, 中心高, 半宽, 半高]
    loft(secs, col, al = 0, k = .62) {
      const o = secs.map(([z, y, w, h]) => [[w, h * k], [w * k, h], [-w * k, h], [-w, h * k], [-w, -h * k], [-w * k, -h], [w * k, -h], [w, -h * k]].map(([a, b]) => [a, y + b, z])), c = secs.map(s => [0, s[1], s[0]]);
      for (let i = 0; i < secs.length - 1; i++) { const r = [0, (c[i][1] + c[i + 1][1]) / 2, (c[i][2] + c[i + 1][2]) / 2]; for (let j = 0; j < 8; j++) { const e = (j + 1) % 8; this.quad(o[i][j], o[i][e], o[i + 1][e], o[i + 1][j], col, al, r); } }
      const cc = rgb(col), inn = [0, c[1][1], c[1][2]], inn2 = [0, c[c.length - 2][1], c[c.length - 2][2]], L = secs.length - 1;
      for (let j = 0; j < 8; j++) { const e = (j + 1) % 8; this.tri(c[0], o[0][j], o[0][e], cc, al, inn); this.tri(c[L], o[L][j], o[L][e], cc, al, inn2); }
    }
    get n3() { return this.p.length / 3; }
  }

  // ---------- 着色器 ----------
  const COMMON = `#version 300 es
  precision highp float; precision highp int;
  uniform vec3 uEye, uSun, uSunC, uSkyT, uSkyH, uFogS, uAmbS, uAmbG, uRoadC; uniform float uFog, uTime, uWet, uNight, uCloud;
  float hash(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  vec3 horizon(vec3 d) { float s = max(dot(normalize(vec3(d.x, d.y * .4, d.z)), uSun), 0.); return mix(uSkyH, uFogS, .85 * pow(s, 5.)); }
  vec3 skyCol(vec3 d) { return mix(horizon(d), uSkyT, smoothstep(-.02, .55, d.y)); }`;
  const VS = `#version 300 es
  layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in vec2 aU;
  uniform mat4 uVP, uM; out vec3 vW, vN; out vec4 vC; out vec2 vU;
  void main() { vec4 w = uM * vec4(aP, 1.); vW = w.xyz; vN = mat3(uM) * aN; vC = aC; vU = aU; gl_Position = uVP * w; }`;
  const FS = COMMON + `
  in vec3 vW, vN; in vec4 vC; in vec2 vU; out vec4 o;
  uniform int uMode; uniform sampler2D uTex; uniform vec3 uTint, uHeadP, uHeadD; uniform float uGlow, uLamp; uniform vec2 uAlong;
  float ln(float d, float w, float aw) { return clamp((w - abs(d)) / aw + .5, 0., 1.) * min(1., w * 2. / aw); }
  vec3 road(vec2 u) { // u.x 离路中间多少米，u.y 沿路多少米
    float aw = max(fwidth(u.x), .001), al = max(fwidth(u.y), .001), far = clamp(1. - al * .6, 0., 1.);
    float n = mix(.5, noise(u * vec2(2.2, .9)) * .55 + noise(u * 9.) * .45, far);
    vec3 c = uRoadC * (.8 + .4 * n);
    float lane = abs(abs(mod(u.x, 3.5) - 1.75) - .78); c *= 1. - .16 * smoothstep(.5, 0., lane); // 轮胎磨出来的两道印子
    vec2 pc = floor(u / vec2(3.5, 11.)); c *= 1. - .16 * step(.9, hash(pc + 7.)); // 补过的路面
    float dash = clamp((3. - abs(mod(u.y, 15.) - 7.5)) / al + .5, 0., 1.); dash = mix(dash, .4, smoothstep(2., 9., al));
    float wear = .72 + .28 * n;
    c = mix(c, vec3(.93, .93, .9), wear * max(ln(abs(u.x) - 6.72, .09, aw), ln(abs(u.x) - 3.5, .07, aw) * dash));
    c = mix(c, vec3(1., .76, .16), wear * ln(abs(u.x) - .19, .075, aw));
    return c;
  }
  vec3 wetLights(vec2 u, vec3 r) { // 湿路面上的倒影：顺着反射方向找到路灯和两边的店面
    vec2 q = vec2(r.x * uAlong.y - r.z * uAlong.x, r.x * uAlong.x + r.z * uAlong.y); float up = max(r.y, .02);
    vec2 a = u + q * 7.6 / up, e = vec2(abs(a.x) - 7., mod(a.y, 40.) - 20.); vec3 c = vec3(1., .74, .42) * 1.5 * exp(-e.x * e.x * .5 - e.y * e.y * .035);
    float sd = q.x < 0. ? -1. : 1., t = min(400., (15. - u.x * sd) / max(abs(q.x), .02)), y = up * t, s = u.y + q.y * t, h = hash(vec2(floor(s / 13.), sd));
    vec3 k = h < .3 ? vec3(1., .5, .28) : h < .5 ? vec3(.2, .8, 1.) : h < .7 ? vec3(1., .3, .6) : vec3(1., .8, .5);
    return c + k * .8 * smoothstep(9., 2., y) * smoothstep(.5, .3, abs(fract(s / 13.) - .5)) * exp(-t * .012);
  }
  void main() {
    vec3 v = vW - uEye; float dist = length(v); v /= dist; vec3 n = normalize(vN), c = vC.rgb; float a = vC.a, gloss = 0., glow = 0.;
    if (uMode == 3) { vec4 t = texture(uTex, vU); if (t.a < .5) discard; c = t.rgb; glow = uNight * .9 * step(.3, vC.a); }
    if (uMode == 1) { c = road(vU); gloss = uWet * .8; if (uWet > 0.) { float p = smoothstep(.45, .75, noise(vU * vec2(.5, .16))); gloss *= .45 + .9 * p; c *= .62; n = normalize(n + vec3(noise(vW.xz * 3. + uTime * 2.) - .5, 0., noise(vW.zx * 3. - uTime * 2.) - .5) * .05); } }
    if (uMode == 5) { float k = clamp(1.3 - dist * .006, 0., 1.); c *= .86 + .28 * mix(.5, noise(vW.xz * .55) * .6 + noise(vW.xz * 2.7) * .4, k); }
    if (uMode == 2) { // 海面
      vec2 p = vW.xz; float t = uTime; vec3 w = vec3(noise(p * .22 + t * .5) + noise(p * .9 - t * .9) * .6 - .8, 0., noise(p.yx * .25 - t * .4) + noise(p.yx * 1.1 + t) * .6 - .8);
      n = normalize(vec3(0, 1, 0) + w * .22 * clamp(1.2 - dist * .0012, .25, 1.)); float f = .04 + .96 * pow(1. - max(dot(-v, n), 0.), 4.); vec3 r = reflect(v, n); r.y = abs(r.y);
      c = mix(vC.rgb, skyCol(r), f * .85) + uSunC * pow(max(dot(r, uSun), 0.), 90.) * 1.6; c = mix(c, vec3(1), .5 * smoothstep(.82, .95, noise(p * .16 + t * .25) * noise(p * .05) * 1.9));
      o = vec4(mix(c, horizon(v), 1. - exp(-pow(dist * uFog, 1.6))), 1); return;
    }
    if (a > .45 && a < .55) { c *= uTint; gloss = .55; } else if (a > .2 && a < .3) c *= uTint; else if (a > .65 && a < .75) gloss = .9; else if (a > .9 && uMode != 3) glow = 1.;
    if (uMode == 0 && vU.x > 0.) { // 楼上的窗户，夜里随机亮着
      vec2 g = fract(vU), id = floor(vU); float fw = max(fwidth(vU.x), fwidth(vU.y)), inn = step(.2, g.x) * step(g.x, .8) * step(.25, g.y) * step(g.y, .78);
      inn = mix(inn, .32, smoothstep(.25, .8, fw)); float h = hash(id + 3.), lit = step(.56, h) * uNight;
      vec3 wc = h > .9 ? vec3(.62, .86, 1.) : h > .72 ? vec3(1., .8, .5) : vec3(1., .66, .34); c = mix(c, mix(c * .45, wc, lit * (.55 + .45 * hash(id + 9.))), inn); glow = max(glow, inn * lit * .9);
    }
    float dl = max(dot(n, uSun), 0.); vec3 L = mix(uAmbG, uAmbS, n.y * .5 + .5) + uSunC * dl;
    if (uNight > 0.) { // 大灯和路灯
      vec3 q = vW - uHeadP; float d = length(q); L += vec3(1., .93, .78) * uNight * smoothstep(.86, .985, dot(q / d, uHeadD)) * 2.2 / (1. + d * d * .0016) * step(.5, d);
      if (uMode == 1) { float z = mod(vU.y, 40.) - 20.; vec2 e = vec2(abs(vU.x) - 6., z); L += vec3(1., .74, .42) * 2.6 * uNight * exp(-dot(e, e) * .014); }
      L += vec3(1., .74, .42) * uLamp;
    }
    if (uMode == 3) L = max(L, vec3(.92)); // 牌子背着光也要看得清字
    vec3 col = c * L;
    if (gloss > 0.) { vec3 r = reflect(v, n); float f = pow(1. - max(dot(-v, n), 0.), 3.); col = mix(col, skyCol(vec3(r.x, abs(r.y), r.z)) + uNight * .16, (.05 + .5 * f) * gloss); col += uSunC * pow(max(dot(r, uSun), 0.), 50.) * gloss * .8; }
    if (uMode == 1 && uWet * uNight > 0.) { vec3 r = reflect(v, n); r.y = abs(r.y); float f = pow(1. - max(dot(-v, n), 0.), 2.); col += wetLights(vU, r) * f * gloss * .75; }
    col = mix(col, c * 1.12, glow) + c * uGlow;
    col = mix(col, horizon(v), (1. - exp(-pow(dist * uFog, 1.6))) * (1. - glow * .45));
    o = vec4(col, 1);
  }`;
  const SHADOW_FS = `#version 300 es
  precision mediump float; uniform float uA; out vec4 o; void main() { o = vec4(.02, .02, .06, uA); }`;
  const SKY_VS = `#version 300 es
  uniform vec3 uR, uU, uF; out vec3 vD; void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1.; vD = uF + uR * p.x + uU * p.y; gl_Position = vec4(p, 0, 1); }`;
  const SKY_FS = COMMON + `
  in vec3 vD; out vec4 o; uniform vec3 uCloudC; uniform float uStar;
  void main() {
    vec3 d = normalize(vD), c = skyCol(d); float s = max(dot(d, uSun), 0.);
    c += uSunC * (pow(s, 24.) * .16 + smoothstep(.9988, .9994, s) * 1.2) * (1. - uNight);
    if (uStar > 0. && d.y > 0.) { vec2 p = d.xz / (d.y + .3) * 60.; float h = hash(floor(p)); c += uStar * step(.985, h) * smoothstep(.3, .0, length(fract(p) - .5)) * smoothstep(.05, .4, d.y); }
    if (uCloud > 0. && d.y > .01) { vec2 p = d.xz / (d.y + .16) * 1.5 + uTime * .006; float f = noise(p) * .5 + noise(p * 2.1 + 3.) * .27 + noise(p * 4.3 + 7.) * .15 + noise(p * 8.7) * .08;
      float k = smoothstep(1. - uCloud, 1.25 - uCloud, f) * smoothstep(.01, .16, d.y); c = mix(c, uCloudC + uFogS * .25 * pow(s, 4.), k * .85); }
    o = vec4(c, 1);
  }`;
  const BACK_FS = COMMON + `
  in vec3 vW, vN; in vec4 vC; in vec2 vU; out vec4 o;
  void main() { vec3 v = normalize(vW - uEye); float dl = max(dot(normalize(vN), uSun), 0.); vec3 c = vC.rgb * (mix(uAmbG, uAmbS, .6) + uSunC * dl); o = vec4(mix(c, horizon(v), clamp(vC.a + vU.y * .6, 0., 1.)), 1); }`;
  const DOT_VS = `#version 300 es
  layout(location=0) in vec4 aP; layout(location=1) in vec4 aC; uniform mat4 uVP; uniform float uPx; out vec4 vC;
  void main() { gl_Position = uVP * vec4(aP.xyz, 1); gl_PointSize = clamp(aP.w * uPx / max(gl_Position.w, .1), 1., uPx * .055); vC = aC; }`;
  const DOT_FS = `#version 300 es
  precision mediump float; in vec4 vC; out vec4 o; void main() { float d = length(gl_PointCoord - .5) * 2.; o = vec4(vC.rgb, vC.a * smoothstep(1., .35, d)); }`;

  // ---------- 画面 ----------
  function create(cv) {
    const gl = cv.getContext('webgl2', { antialias: true, stencil: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) return null;
    const prog = (v, f) => {
      const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
      const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const k = gl.getActiveUniform(p, i).name; u[k] = gl.getUniformLocation(p, k); } return { p, u };
    };
    const main = prog(VS, FS), dark = prog(VS, SHADOW_FS), sky = prog(SKY_VS, SKY_FS), back = prog(VS, BACK_FS), dots = prog(DOT_VS, DOT_FS), empty = gl.createVertexArray();
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.frontFace(gl.CW); gl.depthFunc(gl.LEQUAL); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    function mesh(b) { // Build → 显卡里的模型
      const n = b.n3, buf = new ArrayBuffer(n * 28), f = new Float32Array(buf), i8 = new Int8Array(buf), u8 = new Uint8Array(buf);
      for (let i = 0; i < n; i++) { const w = i * 7, y = i * 28; for (let k = 0; k < 3; k++) { f[w + k] = b.p[i * 3 + k]; i8[y + 12 + k] = b.n[i * 4 + k]; } for (let k = 0; k < 4; k++) u8[y + 16 + k] = b.c[i * 4 + k]; f[w + 5] = b.u[i * 2]; f[w + 6] = b.u[i * 2 + 1]; }
      const vao = gl.createVertexArray(), vbo = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
      for (const [i, s, t, nm, off] of [[0, 3, gl.FLOAT, false, 0], [1, 3, gl.BYTE, true, 12], [2, 4, gl.UNSIGNED_BYTE, true, 16], [3, 2, gl.FLOAT, false, 20]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, t, nm, 28, off); }
      gl.bindVertexArray(null); return { vao, vbo, n };
    }
    const free = m => { if (m) { gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.vbo); } };
    const tex = gl.createTexture();
    function texture(canvas) { gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); }

    const MAXD = 900, dotBuf = new ArrayBuffer(MAXD * 20), dotF = new Float32Array(dotBuf), dotU = new Uint8Array(dotBuf), dotVao = gl.createVertexArray(), dotVbo = gl.createBuffer();
    gl.bindVertexArray(dotVao); gl.bindBuffer(gl.ARRAY_BUFFER, dotVbo); gl.bufferData(gl.ARRAY_BUFFER, dotBuf, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 20, 16); gl.bindVertexArray(null);

    const ID = move(0, 0, 0), WHITE = [1, 1, 1]; let vp = ID, W = 1, H = 1, list = [];
    const env = (p, E, cam, t) => { // 天光、雾这些每个着色器都要的数
      const u = p.u, v3 = (k, v) => u[k] && gl.uniform3f(u[k], v[0], v[1], v[2]), v1 = (k, v) => u[k] && gl.uniform1f(u[k], v);
      v3('uEye', cam.eye); v3('uSun', E.sun); v3('uSunC', E.sunC); v3('uSkyT', E.skyT); v3('uSkyH', E.skyH); v3('uFogS', E.fogS); v3('uAmbS', E.ambS); v3('uAmbG', E.ambG); v3('uRoadC', E.roadC); v3('uCloudC', E.cloudC);
      v1('uFog', E.fog); v1('uTime', t); v1('uWet', E.wet || 0); v1('uNight', E.night || 0); v1('uCloud', E.cloud || 0); v1('uStar', E.star || 0);
    };
    return {
      gl, mesh, free, texture,
      size(w, h) { if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } W = w; H = h; },
      // 这一帧要画的会动的东西先记下来，影子和本体各画一遍。plane：影子落在哪个平面 {n, d}，不要影子就不给
      add(m, mtx, tint = WHITE, plane = null, mode = 0, glow = 0, lamp = 0) { list.push({ m, mtx, tint, plane, mode, glow, lamp }); },
      // 世界里的一点在屏幕上哪里（0 到 1），在身后返回 null
      project(p) { const w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15]; if (w < .2) return null; return [(vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12]) / w * .5 + .5, .5 - (vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13]) / w * .5, w]; },
      frame({ cam, E, t, chunks, backdrop, water, head, dotsList }) {
        const { eye, r, u, f, fov } = cam, asp = W / H, ty = Math.tan(fov / 2), tx = ty * asp, near = .25, far = 2600;
        const view = new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, eye), -dot(u, eye), dot(f, eye), 1]);
        vp = mul(new Float32Array([1 / tx, 0, 0, 0, 0, 1 / ty, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]), view);
        gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
        // 天空、远山：不占深度，后面的东西都盖在它们上面
        gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
        gl.useProgram(sky.p); env(sky, E, cam, t); gl.uniform3f(sky.u.uR, r[0] * tx, r[1] * tx, r[2] * tx); gl.uniform3f(sky.u.uU, u[0] * ty, u[1] * ty, u[2] * ty); gl.uniform3f(sky.u.uF, f[0], f[1], f[2]); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (backdrop) { gl.useProgram(back.p); env(back, E, cam, t); gl.uniformMatrix4fv(back.u.uVP, false, vp); gl.uniformMatrix4fv(back.u.uM, false, move(eye[0], eye[1] * .75, eye[2])); gl.bindVertexArray(backdrop.vao); gl.drawArrays(gl.TRIANGLES, 0, backdrop.n); }
        gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
        // 路、地面和路边的东西
        const U = main.u; gl.useProgram(main.p); env(main, E, cam, t); gl.uniformMatrix4fv(U.uVP, false, vp); gl.uniform3fv(U.uHeadP, head.p); gl.uniform3fv(U.uHeadD, head.d); gl.uniform2f(U.uAlong, head.a[0], head.a[1]); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(U.uTex, 0);
        const draw = (m, mtx, mode, tint = WHITE, glow = 0, lamp = 0) => { gl.uniform1i(U.uMode, mode); gl.uniformMatrix4fv(U.uM, false, mtx); gl.uniform3f(U.uTint, tint[0], tint[1], tint[2]); gl.uniform1f(U.uGlow, glow); gl.uniform1f(U.uLamp, lamp); gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.n); };
        for (const c of chunks) { if (c.solid.n) draw(c.solid, ID, 0); draw(c.road, ID, 1); draw(c.ground, ID, 5); if (c.sign.n) draw(c.sign, ID, 3); }
        if (water) draw(water.m, move(eye[0], water.y, eye[2]), 2);
        // 影子：把模型压扁到地面上，用模板缓冲保证叠在一起也不会更黑
        gl.useProgram(dark.p); gl.uniformMatrix4fv(dark.u.uVP, false, vp); gl.uniform1f(dark.u.uA, E.night ? .4 : .42); gl.enable(gl.BLEND); gl.depthMask(false); gl.disable(gl.CULL_FACE); gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
        const l = E.night ? [0, 1, 0] : norm([E.sun[0], Math.max(E.sun[1], .62), E.sun[2]]);
        for (const { m, mtx, plane } of list) { if (!plane) continue; const { n, d } = plane, k = 1 / dot(n, l), S = new Float32Array(16); for (let c = 0; c < 3; c++) for (let q = 0; q < 3; q++) S[c * 4 + q] = (c === q ? 1 : 0) - l[q] * n[c] * k; for (let q = 0; q < 3; q++) S[12 + q] = l[q] * d * k; S[15] = 1; gl.uniformMatrix4fv(dark.u.uM, false, mul(S, mtx)); gl.bindVertexArray(m.vao); gl.drawArrays(gl.TRIANGLES, 0, m.n); }
        gl.disable(gl.STENCIL_TEST); gl.enable(gl.CULL_FACE); gl.depthMask(true); gl.disable(gl.BLEND);
        // 车和人
        gl.useProgram(main.p); for (const { m, mtx, tint, mode, glow, lamp } of list) draw(m, mtx, mode, tint, glow, lamp); list = [];
        // 灰尘、火星和烟
        const n = Math.min(MAXD, dotsList.length); if (n) {
          for (let i = 0; i < n; i++) { const q = dotsList[i], o = i * 5; dotF[o] = q.p[0]; dotF[o + 1] = q.p[1]; dotF[o + 2] = q.p[2]; dotF[o + 3] = q.r; dotU[i * 20 + 16] = q.c[0]; dotU[i * 20 + 17] = q.c[1]; dotU[i * 20 + 18] = q.c[2]; dotU[i * 20 + 19] = q.a * 255; }
          gl.useProgram(dots.p); gl.uniformMatrix4fv(dots.u.uVP, false, vp); gl.uniform1f(dots.u.uPx, H / ty); gl.enable(gl.BLEND); gl.depthMask(false); gl.bindVertexArray(dotVao); gl.bindBuffer(gl.ARRAY_BUFFER, dotVbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, dotF, 0, n * 5); gl.drawArrays(gl.POINTS, 0, n); gl.depthMask(true); gl.disable(gl.BLEND);
        }
        gl.bindVertexArray(null);
      },
    };
  }
  return { mul, mat, move, rotX, rotY, rotZ, at, dir, cross, sub, dot, norm, rgb, shade, Build, CLOTH, PAINT, SHINE, GLOW, create };
})();
