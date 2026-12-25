{
'use strict';
const { $, store } = Kit;
const TAU = Math.PI * 2, rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, smooth = t => (t = clamp(t), t * t * (3 - 2 * t));
const gauss = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) / 1.2;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = Math.min(screen.width, screen.height) < 500 || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent); // 手机、安卓平板和车机：粒子少一些
const DENS = small ? .5 : 1;

// ---------- 颜色 ----------
const hex = h => [0, 2, 4].map(i => Math.pow(parseInt(h.substr(i, 2), 16) / 255, 2.2));
const PAL = {
  pine:   { n: '松绿', body: ['1f6a42', '2f8a50', '174a30'], frost: 'c4e2cc', orn: ['d0222c', 'eab044', 'f6f0e2', 'a8182a', 'dc8a34'], ring: 'ffcb6e', star: 'ffe0a0', glow: '3a2408' },
  gold:   { n: '暖金', body: ['8a6526', 'b88a3a', '5c3f16'], frost: 'ffe6ae', orn: ['e9b44c', 'fff1cf', 'b5632a', 'd9822b', 'f7d488'], ring: 'ffc058', star: 'ffe9b0', glow: '40240a' },
  ice:    { n: '冰夜', body: ['1c4f9c', '2b6fc4', '16356f'], frost: '9fd2ff', orn: ['7a35d6', '1f8fd0', 'eef4ff', 'c23bb8', '4a54e0'], ring: '7fcfff', star: 'eef6ff', glow: '0b2450' },
  aurora: { n: '极光', body: ['0f6f6a', '1a9a80', '0e4560'], frost: 'a8ffe0', orn: ['35e0a0', '2aa7d8', '8f6bff', 'e8fff6', '18c2b8'], ring: '6dffc0', star: 'e0fff2', glow: '053a38' },
  candy:  { n: '糖果', body: ['e88fb4', 'f5b3cc', 'b85f8c'], frost: 'ffffff', orn: ['ff6f9f', '8fe3d6', 'ffe28a', 'ffffff', 'c79bff'], ring: 'ffc2de', star: 'fff2c2', glow: '40182e' },
  rose:   { n: '玫粉', body: ['a83a66', 'd65a88', '6d2145'], frost: 'ffd0de', orn: ['ff7aa8', 'ffd9e4', 'c2204f', 'f2b8a0', 'ffffff'], ring: 'ff9fc2', star: 'ffe6ee', glow: '3c0c24' },
  ember:  { n: '赤金', body: ['8c1f22', 'b5322c', '5a1216'], frost: 'ffc890', orn: ['ffb84a', 'e2362f', 'fff0d0', 'a81c28', 'd98a2e'], ring: 'ffae48', star: 'ffe0a0', glow: '3e0f08' },
  snow:   { n: '雪白', body: ['9db4c8', 'c5d6e4', '6f889f'], frost: 'ffffff', orn: ['ffffff', 'bcd6ee', 'd9c48a', 'a9c2d8', 'e8eef4'], ring: 'dcefff', star: 'ffffff', glow: '1c2a40' },
};
for (const k in PAL) { const p = PAL[k]; p.css = `linear-gradient(135deg,#${p.orn[0]},#${p.body[1]})`; for (const f of ['body', 'orn']) p[f] = p[f].map(hex); for (const f of ['frost', 'ring', 'star', 'glow']) p[f] = hex(p[f]); }
const BGS = {
  deep:   { n: '深空', a: '1a2c5c', b: '070c1c', c: '02040a', k: 0 },
  aurora: { n: '极光', a: '0c3a40', b: '06141f', c: '02060d', k: 1 },
  warm:   { n: '暖夜', a: '5a3316', b: '170d0b', c: '060304', k: 0 },
  snowy:  { n: '雪夜', a: '3a5a8c', b: '13233f', c: '081020', k: 2 },
  stage:  { n: '舞台', a: '4a3216', b: '0e0906', c: '030202', k: 4 },
  wine:   { n: '酒红', a: '5e1428', b: '19060e', c: '070205', k: 0 },
};
for (const k in BGS) for (const f of 'abc') BGS[k][f] = hex(BGS[k][f]);

// ---------- 矩阵 ----------
function persp(fy, asp, n, f, sx, sy) { const t = 1 / Math.tan(fy / 2); return [t / asp, 0, 0, 0, 0, t, 0, 0, -sx, -sy, (f + n) / (n - f), -1, 0, 0, 2 * f * n / (n - f), 0]; }
function mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; }
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, scl = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
function qAxis(ax, an) { const s = Math.sin(an / 2); return [ax[0] * s, ax[1] * s, ax[2] * s, Math.cos(an / 2)]; }
function qFromY(d) { const w = 1 + d[1]; if (w < 1e-4) return [1, 0, 0, 0]; const q = [d[2], 0, -d[0], w], l = Math.hypot(...q); return q.map(v => v / l); }
function qMul(a, b) { return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]; }

// ---------- WebGL ----------
const cv = $('gl'), gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
if (!gl) { $('cards').innerHTML = '<p style="grid-column:1/-1;text-align:center;font-size:17px">这个浏览器不支持 WebGL2，画不出场景。请换新版的 Chrome、Edge 或 Safari 打开。</p>'; Loading.show(); throw new Error('no webgl2'); }
let F11 = !!gl.getExtension('EXT_color_buffer_float'); // 11 位浮点：比 16 位省一半带宽，看不出差别
let HDR = !!(F11 || gl.getExtension('EXT_color_buffer_half_float')), noMS = false;
const PTMAX = (gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE) || [1, 64])[1] || 64; // 光点最大尺寸，各家显卡不一样
gl.getExtension('OES_texture_float_linear');
const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
cv.addEventListener('webglcontextlost', e => { e.preventDefault(); const go = () => { let a = []; try { a = JSON.parse(sessionStorage.getItem('xw-lost') || '[]').filter(t => Date.now() - t < 60000); a.push(Date.now()); sessionStorage.setItem('xw-lost', JSON.stringify(a)); } catch (x) {}
  if (a.length > 2) toast('手机显卡忙不过来，画面停住了。关掉几个别的应用或网页，再刷新试试', 1e9); else location.reload(); };
  if (!document.hidden) go(); else document.addEventListener('visibilitychange', function f() { if (!document.hidden) { document.removeEventListener('visibilitychange', f); go(); } }); });

const HEAD = '#version 300 es\nprecision highp float;\nprecision highp int;\n' +
  // 零向量归一化在不同显卡上结果不一样（苹果、Mali 会出 NaN），统一给个朝上的法线
  'vec3 nz(vec3 v){ float l=dot(v,v); return l>1e-12?v*inversesqrt(l):vec3(0.,1.,0.); }\n' +
  // 按位判断 NaN 和无穷大，编译器优化不掉；坏像素当黑色，免得泛光把它放大成一闪一闪的白点
  'vec3 fin(vec3 c){ uvec3 b=floatBitsToUint(c)&uvec3(0x7f800000u); return any(equal(b,uvec3(0x7f800000u)))?vec3(0.):clamp(c,0.,256.); }\n';
function prog(vs, fs) {
  const p = gl.createProgram();
  for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const o = gl.createShader(t); gl.shaderSource(o, HEAD + s); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o));
    gl.attachShader(p, o);
  }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = [gl.getUniformLocation(p, a.name), a.type]; }
  return { p, set(o) { for (const k in o) { const e = u[k]; if (!e) continue; const v = o[k];
    switch (e[1]) { case gl.FLOAT: gl.uniform1f(e[0], v); break; case gl.FLOAT_VEC2: gl.uniform2fv(e[0], v); break; case gl.FLOAT_VEC3: gl.uniform3fv(e[0], v); break; case gl.FLOAT_VEC4: gl.uniform4fv(e[0], v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(e[0], false, v); break; default: gl.uniform1i(e[0], v); } } return this; }, use(o) { gl.useProgram(p); return o ? this.set(o) : this; } };
}
const VFULL = 'out vec2 v; void main(){ v=vec2(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1.); gl_Position=vec4(v,0.,1.); }';
const NOISE = `float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*ns(p);p=p*2.03+7.1;a*=.5;}return s;}`;

// 街道：每条街都是同一段 480 米的城市（四个路口，三座城），只是起点和方向不同。路在数据里是直的，画的时候按中心线弯过去
// 弯道只在两个路口中间：路口前后 25 米内是直的，十字路口的四个方向都垂直，转弯后换一条街也能严丝合缝
const BEND = `vec2 bLD(float s){ s=mod(s,480.); int k=min(int(s/120.),3); float u=s-float(k)*120., t=clamp((u-25.)/70.,0.,1.), a=.24;
    vec4 H=vec4(0.,a,0.,-a), D=vec4(a,-a,-a,a), L0=vec4(0.,60.*a,120.*a,60.*a); float it=u>95.?u-60.:70.*t*t*t*(1.-.5*t);
    return vec2(L0[k]+H[k]*u+D[k]*it, H[k]+D[k]*t*t*(3.-2.*t)); }
  vec2 bndA(float z,float F,float sA){ vec2 a=bLD(sA), b=bLD(sA+F*z); return vec2(F*(b.x-a.x)-z*a.y, b.y-a.y); }
  vec2 bnd(float z){ return bndA(z,uF,-uScr); }`;
const BA = .24, bLD = s => { s = ((s % 480) + 480) % 480; const k = Math.min(3, Math.floor(s / 120)), u = s - k * 120, t = clamp((u - 25) / 70), H = [0, BA, 0, -BA][k], D = [BA, -BA, -BA, BA][k], it = u > 95 ? u - 60 : 70 * t * t * t * (1 - .5 * t);
  return [[0, 60, 120, 60][k] * BA + H * u + D * it, H + D * t * t * (3 - 2 * t)]; };
const bndA = (z, F, sA) => { const a = bLD(sA), b = bLD(sA + F * z); return [F * (b[0] - a[0]) - z * a[1], b[1] - a[1]]; };
const SW = s => s - Math.floor(s / 480) * 480; // 开久了数字太大，手机显卡算 sin 会走样，所以折回 0~480 再交给着色器
const VM = `layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in float part; layout(location=3) in vec3 iP; layout(location=4) in vec3 iS; layout(location=5) in vec4 iR; layout(location=6) in vec3 iC; layout(location=7) in vec3 iD; layout(location=8) in vec2 iE;
  uniform mat4 uVP; uniform float uS,uT,uScr; uniform int uM; uniform vec3 uRt,uUp,uBk; out vec3 vN,vW,vC,vD,vL,vS; out float vPart,vE;
  vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
  uniform float uBend,uF,uXm; uniform vec4 uG,uXP; uniform vec2 uXS; ${BEND}
  vec3 rY(vec3 v,float c,float s){ return vec3(v.x*c+v.z*s,v.y,-v.x*s+v.z*c); } // 和弯道同一个转法
  vec3 rG(vec3 v){ return vec3(uG.x*v.x-uG.y*v.z,v.y,uG.y*v.x+uG.x*v.z); } // 转弯时整个世界绕着自己的车转
  void main(){ float s=1.; vec3 ip=iP; if(iE.y>=0.){ s=smoothstep(0.,1.,clamp(uS*1.6-iE.y*.6,0.,1.)); ip+=normalize(vec3(iP.x,.35,iP.z)+1e-4)*(1.-s)*1.6; }
    bool st=iE.y<-1.5&&iE.y>-2.5, fx=iE.y<-2.5; // st：街边的房子树木（按街道坐标存的）；fx：自己的车，永远在画面原处
    vec3 l=p*iS*s; vS=iS; if(st){ float k=max(uS,.001); ip.y*=k; l.y*=k; } if(uM==3) l+=vec3(sin(uT*1.1+iP.x*2.+iP.y),0.,cos(uT*.9+iP.z*2.))*.018*p.y;
    vec3 w=ip+qr(iR,l); vN=uM==3?qr(iR,normalize(vec3(p.x*2.4,.5,p.z*2.4))):qr(iR,n/(max(abs(iS),vec3(1e-4))*sign(iS+1e-9)));
    if(uBend>.5&&!fx){ vec3 o=w-ip; float F=uF, sA=-uScr;
      if(st){ if(uXm>.5){ F=uXS.y; sA=uXS.x; } float dd=mod(ip.z+60.,120.)-60., ax=abs(ip.x), xt=ax>23.&&ax<29.?25.:ax, zl=mod(F*(ip.z-sA)+240.,480.)-240.;
        if(xt>abs(dd)){ gl_Position=vec4(0.,0.,-2.,1.); vW=vec3(0.); vC=vW; vD=vW; vL=vW; vN=vec3(0.,1.,0.); vPart=0.; vE=0.; return; } // 路口四个角按对角线分：靠哪条街近就归哪条街画
        ip=vec3(F*ip.x,ip.y,zl); if(F<0.){ o.xz=-o.xz; vN.xz=-vN.xz; } }
      vec2 b=bndA(ip.z,F,sA); float cs=inversesqrt(1.+b.y*b.y), sn=b.y*cs; ip=vec3(b.x+ip.x*cs,ip.y,ip.z-ip.x*sn); o=rY(o,cs,sn); vN=rY(vN,cs,sn);
      if(uXm>.5){ ip=vec3(ip.z,ip.y,-ip.x); o=vec3(o.z,o.y,-o.x); vN=vec3(vN.z,vN.y,-vN.x); ip=vec3(uXP.x,0.,uXP.y)+rY(ip,uXP.z,uXP.w); o=rY(o,uXP.z,uXP.w); vN=rY(vN,uXP.z,uXP.w); } // 横街：转 90 度，再摆到路口上
      ip=rG(ip)+vec3(uG.z,0.,uG.w); o=rG(o); vN=rG(vN); w=ip+o; }
    vW=w; vC=iC; vD=iD; vL=p; vPart=part; vE=iE.x;
    if(uM==20||uM==21){ float rad=.5*iS.x*s; vec3 a=qr(iR,vec3(0.,1.,0.)); vW=ip+(uRt*p.x+uUp*p.y)*rad*1.34; vL=vec3(p.xy*1.34,0.); vS=vec3(dot(a,uRt),dot(a,uUp),dot(a,uBk)); vPart=fract(iS.x*97.31+iP.x*0.); gl_Position=uVP*vec4(vW,1.); return; } gl_Position=uVP*vec4(w,1.); }`;
const P = {
  bg: prog(VFULL, NOISE + `in vec2 v; out vec4 o; uniform vec3 uA,uB,uC,uG; uniform float uT,uAsp,uShift,uDim,uPart; uniform int uK; uniform sampler2D uImg; uniform vec2 uCov,uLook;
  void main(){
    vec2 p=vec2((v.x-uShift)*uAsp,v.y); vec3 c;
    if(uK==3){ c=pow(texture(uImg,vec2(v.x,-v.y)*uCov*.5+.5).rgb,vec3(2.2))*.62; c*=1.-.35*dot(v,v)*.5; }
    else {
      c=mix(uB,uC,smoothstep(.2,1.7,length(p*vec2(.75,1.)))); c+=(uA+uG*.3)*exp(-dot(p,p)*1.7)*.55;
      vec2 q=p+uLook; float n=fbm(q*1.6+3.); c+=uA*.30*smoothstep(.42,.85,n)*(.4+.6*ns(q*4.));
      vec2 g=q*22.,id=floor(g); float r=h1(id); vec2 f=fract(g)-.5-(vec2(h1(id+3.),h1(id+9.))-.5)*.7;
      if(uPart<.5&&uK!=4&&r>.72) c+=vec3(.75,.85,1.)*exp(-dot(f,f)*260.)*(r-.7)*2.4*(.6+.4*sin(uT*(1.+r*2.)+r*90.));
      if(uK==4){ for(int i=0;i<5;i++){ float fi=float(i)-2.; vec2 d=p-vec2(fi*.34,1.25); float w=atan(d.x,-d.y)-fi*.05-.05*sin(uT*.2+fi*2.); c+=vec3(1.,.72,.42)*exp(-w*w*230.)*exp(-length(d)*.95)*(.16+.05*sin(uT*.5+fi)); } }
      if(uK==1){ for(int i=0;i<3;i++){ float fi=float(i); float w=ns(vec2(p.x*1.1+fi*4.+uT*.05,uT*.06+fi))*.75+.12*sin(p.x*2.2+uT*.2+fi*2.); float y=p.y-(.02+fi*.2)-w*.5+.12;
          float ray=.55+.45*ns(vec2(p.x*13.+fi*20.+uT*.25,y*.6)); float a=smoothstep(-.05,.05,y)*exp(-max(y,0.)*(3.4-fi*.5))*ray;
          c+=mix(vec3(.02,.42,.24),vec3(.22,.08,.46),clamp(y*2.+fi*.2,0.,1.))*a*.55; } }
      if(uK==2){ float a=-.5+.07*sin(p.x*1.7+1.)+.05*sin(p.x*3.9), b=-.68+.06*sin(p.x*2.3+4.)+.03*sin(p.x*6.);
          float t=ns(vec2(p.x*26.,2.))*.09+ns(vec2(p.x*70.,5.))*.035;
          c=mix(c,vec3(.010,.022,.045),smoothstep(.004,-.004,p.y-a-t)); c=mix(c,vec3(.05,.09,.17)*(1.+.5*(p.y-a)),smoothstep(.004,-.004,p.y-a+.01)); c=mix(c,vec3(.12,.18,.29)*(1.1+(p.y-b)*1.2),smoothstep(.004,-.004,p.y-b)); }
    }
    o=vec4(c*uDim,1.); }`),
  sky: prog(VFULL, NOISE + `in vec2 v; out vec4 o; uniform sampler2D uTex; uniform float uT,uAsp,uShift,uDim; uniform int uK; uniform vec2 uLook;
  void main(){ vec3 c=texture(uTex,v*.5+.5).rgb; if(uK!=4){ vec2 q=vec2((v.x-uShift)*uAsp,v.y)+uLook,g=q*22.,id=floor(g); float r=h1(id); vec2 f=fract(g)-.5-(vec2(h1(id+3.),h1(id+9.))-.5)*.7; if(r>.72) c+=vec3(.75,.85,1.)*exp(-dot(f,f)*420.)*(r-.7)*3.4*(.6+.4*sin(uT*(1.+r*2.)+r*90.))*uDim; } o=vec4(c,1.); }`),
  leaf: prog(VM, `in vec3 vN,vW,vC,vD,vL; in float vPart; out vec4 o; uniform sampler2D uTex; uniform vec3 uL1,uL2,uRim,uGP,uGC,uEye; uniform float uDim,uFog; uniform vec3 uFogC; uniform vec4 uClip;
  void main(){ vec2 q; if(vPart<.5){ float w=vL.x+vL.z; if(vPart>.05){ float a=floor(vPart*10.+.5)*1.0472; w=vL.x*cos(a)+vL.z*sin(a); } q=vec2((w/.72+.5)*.5,1.-(vL.y+.04)/1.16); } else { float w=vL.y<.6?.80:.60; q=vec2(.5+(vL.x/w+.5)*.5,vL.z/w+.5); } q.x=clamp(q.x,vPart<.5?.002:.502,vPart<.5?.498:.998);
    vec4 t=texture(uTex,q); if(t.a<.12||distance(uEye,vW)<3.2) discard; if(uClip.w>0.){ vec3 z=uEye+(vW-uEye)*((uClip.x-uEye.y)/(vW.y-uEye.y)); if(length(z.xz)>uClip.w) discard; }
    float cov=clamp((t.a-.34)/max(fwidth(t.a),.05)+.5,0.,1.), dp=smoothstep(-.1,.7,vL.y); vec3 n=nz(vN), b=mix(vC*(.16+1.25*t.r/t.a)*mix(.22,1.,dp),vD,t.g/t.a*.55*dp); vec3 g=uGP-vW;
    vec3 c=b*(vec3(.10,.12,.17)*(.7+.3*n.y)+vec3(1.02,.96,.88)*max(dot(n,uL1)*.75+.25,0.)*.78+uRim*max(dot(n,uL2),0.)*.55+uGC*max(dot(n,normalize(g))*.7+.3,0.)/(1.+dot(g,g)*.22)); c*=uDim; if(uFog>0.) c=mix(c,uFogC,smoothstep(45.,150.,length(uEye-vW))); o=vec4(c,cov); }`),
  mesh: prog(VM,
  NOISE + `in vec3 vN,vW,vC,vD,vL,vS; in float vPart,vE; out vec4 o; uniform int uM; uniform float uS,uT,uDis,uFog,uDec; uniform vec2 uLamp; uniform vec3 uFogC,uRt,uUp,uBk; uniform vec4 uClip; uniform vec4 uCarA,uCarB; uniform sampler2D uTex; uniform vec3 uEye,uL1,uL2,uRim,uGP,uGC,uGnd; uniform float uDim;
  void main(){ vec3 n=nz(vN), v=nz(uEye-vW); if(uM==4) n=nz(cross(dFdx(vW),dFdy(vW))); if(uM!=3&&dot(n,v)<0.) n=-n; float cov=1.;
    if(uClip.w>0.){ if(vW.y<uClip.x) discard; vec3 q=uEye+(vW-uEye)*((uClip.x-uEye.y)/(vW.y-uEye.y)); if(length(q.xz)>uClip.w) discard; }
    if(uM==15){ float a=atan(vL.x,vL.z)/6.2832, y=vL.y; float l=min(min(abs(fract(a*12.+y*2.4)-.5),abs(fract(a*12.-y*2.4)-.5)),abs(fract(y*15.)-.5)*.9); if(l>.11) discard; vec3 h=.55+.45*cos(6.2832*(y*.9-uT*.06+vec3(0.,.33,.67))); vec3 k=h*h*1.5*uDim; o=vec4(mix(k,uFogC,smoothstep(60.,170.,length(uEye-vW))),1.); return; }
    if(uM==11||uM==12){ vec3 an=abs(n); vec2 q; if(uM==12) q=vec2((atan(vL.x,vL.z)/6.2832+vL.y*(vE>.5?.35:0.))*floor(vS.x*2.6),vL.y*vS.y/1.7); else q=vec2((an.x>an.z?vL.z*vS.z:vL.x*vS.x)/1.5,(vL.y+.5)*vS.y/1.9); vec2 id=floor(q), f=fract(q); float hh=h1(id*.37+vS.xz*3.1+vE*7.);
      float win=step(.16,f.x)*step(f.x,.84)*step(.22,f.y)*step(f.y,.78)*step(an.y,.6); float on=step(.50,hh); vec3 k=vC*(.7+.6*max(dot(n,uL1),0.))*1.4+vD*win*(on*(.25+.9*fract(hh*17.))+.02); if(an.y>.6) k=vC*1.6; o=vec4(mix(k*uDim,uFogC,smoothstep(45.,165.,length(uEye-vW))),1.); return; }
    vec3 b=vC; float gloss=.25, sh=34.;
    if(uM==1){ vec3 a=abs(vL); if(vPart>.5||min(a.x,a.z)<.1||(a.x>.49&&a.z<.1)) {b=vD; gloss=.7;} else { vec2 q=a.x>.495?vL.zy:a.z>.495?vL.xy:vL.xz; float ty=floor(fract(vC.x*7.+vC.y*13.+vC.z*5.+vS.x*31.)*5.), aa=fwidth(q.x)+fwidth(q.y); vec3 lt=mix(b,vec3(1.,.96,.88),.55);
        if(ty==0.) b=mix(b,lt,smoothstep(aa*3.,-aa*3.,length(fract(q*7.)-.5)-.2)); else if(ty==1.) b=mix(b,lt,smoothstep(aa*4.,-aa*4.,abs(fract((q.x+q.y)*4.5)-.5)-.16)); else if(ty==2.){ vec2 f=abs(fract(q*5.)-.5); b=mix(b,lt,smoothstep(aa*3.,-aa*3.,min(f.x,f.y)-.035)*.8); } else if(ty==3.){ vec2 f=fract(q*5.)-.5; float an=atan(f.y,f.x); b=mix(b,lt,smoothstep(aa*3.,-aa*3.,length(f)-.17-.11*cos(an*6.))); } b*=.94+.06*ns(q*60.); } }
    bool gls=uM==2; if(uM==2){ gloss=1.; sh=90.; if(vPart>.5) b=vD; }
    if(uM==20||uM==21){ // 逐像素算出来的圆球，多近都不会有棱角
      vec2 q=vL.xy; float d2=dot(q,q), rr=sqrt(d2), fw=fwidth(rr); cov=clamp((1.-rr)/fw+.5,0.,1.); n=normalize(uRt*q.x+uUp*q.y+uBk*sqrt(max(0.,1.-d2))); float al=length(vS.xy);
      if(uM==21){ b=vC*(.80+.12*ns(q*6.+vPart*40.)+.10*ns(q*17.)); gloss=.12; n=normalize(n+(vec3(ns(q*9.+3.),ns(q*9.+7.),ns(q*9.+11.))-.5)*.34); float sp=step(.988,h1(floor(q*34.)+vPart*9.)); b+=sp*.9; }
      else { gls=true; gloss=1.; sh=110.; vec3 ax=uRt*vS.x+uUp*vS.y+uBk*vS.z; float la=dot(n,ax), ty=floor(vPart*6.), aw=fwidth(la)*1.2; vec3 lt=mix(vD,vec3(1.,.97,.9),.45);
        if(ty==1.) b=mix(b,lt,smoothstep(aw,-aw,abs(abs(la)-.26)-.045)); else if(ty==2.) b=mix(b,lt,smoothstep(aw,-aw,abs(la)-.13)*(.55+.45*step(.5,fract(la*22.)))); else if(ty==3.){ gls=false; gloss=.35; float gr=h1(floor(q*46.)+vPart*7.); b=b*(.62+.65*gr)+step(.965,gr)*vec3(1.1); } else if(ty==4.) b=mix(b,vec3(.95),smoothstep(aw,-aw,abs(fract(la*3.2)-.5)-.17));
        if(al>.18&&vS.z>-.75){ vec2 dr=vS.xy/al, pp=vec2(-dr.y,dr.x), k=q-vS.xy*1.03; float u=dot(k,pp), w=dot(k,dr); float cw=max(fwidth(u),1e-4); float cap=clamp((min(.155-abs(u),min(w+.12,.10-w)))/cw+.5,0.,1.); float ring=clamp((.028-abs(length(vec2(u,w-.17))-.062))/cw+.5,0.,1.); float m=max(cap*step(rr,1.4),ring); if(m>cov||cap>.5){ b=mix(b,vD*(.7+.5*step(.5,fract(u*22.))),step(.3,m)); cov=max(cov,m); n=normalize(uRt*(pp.x*u*6.)+uUp*(pp.y*u*6.)+uBk*.8+uUp*.25); } } }
      if(cov<.03) discard; }
    if(uM==22){ float rd=length(vL.xz); b=vC*(.86+.14*ns(vL.xz*5.)+.08*ns(vL.xz*19.))*mix(.55,1.,smoothstep(2.,4.4,rd)); cov=1.-smoothstep(5.4,9.2,rd+(fbm(vL.xz*.45+4.)-.5)*1.7); if(cov<.004) discard; n=normalize(n+vec3(ns(vL.xz*7.)-.5,0.,ns(vL.xz*7.+9.)-.5)*.35); b+=step(.996,h1(floor(vL.xz*46.)))*(.6+.6*sin(uT*2.+vL.x*40.)); gloss=.1; }
    if(uM==23) b=vC+uGnd*.7;
    if(uM==6){ b=mix(vC,vD,step(.5,fract(vL.y*2.6+atan(vL.x,vL.z)/6.2832))); }
    if(uM==7&&vPart>.5) b=vD; if(uM==8){ b=pow(vC,vec3(1.25))*mix(.16,1.08,vPart*vPart); gloss=.1; }
    float d1=max(dot(n,uL1)*.75+.25,0.), d2=max(dot(n,uL2),0.); vec3 hv=normalize(uL1+v);
    float sp=pow(max(dot(n,hv),0.),sh)*gloss, fr=pow(1.-clamp(dot(n,v),0.,1.),3.);
    vec3 c=b*(vec3(.10,.12,.17)*(.7+.3*n.y)+vec3(1.02,.96,.88)*d1*.78)+(b*.6+.12)*uRim*d2*.9+vec3(1.,.95,.88)*sp*1.3+(uRim*.8+.08)*fr*(uM==22?0.:.4);
    if(gls){ vec3 r=reflect(-v,n); float w=smoothstep(.72,.8,r.y+.12*r.x)*.55+smoothstep(.93,.97,dot(r,normalize(uL2+uL1*.2)))*1.1; c+=w*(b*.5+.35)+b*.35*smoothstep(-.6,.9,r.y); }
    vec3 g=uGP-vW; float gd=dot(g,g); c+=b*uGC*(max(dot(n,normalize(g))*.7+.3,0.))/(1.+gd*.22);
    c=mix(c,b*3.2,vE); c*=uDim; if(uM==22){ c=mix(c,uGnd*1.1,smoothstep(3.8,8.4,length(vL.xz))*.8); c*=cov; } // 雪地越往外越接近背景的颜色，最后化开，不留边
    if(uFog>0.) c=mix(c,uFogC,smoothstep(45.,150.,length(uEye-vW))); o=vec4(c,cov); }`),
  pts: prog(`layout(location=0) in vec3 aP; layout(location=1) in vec3 aC; layout(location=2) in vec4 aS; layout(location=3) in vec3 aV;
  uniform mat4 uVP; uniform float uPx,uT,uLoose,uGain,uMir,uTrail,uWave,uWaveA,uTintA,uMax,uBend,uScr,uF,uCull; uniform vec3 uTint; uniform vec4 uClip,uG,uBeat; out vec4 vC; out float vK;
  ${BEND}
  void main(){ float g=float(gl_InstanceID),sd=aS.y,hs=step(1.5,aS.w); /* aS.w 里加了 2 的是心形上的光点，跟着心跳动 */ vec3 p=aP-aV*g*uTrail; p+=(p-uBeat.xyz)*uBeat.w*hs; p.y-=g*g*uTrail*uTrail*.6*step(.001,uTrail);
    p+=uLoose*vec3(sin(uT*.7+sd*40.),sin(uT*.6+sd*77.),cos(uT*.8+sd*53.))*.14*(1.-hs*uTintA); // 比心时心形上的光点几乎不飘，停顿才看得出来
    float br=1.+uBeat.w*hs*2.5; if(uWaveA>0.){ float d=length(p)-uWave; float w=exp(-d*d*2.2)*uWaveA; p+=normalize(p+1e-4)*w*.55; br+=w*3.; }
    if(uMir>-90.){ p.y=2.*uMir-p.y; if(uClip.w<=0.) p.x+=sin(p.y*7.+uT*2.4+p.z)*.10; else { vec3 q=uClip.xyz+(p-uClip.xyz)*((uMir-uClip.y)/(p.y-uClip.y)); if(length(q.xz)>uClip.w||p.y>uMir) br=0.; } }
    if(uBend>.5&&aS.y>-.5){ if(uCull>.5&&p.y<8.){ float dd=mod(uF*p.z-uScr+60.,120.)-60.; if(abs(p.x)>abs(dd)+.3) br=0.; } vec2 b=bnd(p.z); float cs=inversesqrt(1.+b.y*b.y); p=vec3(b.x+p.x*cs,p.y,p.z-p.x*b.y*cs); p.xz=vec2(uG.x*p.x-uG.y*p.z,uG.y*p.x+uG.x*p.z)+uG.zw; } gl_Position=uVP*vec4(p,1.); float sz=aS.x*uPx/gl_Position.w*(1.-g*.11); float a=min(1.,sz/1.6); a*=a; gl_PointSize=clamp(sz,1.6,uMax);
    float tw=mix(1.,.35+.65*pow(.5+.5*sin(uT*(1.2+sd*3.2)+sd*81.),1.6),aS.z);
    a*=smoothstep(.8,3.,gl_Position.w); vK=(aS.w-2.*hs)*step(9.,sz); vC=vec4(mix(aC,uTint*(.35+dot(aC,vec3(.5))),uTintA*step(sd,.86)),a*tw*uGain*br*(1.-g*.16)); }`,
  `in vec4 vC; in float vK; out vec4 o; void main(){ vec2 c=gl_PointCoord*2.-1.; float d=dot(c,c); if(d>1.) discard; float e=1.-d; float g=exp(-d*17.)*1.9+exp(-d*3.6)*.15*e;
    if(vK>.5){ vec2 a=abs(c); g+=(exp(-a.x*46.)*exp(-a.y*4.6)+exp(-a.y*46.)*exp(-a.x*4.6))*1.1*e; }
    o=vec4(mix(vC.rgb,vec3(1.),exp(-d*30.)*.25)*g*vC.a,0.); }`),
  snow: prog(`uniform mat4 uVP; uniform float uT,uPx,uSpread; uniform vec3 uEye; out float vA; float h(float n){return fract(sin(n)*43758.5453);}
  void main(){ float i=float(gl_VertexID); vec3 p=vec3(h(i*1.13),h(i*2.71+3.),h(i*3.97+7.)); float sp=.5+h(i*5.3)*.8;
    p=p*vec3(30.,18.,30.)-vec3(15.,9.,15.); p.xz*=uSpread; p.y=mod(p.y-uT*sp*.75,18.)-9.; p.x+=sin(uT*.35*sp+i)*.7; p.z+=cos(uT*.3*sp+i*2.)*.7;
    gl_Position=uVP*vec4(p,1.); float s=(.045+.075*pow(h(i*9.1),6.))*uPx/gl_Position.w; float fd=smoothstep(1.2,4.,gl_Position.w); vA=fd*min(1.,s/2.)*.75*mix(1.,.35,smoothstep(14.,40.,s)); gl_PointSize=clamp(s,1.5,64.); }`,
  `in float vA; out vec4 o; void main(){ float d=length(gl_PointCoord*2.-1.); if(d>1.) discard; o=vec4(vec3(.80,.88,1.)*.8,1.)*vA*pow(1.-d,1.4); }`),
  quad: prog(`uniform mat4 uVP; uniform vec3 uP,uR,uU; out vec2 v; void main(){ v=vec2(gl_VertexID&1,gl_VertexID>>1); vec2 c=v*2.-1.; gl_Position=uVP*vec4(uP+uR*c.x+uU*c.y,1.); }`,
  NOISE + `in vec2 v; out vec4 o; uniform sampler2D uTex; uniform int uM; uniform vec3 uC,uGnd; uniform float uAl,uT,uLin,uHz;
  void main(){ vec2 c=v*2.-1.;
    if(uM==0){ vec4 t=texture(uTex,vec2(v.x,1.-v.y)); vec3 k=uLin>0.?pow(t.rgb,vec3(2.2))*uLin:t.rgb; k=mix(k,uGnd,uHz*(1.-v.y)*(1.-v.y)); o=vec4(k,1.)*t.a*uAl; }
    else if(uM==1){ float d=length(c); o=vec4(uC*(exp(-d*d*6.)+.25*exp(-d*d*2.))*(1.-smoothstep(.8,1.,d))*uAl,0.); }
    else if(uM==2){ float w=fbm(vec2(c.x*42.,c.y*14.+uT*.5)); vec3 k=mix(vec3(.004,.007,.015),vec3(.012,.02,.042),v.y)+uC*pow(w,4.)*.7*v.y; k+=uGnd*(.25+1.1*v.y*v.y)*(.6+.7*w); o=vec4(k,1.); }
    else if(uM==4){ float d=length(c), fw=fwidth(d)*1.2; float ed=1.-smoothstep(1.-fw,1.,d); float ln=0.; for(int i=1;i<4;i++) ln+=smoothstep(fw+.0016,0.,abs(d-float(i)*.235-.04)); float a=atan(c.y,c.x); vec3 k=vec3(.010,.010,.013)+uGnd*(.12+.5*d*d)+uC*(exp(-d*d*7.)*.55+ln*.30+smoothstep(.945,.985,d)*1.6); o=vec4(k,1.)*vec4(vec3(1.),1.)*(.50+.24*d+.5*smoothstep(.93,.97,d))*ed*uAl; }
    else if(uM==6){ float d=length(c), e=max(d-uLin,0.), fade=1.-smoothstep(uLin*.9,1.,d+(fbm(c*5.+2.)-.5)*.16); // 底座周围的地面：背景的颜色，加上底座的影子和灯光，往外慢慢化开
      vec3 k=uGnd*(.9+.25*ns(c*11.))*(1.-.62*exp(-e*13.))+uC*exp(-e*7.)*(.75+.5*ns(c*23.)); float al=fade*fade*.92*uAl; o=vec4(k*al,al); }
    else if(uM==5){ vec2 q=abs(c)*vec2(1.18,1.42)-vec2(.62,.42); float d=length(max(q,0.))+min(max(q.x,q.y),0.); float a=1.-smoothstep(-.18,.44,d); o=vec4(0.,0.,0.,a*a*uAl); }
    else { vec2 q=v; q.x+=sin(v.y*60.+uT*2.)*.0025+sin(v.y*23.-uT)*.002; vec4 t=texture(uTex,vec2(q.x,1.-q.y)); o=vec4(pow(t.rgb,vec3(2.2))*2.4,1.)*t.a*uAl*(1.-v.y); } }`),
  road: prog(`uniform mat4 uVP; out vec3 w; void main(){ w=vec3(gl_VertexID%2==0?-170.:170.,0.,gl_VertexID<2?60.:-170.); gl_Position=uVP*vec4(w,1.); }`,
  NOISE + `in vec3 w; out vec4 o; uniform float uScr,uX,uTX,uStop,uV,uT,uDim,uBend,uF; uniform vec4 uG,uXs,uXf,uNav,uNav2,uX2a,uX2b; uniform vec3 uC,uFogC,uEye; ${BEND}
  float ln(float d,float h){ float f=fwidth(d)*.8; return smoothstep(h+f,h-f,abs(d)); }
  vec2 unb(vec2 q,float F,float sA){ float x=q.x, z=q.y; for(int i=0;i<3;i++){ vec2 b=bndA(z,F,sA); float nr=sqrt(1.+b.y*b.y); x=clamp((q.x-b.x)*nr,-90.,90.); z=q.y+x*b.y/nr; } return vec2(x,z); } // 把弯过去的地面换回直路坐标
  // 一条街的路面（街道自己的坐标：x 横向，s 纵向）。单侧：三条车道到 10.6，机非隔离带到 11.6，非机动车道到 13.8，路沿石，人行道到 19.2
  vec3 roadC(float x,float s){ float ax=abs(x), d=mod(s+60.,120.)-60., ad=abs(d), sn=mod(s,480.); float n=ns(vec2(x,sn)*3.), n2=ns(vec2(x*.8,sn*.35));
    bool cr=ad<14.1; float rd=(ax<10.6||(ad<19.2&&ax<14.1))?1.:0.; vec3 c;
    if(rd>.5) c=vec3(.010,.012,.017)*(1.+n*.7); else if(ax<11.6) c=vec3(.055,.06,.066)*(.85+.3*n); else if(ax<13.8) c=vec3(.042,.017,.015)*(1.+n*.6); else if(ax<14.1) c=vec3(.10,.10,.105);
    else if(ax<19.2){ c=vec3(.045,.048,.056)*(.8+.4*step(.06,fract(s*.9))*step(.05,fract(x*.9))); if(abs(ax-15.2)<.62&&abs(mod(s+5.,10.)-5.)<.62&&ad>21.) c=vec3(.016,.012,.010); } else c=vec3(.05,.062,.088)*(.75+.5*n2);
    if(!cr){
      if(ad<19.2){ if(ad>14.6&&ad<18.8&&ax<13.8) c+=vec3(.42)*step(.5,fract(x/1.18+.25)); } // 人行横道，和横街的人行道对齐
      else if(rd>.5){ float ds=ad<45.?1.:step(fract(s*.1),.42), k=step(19.5,ad); float L=ln(ax-10.45,.08)+(ln(ax-3.7,.065)+ln(ax-7.1,.065))*ds*k; vec3 y=vec3(.75,.48,.06)*ln(ax-.17,.05)*k; c+=vec3(.52)*L+y; // 离路口近了车道线变实线
        if(x*d>0.&&ax>.3&&ax<10.45&&ad>19.6&&ad<20.05) c+=vec3(.5); // 停止线
        if(x*d>0.&&ad>22.&&ad<28.&&ax<10.3){ float u=ax-(2.+3.4*clamp(floor((ax-.3)/3.4),0.,2.)), t=ad-22.; c+=vec3(.42)*max(step(abs(u),.12)*step(1.9,t)*step(t,5.6),step(abs(u),t*.3)*step(t,1.9)); } } // 直行箭头
      else if(ax>11.6&&ax<13.8){ c+=vec3(.30)*(ln(ax-11.72,.045)+ln(ax-13.68,.045)); vec2 q=vec2(ax-12.7,mod(s,30.)-15.); if(abs(q.y)<1.){ float r=min(abs(length(q-vec2(0.,.5))-.3),abs(length(q+vec2(0.,.5))-.3)); r=min(r,max(abs(q.x),abs(q.y)-.5)); c+=vec3(.36)*smoothstep(.05,.02,r); } } } // 自行车标志
    float lz=mod(s+20.,20.)-10.; for(int i=0;i<2;i++){ float sx=i==0?-10.6:10.6; vec2 q=vec2(x-sx,lz); c+=vec3(1.,.72,.40)*(exp(-dot(q,q)*.045)*.075+exp(-q.x*q.x*.6-lz*lz*.018)*.05*rd); }
    return c+uC*exp(-pow(ax-10.75,2.)*2.)*.05*step(19.2,ad); }
  // 导航线：直行到弯道起点 → 圆弧 → 出弯直行。返回（离线的横向距离，沿线的里程）
  vec2 navD(vec2 p){ float x0=uNav.x, zs=uNav.y, R=uNav.z, g=uNav.w, ph=uNav2.x; vec2 C=vec2(x0-g*R,zs), r=p-C; float best=1e9, sg=0.;
    if(p.y>=zs){ best=abs(p.x-x0); sg=zs-p.y; }
    float a=atan(-r.y,g*r.x); if(a>-.05&&a<ph+.05){ float e=abs(length(r)-R); if(e<best){ best=e; sg=R*clamp(a,0.,ph); } }
    vec2 E=C+R*vec2(g*cos(ph),-sin(ph)), h=vec2(-g*sin(ph),-cos(ph)); float t=dot(p-E,h); if(t>=0.){ float e=abs(dot(p-E,vec2(-h.y,h.x))); if(e<best){ best=e; sg=R*ph+t; } }
    return vec2(best,sg); }
  void main(){ vec2 q=w.xz-uG.zw; q=vec2(uG.x*q.x+uG.y*q.y,-uG.y*q.x+uG.x*q.y); // 屏幕 → 行车坐标（转弯时世界绕着车转）
    vec2 L=q; vec3 c; if(uBend>.5){ L=unb(q,uF,-uScr); float sw=-uScr+uF*L.y, xw=uF*L.x, dd=mod(sw+60.,120.)-60.;
      if(abs(xw)<=abs(dd)) c=roadC(xw,sw);
      else { int k=int(mod(floor((sw-dd)/120.+.5),4.)); float zI=L.y-uF*dd; vec2 b=bnd(zI); float cs=inversesqrt(1.+b.y*b.y), sn=b.y*cs; vec2 r=q-vec2(b.x,zI), uv=vec2(r.x*cs-r.y*sn,r.x*sn+r.y*cs); // 路口另一个方向是横街：换到横街自己的坐标去画
        float Fx=uXf[k], sx=uXs[k]; vec2 X=unb(vec2(-uv.y,uv.x),Fx,sx); float x2=Fx*X.x, s2=sx+Fx*X.y, d2=mod(s2+60.,120.)-60.;
        if(float(k)==uX2b.z&&abs(x2)>abs(d2)&&abs(X.y-uX2b.w)<60.){ vec2 r2=q-uX2a.xy, w2=vec2(r2.x*uX2a.z-r2.y*uX2a.w,r2.x*uX2a.w+r2.y*uX2a.z); vec2 Y=unb(vec2(-w2.y,w2.x),uX2b.y,uX2b.x); c=roadC(uX2b.y*Y.x,uX2b.x+uX2b.y*Y.y); } // 转弯时新街上的下一个路口
        else c=roadC(x2,s2); } } else c=roadC(q.x,q.y-uScr);
    float dist=length(uEye-w);
    if(uNav.w!=0.){ vec2 P=navD(L); float a=P.y-uNav2.y, r=P.x, e=min(46.,max(0.,uNav2.z)); float k=smoothstep(-.6,.8,a)*(1.-smoothstep(e-3.,e,a))*(1.-smoothstep(30.,46.,a)); vec3 bl=vec3(.05,.34,1.); c=mix(c,bl*.55,smoothstep(1.02,.94,r)*k*.55)+bl*exp(-pow((r-.97)*11.,2.))*k*.9; float ch=abs(fract((a-r*.9)*.22-uT*.9)-.5); c+=bl*smoothstep(.40,.5,ch)*smoothstep(.9,.8,r)*k*.35; }
    else { float a=-2.2-L.y; if(a>-1.&&a<34.){ float px=mix(uX,uTX,smoothstep(1.,17.,a)); float e=min(34.,max(0.,-2.6-uStop)); float k=smoothstep(-.6,.8,a)*(1.-smoothstep(e-3.,e,a))*(1.-smoothstep(16.,33.,a)); float r=abs(L.x-px); vec3 bl=vec3(.05,.34,1.); c=mix(c,bl*.55,smoothstep(1.02,.94,r)*k*.55)+bl*exp(-pow((r-.97)*11.,2.))*k*.9; float ch=abs(fract((a-abs(L.x-px)*.9)*.22-uT*.9)-.5); c+=bl*smoothstep(.40,.5,ch)*smoothstep(.9,.8,r)*k*.35; } }
    { vec2 h=vec2(w.x-uX,w.z+11.); c+=vec3(1.,.96,.88)*exp(-h.x*h.x*.10-h.y*h.y*.018)*.11*step(w.z,-1.8); } float sh=length(vec2((w.x-uX)/1.05,w.z/2.5)); c*=mix(.12,1.,smoothstep(.75,1.25,sh)); // 车灯照在前面，车底下的影子
    float f=smoothstep(45.,135.,dist); o=vec4(mix(c*uDim,uFogC,f),1.); }`),
  down: prog(VFULL, `in vec2 v; out vec4 o; uniform sampler2D uTex; uniform vec2 uPxl; uniform float uTh; void main(){ vec2 t=v*.5+.5; vec3 c=fin(texture(uTex,t).rgb)*4.; c+=fin(texture(uTex,t+uPxl*vec2(1,1)).rgb)+fin(texture(uTex,t+uPxl*vec2(-1,1)).rgb)+fin(texture(uTex,t+uPxl*vec2(1,-1)).rgb)+fin(texture(uTex,t-uPxl).rgb); c/=8.;
    if(uTh>0.){ float m=max(c.r,max(c.g,c.b)); c*=max(m-uTh,0.)/max(m,1e-4); c=min(c,vec3(9.)); } o=vec4(c,1.); }`),
  up: prog(VFULL, `in vec2 v; out vec4 o; uniform sampler2D uTex; uniform vec2 uPxl; uniform float uK; void main(){ vec2 t=v*.5+.5; vec3 c=vec3(0.); for(int i=0;i<8;i++){ float a=float(i)*.7854; c+=texture(uTex,t+vec2(cos(a),sin(a))*uPxl*1.6).rgb; } o=vec4(c/8.*uK,1.); }`),
  comp: prog(VFULL, `in vec2 v; out vec4 o; uniform sampler2D uTex,uBl; uniform float uT,uB,uSh; uniform vec2 uPxl; float r(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){ vec2 t=v*.5+.5; vec3 c=fin(texture(uTex,t).rgb); if(uSh>0.){ vec3 n1=fin(texture(uTex,t+vec2(0.,uPxl.y)).rgb),s1=fin(texture(uTex,t-vec2(0.,uPxl.y)).rgb),e1=fin(texture(uTex,t+vec2(uPxl.x,0.)).rgb),w1=fin(texture(uTex,t-vec2(uPxl.x,0.)).rgb); vec3 lo=min(c,min(min(n1,s1),min(e1,w1))),hi=max(c,max(max(n1,s1),max(e1,w1))); c=clamp(c+(c-(n1+s1+e1+w1)*.25)*uSh,lo,hi); } c+=fin(texture(uBl,t).rgb)*uB; c*=1.-.22*dot(v,v)*.5; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2)); c+=(r(gl_FragCoord.xy+fract(uT))-.5)/160.; o=vec4(c,1.); }`),
};

// ---------- 画面缓冲 ----------
const emptyVAO = gl.createVertexArray();
let RT = null, lite = false; // lite：设备太慢时自动进入的省力模式
function mkTex(w, h) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); if (F11) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R11F_G11F_B10F, w, h, 0, gl.RGB, gl.HALF_FLOAT, null); else if (HDR) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h }; }
function buffers(w, h) {
  if (RT && RT.w === w && RT.h === h && RT.lite === lite) return;
  if (RT) { for (const x of [RT.main, RT.sky, ...RT.mips]) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); } gl.deleteFramebuffer(RT.ms); RT.rb.forEach(r => gl.deleteRenderbuffer(r)); }
  const main = mkTex(w, h), sky = mkTex(Math.max(2, Math.ceil(w / 3)), Math.max(2, Math.ceil(h / 3))), mips = []; let a = w, b = h;
  for (let i = 0; i < 6 && Math.min(a, b) > 12; i++) { a = Math.max(1, a >> 1); b = Math.max(1, b >> 1); mips.push(mkTex(a, b)); }
  const ms = gl.createFramebuffer(), fmt = F11 ? gl.R11F_G11F_B10F : HDR ? gl.RGBA16F : gl.RGBA8, rb = [gl.createRenderbuffer(), gl.createRenderbuffer()];
  let s = noMS ? 0 : Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 0); if (lite) s = Math.min(s, 2); if (HDR) { const q = gl.getInternalformatParameter(gl.RENDERBUFFER, fmt, gl.SAMPLES); s = Math.min(s, q && q.length ? q[0] : 0); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
  gl.bindRenderbuffer(gl.RENDERBUFFER, rb[0]); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, fmt, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb[0]);
  gl.bindRenderbuffer(gl.RENDERBUFFER, rb[1]); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb[1]);
  RT = { lite, w, h, sky, main, mips, ms, rb };
  const bad = [ms, main.f, sky.f, ...mips.map(m => m.f)].some(f => { gl.bindFramebuffer(gl.FRAMEBUFFER, f); return gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE; });
  if (bad && (s > 0 || HDR)) { if (s > 0) noMS = true; else if (F11) F11 = false; else HDR = false; RT.w = -1; buffers(w, h); }
}
function texFrom(src, old) { const t = old || gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (aniso) gl.texParameteri(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t; }

// ---------- 形状 ----------
class Geo { constructor() { this.d = []; }
  v(p, n, k = 0) { this.d.push(p[0], p[1], p[2], n[0], n[1], n[2], k); }
  tri(a, b, c, k = 0, n) { const m = n || norm(cross(sub(b, a), sub(c, a))); this.v(a, m, k); this.v(b, m, k); this.v(c, m, k); return this; }
  quad(a, b, c, d, k, n) { return this.tri(a, b, c, k, n).tri(a, c, d, k, n); }
  box(c, s, k = 0) { for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) { const u = (ax + 1) % 3, w = (ax + 2) % 3, q = (i, j) => { const p = [0, 0, 0]; p[ax] = c[ax] + sg * s[ax] / 2; p[u] = c[u] + i * s[u] / 2; p[w] = c[w] + j * s[w] / 2; return p; }, n = [0, 0, 0]; n[ax] = sg; this.quad(q(-1, -1), q(1, -1), q(1, 1), q(-1, 1), k, n); } return this; }
  // 旋转体：pts 是从下到上的 [半径, 高度]
  lathe(pts, seg, k = 0, off = [0, 0, 0]) { const P0 = (i, j) => { const a = j / seg * TAU, [r, y] = pts[i]; return [off[0] + Math.cos(a) * r, off[1] + y, off[2] + Math.sin(a) * r]; };
    const N = (i, j) => { const a = j / seg * TAU, p = pts[Math.max(0, i - 1)], q = pts[Math.min(pts.length - 1, i + 1)], dr = q[0] - p[0], dy = q[1] - p[1]; return norm([Math.cos(a) * dy, -dr, Math.sin(a) * dy]); };
    for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < seg; j++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i, j + 1]]; for (const [a, b] of q) this.v(P0(a, b), N(a, b), k); } return this; }
  done() { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this.d), gl.STATIC_DRAW); this.b = b; this.n = this.d.length / 7; this.d = null; return this; } }
const arcPts = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const ballPts = (n, r = .5, y = 0) => arcPts(n, t => [Math.sin(t * Math.PI) * r, y - Math.cos(t * Math.PI) * r]);
const seg = small ? 14 : 20;
const G = {
  ball: new Geo().lathe(ballPts(small ? 9 : 13), seg).lathe([[.11, .46], [.11, .6], [.0, .61]], 8, 1).done(),
  sph: new Geo().lathe(ballPts(8), 12).done(),
  rock: new Geo().lathe(ballPts(4), 7).done(),
  cone: new Geo().lathe([[0, -.5], [.36, -.5], [0, .62]], 7).done(),
  oct: new Geo().lathe([[0, -.62], [.42, 0], [0, .62]], 4).done(),
  cube: new Geo().box([0, 0, 0], [1, 1, 1]).done(),
  cyl: new Geo().lathe([[0, 0], [.97, 0], [1, .02], [1, .97], [.985, .99], [.95, 1], [0, 1.001]], small ? 40 : 64).done(),
  stick: new Geo().lathe([[1, 0], [1, 1], [0, 1.001]], 12).done(),
  dollop: new Geo().lathe(arcPts(7, t => [.5 * Math.pow(Math.cos(t * Math.PI / 2), .8), t * .85]), 9).done(),
  berry: new Geo().lathe(arcPts(8, t => [.42 * Math.pow(Math.sin(Math.PI * Math.pow(t, .62)), .75), t * 1.02]), 11).done(),
};
{ // 礼盒：盒身、盖子、蝴蝶结
  const g = new Geo().box([0, -.05, 0], [1, .86, 1]).box([0, .43, 0], [1.08, .2, 1.08]);
  for (const s of [-1, 1]) for (const ax of [0, 1]) for (let i = 0; i < 14; i++) { const f = t => { const a = t * TAU, x = s * (.24 - Math.cos(a) * .24), y = .54 + Math.sin(a) * .15 + Math.abs(x) * .28; return ax ? [0, y, x * .8] : [x, y, 0]; }, a = f(i / 14), b = f((i + 1) / 14), wd = .055 + .045 * Math.sin((i + .5) / 14 * Math.PI), w = ax ? [wd, 0, 0] : [0, 0, wd]; g.quad(sub(a, w), sub(b, w), add(b, w), add(a, w), 1); }
  for (const [sx, sz] of [[1, 1], [-1, -1]]) { const a = [0, .56, 0], b = [sx * .34, .545, sz * .30], w = [.05 * sz, 0, -.05 * sx]; g.quad(sub(a, w), add(a, w), add(b, w), sub(b, scl(w, .2)), 1, [0, 1, 0]); }
  G.gift = g.box([0, .57, 0], [.15, .12, .15], 1).done();
  // 松枝：两片交叉的侧面加两片正面，针叶画在高清贴图上，比逐根建模更细也更快
  const s = new Geo(), Z = [0, 0, 0]; for (const ax of [0, 1]) { const f = (a, y) => ax ? [0, y, a] : [a, y, 0]; s.quad(f(-.36, -.04), f(.36, -.04), f(.36, 1.12), f(-.36, 1.12), 0, [0, 1, 0]); }
  for (const [y, q] of [[.40, .40], [.76, .30]]) s.quad([-q, y, -q], [q, y, -q], [q, y, q], [-q, y, q], 1, [0, 1, 0]); G.sprig = s.done();
  G.disc = new Geo().quad([-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0], 0, [0, 0, 1]).done(); // 彩球用的方片
  G.rim = new Geo().lathe([[.985, -1], [1.0, -.96], [1.0, -.1], [.992, 0]], 90).done(); G.mound = new Geo().lathe([[9.6, -1.1], [8.6, -.72], [7.3, -.38], [5.9, -.14], [4.6, -.04], [2.4, 0], [0, .01]], 64).done(); G.core = new Geo().lathe([[1, 0], [.86, .16], [.60, .42], [.32, .70], [0, 1]], 24).done();
  // 五角星
  const st = new Geo(), pt = i => { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? .24 : .6; return [Math.cos(a) * r, Math.sin(a) * r, 0]; };
  for (let i = 0; i < 10; i++) { st.tri(pt(i), pt(i + 1), [0, 0, .2]); st.tri(pt(i + 1), pt(i), [0, 0, -.2]); }
  G.star = st.done();
  // 玫瑰：一层层往外翻的花瓣
  const ro = new Geo();
  [[3, .10, .34, .5, 0], [4, .20, .32, .42, .4], [5, .31, .27, .3, .9], [6, .42, .2, .16, 1.5]].forEach(([n, r, h, up, o]) => { for (let i = 0; i < n; i++) { const c = i / n * TAU + o, half = TAU / n * .62, S = 5, f = (u, v) => { const a = c + (u - .5) * 2 * half, b = Math.sin(u * Math.PI), rr = r * (.55 + .5 * v) + v * v * (1 - up) * .09; return [Math.cos(a) * rr, h * v * (.6 + .4 * b) + up * .12, Math.sin(a) * rr]; };
    nm = (u, v) => { const a = c + (u - .5) * 2 * half; return norm([Math.cos(a) * .75, .35 + v * .5, Math.sin(a) * .75]); }, put = (u, v) => ro.v(f(u, v), nm(u, v), v); for (let j = 0; j < S; j++) for (let k = 0; k < 2; k++) { const a = j / S, b = (j + 1) / S, p = k / 2, q = p + .5; put(a, p); put(b, p); put(b, q); put(a, p); put(b, q); put(a, q); } } });
  G.rose = ro.done();
}

const sprigTex = (() => { // 左半边是松枝侧面，右半边是从枝头看过去的一圈针叶；红色存明暗，绿色存结霜的程度
  const c = document.createElement('canvas'), W = small ? 512 : 1024, H = c.height = W / 2; c.width = W; const x = c.getContext('2d'), k = H / 512; x.lineCap = 'round';
  const nd = (x0, y0, a, L, w, v) => { const n = 5; for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1.15) / n, f = t => [x0 + Math.cos(a + t * .12) * L * t, y0 + Math.sin(a + t * .12) * L * t], p = f(t0), q = f(Math.min(1, t1)), lum = clamp(v * (.42 + .62 * t0)), fr = clamp((t0 - .55) * 1.8) * (.4 + .6 * v); x.strokeStyle = `rgb(${lum * 255 | 0},${fr * 255 | 0},0)`; x.lineWidth = w * (1.15 - t0 * .75); x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(q[0], q[1]); x.stroke(); } };
  x.save(); x.beginPath(); x.rect(0, 0, H, H); x.clip(); x.strokeStyle = 'rgb(70,0,0)'; x.lineWidth = 9 * k; x.beginPath(); x.moveTo(H / 2, H); x.lineTo(H / 2, H * .10); x.stroke();
  for (let i = 0; i < 300; i++) { const t = i / 300, y = H * (.985 - t * .90), sd = i % 2 ? 1 : -1, L = H * (.44 - .27 * t) * rnd(.78, 1.04), a = -Math.PI / 2 + sd * rnd(.55, .98) * (1 - t * .35); nd(H / 2 + sd * 2 * k, y, a, L, rnd(3.4, 5.2) * k, rnd(.5, 1)); } for (let i = 0; i < 12; i++) nd(H / 2, H * .13, -Math.PI / 2 + rnd(-.5, .5), H * rnd(.08, .125), 5 * k, 1); x.restore();
  x.save(); x.beginPath(); x.rect(H, 0, H, H); x.clip(); for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 44; i++) { const a = i / 44 * TAU + rnd(-.06, .06); nd(H * 1.5 + Math.cos(a) * 6 * k, H / 2 + Math.sin(a) * 6 * k, a, H * [.485, .38, .24][ring] * rnd(.82, 1), rnd(5, 7) * k, rnd(.45, .8) + ring * .12); } x.restore();
  return texFrom(c); })();

// 一批同样形状的实例，每个 18 个数：位置 3、缩放 3、旋转 4、颜色 3、副色 3、发光、出场次序
class Batch { constructor(geo, mat, cap) { this.geo = geo; this.mat = mat; this.cap = cap; this.n = 0; this.a = new Float32Array(cap * 18); this.dirty = true; this.b = gl.createBuffer(); this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, geo.b); [[0, 3, 0], [1, 3, 12], [2, 1, 24]].forEach(([l, s, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, 28, o); });
    gl.bindBuffer(gl.ARRAY_BUFFER, this.b); gl.bufferData(gl.ARRAY_BUFFER, this.a.byteLength, gl.DYNAMIC_DRAW); [[3, 3, 0], [4, 3, 12], [5, 4, 24], [6, 3, 40], [7, 3, 52], [8, 2, 64]].forEach(([l, s, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, s, gl.FLOAT, false, 72, o); gl.vertexAttribDivisor(l, 1); }); gl.bindVertexArray(null); }
  add(p, s, r, c, d = c, e = 0, h = -1) { if (this.n >= this.cap) return; const o = this.n++ * 18, a = this.a, z = typeof s === 'number' ? [s, s, s] : s; a.set(p, o); a.set(z, o + 3); a.set(r, o + 6); a.set(c, o + 10); a.set(d, o + 13); a[o + 16] = e; a[o + 17] = h; this.dirty = true; }
  // 按朝向分成几瓣：只画朝着镜头的，近的先画。背面被树芯挡住，不用画
  split(ang, n = 16) { const N = this.n, o = Array.from({ length: N }, (_, i) => [Math.floor(((ang[i] / TAU) % 1 + 1) % 1 * n), i]).sort((a, b) => a[0] - b[0]), c = new Float32Array(this.a.length); o.forEach(([, i], j) => c.set(this.a.subarray(i * 18, i * 18 + 18), j * 18)); this.a = c; this.sec = []; for (let q = 0; q < n; q++) { const a = o.findIndex(x => x[0] === q), m = o.filter(x => x[0] === q).length; if (m) this.sec.push([a, m, (q + .5) / n * TAU]); } this.dirty = true; }
  drawSec(cam, k, all) { if (this.dirty) { gl.bindBuffer(gl.ARRAY_BUFFER, this.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.a.subarray(0, this.n * 18)); this.dirty = false; } gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.b);
    for (const [a, m, g] of this.sec.map(s => [s[0], s[1], Math.cos(s[2] - cam)]).filter(s => all || s[2] > -.22).sort((x, y) => y[2] - x[2])) { const o = a * 72; gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 72, o); gl.vertexAttribPointer(4, 3, gl.FLOAT, false, 72, o + 12); gl.vertexAttribPointer(5, 4, gl.FLOAT, false, 72, o + 24); gl.vertexAttribPointer(6, 3, gl.FLOAT, false, 72, o + 40); gl.vertexAttribPointer(7, 3, gl.FLOAT, false, 72, o + 52); gl.vertexAttribPointer(8, 2, gl.FLOAT, false, 72, o + 64); gl.drawArraysInstanced(gl.TRIANGLES, 0, this.geo.n, Math.ceil(m * k)); } }
  draw(k = 1) { if (!this.n) return; if (this.dirty) { gl.bindBuffer(gl.ARRAY_BUFFER, this.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.a.subarray(0, this.n * 18)); this.dirty = false; } gl.bindVertexArray(this.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, this.geo.n, Math.ceil(this.n * k)); }
  free() { gl.deleteBuffer(this.b); gl.deleteVertexArray(this.vao); } }
// 一批光点
class Dots { constructor(cap) { this.cap = cap; this.n = cap; this.p = new Float32Array(cap * 3); this.c = new Float32Array(cap * 3); this.s = new Float32Array(cap * 4); this.v = new Float32Array(cap * 3); this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    this.b = [[this.p, 3], [this.c, 3], [this.s, 4], [this.v, 3]].map(([a, k], i) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, k, gl.FLOAT, false, 0, 0); return b; }); gl.bindVertexArray(null); }
  up(...w) { const A = [this.p, this.c, this.s, this.v], K = [3, 3, 4, 3]; for (const i of w) { gl.bindBuffer(gl.ARRAY_BUFFER, this.b[i]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, A[i].subarray(0, this.n * K[i])); } }
  draw(k = 1) { if (!this.n) return; gl.bindVertexArray(this.vao); gl.drawArraysInstanced(gl.POINTS, 0, this.n, k); }
  free() { this.b.forEach(b => gl.deleteBuffer(b)); gl.deleteVertexArray(this.vao); } }

// ---------- 目标形状 ----------
function heartPt(cx, cy, k) { // 心形体积，越靠边越密
  const t = rnd(TAU), r = Math.pow(Math.random(), .32), s = Math.sin(t), x = 16 * s * s * s, y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
  return [cx + x * r * k, cy + (y * r + 2) * k, (Math.random() - .5) * 9 * k * Math.sqrt(Math.max(0, 1.05 - r * r))]; }
function textPts(str, n, width, cy, depth = .35) {
  const c = document.createElement('canvas'), W = c.width = 640, H = c.height = 260, x = c.getContext('2d', { willReadFrequently: true });
  x.font = '200px "ZCOOL KuaiLe", "Times New Roman", serif'; const m = x.measureText(str).width; x.font = `${Math.floor(200 * Math.min(1, 600 / m))}px "ZCOOL KuaiLe", "Times New Roman", serif`;
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(str, W / 2, H / 2);
  const d = x.getImageData(0, 0, W, H).data, hit = [], edge = [], A = (i, j) => d[(j * W + i) * 4 + 3] > 120;
  for (let j = 2; j < H - 2; j += 2) for (let i = 2; i < W - 2; i += 2) if (A(i, j)) { hit.push(i, j); if (!A(i - 3 < 0 ? 0 : i - 3, j) || !A(i + 3, j) || !A(i, Math.max(0, j - 3)) || !A(i, Math.min(H - 1, j + 3))) edge.push(i, j); }
  const o = new Float32Array(n * 3), k = width / W;
  for (let i = 0; i < n; i++) { const S = edge.length && Math.random() < .5 ? edge : hit, q = (Math.random() * S.length / 2 | 0) * 2; o[i * 3] = (S[q] + rnd(-1, 1) - W / 2) * k; o[i * 3 + 1] = cy - (S[q + 1] + rnd(-1, 1) - H / 2) * k; o[i * 3 + 2] = (Math.random() - .5) * depth; }
  return o; }
const shell = (r0, r1) => { const z = rnd(-1, 1), a = rnd(TAU), q = Math.sqrt(1 - z * z), r = Math.cbrt(rnd(r0 ** 3, r1 ** 3)); return [Math.cos(a) * q * r, z * r * .8, Math.sin(a) * q * r]; };
function armPt(rMax, tilt) { const u = Math.pow(Math.random(), .62), r = .35 + u * rMax, arm = (Math.random() * 4 | 0) * TAU / 4, a = arm + r * .52 + gauss() * (.5 / (1 + r * .25)); const x = Math.cos(a) * r, z = Math.sin(a) * r, y = gauss() * .5 * Math.exp(-r * .22) + gauss() * .09; const c = Math.cos(tilt), s = Math.sin(tilt); return [x, y * c - z * s, y * s + z * c]; }

const TREE_Y = -4.1, TREE_H = 8.3, TREE_R = 3.65;
const treeR = h => TREE_R * Math.pow(1 - h, .9) * (1.1 - .24 * ((h * 7) % 1)) + .04;
function hPick() { let h; do h = Math.random(); while (Math.random() > 1 - h * .93); return h; }
function helixTree(u, o) { const h = u * .985, a = u * TAU * 7.5, r = treeR(Math.floor(h * 7) / 7 + .02 > h ? h : h) * .2 + TREE_R * Math.pow(1 - h, .9) * .9 + .16; o[0] = Math.cos(a) * r; o[1] = TREE_Y + .15 + h * TREE_H; o[2] = Math.sin(a) * r; }
function helixCake(u, o) { const a = u * TAU * 4, r = 3.75 - u * 1.5; o[0] = Math.cos(a) * r; o[1] = -3.1 + u * 5.4 + Math.sin(a * 2) * .12; o[2] = Math.sin(a) * r; }

// ---------- 场景 ----------
const SCENES = {
  tree:   { n: '圣诞奇境', d: '彩球与礼盒挂满松枝，张手让整棵树散成星尘。', opt: { pal: 'pine', bg: 'deep', body: 'solid', gifts: 'tree' }, track: 0, lines: { gather: '雪落松枝', burst: '满天星尘', heart: '心意绽放' } },
  romance: { n: '浪漫星旋圣诞树', d: '一支光笔盘旋而上，画出整棵树；张手化作流动的星河。', opt: { pal: 'pine', bg: 'stage', body: 'solid', gifts: 'tree' }, track: 1, lines: { gather: '光画出来的树', burst: '星河流过', heart: '把心意捧出来' } },
  galaxy: { n: '星河圣诞树', d: '三二一，烟花升空，树下的旋臂星河缓缓转动。', opt: { pal: 'ice', bg: 'aurora', body: 'dots', gifts: 'burst' }, track: 2, lines: { gather: '星河托起一棵树', burst: '旋臂展开', heart: '心意绽放' } },
  year:   { n: '跨年倒计时烟花秀', d: '北京时间在夜空里走字，张开手掌，烟花就开在手边。', opt: { pal: 'gold', bg: 'deep', auto: 'some' }, track: 3, lines: { gather: '等零点', burst: '满江烟火', heart: '一起跨年' } },
  lights: { n: '跨年烟火', d: '倒数三秒，点亮桥边的大字，让整条江都开满烟花。', opt: { pal: 'ember', bg: 'warm', auto: 'some' }, track: 3, lines: { gather: '点亮新的一年', burst: '整条江都亮了', heart: '新年快乐' } },
  car:    { n: '特斯拉圣诞树', d: '选你的车型、车漆和贴花，霓虹光带绕成车顶的圣诞树。', opt: { pal: 'ice', bg: 'wine', model: 'yj', paint: 'white', decal: 'none' }, track: 0, lines: { gather: '停在星光下', burst: '连车带树，散成星尘', heart: '爱车，也爱你' } },
  fsd:    { n: 'FSD 城市巡航', d: '从北京开到上海再到广州，遇红灯会停，遇慢车会超。', opt: { pal: 'gold', bg: 'deep', model: 'yj', paint: 'white', decal: 'none', speed: 'mid' }, track: 1, lines: { gather: '出发', burst: '城市化作星海', heart: '一路平安' } },
  cake:   { n: '生日奇境', d: '点上蜡烛，许个愿，再一口气吹灭。', opt: { pal: 'candy', bg: 'wine', cake: 'cream', candles: 6 }, track: 4, lines: { gather: '先许个愿', burst: '愿望飞起来了', heart: '生日快乐' } },
};
const nextYear = () => new Date(Date.now() + 480 * 6e4).getUTCFullYear() + 1; // 北京时间
const bj = () => new Date(Date.now() + 480 * 6e4);
const showYear = () => bj().getUTCMonth() === 0 && bj().getUTCDate() < 8 ? nextYear() - 1 : nextYear(); // 新年头一周仍显示当年
const yearAt = () => Date.UTC(nextYear(), 0, 1) - 480 * 6e4;

let S = null; // 当前场景
function freeScene(s) { if (!s) return; s.stat.concat(Object.values(s.dyn), Object.values(s.live || {})).forEach(b => b.free()); s.dots.free(); }

function helixRomance(u, o) { const h = u * .985, a = u * TAU * 4.6 + 1, r = TREE_R * Math.pow(1 - h, .9) * 1.1 + .2; o[0] = Math.cos(a) * r; o[1] = TREE_Y + .3 + h * TREE_H; o[2] = Math.sin(a) * r; }
function riverPt(x, oy, oz, o) { o[0] = x; o[1] = Math.sin(x * .3 + .7) * 2.2 + oy; o[2] = Math.cos(x * .22) * 2.6 - 1.5 + oz; } // 弯弯的一条星河
function bridgePt() { // 挂满灯串的大桥：主缆、吊索、桥面、桥塔
  const px = 7.4, deck = -2.35, top = 2.9, cab = x => { x = Math.abs(x); return x < px ? deck + .45 + (top - deck - .45) * (x / px) ** 2 : top - (top - deck - .2) * (x - px) / 8; }, m = Math.random(), z = Math.random() < .5 ? -2.4 : -3.6;
  if (m < .34) { const x = rnd(-15.2, 15.2); return [x, cab(x) + rnd(-.03, .03), z]; }
  if (m < .66) { const x = Math.round(rnd(-15, 15) / .62) * .62; return [x, lerp(deck, cab(x), Math.round(Math.random() * 14) / 14), z]; }
  if (m < .86) return [Math.round(rnd(-17, 17) * 6) / 6, deck + (Math.random() < .5 ? 0 : -.16), z];
  return [(Math.random() < .5 ? -px : px) + (Math.random() < .5 ? -.2 : .2), lerp(-3.1, top + .3, Math.random()), z]; }
// 天上的倒计时：每颗光点固定属于某一位数字，只有变了的那一位会重新排
const GLYPH = {};
function glyph(ch) {
  if (GLYPH[ch]) return GLYPH[ch]; const c = document.createElement('canvas'), W = c.width = 140, H = c.height = 200, x = c.getContext('2d', { willReadFrequently: true }); x.font = '172px "ZCOOL KuaiLe", "Times New Roman", serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(ch, W / 2, H / 2, 128);
  const d = x.getImageData(0, 0, W, H).data, o = []; for (let j = 0; j < H; j += 2) for (let i = 0; i < W; i += 2) if (d[(j * W + i) * 4 + 3] > 120) o.push([(i - W / 2) / H, (H / 2 - j) / H]); return GLYPH[ch] = o; }
const leftSec = () => Math.max(0, Math.ceil((yearAt() - Date.now()) / 1000)), pad2 = n => String(n).padStart(2, '0');
const clockStr = () => { const s = leftSec(); return `${pad2(Math.floor(s / 3600) % 24)}:${pad2(Math.floor(s / 60) % 60)}:${pad2(s % 60)}`; };
function setClock(s, str) {
  const { slot, j, str: old } = s.clock; if (str === old) return; s.clock.str = str; const G0 = s.tgt.gather, sz = 2.75, X = [-1.72, -1.06, -.6, -.14, .52, .98, 1.44, 2.1].map(v => (v - .19) * sz), pts = [...str].map(glyph), ch = [...str].map((c, i) => c !== old[i]);
  for (let i = 0; i < s.N; i++) { const k = slot[i]; if (k < 0 || !ch[k]) continue; const p = pts[k][j[i] * pts[k].length | 0]; G0[i * 3] = X[k] + p[0] * sz; G0[i * 3 + 1] = 2.2 + p[1] * sz; } }
function stageRim(st, s, R) { s.stageR = R; s.base = [s.mirror - .5, R, R * 2.1]; const Q = [0, 0, 0, 1], F = s.mirror, a = st(G.rim, 23, 1), b = st(G.rim, 5, 2); a.noMir = b.noMir = true; a.add([0, F, 0], [R, .55, R], Q, [.05, .045, .05], [0, 0, 0], 0, .02); b.add([0, F - .07, 0], [R * 1.004, .07, R * 1.004], Q, s.pal.ring, [0, 0, 0], .55, .02); b.add([0, F - .43, 0], [R * 1.004, .035, R * 1.004], Q, s.pal.ring, [0, 0, 0], .3, .02); } // 圆形舞台的边
// 树下的小熊和雪人
function friends(s, st, Q0) {
  const F = TREE_Y - .12, sph = st(G.sph, 0, 40), eye = st(G.sph, 2, 12), cone = st(G.cone, 0, 6), cyl = st(G.cyl, 0, 6), fur = [.86, .79, .7], cream = [.95, .9, .83], red = hex('c3202b'), white = [.95, .95, .95], black = [.02, .02, .025];
  const at = (x, z, k, yaw) => { const q = qAxis([0, 1, 0], yaw), c = Math.cos(yaw), n = Math.sin(yaw); return (b, p, sc, col, rot = Q0) => b.add([x + (p[0] * c + p[2] * n) * k, F + p[1] * k, z + (-p[0] * n + p[2] * c) * k], sc.map(v => v * k), qMul(q, rot), col, col, 0, .45); };
  let m = at(-3.05, 2.75, 1.05, -.25); // 小熊：坐着，圣诞帽，红围巾
  m(sph, [0, .72, 0], [1.25, 1.4, 1.1], fur); m(sph, [0, .7, .28], [.85, .95, .7], cream); m(sph, [0, 1.72, .04], [1.2, 1.06, 1.04], fur); m(sph, [0, 1.58, .46], [.52, .4, .36], cream);
  for (const e of [-1, 1]) { m(sph, [e * .48, 2.13, 0], [.4, .4, .24], fur); m(sph, [e * .48, 2.13, .08], [.24, .24, .16], [.8, .5, .48]); m(sph, [e * .6, .92, .24], [.4, .78, .4], fur, qAxis([0, 0, 1], e * .55)); m(sph, [e * .46, .2, .55], [.48, .5, .72], fur); m(sph, [e * .46, .22, .9], [.3, .32, .12], cream); m(eye, [e * .24, 1.8, .49], [.12, .15, .1], black); m(sph, [e * .4, 1.6, .42], [.2, .12, .1], [.9, .5, .48]); }
  m(eye, [0, 1.67, .64], [.17, .12, .1], black); m(sph, [0, 1.2, .03], [1.08, .3, .98], red); m(sph, [.3, .92, .56], [.24, .62, .14], red, qAxis([0, 0, 1], .16));
  m(cone, [.1, 2.58, -.02], [1.15, .95, 1.15], red, qAxis([0, 0, 1], -.3)); m(sph, [-.02, 2.2, 0], [.96, .22, .9], white, qAxis([0, 0, 1], -.2)); m(sph, [.42, 3.06, 0], [.26, .26, .26], white);
  m = at(3.15, 2.3, .8, .35); // 雪人
  m(sph, [0, .55, 0], [1.3, 1.2, 1.3], white); m(sph, [0, 1.4, 0], [.96, .92, .96], white); m(sph, [0, 2.08, 0], [.7, .68, .7], white); m(cone, [0, 2.08, .5], [.16, .42, .16], hex('ee7a22'), qAxis([1, 0, 0], Math.PI / 2));
  for (const e of [-1, 1]) { m(eye, [e * .13, 2.2, .31], [.08, .09, .06], black); m(cyl, [e * .42, 1.5, 0], [.03, .62, .03], hex('5a3a22'), qAxis([0, 0, 1], -e * 1.05)); } for (const y of [1.25, 1.52]) m(eye, [0, y, .47], [.1, .1, .07], black);
  m(sph, [0, 1.77, 0], [.8, .2, .8], hex('2c7a4c')); m(sph, [-.22, 1.55, .4], [.17, .5, .1], hex('2c7a4c'), qAxis([0, 0, 1], -.2)); m(cyl, [0, 2.36, 0], [.44, .05, .44], black); m(cyl, [0, 2.38, 0], [.29, .42, .29], black); m(cyl, [0, 2.42, 0], [.3, .09, .3], red);
}

function buildScene(id, opt) {
  if (id === 'car' || id === 'fsd') return buildDrive(id, opt);
  const pal = PAL[opt.pal] || PAL.pine, s = { id, opt, pal, stat: [], dyn: {}, orn: [], halfW: 4.5, halfH: 5.5, cy: 0, hSeg: null }, city = s.city = id === 'year' || id === 'lights', rom = id === 'romance';
  const N = Math.round((city ? 17000 : 27000) * DENS), T = { gather: new Float32Array(N * 3), burst: new Float32Array(N * 3), heart: new Float32Array(N * 3) };
  const D = s.dots = new Dots(N); s.N = N; s.tgt = T; s.k = new Float32Array(N); s.delay = new Float32Array(N);
  const role = new Uint8Array(N), put = (a, i, p) => { a[i * 3] = p[0]; a[i * 3 + 1] = p[1]; a[i * 3 + 2] = p[2]; };
  const isTree = s.tree = id === 'tree' || id === 'galaxy' || rom, solid = isTree ? opt.body !== 'dots' : id === 'cake' && opt.cake !== 'dots';
  const nH = city ? 0 : Math.round(N * .10), nA = Math.round(N * (id === 'lights' ? .42 : city ? .22 : .2)); // 光带、四周的星尘
  s.hSeg = [0, nH]; s.helix = id === 'cake' ? helixCake : rom ? helixRomance : helixTree; s.ambAt = N - nA;
  if (id === 'year') s.clock = { slot: new Int8Array(N).fill(-1), j: new Float32Array(N), str: '' };
  if (rom) { s.puff = new Float32Array(N * 3); s.river = new Float32Array(N * 2); }
  const digits = id === 'lights' ? textPts(String(showYear()), N, 10.4, .75) : null, q = [0, 0, 0];
  const TI = [[2.55, -3.2, 1.55], [1.85, -1.65, 1.3], [1.18, -.35, 1.05]]; // 蛋糕三层：半径、底、高
  const bursts = [[-4.6, 2.6, -1, 2.5], [4.7, 2.2, -1.5, 2.6], [0, 3.6, -2, 3], [-2.2, .2, .8, 1.7], [2.7, .1, .6, 1.6]];
  for (let i = 0; i < N; i++) {
    const helix = i < nH, amb = i >= N - nA; let sz = .045 + .07 * Math.pow(Math.random(), 5), fl = 0, tw = .75; s.k[i] = 5 + 15 * Math.random();
    role[i] = Math.random() < .55 ? 0 : 1 + (Math.random() * 5 | 0);
    let g, b, h = amb && Math.random() < (city ? .4 : .25) ? null : heartPt(0, city ? 1.6 : id === 'cake' ? -.6 : -.3, city ? .2 : id === 'cake' ? .22 : .25);
    if (helix) { s.helix(i / nH, q); g = q.slice(); role[i] = 6; sz = .05 + Math.random() * .035; tw = .3; }
    else if (amb) { const far = shell(6, 15); if (city) far[1] = Math.abs(far[1]) * .8 - 2.6; g = far; role[i] = 7; sz = .04 + .09 * Math.pow(Math.random(), 4);
      if (isTree && Math.random() < .45) { const a = rnd(TAU), r = Math.pow(Math.random(), .7) * 7.5; g = [Math.cos(a) * r, TREE_Y - .1 + Math.random() * .22, Math.sin(a) * r]; }
      if (id === 'galaxy' && Math.random() < .85) { g = armPt(8.5, 0); g[1] = TREE_Y - .15 + g[1] * .8; role[i] = Math.random() < .5 ? 6 : 2 + (Math.random() * 4 | 0); }
      if (id === 'lights' && Math.random() < .84) { g = bridgePt(); role[i] = Math.random() < .8 ? 6 : 9; sz = .05 + Math.random() * .03; tw = .4; h = g; }
    } else if (isTree) { const t = hPick(), a = rnd(TAU), r = treeR(t) * (solid ? .98 + .08 * Math.random() : Math.sqrt(rnd(.35, 1.08))); g = [Math.cos(a) * r, TREE_Y + t * TREE_H + rnd(-.05, .05), Math.sin(a) * r]; if (solid) role[i] = Math.random() < .5 ? 6 : 1 + (Math.random() * 5 | 0); }
    else if (id === 'cake') { const L = Math.random(), [r, y, hh] = TI[L < .5 ? 0 : L < .8 ? 1 : 2], a = rnd(TAU); if (Math.random() < .72) g = [Math.cos(a) * r * 1.02, y + Math.random() * hh, Math.sin(a) * r * 1.02]; else { const rr = Math.sqrt(Math.random()) * r; g = [Math.cos(a) * rr, y + hh + .03, Math.sin(a) * rr]; } if (Math.random() < .5) role[i] = 8; }
    else if (s.clock) { let k = Math.random() * 6.4; k = k >= 6 ? (k < 6.2 ? 2 : 5) : [0, 1, 3, 4, 6, 7][k | 0]; s.clock.slot[i] = k; s.clock.j[i] = Math.random(); g = [0, 2.3, (Math.random() - .5) * .3]; role[i] = Math.random() < .7 ? 6 : 9; tw = .5; sz *= .9; }
    else { g = [digits[i * 3], digits[i * 3 + 1], digits[i * 3 + 2]]; role[i] = Math.random() < .7 ? 6 : 9; tw = .55; sz *= .95; }
    if (id === 'galaxy') b = armPt(11, .5); else if (rom) { const wide = Math.random() < .2, x = rnd(-16, 16), oy = gauss() * (wide ? 3.4 : .62), oz = gauss() * (wide ? 4 : 1.3); s.river[i * 2] = oy; s.river[i * 2 + 1] = oz; riverPt(x, oy, oz, q); b = q.slice(); put(s.puff, i, shell(1.5, 7.5)); } else if (city) { const c = bursts[i % 5], r = shell(c[3] * .86, c[3]); b = [c[0] + r[0], c[1] + r[1] * 1.2, c[2] + r[2]]; if (amb) b = g; else if (Math.random() < .35) { const f = Math.random(); b = [c[0] + r[0] * f, c[1] + r[1] * f * 1.2, c[2] + r[2] * f]; } }
    else b = shell(1.6, 12.5);
    if (Math.random() < .010) { sz = rnd(.16, .27); fl = 1; }
    const inH = h && h !== g ? 2 : 0; if (!h) { h = shell(6.5, 14); if (city) h[1] = Math.abs(h[1]) - 1.5; }
    put(T.gather, i, g); put(T.burst, i, b); put(T.heart, i, h); s.delay[i] = clamp((g[1] - TREE_Y) / 9) + Math.random() * .12;
    D.s[i * 4] = sz; D.s[i * 4 + 1] = Math.random(); D.s[i * 4 + 2] = tw; D.s[i * 4 + 3] = fl + inH;
  }
  const amb = [.55, .66, .9], cream = [1, .93, .82];
  for (let i = 0; i < N; i++) { const r = role[i], base = r === 0 ? pal.body[i % 3].map(v => v * 1.7 + .02) : r < 6 ? pal.orn[r - 1] : r === 6 ? pal.ring : r === 7 ? amb : r === 8 ? cream : pal.star, k = r === 6 ? 1.25 : r === 7 ? .7 : 1, l = rnd(.7, 1.25) * k; D.c[i * 3] = base[0] * l; D.c[i * 3 + 1] = base[1] * l; D.c[i * 3 + 2] = base[2] * l; }
  D.up(1, 2); if (s.clock) setClock(s, clockStr());
  s.heartC = [0, city ? 1.6 : id === 'cake' ? -.6 : -.3, 0]; s.gainB = rom ? .7 : city ? .6 : 1; s.gain = id === 'cake' && solid ? .17 : solid ? .62 : city ? .42 : .4;

  const Q0 = [0, 0, 0, 1], st = (geo, mat, cap) => { const b = new Batch(geo, mat, cap); s.stat.push(b); return b; };
  const jit = (c, k = .18) => { const l = 1 + rnd(-k, k); return c.map(v => v * l); };
  if (isTree) {
    s.halfH = 6.3; s.cy = -.2;
    s.glowP = [0, TREE_Y + TREE_H + .4, 0]; s.glowC = scl(pal.star, 1.6); s.floor = [TREE_Y - .12, 6.5];
    if (opt.body === 'solid') {
      st(G.core, 0, 1).add([0, TREE_Y + .35, 0], [TREE_R * .60, TREE_H * .86, TREE_R * .60], Q0, scl(pal.body[2], .16), pal.body[2], 0, .3); // 树芯
      const b = st(G.sprig, 3, Math.round(3900 * (small ? .6 : 1))), angs = [];
      for (let i = 0; i < b.cap; i++) { const h = hPick(), a = rnd(TAU), R = treeR(h), inner = Math.random() < .16, r = R * (inner ? .3 : rnd(.40, .64)), L = clamp(R * (inner ? .7 : 1.04) - r + .12, .26, 1.7), up = h > .93 ? 1.4 : rnd(-.22, .26) + h * .35, d = norm([Math.cos(a + rnd(-.2, .2)), up, Math.sin(a + rnd(-.2, .2))]);
        b.add([Math.cos(a) * r, TREE_Y + .25 + h * (TREE_H - .3), Math.sin(a) * r], [L * 1.12, L, L * 1.12], qMul(qFromY(d), qAxis([0, 1, 0], rnd(TAU))), jit(pal.body[i % 3], .25), pal.frost, 0, Math.min(.98, h + Math.random() * .06)); angs.push(a); }
      b.split(angs);
      st(G.stick, 0, 1).add([0, TREE_Y - .75, 0], [.34, 4.4, .34], Q0, hex('4a2c18'), hex('4a2c18'), 0, .02);
    } else if (opt.body === 'cubes') {
      const b = st(G.cube, 0, Math.round(3000 * (small ? .65 : 1)));
      for (let i = 0; i < b.cap; i++) { const h = hPick(), a = rnd(TAU), r = treeR(h) * Math.sqrt(rnd(.45, 1.02)), z = rnd(.1, .27) * (1 - h * .45), glow = Math.random() < .13; b.add([Math.cos(a) * r, TREE_Y + .1 + h * TREE_H, Math.sin(a) * r], z, qAxis([0, 1, 0], -a + rnd(-.15, .15)), glow ? jit(pal.orn[i % 5]) : jit(pal.body[i % 3], .3), pal.frost, glow ? .5 : .03, h * .95); }
    } else s.floor[1] = 5.5;
  }
  if (id === 'cake') {
    s.cy = -.75; s.floor = [-3.42, 7]; s.halfW = 4.1; s.halfH = 4.7;
    const crm = [.92, .84, .74], tint = pal.orn[0], icing = pal.orn[1], mixc = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
    st(G.cyl, 2, 2).add([0, -3.42, 0], [3.35, .16, 3.35], Q0, mixc(crm, pal.star, .4), crm, 0, 0);
    if (opt.cake !== 'dots') {
      const body = st(G.cyl, 0, 3), dol = st(G.dollop, 0, 420), drip = st(G.sph, 2, 260), pearl = st(G.sph, 2, 360), rose = opt.cake === 'rose';
      const cols = rose ? [crm, crm, crm] : [mixc(crm, tint, .55), crm, mixc(crm, tint, .3)];
      TI.forEach(([r, y, h], t) => { const H = .1 + t * .28; body.add([0, y, 0], [r, h, r], Q0, cols[t], crm, 0, H);
        const ring = (n, rr, yy, f) => { for (let i = 0; i < n; i++) f(i / n * TAU, rr, yy, i); };
        ring(Math.round(r * 13), r + .02, y - .02, (a, R, Y) => dol.add([Math.cos(a) * R, Y, Math.sin(a) * R], [.34, .26, .34], Q0, crm, crm, 0, H));
        if (rose) { const ro = s.stat.find(b => b.geo === G.rose) || st(G.rose, 8, 420), rows = Math.round(h / .42); for (let k = 0; k < rows; k++) ring(Math.round(r * 13), r + .02, y + .3 + k * (h - .32) / Math.max(1, rows - 1) * .86, (a, R, Y, i) => { const A = a + (k % 2) * .5 / r / 2.1, c = jit(mixc(tint, i % 3 ? icing : crm, .15 + .5 * ((i * 7 + k * 3) % 5) / 5), .1); ro.add([Math.cos(A) * R, Y, Math.sin(A) * R], .62, qMul(qFromY(norm([Math.cos(A), .12, Math.sin(A)])), qAxis([0, 1, 0], i * 2.1)), c, c, 0, H); }); }
        else { ring(Math.round(r * 12), r + .01, y + h - .03, (a, R, Y, i) => { const L = .16 + .5 * ((i * 37 % 11) / 11) * h * .8; drip.add([Math.cos(a) * R, Y - L * .8, Math.sin(a) * R], [.2, L * 2, .16], qAxis([0, 1, 0], -a), t === 1 ? mixc(tint, crm, .12) : mixc(crm, [1, 1, 1], .4), crm, 0, H); });
          ring(Math.round(r * 9), r + .03, y + .42, (a, R, Y, i) => pearl.add([Math.cos(a) * R, Y + (i % 2) * .13, Math.sin(a) * R], .11, Q0, pal.orn[i % 5], crm, .04, H)); }
        const rt = t < 2 ? TI[t + 1][0] + .34 : r - .16;
        ring(Math.round(rt * 9), rt, y + h - .01, (a, R, Y, i) => { if (t < 2 && !rose && i % 3 === 0) { (s.berry = s.berry || st(G.berry, 7, 90)).add([Math.cos(a) * R, Y + .42, Math.sin(a) * R], [.42, .46, .42], qMul(qAxis([0, 1, 0], a), qAxis([1, 0, 0], Math.PI - .25)), hex('d81e2c'), hex('2f8a3c'), 0, H); }
          else dol.add([Math.cos(a) * R, Y, Math.sin(a) * R], [.33, .34, .33], Q0, rose ? mixc(crm, tint, .2) : crm, crm, 0, H); }); });
    }
    s.candles = []; const n = opt.candles, top = TI[2][1] + TI[2][2], out = n <= 7 ? n : Math.ceil(n * .66), cb = st(G.stick, 6, 18), wick = st(G.stick, 0, 18);
    for (let i = 0; i < n; i++) { const inn = i >= out, m = inn ? n - out : out, a = (inn ? i - out : i) / m * TAU + (inn ? .4 : 0), r = n === 1 ? 0 : inn ? (m === 1 ? 0 : .36) : .76, p = [Math.cos(a) * r, top, Math.sin(a) * r], h = .85 + (i % 3) * .07; cb.add(p, [.062, h, .062], Q0, [1, .96, .9], pal.orn[(i % 2) * 2], .04, .97); wick.add([p[0], top + h, p[2]], [.012, .09, .012], Q0, [.05, .04, .04], [0, 0, 0], 0, .98); s.candles.push([p[0], top + h + .19, p[2]]); }
    s.lit = true; s.fire = 1; s.glowP = [0, top + 1.2, 0]; s.glowC = [1.7, .9, .36];
  }
  if (city) { s.halfW = 5.6; s.halfH = 5; s.cy = 1; s.water = -3.1; s.sky = skyline(id); if (id === 'lights') { s.halfW = 6; s.cy = .7; } else s.halfW = 6.5; }
  if (id === 'tree') { st(G.mound, 22, 1).add([0, TREE_Y - .13, 0], 1, Q0, [.36, .44, .62], [1, 1, 1], 0, .02); s.stat.unshift(s.stat.pop()); } // 雪地边缘是半透明的，要先画
  if (id === 'cake') s.base = [-3.44, 3.4, 8.6];
  if (rom) { s.mirror = TREE_Y - .12; stageRim(st, s, 7.9); s.cy = -.95; s.halfH = 6.7; friends(s, st, Q0); }

  const aside = b => { const q = Math.hypot(b[0], b[1]) || 1, k = Math.max(1.1, 5.2 / q); return [b[0] * k, b[1] * k, b[2] * .8 - 1]; }; // 比心时让出中间
  // 会飞的装饰：弹簧拉向各自的目标
  const O = (kind, mat, geo, g, sz, b, col, col2, rot, inGather = 1) => { if (!s.dyn[kind]) s.dyn[kind] = new Batch(geo, mat, 220); s.orn.push({ kind, g, b, h: aside(b), sz, col, col2, rot, inG: inGather, p: g.slice(), v: [0, 0, 0], ax: norm([gauss(), gauss() + .2, gauss()]), an: 0, spin: rnd(.3, 1.2) * (Math.random() < .5 ? -1 : 1), k: rnd(5, 12), sc: 1 }); };
  const far = () => { const p = shell(4.6, 11); p[1] *= .85; return p; };
  if (isTree) {
    const gx = opt.gifts, n = Math.round((id === 'tree' ? 215 : 130) * (small ? .7 : 1)), pick = i => pal.orn[i % 5], slots = [];
    for (let i = 0; i < n * 6 && slots.length < n; i++) { const h = hPick() * .95, a = rnd(TAU), r = treeR(h) * 1.02 + (opt.body === 'solid' ? .36 : .18), p = [Math.cos(a) * r, TREE_Y + .3 + h * (TREE_H - .4), Math.sin(a) * r]; if (slots.every(w => Math.hypot(p[0] - w[0], p[1] - w[1], p[2] - w[2]) > .5 * (1 - h * .35))) slots.push([...p, h, a]); }
    slots.forEach(([x, y, z, h, a], i) => { const k = 1 - h * .35, b = far(), t = i % 9, q = qAxis([0, 1, 0], -a), inG = gx === 'burst' ? 0 : 1, gg = gx === 'float' ? b.map(v => v * .95) : [x, y, z], c = pick(i * 3 + 1), c2 = pick(i * 3 + 3);
      if (t < 5) O('ball', 20, G.disc, [x, y - .12, z], rnd(.27, .42) * k, b, pick(i), hex('d8b46a'), q);
      else if (t === 5 || t === 6) O('gift', 1, G.gift, gg, rnd(.24, .34) * k, b, c, c2 === c ? [.9, .88, .8] : c2, q, inG);
      else if (t === 7) O('rock', 21, G.disc, gg, rnd(.28, .4) * k, b, [.82, .88, .95], [1, 1, 1], q, inG);
      else O(i % 2 ? 'oct' : 'cone', 4, i % 2 ? G.oct : G.cone, gg, rnd(.3, .44) * k, b, i % 2 ? pal.star : c, [1, 1, 1], q, inG); });
    if (id === 'tree') for (let i = 0; i < 13; i++) { const a = i / 13 * TAU + rnd(-.12, .12), r = 3.5 + (i % 2) * .75, z = rnd(.8, 1.3), b = far(); O('gift', 1, G.gift, gx === 'float' ? b : [Math.cos(a) * r, TREE_Y - .1 + z * .48, Math.sin(a) * r], z, b, pal.orn[[0, 3, 4, 1, 2][i % 5]], i % 5 === 2 ? pal.orn[0] : pal.orn[2], qAxis([0, 1, 0], rnd(-.5, .5) - a), gx === 'burst' ? 0 : 1); }
    if (rom) for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, near = (x, w) => Math.abs(Math.atan2(Math.sin(a - x), Math.cos(a - x))) < w; if (near(2.42, .5) || near(.6, .42)) continue; const r = 3.3 + (i % 2) * .5, z = rnd(.6, .95), b = far(); O('gift', 1, G.gift, gx === 'float' ? b : [Math.cos(a) * r, TREE_Y - .12 + z * .48, Math.sin(a) * r], z, b, [hex('b98a52'), pal.orn[0], pal.orn[2], hex('2e4a3a')][i % 4], [pal.orn[0], pal.orn[1], pal.orn[1], pal.orn[2]][i % 4], qAxis([0, 1, 0], rnd(-.5, .5) - a), gx === 'burst' ? 0 : 1); }
    O('star', 5, G.star, [0, TREE_Y + TREE_H + .5, 0], 1.05, [0, 7.5, 0], pal.star, pal.star, Q0); s.top = s.orn[s.orn.length - 1];
  }
  if (id === 'cake') for (let i = 0; i < 90 * (small ? .7 : 1); i++) { const near = i < 16, a = i / 16 * TAU, r = near ? 4 + (i % 3) * .5 : 0, z = near ? rnd(.5, .85) : rnd(.22, .5), b = far(), c = pal.orn[i % 5]; const g = near ? [Math.cos(a) * r, -3.35 + z * .48, Math.sin(a) * r] : b;
    if (i % 3) O('ball', 20, G.disc, g, z * .8, b, c, hex('d8b46a'), qAxis([0, 1, 0], a), near ? 1 : 0); else O('gift', 1, G.gift, g, z, b, c, pal.orn[(i + 2) % 5], qAxis([0, 1, 0], a), near ? 1 : 0); }
  return s;
}

const skyTex = {};
function skyline(kind) { // 自己画的江边天际线
  if (skyTex[kind]) return skyTex[kind]; const tall = kind === 'year';
  const c = document.createElement('canvas'), W = c.width = 4096, H = c.height = 384, x = c.getContext('2d'); let sd = 7; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let L = 0; L < 3; L++) { let px = -20; while (px < W) { const w = 26 + r() * 62, h = (tall ? 58 + r() * 92 + (r() < .1 ? 50 : 0) : 84 + r() * 150 + (r() < .16 ? 80 : 0)) * (1 - L * .22) * (.75 + .4 * Math.sin(px * .004 + 1)), y = H - h; x.fillStyle = ['#25345c', '#1d2a4c', '#131c36'][L]; x.fillRect(px, y, w, h);
      if (r() < .3) { x.beginPath(); x.moveTo(px, y); x.lineTo(px + w / 2, y - 14 - r() * 34); x.lineTo(px + w, y); x.fill(); } if (r() < .22) x.fillRect(px + w / 2 - 1, y - 46, 2, 46);
      const warm = r() < .7; for (let j = y + 8; j < H - 6; j += 9) for (let i = px + 5; i < px + w - 6; i += 8) if (r() < .4) { x.fillStyle = warm ? `rgba(255,${190 + r() * 50 | 0},120,${.25 + r() * .7})` : `rgba(150,205,255,${.2 + r() * .6})`; x.fillRect(i, j, 3.4, 4.2); }
      px += w + r() * 10; } }
  const tower = (cx, h, lights) => { x.fillStyle = '#1b2850'; x.beginPath(); x.moveTo(cx - 26, H); x.lineTo(cx - 5, H - h); x.lineTo(cx + 5, H - h); x.lineTo(cx + 26, H); x.fill(); for (let i = 0; i < 46; i++) { const t = i / 46; x.fillStyle = lights; x.globalAlpha = .9 - t * .3; x.fillRect(cx - 5 - t * 21, H - h + t * h, 10 + t * 42, 1.6); } x.globalAlpha = 1; x.fillRect(cx - 1.5, H - h - 44, 3, 44); };
  if (!tall) { tower(1480, 268, '#ffb46a'); tower(2640, 300, '#8fc4ff'); }
  else {
    const ball = (cx, y, q, c) => { const g = x.createRadialGradient(cx - q * .3, y - q * .3, q * .1, cx, y, q); g.addColorStop(0, '#ffd0ec'); g.addColorStop(.5, c); g.addColorStop(1, '#5a1a55'); x.fillStyle = g; x.beginPath(); x.arc(cx, y, q, 0, TAU); x.fill(); };
    x.fillStyle = '#7a4a86'; for (const d of [-22, 0, 22]) { x.beginPath(); x.moveTo(1490 + d * 1.7, H); x.lineTo(1490 + d * .5, H - 130); x.lineTo(1490 + d * .5 + 5, H - 130); x.lineTo(1490 + d * 1.7 + 6, H); x.fill(); } x.fillRect(1487, H - 262, 9, 150); x.fillRect(1490, H - 356, 3, 100); ball(1492, H - 122, 27, '#e34aa6'); ball(1492, H - 238, 17, '#e34aa6'); ball(1492, H - 284, 7, '#ff8fd0'); // 圆球高塔
    const hi = (cx, w, h, top, lit) => { x.fillStyle = '#1c2748'; x.beginPath(); x.moveTo(cx - w, H); x.quadraticCurveTo(cx - w * .9, H - h * .6, cx - top, H - h); x.lineTo(cx + top * .8, H - h - 10); x.quadraticCurveTo(cx + w * .95, H - h * .55, cx + w, H); x.fill(); for (let y = H - h + 8; y < H - 6; y += 7) { const t = (H - y) / h, q = lerp(w, top, t * t) * .82; for (let i = -q; i < q; i += 7) if (r() < .5) { x.fillStyle = lit; x.globalAlpha = .3 + r() * .7; x.fillRect(cx + i, y, 4, 2.6); } } x.globalAlpha = 1; };
    hi(2590, 40, 350, 13, '#ffe2b0'); hi(2712, 34, 296, 22, '#a9d2ff'); x.fillStyle = '#04070f'; x.beginPath(); x.moveTo(2700, H - 286); x.lineTo(2724, H - 290); x.lineTo(2720, H - 262); x.lineTo(2704, H - 262); x.fill(); hi(2480, 28, 262, 5, '#ffd08a'); x.fillStyle = '#ffd08a'; x.fillRect(2479, H - 300, 2, 40); hi(2140, 30, 214, 20, '#ffe9c8'); hi(1700, 28, 190, 18, '#bfe0ff');
  }
  x.fillStyle = '#ffd59a'; for (let i = 0; i < W; i += 22) x.fillRect(i, H - 5, 5, 3);
  return skyTex[kind] = texFrom(c);
}

// ---------- 烟花 ----------
const FW = new Dots(Math.round(9000 * (small ? .55 : 1))); FW.life = new Float32Array(FW.cap); FW.max = new Float32Array(FW.cap); FW.col = new Float32Array(FW.cap * 3); FW.drag = new Float32Array(FW.cap); FW.gr = new Float32Array(FW.cap); let fwHead = 0, fwAlive = false; const rockets = [];
function spark(p, v, col, life, size, drag = 1.3, gr = 1.6) { const i = fwHead = (fwHead + 1) % FW.cap; FW.p.set(p, i * 3); FW.v.set(v, i * 3); FW.col.set(col, i * 3); FW.life[i] = FW.max[i] = life; FW.drag[i] = drag; FW.gr[i] = gr; FW.s[i * 4] = size; FW.s[i * 4 + 1] = Math.random(); FW.s[i * 4 + 2] = .35; FW.s[i * 4 + 3] = 0; fwAlive = true; }
function boom(p, power = 1, kind) {
  const pal = S ? S.pal : PAL.gold, c1 = pal.orn[Math.random() * 5 | 0], c2 = Math.random() < .5 ? pal.ring : pal.orn[Math.random() * 5 | 0], n = Math.round(190 * (small ? .6 : 1) * (.6 + power * .5)); kind = kind || ['ball', 'ball', 'ring', 'willow', 'double', 'heart'][Math.random() * 6 | 0];
  const vivid = c => { const m = Math.max(...c); return c.map(v => Math.pow(v / m, 1.6)); }, sp = 4.2 * power, ax = norm([gauss(), 1 + gauss(), gauss()]), u = norm(cross(ax, [.3, .1, 1])), w = cross(ax, u);
  for (let i = 0; i < n; i++) { let d = shell(.97, 1); d[1] /= .8; let k = sp * rnd(.86, 1.05), life = rnd(1.3, 2.1), gr = 1.5, col = i % 4 ? c1 : c2, dr = 1.35;
    if (kind === 'ring') { const a = i / n * TAU; d = add(scl(u, Math.cos(a)), w, Math.sin(a)); k = sp * rnd(.97, 1.03); }
    if (kind === 'willow') { k *= .78; life = rnd(2.2, 3.3); gr = 1.9; col = pal.ring; dr = 1; }
    if (kind === 'double' && i % 3 === 0) { k *= .48; col = c2; }
    if (kind === 'heart') { const h = heartPt(0, 0, 1), t = i / n * TAU, q = Math.sin(t); d = [q * q * q, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 2) / 16, h[2] * .01]; k = sp * .95; gr = 1; }
    spark(p, scl(d, k), scl(vivid(col), rnd(.6, 1.1)), life, rnd(.09, .15), dr, gr); }
  spark(p, [0, 0, 0], [1.3, 1.1, .85], .2, .9 * power, 0, 0); FX.boom(power);
}
function launch(x, y, z = rnd(-3.5, -.5)) { rockets.push({ p: [x + rnd(-.6, .6), S && S.water !== undefined ? S.water : -4.5, z], to: [x, y, z], t: 0, d: rnd(.75, 1.05) }); }
function fwStep(dt) {
  for (let i = rockets.length; i--;) { const r = rockets[i]; r.t += dt / r.d; const e = 1 - (1 - Math.min(1, r.t)) ** 2, p = r.p.map((v, k) => lerp(v, r.to[k], e)); spark(p, [gauss() * .2, -.6, gauss() * .2], scl(S.pal.ring, 1.2), .45, .1, 2, .6); if (r.t >= 1) { rockets.splice(i, 1); boom(r.to, rnd(.75, 1.2)); } }
  if (!fwAlive) return; let any = false; const { p, v, c, life, max, col, drag, gr } = FW;
  for (let i = 0; i < FW.cap; i++) { if (life[i] <= 0) { continue; } any = true; life[i] -= dt; const o = i * 3, f = Math.exp(-drag[i] * dt); if (life[i] <= 0) { c[o] = c[o + 1] = c[o + 2] = 0; p[o + 1] = -999; continue; }
    v[o] *= f; v[o + 1] = v[o + 1] * f - gr[i] * dt; v[o + 2] *= f; p[o] += v[o] * dt; p[o + 1] += v[o + 1] * dt; p[o + 2] += v[o + 2] * dt; const t = life[i] / max[i], b = t * t * (3 - 2 * t) * 1.5; c[o] = col[o] * b; c[o + 1] = col[o + 1] * b; c[o + 2] = col[o + 2] * b; }
  FW.up(0, 1, 2, 3); fwAlive = any;
}

// ---------- 亮点：树顶星、烛火 ----------
const GL = new Dots(128);
function glints(t) { let n = 0; const put = (p, c, s, k = 0, fx = 0) => { GL.p.set(p, n * 3); GL.c.set(c, n * 3); GL.s.set([s, fx ? -1 : .3, 0, k], n * 4); n++; };
  if (S.top && S.top.sc > .05) put(S.top.p, scl(S.pal.star, .42 * S.top.sc), 2.6 * S.top.sc, 1);
  if (S.sprites && uS > -1) for (const [p, c, z, fx] of S.sprites) if (n < 120) put(p, c, z, 0, fx);
  if (S.lights) { const f = smooth(uS * 1.4 - .4); if (f > .02) { for (const p of S.lights.head) put(p, scl([1.3, 1.25, 1.15], (S.lamp[0] > 1.5 ? .16 : .05) * f * S.lamp[0]), .55, 1); if (S.lamp[1] > 1) for (const p of S.lights.tail) put(p, scl([1.5, .08, .06], (S.lamp[1] > 1 ? .16 : 0) * f * S.lamp[1]), .5); } }
  if (S.candles) { const f = S.fire * smooth(uS) * Math.min(1, Math.pow(5 / S.candles.length, .8)), z = Math.min(1, Math.pow(6 / S.candles.length, .3)); if (f > .02) S.candles.forEach((p, i) => { const w = 1 + .14 * Math.sin(t * 11 + i * 3) + .08 * Math.sin(t * 23 + i), x = p[0] + Math.sin(t * 7 + i * 2) * .012; put([x, p[1], p[2]], [2.4 * f, 1.1 * f, .3 * f], .5 * w * z); put([x, p[1] + .07 * w, p[2]], [2.2 * f, 1.3 * f, .5 * f], .3 * w * z); put([x, p[1] - .05, p[2]], [1.8 * f, 1.5 * f, 1 * f], .24); }); }
  if (intro && intro.kind === 'pen' && intro.t > 1.5 && intro.t < 5.1) { helixRomance(clamp((intro.t - 1.6) / 3.36), hp); put(hp.slice(), [1.3, 1.05, .65], 2, 1); } // 光笔
  GL.n = n; if (n) GL.up(0, 1, 2); }

// ---------- 汽车：单位是米，车头朝 -x。车身、座舱、车窗、车灯各自是一片曲面 ----------
const curve = pts => x => { // 过点的平滑曲线，不会冲过头
  const n = pts.length; if (x <= pts[0][0]) return pts[0][1]; if (x >= pts[n - 1][0]) return pts[n - 1][1]; let i = 0; while (pts[i + 1][0] < x) i++;
  const sl = k => k < 0 || k >= n - 1 ? 0 : (pts[k + 1][1] - pts[k][1]) / (pts[k + 1][0] - pts[k][0]), tan = k => { const a = sl(k - 1), b = sl(k); return k === 0 ? b : k === n - 1 ? a : a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  const h = pts[i + 1][0] - pts[i][0], t = (x - pts[i][0]) / h, a = tan(i) * h, b = tan(i + 1) * h, d = pts[i + 1][1] - pts[i][1]; return pts[i][1] + t * (a + t * (3 * d - 2 * a - b + t * (a + b - 2 * d))); };
const soft = (pts, sig) => { // 高斯平滑：曲率连续，反光才不会断
  const g = curve(pts), a = pts[0][0], b = pts[pts.length - 1][0], N = 320, h = (b - a) / N, K = Math.max(1, Math.ceil(sig * 3 / h)), T = Array.from({ length: N + 1 }, (_, i) => { let s = 0, w = 0; for (let k = -K; k <= K; k++) { const j = i + k, q = Math.exp(-.5 * ((k * h / sig) ** 2)), v = j < 0 ? 2 * g(a) - g(a - j * h) : j > N ? 2 * g(b) - g(b - (j - N) * h) : g(a + j * h); s += v * q; w += q; } return s / w; });
  return x => { const q = clamp((x - a) / h, 0, N), i = Math.min(N - 1, Math.floor(q)), f = q - i, p = k => T[Math.max(0, Math.min(N, k))]; return .5 * (2 * p(i) + (p(i + 1) - p(i - 1)) * f + (2 * p(i - 1) - 5 * p(i) + 4 * p(i + 1) - p(i + 2)) * f * f + (3 * p(i) - p(i - 1) - 3 * p(i + 1) + p(i + 2)) * f * f * f); }; };
// 曲面网格：raw(a,b) 给出粗略形状，这里沿两个方向按实际距离做圆滑，再统一求法线。mA/mB：[起点, 终点] 是否落在车身中线上（可以左右镜像着平滑）
function surface(raw, NA, NB, sigA, sigB, mA, mB) {
  let P = Array.from({ length: NA + 1 }, (_, i) => Array.from({ length: NB + 1 }, (_, j) => raw(i / NA, j / NB))); const mz = p => [p[0], p[1], -p[2]], D = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  const line = (L, sig, m) => { const n = L.length, at = k => k < 0 ? (m[0] ? mz(L[Math.min(n - 1, -k)]) : null) : k >= n ? (m[1] ? mz(L[Math.max(0, 2 * n - 2 - k)]) : null) : L[k]; return L.map((p, i) => { const sg = typeof sig === 'function' ? sig(i / (n - 1)) : sig; if (sg < 1e-4) return p; let w = 1, s = p.slice(); for (const dir of [-1, 1]) { let d = 0, q = p; for (let k = 1; k < 60; k++) { const u = at(i + dir * k), o = at(i - dir * k); if (!u || !o) break; d += D(q, u); q = u; if (d > sg * 2.6) break; const g = Math.exp(-.5 * (d / sg) ** 2); w += g; for (let c = 0; c < 3; c++) s[c] += u[c] * g; } } return s.map(v => v / w); }); };
  P = P.map(c => line(c, sigB, mB)); for (let j = 0; j <= NB; j++) { const L = line(P.map(c => c[j]), sigA, mA); for (let i = 0; i <= NA; i++) P[i][j] = L[i]; } P = P.map(c => line(c, sigB, mB));
  const g = (i, j) => { let f = 1; if (i < 0) { i = -i; f = mA[0] ? -1 : 1; } if (i > NA) { i = 2 * NA - i; f = mA[1] ? -1 : 1; } if (j < 0) j = 0; if (j > NB) { j = 2 * NB - j; f *= mB[1] ? -1 : 1; } const p = P[i][j]; return f < 0 ? mz(p) : p; };
  const N = P.map((c, i) => c.map((p, j) => { let n = cross(sub(g(i + 1, j), g(i - 1, j)), sub(g(i, j + 1), g(i, j - 1))); if (Math.hypot(...n) < 1e-10) n = cross(sub(g(i + 2, j), g(i - 2, j)), sub(g(i, Math.min(NB, j + 2)), g(i, j - 2))); return norm(n); }));
  { const i = NA >> 1, j = NB >> 2, c = P.flat().reduce((s, p) => [s[0] + p[0], s[1] + p[1], 0], [0, 0, 0]).map(v => v / ((NA + 1) * (NB + 1))); if (dot(N[i][j], sub(P[i][j], c)) < 0) for (const row of N) for (let k = 0; k <= NB; k++) row[k] = scl(row[k], -1); } // 整张曲面统一朝外
  const ev = (a, b) => { const x = clamp(a) * NA, y = clamp(b) * NB, i = Math.min(NA - 1, Math.floor(x)), j = Math.min(NB - 1, Math.floor(y)), u = x - i, v = y - j, m = (A, c) => (A[i][j][c] * (1 - u) + A[i + 1][j][c] * u) * (1 - v) + (A[i][j + 1][c] * (1 - u) + A[i + 1][j + 1][c] * u) * v; return [[m(P, 0), m(P, 1), m(P, 2)], norm([m(N, 0), m(N, 1), m(N, 2)])]; };
  const py = (a, b) => { const x = clamp(a) * NA, y = clamp(b) * NB, i = Math.min(NA - 1, Math.floor(x)), j = Math.min(NB - 1, Math.floor(y)), u = x - i, v = y - j, m = c => (P[i][j][c] * (1 - u) + P[i + 1][j][c] * u) * (1 - v) + (P[i][j + 1][c] * (1 - u) + P[i + 1][j + 1][c] * u) * v; return [m(0), m(1), m(2)]; };
  return { P, N, NA, NB, ev, py }; }
// 以下轮廓都从实车侧面照片量出（以轴距定标），单位米：
// dk 车身中线高度，ys 车身边线高度，arc 前挡—车顶—后挡的弧线，rail 车顶边梁，zt/zb 座舱上下半宽，dt/db 侧窗上下沿，fx/rx 车头车尾在各高度的内缩，sz 车侧内缩
const SEDAN = { L: 4.72, W: 1.85, H: 1.443, wr: .334, dy: 0, bot: [[0,.195],[.35,.175],[.9,.185],[1.2,.19],[3.4,.19],[4.2,.235],[4.72,.30]],
  dk: [[0,.655],[.06,.715],[.13,.757],[.3,.808],[.52,.873],[.74,.928],[.97,.967],[1.19,.985],[2.4,.99],[3.6,1.05],[3.95,1.105],[4.15,1.128],[4.3,1.122],[4.42,1.098],[4.54,1.092],[4.72,1.080]], ys: [[0,.615],[.2,.695],[.39,.783],[.6,.828],[.84,.858],[1.2,.893],[1.42,.910],[2,.943],[2.5,.962],[3,.997],[3.5,1.030],[3.8,1.030],[4.1,1.008],[4.4,.978],[4.72,.94]],
  arc: [[1.0,.88],[1.14,.962],[1.41,1.095],[1.63,1.206],[1.86,1.308],[2.08,1.383],[2.3,1.422],[2.63,1.443],[2.97,1.441],[3.3,1.408],[3.63,1.343],[3.97,1.250],[4.19,1.170],[4.32,1.112],[4.42,1.055]], rail: [[1.0,.70],[1.25,.86],[1.45,.985],[1.7,1.140],[2,1.282],[2.3,1.350],[2.6,1.382],[2.9,1.375],[3.2,1.340],[3.5,1.282],[3.82,1.200],[4.05,1.125],[4.3,1.02],[4.5,.93]],
  zt: [[1.0,.73],[1.45,.700],[1.8,.652],[2.1,.622],[2.5,.602],[3,.598],[3.5,.582],[3.9,.555],[4.3,.52],[4.5,.50]], zb: [[1.0,.76],[1.3,.800],[1.6,.822],[2.2,.836],[3,.836],[3.5,.822],[3.9,.780],[4.3,.70],[4.5,.64]],
  dt: [[1.44,.936],[1.56,1.030],[1.7,1.120],[1.85,1.193],[2,1.248],[2.3,1.313],[2.6,1.345],[2.9,1.337],[3.2,1.301],[3.5,1.240],[3.7,1.192],[3.83,1.160]], db: [[1.44,.932],[2,.957],[2.5,.975],[3,1.011],[3.47,1.046],[3.62,1.070],[3.74,1.108],[3.83,1.158]],
  fx: [[.15,.30],[.18,.17],[.205,.075],[.235,.026],[.27,.012],[.32,.020],[.36,.012],[.42,0],[.47,.012],[.54,.026],[.62,.024],[.665,.030],[.70,.045],[.74,.085],[.80,.17],[.9,.33]], rx: [[.22,.30],[.25,.17],[.29,.11],[.36,.055],[.45,.025],[.54,.012],[.60,.030],[.64,.070],[.74,.105],[.86,.150],[.93,.196],[.975,.198],[1.0,.178],[1.03,.172],[1.3,.172]],
  sz: [[.17,.12],[.195,.075],[.215,.040],[.27,.030],[.295,.036],[.31,.050],[.37,.052],[.425,.032],[.50,.036],[.62,.022],[.72,.008],[.795,0],[.83,.006],[.88,.020],[.93,.042],[.98,.070],[1.05,.10]], tip: 3.83, ge: 4.235, bp: [2.50, 2.63, 2.675, 2.74], cq: 3.455, d: [1.405, 2.565] };
const SUV = { L: 4.80, W: 1.92, H: 1.624, wr: .355, dy: .10, bot: [[0,.165],[.35,.175],[.9,.215],[1.2,.225],[3.4,.225],[4.2,.27],[4.8,.33]],
  dk: [[0,.750],[.06,.805],[.13,.850],[.3,.910],[.52,.985],[.74,1.045],[.97,1.088],[1.19,1.110],[2.4,1.12],[3.6,1.17],[4.1,1.205],[4.35,1.232],[4.52,1.238],[4.66,1.236],[4.80,1.226]], ys: [[0,.710],[.2,.790],[.39,.880],[.6,.930],[.84,.965],[1.2,1.003],[1.42,1.022],[2,1.060],[2.5,1.082],[3,1.118],[3.5,1.152],[3.9,1.158],[4.2,1.140],[4.5,1.105],[4.8,1.06]],
  arc: [[.96,.985],[1.12,1.090],[1.41,1.240],[1.63,1.358],[1.86,1.468],[2.08,1.548],[2.3,1.595],[2.63,1.624],[2.97,1.622],[3.3,1.592],[3.63,1.535],[3.97,1.452],[4.19,1.380],[4.41,1.292],[4.56,1.222],[4.62,1.175]], rail: [[.96,.80],[1.2,.95],[1.42,1.098],[1.7,1.288],[2,1.440],[2.3,1.516],[2.6,1.552],[2.9,1.548],[3.2,1.516],[3.5,1.462],[3.8,1.388],[4.05,1.312],[4.3,1.215],[4.55,1.10],[4.75,1.0]],
  zt: [[.96,.75],[1.42,.722],[1.8,.676],[2.1,.645],[2.5,.625],[3,.620],[3.5,.606],[4,.580],[4.38,.545],[4.62,.42]], zb: [[.96,.78],[1.3,.832],[1.6,.856],[2.2,.870],[3,.870],[3.6,.858],[4,.822],[4.38,.720],[4.62,.44]],
  dt: [[1.41,1.050],[1.55,1.158],[1.7,1.262],[1.85,1.345],[2,1.405],[2.3,1.478],[2.6,1.514],[2.9,1.508],[3.2,1.475],[3.5,1.420],[3.8,1.348],[4.03,1.285]], db: [[1.41,1.046],[2,1.076],[2.5,1.096],[3,1.133],[3.5,1.170],[3.74,1.192],[3.92,1.230],[4.03,1.282]],
  fx: [[.14,.24],[.165,.12],[.19,.055],[.225,.030],[.30,.030],[.36,.022],[.41,.004],[.47,0],[.55,.010],[.66,.024],[.74,.036],[.78,.052],[.82,.090],[.88,.17],[1.0,.36]], rx: [[.25,.28],[.28,.16],[.33,.09],[.42,.035],[.52,.006],[.60,0],[.645,.022],[.69,.055],[.80,.080],[.92,.100],[.945,.128],[1.055,.140],[1.085,.128],[1.115,.098],[1.14,.095],[1.4,.095]],
  sz: [[.20,.12],[.225,.075],[.245,.042],[.31,.032],[.34,.040],[.36,.054],[.44,.056],[.50,.034],[.59,.038],[.72,.024],[.82,.009],[.895,0],[.935,.006],[.99,.020],[1.045,.044],[1.10,.074],[1.18,.11]], tip: 4.03, ge: 4.50, bp: [2.49, 2.63, 2.675, 2.75], cq: 3.60, d: [1.40, 2.56] };
// light：0 大灯偏大，1 细长大灯，2 贯穿灯带；tail：0 C 形，1 贯穿
const CARS = {
  yj: { n: 'Model Y 焕新版', base: SUV, L: 4.80, W: 1.92, H: 1.624, wb: 2.89, fo: .87, light: 2, tail: 1 },
  y:  { n: 'Model Y', base: SUV, L: 4.75, W: 1.92, H: 1.624, wb: 2.89, fo: .85, light: 0, tail: 0 },
  m3h: { n: 'Model 3 焕新版', base: SEDAN, L: 4.72, W: 1.85, H: 1.441, wb: 2.875, fo: .84, light: 1, tail: 0 },
  m3: { n: 'Model 3', base: SEDAN, L: 4.69, W: 1.85, H: 1.443, wb: 2.875, fo: .84, light: 0, tail: 0 },
  s:  { n: 'Model S', base: SEDAN, L: 5.02, W: 1.99, H: 1.445, wb: 2.96, fo: .93, light: 1, tail: 1 },
  x:  { n: 'Model X', base: SUV, L: 5.06, W: 2.0, H: 1.68, wb: 2.965, fo: .95, light: 1, tail: 1 },
};
const PT = { paint: 0, black: 1, side: 2, wind: 3, roof: 4, rear: 5, lens: 6, led: 7, tail: 8, matte: 9, chrome: 10 };
function carGeo(key, lo = 0) { // lo：0 主车，1 近处的其他车，2 远处的车
  const id = 'car_' + key + lo; if (G[id]) return G[id];
  const c = CARS[key], B = c.base, suv = B === SUV, kx = c.L / B.L, ky = c.H / B.H, kz = c.W / B.W, L = c.L, W = c.W / 2, wr = B.wr * (c.L > 5 ? 1.04 : 1), Ra = wr + .060, wx = [c.fo, c.fo + c.wb];
  const X = (f, q = .045) => { const g = q ? soft(f, q) : curve(f); return x => g(x / kx) * ky; }, Xz = f => { const g = soft(f, .09); return x => g(x / kx) * kz; }, Yf = f => { const g = soft(f, .011); return y => g(y / ky); };
  const bot = X(B.bot), dk = X(B.dk), ys = X(B.ys), arc = X(B.arc, .07), rail = X(B.rail, .07), zt = Xz(B.zt), zb = Xz(B.zb), dt = X(B.dt, 0), db = X(B.db, 0), FX = Yf(B.fx), RX = Yf(B.rx), SZ = Yf(B.sz), g2 = (d, w) => Math.exp(-((d / w) ** 2));
  const Lf = .80, Lr = .66, nf = 3.05, nr = 3.2, SW = .115, SR = .050, bow = (z, w, q) => (z / w) ** 2 * (1 - q) ** 2, deck = (x, z) => dk(x) - (dk(x) - ys(x)) * Math.pow(Math.min(1.08, Math.abs(z) / (W * .93)), 2.5);
  // 前后轮上方的隆起，加上轮拱边缘微微外翻
  const swell = (x, y) => { let f = 0; wx.forEach((a, i) => { const r = Math.hypot(x - a, y - wr); f += (i ? .026 : .024) * g2(x - a, i ? .62 : .52) * g2(y - (wr + .42), .30) + .014 * g2(r - Ra - .006, .040); }); return f - .010 * g2(x - (wx[0] + wx[1]) / 2, .70); };
  const at = (t, y) => { const xf = FX(y), xr = L - RX(y), w = W - .012 - SZ(y); let x, z; if (t < .32) { const a = t / .32 * Math.PI / 2; const q = 1 - Math.pow(Math.max(0, Math.cos(a)), 2 / nf); z = w * Math.pow(Math.sin(a), 2 / nf); x = xf + Lf * q + SW * bow(z, w, q); } else if (t > .76) { const a = (1 - t) / .24 * Math.PI / 2; const q = 1 - Math.pow(Math.max(0, Math.cos(a)), 2 / nr); z = w * Math.pow(Math.max(0, Math.sin(a)), 2 / nr); x = xr - Lr * q - SR * bow(z, w, q); } else { x = lerp(xf + Lf, xr - Lr, (t - .32) / .44); z = w; } return [x, y, z + swell(x, y) * smooth((z / W - .72) / .2)]; };
  const sideRaw = (x, y) => { const xf = FX(y), xr = L - RX(y), w = W - .012 - SZ(y), q = x < xf + Lf ? [(x - xf) / Lf, nf] : x > xr - Lr ? [(xr - x) / Lr, nr] : [1, 2], z = w * Math.pow(Math.max(0, 1 - Math.pow(1 - clamp(q[0]), q[1])), 1 / q[1]); return [x, y, z + swell(x, y) * smooth((z / W - .72) / .2)]; };
  const bodyRaw = (t, h) => { let y = lerp(.2, .9, h) * ky, p; for (let i = 0; i < 4; i++) { p = at(t, y); const b = bot(p[0]); y = b + (deck(p[0], p[2]) - b) * h; } return at(t, y); };
  // ---- 座舱：沿车长一条弧线，截面是带圆角的梯形；前后两端沉进车身里，交线就是前挡和后挡的下沿 ----
  const yb = x => deck(x, zb(x)) - .012, top = (x, k) => [x, arc(x) - (arc(x) - rail(x)) * (.42 * k * k + .58 * Math.pow(k, 7)), zt(x) * k], wall = (x, y) => { const v = clamp((y - yb(x)) / Math.max(.02, rail(x) - yb(x))); return [x, y, lerp(zb(x), zt(x), v) + .026 * Math.sin(Math.PI * Math.min(1, v * 1.02)) * (rail(x) > yb(x) + .05 ? 1 : 0)]; };
  const cabRaw = (x, u) => u < .62 ? top(x, u / .62) : (() => { const q = (u - .62) / .38, y = lerp(rail(x), Math.min(rail(x), yb(x)) - .02, q); return wall(x, y); })();

  const ge = new Geo(), pool = [], q0 = lo === 2 ? .20 : lo ? .38 : small ? .55 : .70;
  const patch = (f, na, nb, part, off = 0, flat) => { na = Math.max(3, Math.round(na * q0)); nb = Math.max(1, Math.round(nb * q0)); const e = 2e-3, P0 = [];
    for (let i = 0; i <= na; i++) { P0.push([]); for (let j = 0; j <= nb; j++) { const a = i / na, b = j / nb, p = f(a, b); let n = flat; if (!n) { const nn = (a, b) => cross(sub(f(Math.min(1, a + e), b), f(Math.max(0, a - e), b)), sub(f(a, Math.min(1, b + e)), f(a, Math.max(0, b - e)))); n = nn(a, b); if (Math.hypot(...n) < 1e-11) n = nn(clamp(a, .015, .985), clamp(b, .03, .97)); n = norm(n); if (dot(n, sub(p, [clamp(p[0], 1.2, L - 1.2), .72 * ky, 0])) < 0) n = scl(n, -1); } P0[i].push([add(p, n, off), n]); if (!part) pool.push(p); } }
    for (const sg of [1, -1]) for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const [p, n] = P0[i + u][j + v]; ge.v([p[0] - L / 2, p[1], p[2] * sg], [n[0], n[1], n[2] * sg], part); } };
  const val = (v, a) => typeof v === 'function' ? v(a) : v, wrap = (rear, z0, z1, y0, y1) => (a, b) => { // 车头车尾上的贴片：按横向位置 z 和高度 y 定位，超出车宽就绕到侧面
    const zz = lerp(z0, z1, a), y = lerp(val(y0, a), val(y1, a), b) * ky, xf = FX(y), xr = L - RX(y), w = W - .012 - SZ(y), n = rear ? nr : nf, R = rear ? Lr : Lf; const zk = zz * kz; let t; if (zk < w * .985) t = Math.asin(Math.pow(zk / w, n / 2)) / (Math.PI / 2); else { const t0 = Math.asin(Math.pow(.985, n / 2)) / (Math.PI / 2); t = lerp(t0, 1, clamp((zk - w * .985) / .30)); } return onBody(rear ? 1 - t * .24 : t * .32, y); };
  const K1 = (a, p = .3) => Math.pow(Math.sin(Math.PI * clamp(lerp(.03, .97, a))), p);

  // ---- 两张主曲面：车身（侧面一直翻到机盖和后备箱）和座舱，都先做圆滑再用 ----
  const BS = .72, spine = [L * .20, L * .80], BD = surface((t, b) => { if (b <= BS) return bodyRaw(t, 1 - Math.pow(1 - b / BS, 1.35)); const q = Math.pow((b - BS) / (1 - BS), 1.45), p = bodyRaw(t, 1), sx = t < .32 ? spine[0] : t > .76 ? spine[1] : lerp(spine[0], spine[1], (t - .32) / .44), x = lerp(p[0], sx, q), z = p[2] * (1 - q); return [x, lerp(p[1], deck(x, z), smooth(q * 9)), z]; }, 210, 120, .050, b => b < .03 ? 0 : lerp(.012, .040, smooth((b - BS + .16) / .12)) * (b > .97 ? .3 : 1), [1, 1], [0, 1]);
  const lid = (p, n, b) => { const w = smooth((b - BS - .10) / .08); if (w <= 0) return n; const e = .012, m = norm([-(deck(p[0] + e, p[2]) - deck(p[0] - e, p[2])) / (2 * e), 1, -(deck(p[0], p[2] + e) - deck(p[0], p[2] - e)) / (2 * e)]); return norm(n[1] < 0 ? m : add(scl(n, 1 - w), m, w)); };
  const xA = B.arc[0][0] * kx, xZ = B.arc[B.arc.length - 1][0] * kx, CB = surface((a, b) => cabRaw(lerp(xA, xZ, a), b), 150, 90, .045, b => .012 + .024 * Math.exp(-(((b - .60) / .10) ** 2)), [0, 0], [1, 0]), xa = x => (x - xA) / (xZ - xA);
  const out = e => e;
  const byY = (S, a, y, b0, b1) => { const up = S.py(a, b1)[1] > S.py(a, b0)[1]; for (let i = 0; i < 13; i++) { const m = (b0 + b1) / 2; (S.py(a, m)[1] < y) === up ? b0 = m : b1 = m; } return (b0 + b1) / 2; };
  const onBody = (t, y) => out(BD.ev(t, byY(BD, t, y, 0, BS + .04))), onSide = (x, y) => { let t0 = .0, t1 = 1; const rear = x > L * .55; t0 = rear ? .5 : 0; t1 = rear ? 1 : .5; let t = .4; for (let i = 0; i < 12; i++) { t = (t0 + t1) / 2; const p = BD.py(t, byY(BD, t, y, 0, BS + .04)); if (p[0] < x) t0 = t; else t1 = t; } return onBody(t, y); }, sideAt = (x, y) => onSide(x, y)[0];
  const topS = (x, k) => out(CB.ev(xa(x), k * .62)), wallS = (x, y) => out(CB.ev(xa(x), byY(CB, xa(x), y, .60, 1)));
  const emit = (S, na, nb, fix) => { const g = []; for (let i = 0; i <= na; i++) { g.push([]); for (let j = 0; j <= nb; j++) { const b = j / nb, e = out(S.ev(i / na, b)); if (fix) e[1] = fix(e[0], e[1], b); g[i].push(e); pool.push(e[0]); } } for (const sg of [1, -1]) for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const [p, n] = g[i + u][j + v]; ge.v([p[0] - L / 2, p[1], p[2] * sg], [n[0], n[1], n[2] * sg], PT.paint); } };
  // 贴在曲面上的零件：位置和法线都直接取自曲面，不会再和车身打架
  const stick = (f, na, nb, part, off) => { na = Math.max(3, Math.round(na * q0)); nb = Math.max(1, Math.round(nb * q0)); const g = []; for (let i = 0; i <= na; i++) { g.push([]); for (let j = 0; j <= nb; j++) { const [p, n] = f(i / na, j / nb); g[i].push([add(p, n, off), n]); } } for (const sg of [1, -1]) for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const [p, n] = g[i + u][j + v]; ge.v([p[0] - L / 2, p[1], p[2] * sg], [n[0], n[1], n[2] * sg], part); } };
  const den = lo === 2 ? .24 : lo ? .40 : small ? .58 : .76; emit(BD, Math.round(170 * den), Math.round(84 * den), lid); patch((t, q) => { const p = BD.py(t, 0); return [p[0], p[1], p[2] * (1 - q)]; }, 30, 1, PT.matte, 0, [0, -1, 0]); emit(CB, Math.round(96 * den), Math.round(52 * den));
  // 玻璃穹顶：前挡、天幕、后挡连成一片黑，再分别铺玻璃
  const gE = k => (B.ge - .13 * k * k) * kx, dome = (x0, x1, k1) => (a, k) => { const kk = k * k1; return topS(lerp(val(x0, kk), val(x1, kk), a), kk); }; stick(dome(xA, gE, .925), 90, 16, PT.black, .004);
  stick(dome(xA, 2.10 * kx, .90), 40, 16, PT.wind, .008); stick(dome(2.20 * kx, 3.02 * kx, .90), 26, 12, PT.roof, .008); stick(dome(3.05 * kx, k => gE(k) - .045, .885), 40, 16, PT.rear, .008);
  // 侧窗：黑色饰条打底，三块玻璃，后端收成尖角
  const dx0 = B.dt[0][0] * kx, dx1 = B.tip * kx, pane = (l0, l1, r0, r1, m) => (a, b) => { const x = lerp(lerp(l0, l1, b), lerp(r0, r1, b), a), y0 = db(x) + m, y1 = Math.max(y0, dt(x) - m); return wallS(x, lerp(y0, y1, b)); }, bp = B.bp.map(v => v * kx), cq = B.cq * kx;
  stick((a, b) => { const x = lerp(dx0 - .02, dx1 + .010, a); return wallS(x, lerp(db(x) - .011, Math.max(db(x) - .010, dt(x) + .011), b)); }, 70, 16, PT.black, .004);
  stick(pane(dx0 + .13, dx0 + .13, bp[0], bp[1], .010), 34, 16, PT.side, .008); stick(pane(bp[2], bp[3], cq - .018, cq - .018, .010), 24, 16, PT.side, .008); stick(pane(cq + .014, cq + .014, dx1 - .04, dx1 - .04, .012), 14, 14, PT.side, .008);
  // ---- 前脸 ----
  if (c.light === 2) { // 焕新版 Model Y：贯穿灯带在两端分叉成楔形日行灯，近光灯藏在下方黑槽里
    const mid = a => .742 + .070 * smooth((a - .60) / .40), up = a => a < .58 ? .011 : lerp(.011, .036, smooth((a - .58) / .3)) * K1(lerp(.5, 1, clamp((a - .58) / .42)), .4); stick(wrap(0, 0, .945, a => mid(a) - up(a) - .003, a => mid(a) + up(a) + .004), 90, 6, PT.black, .004); stick(wrap(0, 0, .930, a => mid(a) - up(a) * .30 - .004, a => mid(a) - up(a) * .30 + .005), 90, 3, PT.led, .009); stick(wrap(0, .60, .920, a => mid(lerp(.62, .97, a)) + .006, a => mid(lerp(.62, .97, a)) + .012 * K1(a)), 24, 2, PT.lens, .008);
    stick(wrap(0, .66, .930, a => .598 - .004 * a, a => .598 + .058 * Math.pow(a, .55)), 26, 8, PT.lens, .005);
    stick(wrap(0, 0, .60, .232, a => .352 - .10 * Math.pow(Math.max(0, a - .78) / .22, 1.5)), 40, 10, PT.matte, .004);
  } else {
    const big = c.light === 0, zA = big ? .50 : .43, zB = .925 + (suv ? .03 : 0), yA = suv ? .765 : .668, yB = suv ? .872 : .772, mid = a => lerp(yA, yB, Math.pow(a, 1.12)), th = a => (big ? .044 : .028) * K1(lerp(0, 1, a), .55) * lerp(1, .62, a); stick(wrap(0, zA, zB, a => mid(a) - th(a) * 1.15, a => mid(a) + th(a)), 40, 12, PT.lens, .005);
    stick(wrap(0, zA + .015, zB - .02, a => mid(a) - th(a) * (big ? .30 : .92), a => mid(a) - th(a) * (big ? .02 : .55)), 40, 3, PT.led, .009); if (!big) stick(wrap(0, zA + .012, zA + .035, a => mid(.05) - .012, a => mid(.05) + .016), 3, 4, PT.led, .009);
    const g0 = suv ? .245 : .225; stick(wrap(0, 0, .66, g0, a => g0 + .085 - .06 * a * a), 40, 6, PT.matte, .004); if (big) stick(wrap(0, .64, .84, a => .385 + B.dy, a => .385 + B.dy + .020 * K1(a, .5)), 12, 3, PT.black, .003);
  }
  const fy = .45;
  // ---- 车尾 ----
  if (c.tail === 1) { const y0 = suv ? 1.000 : .905, d = suv ? .052 : .034, y = a => y0 + (suv ? .012 : .006) * a; stick(wrap(1, 0, .965, a => y(a) - d * lerp(1, .8, a), a => y(a) + d * lerp(1, .5, a) * K1(lerp(.5, 1, a), .5)), 80, 10, PT.black, .005); stick(wrap(1, 0, .93, a => y(a) - .010, a => y(a) + .006), 80, 3, PT.tail, .010); stick(wrap(1, .70, .945, a => y(1) - d * .62, a => y(1) - d * .40), 24, 2, PT.tail, .010); }
  else { const y0 = suv ? .985 : .885, y = a => y0 + .040 * a, h = a => .066 * K1(lerp(.10, 1, a), .42); stick(wrap(1, .50, .945, a => y(a) - h(a), a => y(a) + h(a) * .92), 44, 14, PT.black, .005); stick(wrap(1, .53, .915, a => y(a * .7) + h(a * .7) * .36, a => y(a * .7) + h(a * .7) * .66), 40, 3, PT.tail, .010); stick(wrap(1, .58, .915, a => y(a * .7) - h(a * .7) * .72, a => y(a * .7) - h(a * .7) * .42), 40, 3, PT.tail, .010); stick(wrap(1, .535, .575, y(.08) - .040, y(.08) + .040), 5, 6, PT.tail, .010); }
  const lb = suv ? [.27, .535, .30] : [.245, .375, .15]; stick(wrap(1, 0, .93, a => lb[0], a => lb[1] - (lb[1] - lb[0]) * .62 * smooth((a - lb[2] * 2.2) / .32)), 46, 10, PT.matte, .005); // 黑色下保险杠，中间高两边低
  const ry = suv ? .455 : .700; stick(wrap(1, 0, .225, ry - .074, ry + .074), 10, 7, PT.black, .005); stick(wrap(1, 0, .220, ry - .069, ry + .069), 10, 7, PT.chrome, .012); stick(wrap(1, suv ? .52 : .62, suv ? .70 : .80, suv ? .47 : .30, suv ? .485 : .315), 8, 2, PT.tail, .009);
  // ---- 侧面：转向摄像头、轮眉、裙边 ----
  stick((a, b) => onSide(lerp(1.19, 1.30, a) * kx, lerp(.775 + B.dy * .95, .775 + B.dy * .95 - .030 * (1 - a * .85), b) * ky), 6, 4, PT.black, .005);
  if (suv) { for (const x0 of wx) stick((a, b) => { const p = lerp(-Math.asin(clamp((wr - bot(x0 + Ra)) / Ra, -.9, .9)) + .02, Math.PI + Math.asin(clamp((wr - bot(x0 - Ra)) / Ra, -.9, .9)) - .02, a), r = Ra + .028 * b, x = x0 + Math.cos(p) * r, y = Math.max(bot(x) + .004, wr + Math.sin(p) * r); return onSide(x, y); }, 60, 3, PT.matte, .005); }
  stick((a, b) => { const x = lerp(wx[0] + Ra * .96, wx[1] - Ra * .96, a); return onSide(x, lerp(bot(x) + .002, (suv ? .305 : .250) * ky, b)); }, 40, 4, suv ? PT.matte : PT.black, .004);
  for (const x0 of wx) { const pa = -Math.asin(clamp((wr - bot(x0 + Ra)) / Ra, -.9, .9)) + .015, pb = Math.PI + Math.asin(clamp((wr - bot(x0 - Ra)) / Ra, -.9, .9)) - .015, f0 = a => { const p = lerp(pa, pb, a), x = x0 + Math.cos(p) * Ra, y = Math.max(bot(x), wr + Math.sin(p) * Ra); return [x, y, sideAt(x, y)[2], p]; }, ring = (r, a) => { const q = f0(a); return [x0 + Math.cos(q[3]) * r, Math.max(bot(q[0]), wr + Math.sin(q[3]) * r), q[2]]; };
    patch((a, b) => { const p = ring(Ra - .014 * b, a); p[2] += .0035 * (1 - b) - .030 * b * b; return p; }, 64, 3, PT.matte); patch((a, b) => { const p = ring(Ra - .014, a); p[2] = lerp(p[2] - .027, W * .50, b); return p; }, 40, 3, PT.matte); patch((a, b) => { const p = a * TAU, x = x0 + Math.cos(p) * Ra * b; return [x, Math.max(bot(x) + .002, wr + Math.sin(p) * Ra * b), W * .50]; }, 26, 1, PT.matte, 0, [0, 0, 1]); }
  // ---- 后视镜：上半车漆色，下半黑色，细支臂 ----
  { const mx = 1.70 * kx, my = (suv ? 1.125 : 1.012) * ky, mz = zb(mx) + .125, sup = (v, n) => Math.sign(v) * Math.pow(Math.abs(v), n), sh = (a, b) => { const p = a * TAU, q = (b - .5) * Math.PI, o = Math.sin(p) * Math.cos(q); return [mx + sup(Math.cos(p) * Math.cos(q), .72) * .060 + .035 * o, my + sup(Math.sin(q), .72) * .060 * (1 - .18 * o) + .010 * o, mz + sup(o, .80) * .112]; };
    const put = (f, na, nb, part, C) => { for (const sg of [1, -1]) for (let i = 0; i < na; i++) for (let j = 0; j < nb; j++) for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const p = f((i + u) / na, (j + v) / nb), n = norm(sub(p, C)); ge.v([p[0] - L / 2, p[1], p[2] * sg], [n[0], n[1], n[2] * sg], part); } }, m = lo ? 9 : 26, C = [mx, my, mz]; put((a, b) => sh(a, lerp(.36, 1, b)), m, lo ? 3 : 11, PT.paint, C); put((a, b) => sh(a, lerp(0, .36, b)), m, lo ? 2 : 6, PT.black, C);
    put((a, b) => { const p = a * TAU; return [mx - .02 + Math.cos(p) * .034, lerp(my - .040, my - .072, b), lerp(mz - .01, mz - .150, b) + Math.sin(p) * .010]; }, 8, 1, PT.black, [mx, my - .056, mz - .08]); }
  const o = G[id] = ge.done(); o.car = c; c.wr = wr; o.Ra = Ra; o.door = [B.d[0] * kx, B.d[1] * kx, B.dy]; o.belt = ys(2.4 * kx); o.hood = [1.19 * kx, W]; const pf = wrap(0, c.light === 2 ? .82 : .80, 1, c.light === 2 ? .62 : suv ? .83 : .735, 1)(0, 0)[0], pr = wrap(1, .88, 1, suv ? 1.0 : .90, 1)(0, 0)[0]; o.head = pf[1]; o.rear = pr[1]; o.lampF = [pf[0] - L / 2, pf[1], pf[2]]; o.lampR = [pr[0] - L / 2, pr[1], pr[2]]; o.plate = [ry * ky, .069 * ky, .219 * kz, 0]; o.plate2 = [fy * ky, .069 * ky, .219 * kz, 0];
  o.sample = () => { const p = pool[Math.random() * pool.length | 0]; return [p[0] - L / 2, p[1], Math.random() < .5 ? p[2] : -p[2]]; }; return o;
}
{ // 车轮：半径 1，轮轴沿 y，朝外是 +y。0 轮胎，1 暗面，2 亮面，3 刹车盘，4 卡钳
  const w = new Geo(); w.lathe([[.70, -.34], [.90, -.36], [.975, -.32], [1, -.24], [1, .22], [.985, .295], [.955, .335], [.90, .352], [.82, .356], [.752, .335], [.738, .315]], 44, 0);
  w.lathe([[.742, .312], [.738, .338], [.722, .345], [.706, .335], [.698, .315]], 44, 2).lathe([[.698, .315], [.684, .22], [.672, .05], [.668, -.25]], 40, 1).lathe([[.70, -.20], [.10, -.20]], 24, 1).lathe([[.50, -.02], [.50, .035], [.17, .035]], 32, 3);
  for (let i = 0; i < 7; i++) { const a = 1.05 + i * .11, b = a + .11, P = (r, t, h) => [Math.cos(t) * r, h, Math.sin(t) * r]; w.quad(P(.36, a, .075), P(.36, b, .075), P(.57, b, .075), P(.57, a, .075), 4, [0, 1, 0]); w.quad(P(.57, a, .075), P(.57, b, .075), P(.57, b, -.06), P(.57, a, -.06), 4); }
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { // 五组双辐条，外端略带旋转
    const a0 = i / 5 * TAU, n = 6, at = t => { const r = lerp(.12, .705, t), a = a0 + s * lerp(.30, .215, t), w2 = lerp(.040, .068, t), h = .215 + .095 * Math.sin(t * Math.PI * .62); return { r, a, w2, h }; }, P = (o, e, dh) => { const c = Math.cos(o.a), q = Math.sin(o.a); return [c * o.r - q * e, o.h + dh, q * o.r + c * e]; };
    for (let j = 0; j < n; j++) { const p = at(j / n), q = at((j + 1) / n); for (const e of [-1, 1]) { w.quad(P(p, 0, .012), P(q, 0, .012), P(q, e * q.w2, 0), P(p, e * p.w2, 0), 2); w.quad(P(p, e * p.w2, 0), P(q, e * q.w2, 0), P(q, e * q.w2 * .8, -.13), P(p, e * p.w2 * .8, -.13), 1); } } }
  w.lathe([[.165, .20], [.160, .285], [.135, .305], [.08, .312], [0, .314]], 24, 2); G.wheel = w.done();
}

// 招牌、牌照上的字是先画进贴图的：艺术字体还没下载完就会画成系统字体，等它到了再画一遍
const kuaiLe = () => document.fonts && [...document.fonts].find(f => /KuaiLe/.test(f.family) && !/4E00/i.test(f.unicodeRange)); // 只认裁过的小字库；document.fonts.load 会把完整版也一起拉下来
const fontLater = (draw, tex) => { const f = kuaiLe(); if (f && f.status !== 'loaded') f.load().then(() => { draw(); texFrom(draw.c, tex); }, () => {}); };
const plateTex = (() => { const c = document.createElement('canvas'); c.width = 440; c.height = 120; const x = c.getContext('2d'), draw = () => { const g = x.createLinearGradient(0, 0, 0, 120); g.addColorStop(0, '#f4fbf6'); g.addColorStop(1, '#49b97e'); x.fillStyle = g; x.fillRect(0, 0, 440, 120); x.strokeStyle = '#10241a'; x.lineWidth = 5; x.strokeRect(7, 7, 426, 106); x.fillStyle = '#10241a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '62px "ZCOOL KuaiLe","PingFang SC","Microsoft YaHei",Arial,sans-serif'; x.fillText('圣诞 · 快乐', 220, 63); }; draw(); draw.c = c; const t = texFrom(c); fontLater(draw, t); return t; })(); // 节日牌照

// ---------- 车漆、玻璃、车灯的材质 ----------
P.car = prog(VM, NOISE + `in vec3 vN,vW,vC,vD,vL; in float vPart; out vec4 o; uniform int uM; uniform float uS,uT,uDis,uFog,uDec,uDim,uScr; uniform vec2 uLamp,uAx; uniform vec3 uEye,uEyeL,uL1,uRim,uGP,uGC,uFogC; uniform vec4 uClip,uCarA,uCarB,uCarC; uniform sampler2D uTex,uPlate; uniform vec4 uPl,uPl2;
  // 影棚灯光：头顶两条长灯箱，侧面一圈柔光；车漆的质感全靠它们的倒影
  vec3 env(vec3 r,float b){ vec3 c=mix(vec3(.010,.011,.015),vec3(.05,.055,.075),smoothstep(-.25,.4,r.y)); float up=max(r.y,.02);
    if(uFog>0.){ vec2 p=r.xz/max(r.y,.07); c+=vec3(1.,.74,.44)*exp(-pow((abs(p.x)-1.5)*(2.2-b),2.))*pow(max(.5+.5*cos((p.y*3.+uScr)*.3141593),0.),mix(7.,2.,b))*smoothstep(.03,.2,r.y)*1.9; c+=vec3(.52,.50,.52)*exp(-pow((r.y-.15)*5.5,2.))*(.40+.55*mix(ns(r.xz*8.+uScr*.05),ns(r.xz*8.+(uScr*.05-24.)),uScr/480.)); c+=vec3(.10,.12,.18)*smoothstep(.2,.9,r.y); return c; }
    vec2 d=vec2(r.x*uAx.x-r.z*uAx.y,r.x*uAx.y+r.z*uAx.x), p=d/up; float e=mix(.13,.75,b);
    float s=smoothstep(.27+e,.27-e*.6,abs(abs(p.y)-1.05))*smoothstep(3.6+e*2.,3.6-e*2.,abs(p.x))*smoothstep(.02,.12,r.y); c+=vec3(1.,.985,.96)*s*mix(1.75,1.0,b);
    c+=vec3(.62,.68,.82)*exp(-pow((r.y-.14)*mix(6.,3.,b),2.))*(.42+.30*smoothstep(-.4,.9,d.y))*step(-.2,r.y);
    c+=uRim*pow(max(.5+.5*sin(r.y*30.+atan(d.x,d.y)*2.),0.),mix(10.,2.,b))*smoothstep(.25,.5,r.y)*smoothstep(.98,.8,r.y)*mix(.9,.35,b); return c; }
  float ln(float d,float w){ float f=max(fwidth(d),1e-4); return clamp((w-abs(d))/f+.5,0.,1.)*min(1.,2.2*w/f); }
  float rbox(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
  void main(){ vec3 n=nz(vN), v=nz(uEye-vW); if(dot(n,v)<0.) n=-n; int pt=int(vPart+.5); float cov=1.;
    if(uClip.w>0.){ if(vW.y<uClip.x) discard; vec3 q=uEye+(vW-uEye)*((uClip.x-uEye.y)/(vW.y-uEye.y)); if(length(q.xz)>uClip.w) discard; }
    if(uDis>0.){ float q=ns(vL.xy*13.+vL.z*9.)*.75+.25*ns(vL.zy*31.); if(q>uS*1.12) discard; if(q>uS*1.12-.06){ o=vec4(uRim*5.,1.); return; } }
    vec3 hv=normalize(uL1+v), rf=reflect(-v,n), g=uGP-vW; float nv=clamp(dot(n,v),0.,1.), F=pow(1.-nv,5.); /* 先夹到 0~1：正对镜头时点积会略大于 1，对负数取 pow 在苹果设备上得到 NaN，泛光把它放大成一闪一闪的白点 */ vec3 k;
    vec3 irr=vec3(.19,.20,.235)*(.60+.40*n.y)+vec3(1.,.985,.96)*(pow(n.y*.5+.5,2.)*.42+.24*max(dot(n,uL1),0.))*(uFog>0.?.66:1.)+uGC*max(dot(n,normalize(g))*.7+.3,0.)/(1.+dot(g,g)*.16);
    if(uM==13){ // 车轮
      if(pt==0){ float r=length(vL.xz); float tr=0.; if(vL.y<.26&&r>.97) tr=max(ln(abs(vL.y)-.11,.018),step(.86,fract(atan(vL.x,vL.z)*13.)))*.7; k=vec3(.022,.022,.024)*(1.-tr*.6)*(irr*1.5+.25)+env(rf,1.)*(.02+F*.10); k+=vec3(.02)*ln(r-.86,.003); }
      else if(pt==1) k=vec3(.030,.031,.034)*irr*1.6+env(rf,.8)*.03; else if(pt==3) k=vec3(.13,.13,.14)*irr+env(rf,.7)*.10; else if(pt==4) k=vec3(.55,.03,.03)*irr*1.3+env(rf,.3)*.05;
      else k=vD*irr*.55+env(rf,.35)*vD*1.15+env(rf,.05)*(.05+F*.5); o=vec4(mix(k*uDim,uFogC,uFog>0.?smoothstep(50.,125.,length(uEye-vW)):0.),1.); return; }
    float L=uCarA.x, x=vL.x+L*.5, y=vL.y, az=abs(vL.z), hw=uCarB.w, wr=uCarB.z; float ao=mix(.22,1.,smoothstep(.17,.66,y+max(n.y,0.)*.4)); vec3 rd=normalize(vL-uEyeL), nl=vec3(n.x*uAx.x-n.z*uAx.y,n.y,n.x*uAx.y+n.z*uAx.x); // nl：以车为准的朝向
    if(pt==0){ vec3 c=vC; float metal=vD.x, side=smoothstep(.45,.7,abs(nl.z));
      if(az>hw*.62&&y<wr+uCarA.w+.02){ float ra=min(length(vec2(x-uCarA.y,y-wr)),length(vec2(x-uCarA.z,y-wr)))-uCarA.w; if(ra<-.022) discard; if(ra<.0){ cov=clamp((ra+.002)/max(fwidth(ra),1e-4)+.5,0.,1.); } ao*=mix(.72,1.,smoothstep(0.,.05,ra)); }
      if(uDec>0.&&side>.05&&y>.26){ vec4 t=texture(uTex,vec2(x/L,clamp(1.-(y-.24)/.80,.002,.998))); float a=t.a*side; c=mix(c,pow(t.rgb/max(t.a,.01),vec3(2.2)),a); metal*=1.-a; }
      float s=0., dy=uCarC.z; if(side>.3&&y>.24){ float Y=y-dy; // 门缝、门把手
        if(y<uCarC.w+.06){ s=max(ln(x-uCarC.x-.020*smoothstep(.9,.3,Y),.0016),ln(x-uCarC.y+(.96-Y)*.035-.02,.0016)); float w1=uCarA.z; float bk=Y>.955?w1-.075-(Y-.955)*.95:w1-.615+.54*pow(clamp((Y-.33)/.625,0.,1.),.85); s=max(s,ln((x-bk)*.8,.0016)*step(.325,Y)); if(x>uCarC.x+.02&&x<w1-.60) s=max(s,ln(Y-.302,.0014)); }
        vec2 p1=vec2(x-uCarC.y+.185,Y-.862), p2=vec2(x-uCarA.z+.335,Y-.902); vec2 hp=abs(p1.x)<abs(p2.x)?p1:p2; hp.y-=hp.x*.045; float hd=rbox(hp,vec2(.100,.0125),.011); s=max(s,ln(hd,.0011)*.55); if(hd<0.&&y>.5){ n=normalize(n+vec3(0.,hp.y>.004?-.22:.12,0.)); ao*=.90; } }
      if(n.y>.55){ if(x<uCarB.x+.10){ float hz=mix(.56,.70,smoothstep(.1,1.15,x))*hw/.925, hx=.075+az*az*.30; s=max(s,ln(az-hz,.0016)*step(hx,x)); s=max(s,ln((x-hx)*.6,.0008)*step(az,hz)); } }
      if(x>L-.42&&nl.x>.25){ float by=uCarC.z>.05?.60:.585, ez=hw*(uCarC.z>.05?.80:.66)+(y-by)*.06; s=max(s,ln(az-ez,.0016)*step(by,y)); s=max(s,ln(y-by,.0016)*step(az,ez)); } c*=1.-.66*s; ao*=1.-.20*s;
      rf=reflect(-v,n); float fl=ns(vL.xy*260.+vL.z*190.)*ns(vL.zy*310.); k=c*irr*ao+c*env(rf,.75)*metal*.85*ao+c*pow(max(dot(n,hv),0.),24.)*metal*(.7+.8*fl)+env(rf,.03)*(.042+.96*F)*mix(.45,1.15,ao)*(1.-.7*s)+pow(max(dot(n,hv),0.),420.)*vec3(1.4)*(1.-s); }
    else if(pt==1) k=vec3(.007)*irr+env(rf,.06)*(.05+.9*F)*.8;
    else if(pt==10){ bool fr=x<1.; vec4 q=fr?uPl2:uPl; vec3 t=texture(uPlate,vec2(.5+(fr?.5:-.5)*vL.z/q.z,.5-.5*(y-q.x)/q.y)).rgb; k=pow(t,vec3(2.2))*(irr*1.2+.10)+env(rf,.6)*.03; }
    else if(pt==9){ k=vec3(.014,.014,.016)*irr*(.4+ao)+env(rf,.9)*.012; }
    else if(pt==2||pt==3||pt==5){ // 玻璃：顺着视线往车里看一段，能看到座椅和方向盘的影子
      vec3 inn=vec3(.010,.011,.013); vec3 seat=vec3(.23,.215,.20);
      if(pt==2){ float t=.40/max(abs(rd.z),.12); vec3 p=vL+rd*t; float X=p.x+L*.5; for(int i=0;i<2;i++){ float sx=uCarC.y+(i==0?-.36:.62); float by=uCarC.w-.12; float hr=rbox(vec2(X-sx-.10,p.y-by-.30),vec2(.065,.085),.05), bk=rbox(vec2(X-sx-(p.y-by)*.24,p.y-by+.12),vec2(.085,.30),.07); float m=1.-smoothstep(-.012,.015,min(hr,bk)); inn=mix(inn,seat*(.30+.55*smoothstep(by-.1,by+.42,p.y)),m); } float w=abs(length(vec2(X-uCarC.y+1.02,(p.y-uCarC.w+.02)*1.25))-.155)-.012; inn=mix(inn,vec3(.05),1.-smoothstep(0.,.02,w)); }
      else { float t=(pt==3?.95:.80)/max(abs(rd.x),.12); vec3 p=vL+rd*t; float by=uCarC.w-.05; for(int i=0;i<2;i++){ float sz=i==0?-.37:.37; float hr=rbox(vec2(p.z-sz,p.y-by-.24),vec2(.115,.07),.05), bk=rbox(vec2(p.z-sz,p.y-by+.16),vec2(.22,.30),.10); float m=1.-smoothstep(-.012,.015,min(hr,bk)); inn=mix(inn,seat*(.22+.50*smoothstep(by-.1,by+.36,p.y)),m); } if(pt==3){ vec3 q=vL+rd*(.42/max(abs(rd.x),.12)); inn=mix(inn,vec3(.018),smoothstep(by+.05,by+.02,q.y)); float sc=rbox(vec2(q.z,q.y-by-.02),vec2(.17,.095),.01); inn+=vec3(.10,.16,.24)*(1.-smoothstep(0.,.012,sc))*(.7+.3*step(0.,q.z)); float w=abs(length(vec2(q.z-.36,(q.y-by)*1.1))-.15)-.011; inn=mix(inn,vec3(.045),1.-smoothstep(0.,.015,w)); } }
      k=inn*(uFog>0.?.45:.85)*(1.-F)+env(rf,.02)*(.055+.94*F)*1.05+pow(max(dot(n,hv),0.),500.)*vec3(1.2); if(pt==5) k+=vec3(.02,.004,.004)*ln(fract(y*26.)-.5,.03)*0.; }
    else if(pt==4) k=vec3(.004,.004,.005)+env(rf,.02)*(.06+.94*F)*1.05;
    else if(pt==6){ vec2 q=vec2(vL.z*30.,(y-uCarC.w)*40.); float hx=abs(fract(az*4.6+.30)-.5); k=vec3(.014,.015,.018)*irr+vec3(.022,.025,.030)+vec3(.9,.95,1.)*pow(smoothstep(.40,.0,hx),2.)*.26*uLamp.x+env(rf,.02)*(.07+.9*F); }
    else if(pt==7) k=vec3(1.,.985,.95)*(.12+1.7*uLamp.x)+env(rf,.05)*.05;
    else k=vec3(.16,.006,.006)*(irr+.3)+vec3(1.7,.035,.025)*uLamp.y*1.25+env(rf,.03)*(.05+.8*F);
    if(cov<.03) discard; k*=uDim; if(uFog>0.) k=mix(k,uFogC,smoothstep(50.,125.,length(uEye-vW))); o=vec4(k,cov); }`);

const PAINT = { white: ['珍珠白', 'e2e5e8', 0], black: ['星钻黑', '0b0c0f', .3], grey: ['星空灰', '3c4148', .7], blue: ['冰河蓝', '6f93a8', .8], red: ['烈焰红', '9c0f16', .8], silver: ['快银', 'a3a7ab', 1] };
const DECALS = { none: '原厂', snow: '雪花', candy: '糖果', tree: '圣诞树', gift: '礼物' };
const CAR_KEYS = { model: CARS, paint: PAINT, decal: DECALS };
{ // 屋顶、广州塔这类收腰的塔
  G.card = new Geo(); for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI, f = (s, y) => [Math.cos(a) * s, y, Math.sin(a) * s]; G.card.quad(f(-.36, -.04), f(.36, -.04), f(.36, 1.12), f(-.36, 1.12), i * .1, [0, 1, 0]); } G.card.done();
  G.roof = new Geo().lathe([[0, 0], [1, 0], [1.03, .04], [.68, .15], [.38, .32], [.16, .52], [0, .56]], 28).done();
  const h = new Geo(), A = (x, y, z) => [x, y, z]; h.quad(A(-.5, 0, .5), A(.5, 0, .5), A(.3, .5, .04), A(-.3, .5, .04)).quad(A(.5, 0, -.5), A(-.5, 0, -.5), A(-.3, .5, -.04), A(.3, .5, -.04)).tri(A(.5, 0, .5), A(.5, 0, -.5), A(.3, .5, 0)).tri(A(-.5, 0, -.5), A(-.5, 0, .5), A(-.3, .5, 0)); G.hip = h.done();
  G.waist = new Geo().lathe(arcPts(26, t => [.42 + .58 * Math.pow(Math.abs(t - .62) / .62, 1.8) * (t > .62 ? 1.25 : 1), t]), 40).done();
  G.taper = new Geo().lathe(arcPts(14, t => [1 - .5 * t * t, t]).concat([[0, 1.0]]), 28).done();
  G.vase = new Geo().lathe(arcPts(16, t => [.78 + .5 * (t - .55) * (t - .55), t]).concat([[0, 1]]), 4).done();
}
const decalTex = {};
function decal(kind) { // 车侧贴花：全部自己画
  if (kind === 'none') return null; if (decalTex[kind]) return decalTex[kind]; const c = document.createElement('canvas'), W = c.width = 1536, H = c.height = 256, x = c.getContext('2d'); let sd = 11; const r = (a = 1, b) => { sd = (sd * 16807) % 2147483647; const v = sd / 2147483647; return b === undefined ? v * a : a + v * (b - a); };
  const at = (X, Y, a, s, f) => { x.save(); x.translate(X, Y); x.rotate(a); x.scale(s, s); f(); x.restore(); }, poly = (p, col) => { x.fillStyle = col; x.beginPath(); p.forEach((q, i) => x[i ? 'lineTo' : 'moveTo'](q[0], q[1])); x.closePath(); x.fill(); };
  const flake = col => { x.strokeStyle = col; x.lineWidth = 5; x.lineCap = 'round'; for (let i = 0; i < 6; i++) { x.rotate(TAU / 6); x.beginPath(); x.moveTo(0, 0); x.lineTo(0, -46); for (const [y, l] of [[-20, 12], [-33, 9]]) { x.moveTo(-l, y - l * .7); x.lineTo(0, y); x.lineTo(l, y - l * .7); } x.stroke(); } };
  const tree = () => { poly([[0, -58], [26, -18], [-26, -18]], '#1f7a45'); poly([[0, -34], [35, 12], [-35, 12]], '#1a6b3c'); poly([[0, -8], [44, 44], [-44, 44]], '#155a32'); x.fillStyle = '#6b4226'; x.fillRect(-7, 44, 14, 14); for (const [a, b, q] of [[-8, -4, '#ffd257'], [14, 22, '#ff5a5a'], [-18, 28, '#6fd0ff'], [6, -26, '#ff5a5a'], [26, 38, '#ffd257'], [-32, 40, '#ff5a5a']]) { x.fillStyle = q; x.beginPath(); x.arc(a, b, 5, 0, TAU); x.fill(); } poly(Array.from({ length: 10 }, (_, i) => { const q = i * Math.PI / 5 - Math.PI / 2, l = i % 2 ? 6 : 14; return [Math.cos(q) * l, -62 + Math.sin(q) * l]; }), '#ffd257'); };
  const gift = (a, b) => { x.fillStyle = a; x.fillRect(-34, -22, 68, 56); x.fillStyle = b; x.fillRect(-7, -22, 14, 56); x.fillRect(-40, -34, 80, 14); x.lineWidth = 7; x.strokeStyle = b; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(s * 15, -44, 15, 9, s * .5, 0, TAU); x.stroke(); } };
  if (kind === 'snow') for (let i = 0; i < 30; i++) at((i + .5) * W / 30 + r(-14, 14), [70, 170, 120, 215, 40][i % 5] + r(-14, 14), r(3), [1.0, .5, .32, .62, .4][(i * 3) % 5], () => flake(i % 4 ? '#f6fbff' : '#8fd0ff'));
  if (kind === 'candy') { for (let i = -4; i < 60; i++) poly([[i * 52, H], [i * 52 + 26, H], [i * 52 + 26 + 60, H - 84], [i * 52 + 60, H - 84]], '#d8202c'); x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#fff'; x.fillRect(0, H - 84, W, 84); x.globalCompositeOperation = 'source-over'; for (let i = 0; i < 9; i++) at(120 + i * 165, 86, i % 2 ? .3 : -.3, .95, () => { for (const [w, col] of [[20, '#fff'], [20, '#d8202c']]) { x.lineWidth = w; x.lineCap = col === '#fff' ? 'round' : 'butt'; x.strokeStyle = col; if (col !== '#fff') x.setLineDash([13, 15]); x.beginPath(); x.moveTo(12, 56); x.lineTo(12, -22); x.arc(-10, -22, 22, 0, Math.PI, true); x.stroke(); x.setLineDash([]); } }); }
  if (kind === 'tree') { for (let i = 0; i < 12; i++) at(90 + i * 124, 150 + (i % 2) * 22, 0, i % 2 ? .95 : 1.35, tree); for (let i = 0; i < 26; i++) at(r(W), r(12, 110), r(3), r(.14, .3), () => flake('#ffffff')); }
  if (kind === 'gift') { const C = [['#c8202f', '#ffd257'], ['#1f7a45', '#f6efe0'], ['#2a62c4', '#ffffff'], ['#8a3bb0', '#ffd257']]; for (let i = 0; i < 13; i++) at(80 + i * 116, 130 + (i % 3) * 34, r(-.25, .25), i % 3 ? .95 : 1.35, () => gift(...C[i % 4])); for (let i = 0; i < 20; i++) at(r(W), r(14, 70), r(3), r(.12, .24), () => flake('#ffe9b0')); }
  return decalTex[kind] = texFrom(c); }
let treeT = null;
function treeTex() { // 一整棵松树的针叶贴图，给远处和路边用
  if (treeT) return treeT; const c = document.createElement('canvas'), H = small ? 512 : 1024; c.width = H * 2; c.height = H; const x = c.getContext('2d'), k = H / 1024; x.lineCap = 'round'; x.strokeStyle = 'rgb(48,0,0)'; x.lineWidth = 26 * k; x.beginPath(); x.moveTo(H / 2, H); x.lineTo(H / 2, H * .2); x.stroke();
  for (let i = 0; i < 520; i++) { const h = i / 520, y0 = H * (.95 - h * .90), R = H * .45 * Math.pow(1 - h, .85) * (1.05 - .22 * ((h * 8) % 1)), s = rnd(-1, 1), dp = 1 - Math.abs(s), L = R * Math.abs(s) * rnd(.85, 1.05) + R * .12, sg = s < 0 ? -1 : 1, n = Math.max(5, Math.round(L / (9 * k)));
    for (let q = 0; q <= n; q++) { const t = q / n, bx = H / 2 + sg * L * t, by = y0 + L * .16 * t * t - L * .05 * t + dp * 18 * k, lum = clamp((.30 + .55 * t + .25 * dp) * rnd(.65, 1.1)), fr = clamp((t - .6) * 1.7) * rnd(.2, .9); x.strokeStyle = `rgb(${lum * 255 | 0},${fr * 255 | 0},0)`; x.lineWidth = rnd(2, 3.6) * k; for (const a of [-1, 1]) { const l = rnd(13, 25) * k * (1 - t * .3); x.beginPath(); x.moveTo(bx, by); x.lineTo(bx + sg * l * .75, by + a * l * .55 + l * .25); x.stroke(); } } }
  return treeT = texFrom(c); }
const signTex = {};
function sign(a, b) { if (signTex[a]) return signTex[a]; const c = document.createElement('canvas'); c.width = 768; c.height = 256; const x = c.getContext('2d'), draw = () => { x.fillStyle = '#0d5b3a'; x.fillRect(0, 0, 768, 256); x.strokeStyle = '#fff'; x.lineWidth = 8; x.strokeRect(12, 12, 744, 232); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '116px "ZCOOL KuaiLe","PingFang SC","Microsoft YaHei",sans-serif'; x.fillText(a, 384, 138); x.font = '54px "ZCOOL KuaiLe",Arial,sans-serif'; x.fillText(b, 384, 212); }; draw(); draw.c = c; signTex[a] = texFrom(c); fontLater(draw, signTex[a]); return signTex[a]; }

const paintCol = o => { const p = PAINT[o.paint] || PAINT.white; return [hex(p[1]), [p[2], 0, 0]]; };
function putCar(body, wheels, p, yaw, k, col, meta, spin, steer = 0, h = -1) { const c = body.geo.car, R = c.wr, q = qAxis([0, 1, 0], yaw), C = Math.cos(yaw), N = Math.sin(yaw); body.add(p, k, q, col, meta, 0, h); body.yaw = yaw; body.at = p; body.k = k;
  for (const x of [c.fo, c.fo + c.wb]) for (const s of [-1, 1]) { const lx = (x - c.L / 2) * k, lz = s * (c.W / 2 - .048 - .356 * R) * k, st = x === c.fo ? steer : 0; wheels.add([p[0] + lx * C + lz * N, p[1] + R * k, p[2] - lx * N + lz * C], k * R, qMul(qMul(q, qAxis([0, 1, 0], st)), qMul(qAxis([0, 0, 1], spin), qAxis([1, 0, 0], s * Math.PI / 2))), [.02, .02, .022], [.62, .64, .67], 0, h); } }

function helixCar(u, o, i = 0) { const k = i % 3, a = -u * TAU * 5.5 + k * TAU / 3, r = 4.3 * Math.pow(1 - u, .86) + .1; o[0] = Math.cos(a) * r; o[1] = -.35 + u * 5.2 + Math.sin(a + k) * .16 * (1 - u); o[2] = Math.sin(a) * r; }
const CITY = [['北京', 'BEIJING'], ['上海', 'SHANGHAI'], ['广州', 'GUANGZHOU']], ROAD = { len: 480, cross: 120, lanes: [2, 5.4, 8.8] }; // 双向六车道，路口间隔 120 米

function buildDrive(id, opt) {
  const pal = PAL[opt.pal], road = id === 'fsd', geo = carGeo(opt.model), s = { id, opt, pal, stat: [], dyn: {}, orn: [], live: {}, halfW: 4.9, halfH: 5.4, cy: .55, zy: -2.1, city: false, decal: decal(opt.decal), lamp: [1, .7], gainB: road ? .75 : 1, heartC: road ? [0, 4.6, -9] : [0, .4, 0] };
  const N = Math.round((road ? 15000 : 25000) * DENS), T = s.tgt = { gather: new Float32Array(N * 3), burst: new Float32Array(N * 3), heart: new Float32Array(N * 3) }, D = s.dots = new Dots(N); s.N = N; s.k = new Float32Array(N); s.delay = new Float32Array(N);
  const nH = road ? 0 : Math.round(N * .5), nA = Math.round(N * .2), F = -3.3, K = 1.66, yaw = .5; s.hSeg = [0, nH]; s.helix = helixCar; s.ambAt = N - nA; const q = [0, 0, 0], put = (a, i, p) => { a[i * 3] = p[0]; a[i * 3 + 1] = p[1]; a[i * 3 + 2] = p[2]; }, neon = [pal.ring, pal.orn[0], pal.orn[3]], pc = paintCol(opt)[0];
  for (let i = 0; i < N; i++) {
    let g, b, h = Math.random() < .3 ? null : heartPt(0, road ? 4.6 : .4, road ? .2 : .25), sz = .045 + .05 * Math.pow(Math.random(), 4), tw = .5, fl = 0, c = pal.orn[Math.random() * 5 | 0]; const inH = h ? 2 : 0; s.k[i] = 5 + 15 * Math.random();
    if (road) {
      const m = Math.random(), sd = Math.random() < .5 ? -1 : 1, zz = Math.floor(rnd(-8, 8)) * 10;
      if (i >= s.ambAt) { const f = shell(16, 34); g = [f[0], Math.abs(f[1]) * .7 + 5, -Math.abs(f[2]) - 4]; c = [.6, .7, .95]; sz = .05 + .1 * Math.pow(Math.random(), 4); }
      else if (m < .56) { const u = Math.pow(Math.random(), 1.5), a = rnd(TAU), r = 1.25 * (1 - u) + .05; g = [sd * 15.2 + Math.cos(a) * r, .9 + u * 3.1, zz + Math.sin(a) * r]; if (Math.random() < .6) c = pal.ring; }
      else if (m < .82) { const x = rnd(-11, 11); g = [x, 7.7 - 1.4 * (1 - (x / 11) ** 2) + rnd(-.03, .03), Math.floor(rnd(-4, 4)) * 20 + 10]; c = Math.random() < .3 ? pal.star : pal.ring; sz = .06; }
      else { g = [sd * 10.75, .08, rnd(-80, 80)]; c = pal.ring; sz = .035; }
      b = shell(3.5, 17); b = [b[0], Math.abs(b[1]) + .4, b[2] - 6]; if (h) h[2] -= 9; else { h = shell(8, 20); h = [h[0], Math.abs(h[1]) + 1, h[2] - 6]; }
    } else if (i < nH) { helixCar(i / nH, q, i); g = q.slice(); c = neon[i % 3]; sz = .05 + Math.random() * .035; tw = .2; b = shell(1.6, 12); }
    else if (i >= s.ambAt) { const a = rnd(TAU); if (Math.random() < .3) { const r = 5.9 + rnd(-.05, .05); g = [Math.cos(a) * r, F + .03, Math.sin(a) * r]; c = pal.ring; tw = .3; } else { g = shell(6, 15); c = [.6, .7, .95]; } b = shell(3, 13); }
    else { const p = geo.sample().map((v, q) => q === 1 ? .45 + (v - .45) * .62 : v * .80), C = Math.cos(yaw), S0 = Math.sin(yaw); g = [(p[0] * C + p[2] * S0) * K, F + p[1] * K, (-p[0] * S0 + p[2] * C) * K]; c = Math.random() < .6 ? pc.map(v => v * .5 + .05) : scl(pal.ring, .5); sz = .02 + Math.random() * .012; b = shell(1.6, 11); }
    if (Math.random() < .012) { sz = rnd(.18, .32); fl = 1; } if (!h) h = shell(6.5, 14); put(T.gather, i, g); put(T.burst, i, b); put(T.heart, i, h); s.delay[i] = clamp((g[1] + 3.4) / 8.4) + Math.random() * .12;
    const l = rnd(.75, 1.25); D.c.set([c[0] * l, c[1] * l, c[2] * l], i * 3); D.s.set([sz, Math.random(), tw, fl + inH], i * 4);
  }
  D.up(1, 2); s.gain = road ? .8 : .52; const Q0 = [0, 0, 0, 1], st = (g, m, cap) => { const b = new Batch(g, m, cap); s.stat.push(b); return b; }; const [col, meta] = paintCol(opt);

  if (!road) {
    s.floor = [F, 7]; s.mirror = F; stageRim(st, s, 8.6); s.glowP = [0, 1.2, 0]; s.glowC = scl(pal.ring, 1.5); const body = st(geo, 10, 1), wh = st(G.wheel, 13, 4); body.ego = wh.ego = true; putCar(body, wh, [0, F, 0], yaw, K, col, meta, .3, .10); const twin = st(carGeo(opt.model, 1), 10, 1); twin.ego = twin.onlyMir = true; Object.assign(twin, { yaw, at: [0, F, 0], k: K }); twin.add([0, F, 0], K, qAxis([0, 1, 0], yaw), col, meta); body.noMir = true; // 倒影用精简版 s.shadow = [F, yaw, geo.car.L * K, geo.car.W * K];
    s.lights = (() => { const c = geo.car, C = Math.cos(yaw), N0 = Math.sin(yaw), P = (x, y, z) => [(x * C + z * N0) * K, F + y * K, (-x * N0 + z * C) * K]; const [hf, hr] = [geo.lampF, geo.lampR]; return { head: [-1, 1].map(e => P(hf[0] - .02, hf[1], e * hf[2])), tail: [-1, 1].map(e => P(hr[0] + .02, hr[1], e * hr[2])) }; })();
    const pines = [[-6.4, -3.6, 1.2], [-4.6, -5.6, 1.5], [5.2, -5.2, 1.45], [6.9, -2.6, 1.1], [-7.4, 1.0, .75], [7.3, 1.4, .72]], per = small ? 200 : 360, leaf = st(G.sprig, 3, pines.length * per), core = st(G.core, 0, 6), angs = []; core.noMir = true; // 小松树：和大树一样的针叶
    for (const [x, z, k] of pines) { core.add([x, F + .25 * k, z], [.50 * k, 2.0 * k, .50 * k], Q0, hex('0a2416'), hex('0a2416'), 0, .1); for (let i = 0; i < per; i++) { const h = hPick(), a = rnd(TAU), R = 1.12 * Math.pow(1 - h, .85) * (1.08 - .22 * ((h * 5) % 1)) + .03, r0 = R * rnd(.3, .6), ln = Math.max(.2, R * 1.05 - r0 + .1), d = norm([Math.cos(a + rnd(-.2, .2)), h > .92 ? 1.5 : rnd(-.18, .3) + h * .35, Math.sin(a + rnd(-.2, .2))]); leaf.add([x + Math.cos(a) * r0 * k, F + (.28 + h * 2.75) * k, z + Math.sin(a) * r0 * k], ln * k, qMul(qFromY(d), qAxis([0, 1, 0], rnd(TAU))), scl(hex(i % 3 ? '2f8a50' : '1f6a42'), rnd(.75, 1.2)), [.80, .90, .95], 0, .1 + h * .3); angs.push(a); } } leaf.split(angs);
    const O = (g, z, i) => { const b = shell(5, 11); if (!s.dyn.gift) s.dyn.gift = new Batch(G.gift, 1, 40); s.orn.push({ kind: 'gift', g, b, h: [b[0] * 1.2, b[1], b[2] - 2], sz: z, col: pal.orn[i % 5], col2: i % 5 === 1 ? [.9, .9, .92] : hex('f2d080'), rot: qAxis([0, 1, 0], rnd(-.7, .7)), inG: 1, p: g.slice(), v: [0, 0, 0], ax: norm([gauss(), 1, gauss()]), an: 0, spin: rnd(.3, 1), k: rnd(5, 12), sc: 1 }); };
    [[-5.7, 2.7, 1.1], [-4.9, 3.7, .75], [-6.5, 1.5, .7], [4.3, 2.7, 1.0], [5.3, 1.9, .75], [3.5, 3.6, .65], [4.9, -2.8, 1.1], [5.9, -1.7, .8], [-5.2, -2.6, 1], [-6.1, -1.4, .7]].forEach(([x, z, k], i) => O([x, F + k * .48, z], k, i));
    s.dyn.star = new Batch(G.star, 5, 1); s.orn.push({ kind: 'star', g: [0, 5.25, 0], b: [0, 7.5, 0], h: [0, 7.5, 0], sz: 1, col: pal.star, col2: pal.star, rot: Q0, inG: 1, p: [0, 5.25, 0], v: [0, 0, 0], ax: [0, 1, 0], an: 0, spin: 1, k: 9, sc: 1 }); s.top = s.orn[s.orn.length - 1];
    return s;
  }

  // ---- 城市夜路：北京 → 上海 → 广州，首尾相接 ----
  Object.assign(s, { halfW: 3.1, halfH: 3.5, cy: 2.1, zy: 1.2, glowP: [0, 9, 0], glowC: [0, 0, 0] }); let sd = 97; const r = (a = 1, b) => { sd = (sd * 16807) % 2147483647; const v = sd / 2147483647; return b === undefined ? v * a : a + v * (b - a); }, SC = -2;
  const box = st(G.cube, 11, 420), rnd12 = st(G.taper, 12, 8), cyl = st(G.cyl, 12, 24), vase = st(G.vase, 11, 2), waist = st(G.waist, 15, 2), plain = st(G.cube, 0, 200), roof = st(G.roof, 0, 12), hip = st(G.hip, 0, 60), sph = st(G.sph, 2, 80), pole = st(G.stick, 0, 120), bulb = st(G.sph, 5, 200), tree = st(G.card, 3, 100); tree.tex = treeTex();
  const B = (x, z, w, h, d, c, lit, y = 0, rot = Q0) => box.add([x, y + h / 2, z], [w, h, d], rot, c, lit, r(), SC), PL = (x, y, z, w, h, d, c, rot = Q0, e = 0) => plain.add([x, y + h / 2, z], [w, h, d], rot, c, c, e, SC);
  const warm = hex('ffc98a'), cool = hex('a8d0ff'), pale = hex('ffeccb');
  const LM = [[[-1, 52, 20], [1, 96, 15], [1, 34, 16], [-1, 112, 8]], [[-1, 70, 12], [1, 54, 10], [1, 86, 9], [-1, 112, 9]], [[1, 70, 13], [-1, 56, 10], [-1, 84, 10]]]; // 每座城市的地标：[左右, 位置, 留空]
  // 路是往 -z 开的：z 越小越靠前。每座城市占 160 米
  for (let c = 0; c < 3; c++) { const z0 = -c * 160;
    for (const sdx of [-1, 1]) { for (let z = 6; z < 158; ) { const w = r(8, 13), zc = z + w / 2, m = ((zc + c * 160 + 60) % 120) - 60; if (Math.abs(m) > 20 + w / 2 && !LM[c].some(([e, a, k]) => e === sdx && Math.abs(zc - a) < k + w / 2)) { const h = c === 0 ? r(4, 6.5) : r(4.5, 9); if (r() < .3) { z += w; continue; } B(sdx * (25 + r(2)), z0 - zc, r(8, 11), h, w - 1, c === 0 ? [.035, .03, .03] : c === 1 ? [.02, .028, .045] : [.026, .034, .036], r() < (c === 1 ? .45 : .75) ? warm : cool); if (c === 0 && h < 9) hip.add([sdx * 25.5, h, z0 - zc], [13, 4.5, w + 1], qAxis([0, 1, 0], Math.PI / 2 * (w > 10 ? 1 : 0)), hex('3a4048'), hex('3a4048'), 0, SC); } z += w; }
      for (let i = 0; i < 9; i++) { const z = 8 + i * 17 + r(6), h = c === 0 ? r(11, 19) : r(16, 32); if (LM[c].some(([e, a, k]) => e === sdx && Math.abs(z - a) < k + 12)) continue; B(sdx * r(38, 58), z0 - z, r(9, 15), h, r(9, 14), [.018, .022, .034], r() < .5 ? warm : cool); } }
  }
  const before = s.stat.map(b => b.n);
  { // 北京：城楼、祈年殿、央视大楼、中国尊
    const red = hex('8f1d18'), gold = hex('d8a32a'), X = -31, Z = -52; PL(X, 0, Z, 12, 8, 34, red); PL(X, 8, Z, 12.6, .7, 34.6, [.75, .7, .62]); PL(X, 8.7, Z, 8, 4.4, 26, hex('a8261d'), Q0, .08); hip.add([X, 12.8, Z], [32, 6, 13], qAxis([0, 1, 0], Math.PI / 2), gold, gold, .08, SC); PL(X, 14, Z, 5.4, 2.6, 18, hex('a8261d'), Q0, .08); hip.add([X, 16.4, Z], [24, 7, 9], qAxis([0, 1, 0], Math.PI / 2), gold, gold, .1, SC); for (const d of [-11, -5.5, 0, 5.5, 11]) PL(X + 5.7, 0, Z + d, 1, 4.6, 2.6, [.01, .008, .008]);
    const tx = 29, tz = -96, blue = hex('23508f'); [[13, 0], [11, 1], [9, 2]].forEach(([q0, y]) => cyl.add([tx, y, tz], [q0, 1, q0], Q0, [.7, .7, .68], [0, 0, 0], 0, SC)); [[6.6, 3, 4, 8.4], [5, 8.2, 2.6, 6.6], [3.4, 11.8, 2.4, 5]].forEach(([q0, y, h, e]) => { cyl.add([tx, y, tz], [q0, h, q0], Q0, hex('a3271c'), warm, 0, SC); roof.add([tx, y + h, tz], [e, 4.6, e], Q0, blue, blue, .07, SC); }); sph.add([tx, 17.2, tz], [1.1, 1.7, 1.1], Q0, gold, gold, .5, SC);
    const cx = 33, cz = -34, k = [.03, .035, .045]; B(cx, cz - 7, 8, 34, 8, k, cool, 0, qAxis([1, 0, 0], .09)); B(cx + 7, cz + 8, 8, 31, 8, k, cool, 0, qAxis([1, 0, 0], -.09)); B(cx + 3, cz - 4, 13, 8, 9, k, cool, 28); B(cx + 6, cz + 2, 8, 8, 13, k, cool, 27); B(cx + 3, cz, 14, 6, 20, k, cool, 0); vase.add([-40, 28, -112], [9.5, 0, 9.5], Q0, k, pale, .3, SC); vase.n--; vase.add([-40, 0, -112], [10, 60, 10], qAxis([0, 1, 0], Math.PI / 4), k, pale, .3, SC); }
  { // 上海：圆球高塔、扭转的摩天楼、瓶起子、宝塔形大厦
    const z = -230, x = -30, mg = hex('d84a9a'); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; pole.add([x + Math.cos(a) * 2, 0, z + Math.sin(a) * 2], [.7, 36, .7], Q0, [.45, .4, .5], [0, 0, 0], .05, SC); pole.add([x + Math.cos(a) * 7, 0, z + Math.sin(a) * 7], [.6, 14, .6], qMul(qAxis([-Math.sin(a), 0, Math.cos(a)], .38), Q0), [.45, .4, .5], [0, 0, 0], .05, SC); } for (const [y, d] of [[13, 11], [34, 8], [42, 3.4]]) sph.add([x, y, z], d, Q0, mg, mg, .16, SC); for (let i = 0; i < 4; i++) sph.add([x, 19 + i * 3, z], 2.4, Q0, mg, mg, .3, SC); pole.add([x, 42, z], [.28, 15, .28], Q0, [.7, .7, .8], [0, 0, 0], .2, SC);
    rnd12.add([32, 0, -214], [7.5, 62, 7.5], Q0, [.02, .03, .05], cool, .8, SC); B(36, -246, 9, 44, 9, [.025, .035, .05], cool); PL(36, 44, -249.4, 8.4, 7, 2, [.16, .2, .28]); PL(36, 44, -242.6, 8.4, 7, 2, [.16, .2, .28]); PL(36, 50, -246, 8.4, 1.8, 8.8, [.2, .25, .34], Q0, .1); [[11, 22, 0], [9, 10, 22], [7, 7, 32], [4.6, 4, 39]].forEach(([w, h, y]) => B(-33, -272, w, h, w, [.04, .034, .025], pale, y)); pole.add([-33, 43, -272], [.25, 7, .25], Q0, [.8, .7, .4], [0, 0, 0], .3, SC); }
  { // 广州：小蛮腰、双子塔
    waist.add([31, 0, -390], [6.4, 58, 6.4], Q0, pal.ring, pal.orn[0], .3, SC); pole.add([31, 57, -390], [.3, 16, .3], Q0, [1, .5, .5], [0, 0, 0], .5, SC); cyl.add([-31, 0, -376], [6, 52, 6], Q0, [.02, .03, .04], cool, .2, SC); B(-34, -404, 11, 56, 11, [.03, .032, .034], pale); B(-34, -404, 8, 6, 8, [.05, .05, .05], pale, 56); }
  s.stat.forEach((b, j) => { for (let i = before[j]; i < b.n; i++) { // 地标整体缩小一些，开近了也能看全
    const o = i * 18, a = b.a, e = Math.sign(a[o]), c = Math.min(2, Math.floor(-a[o + 2] / 160)), zc = -c * 160 - LM[c].filter(m => m[0] === e).map(m => m[1]).sort((p, q) => Math.abs(p + a[o + 2] + c * 160) - Math.abs(q + a[o + 2] + c * 160))[0], k = .62; a[o] = e * 35 + (a[o] - e * 31) * k; a[o + 1] *= k; a[o + 2] = zc + (a[o + 2] - zc) * k; for (let q = 3; q < 6; q++) a[o + q] *= k; } });
  for (let i = 0; i < 24; i++) for (const e of [-1, 1]) { const z = -i * 20 - 10, m = ((i * 20 + 60) % 120) - 60; pole.add([e * 11.1, 0, z], [.08, 8.2, .08], Q0, [.1, .11, .13], [0, 0, 0], 0, SC); bulb.add([e * 10.6, 8.1, z], [1.1, .18, .34], Q0, hex('ffd9a0'), [0, 0, 0], 1, SC); if (i < 8) for (const y of [5.6, 4.7]) sph.add([e * 11.45, y, z], [.62, .52, .62], Q0, hex('d81f1a'), hex('ffd257'), .42, SC); if (Math.abs(m) > 30) PL(e * 11.1, 0, z + 10, .62, .55, 17, hex('173a24')); } // 路灯立在机非隔离带上，两盏灯之间是一段绿篱
  for (let i = 0; i < 48; i++) if (Math.abs(((i * 10 + 60) % 120) - 60) > 11) for (const e of [-1, 1]) tree.add([e * 15.2, .12, -i * 10], [4.5 * r(.88, 1.1), 3.75 * r(.9, 1.1), 4.5 * r(.88, 1.1)], qAxis([0, 1, 0], r(3)), scl(hex('2f8450'), r(.8, 1.1)), [.72, .82, .90], 0, SC);
  const live = (k, g, m, cap) => { const b = s.live[k] = new Batch(g, m, cap); return b; }; live('ego', geo, 10, 1).ego = true; live('a', carGeo('yj', 1), 10, 16); live('b', carGeo('m3h', 1), 10, 16); live('aF', carGeo('yj', 2), 10, 16); live('bF', carGeo('m3h', 2), 10, 16); live('wheel', G.wheel, 13, 80); live('lamp', G.sph, 5, 24); live('post', G.cube, 0, 40); live('fc', G.cube, 0, 600); live('fs', G.sph, 0, 280); live('fn', G.cone, 0, 60); live('fw', G.cyl, 0, 24);
  const paints = Object.values(PAINT).map(p => hex(p[1])); s.drive = { scr: 0, F: 1, off: 0, dotA: 1, signA: 1, skipI: 999, ucool: 1, v: 0, x: ROAD.lanes[1], tx: ROAD.lanes[1], cool: 3, spin: 0, red: null, seen: null, gap: 2, wait: 0, note: '', flash: 0, dist: 0, meta, col, cars: Array.from({ length: 14 }, (_, i) => ({ same: i < 7, x: (i < 7 ? 1 : -1) * ROAD.lanes[i % 3], z: i < 7 ? -22 - i * 16 : -14 - (i - 7) * 21, v: 6, f: i < 7 ? rnd(.6, .88) : rnd(.7, 1.1), g: i % 3 ? 'a' : 'b', col: paints[(i * 5 + 2) % paints.length] })).map(c => Object.assign(c, { tx: c.x })), folk: mkFolk() };
  s.cx = 4.4; s.tick = driveTick; return s;
}

const FOLK = { coat: ['8e1b22', '1f2b4d', 'a07a4c', '33363d', '1f4a35', 'd8cfc0', '5a1830', 'c9952e', '3d5a80', '6b2d5c'], pants: ['1c2230', '111114', '3a3d44', '2b2620', '4a3b2a'], skin: ['f1c9a5', 'd9a87e', 'b07a52', 'f5d6bc'], hair: ['17120e', '3b2618', '6b4a2b', '0c0c0e', '8a8680'], hat: ['c8102e', '1f6f43', 'e8e2d4', 'd9a21b', '2c4f8a'], dog: ['c8913a', 'eee8dc', '1a1716', '6b4426', 'a8a49c'], bike: ['c8102e', '1d1f24', 'e8e4da', '2c6fb0', '1f6f43'] };
function mkFolk() { // k：0 走路，1 遛狗，2 骑车。z 以自己的车为准，dir 为 1 表示和我们同向
  const C = {}; for (const k in FOLK) C[k] = FOLK[k].map(hex); const pk = a => a[Math.random() * a.length | 0], out = [];
  const look = () => ({ coat: pk(C.coat), pants: pk(C.pants), skin: pk(C.skin), hair: pk(C.hair), hat: Math.random() < .3 ? 1 : Math.random() < .45 ? 2 : 0, hc: pk(C.hat), scarf: Math.random() < .45 ? pk(C.hat) : null, h: rnd(.9, 1.07) });
  for (let i = 0; i < 32; i++) { const e = i % 2 ? 1 : -1, dir = Math.random() < .5 ? 1 : -1; out.push({ k: 0, x: e * (dir * e > 0 ? rnd(15.9, 16.9) : rnd(17.3, 18.4)), z: rnd(-140, 28), dir, v: rnd(1.05, 1.55), ph: rnd(TAU), ...look() }); }
  for (let i = 0; i < 6; i++) { const e = i % 2 ? 1 : -1; out.push({ k: 1, x: e * rnd(16.8, 17.8), z: rnd(-140, 28), dir: Math.random() < .5 ? 1 : -1, v: rnd(.85, 1.15), ph: rnd(TAU), dc: pk(C.dog), ds: rnd(.75, 1.2), ...look() }); }
  for (let i = 0; i < 8; i++) { const e = i % 2 ? 1 : -1; out.push({ k: 2, x: e * rnd(12.3, 13.1), z: rnd(-140, 28), dir: e, v: rnd(3.6, 5.6), ph: rnd(TAU), bc: pk(C.bike), ...look() }); }
  for (const f of out) f.e = -Math.sign(f.x); return out; }
function folkTick(d, adv, dt, sp) { // 人都用方块和圆球拼出来，走路时腿和胳膊前后摆，骑车时脚踩着脚蹬转圈
  const Lv = S.live, cb = Lv.fc, sb = Lv.fs, Q = [0, 0, 0, 1], dark = [.02, .02, .025], red = hex('c8102e'), snow = [.92, .92, .9];
  const bar = (a, b, w, t, c) => { const v = sub(b, a), L = Math.hypot(...v) || 1e-3; cb.add(scl(add(a, b), .5), [w, L, t], qFromY(scl(v, 1 / L)), c, c, .04); };
  const head = (P, y, f) => { const h = f.h; sb.add(P(0, y, 0), [.22 * h, .25 * h, .23 * h], Q, f.skin, f.skin, .04); sb.add(P(0, y + .04 * h, -.025), [.235 * h, .2 * h, .24 * h], Q, f.hair, f.hair, .02);
    if (f.hat === 1) { Lv.fn.add(P(0, y + .27 * h, -.02), .38 * h, Q, red, red, .06); sb.add(P(0, y + .1 * h, -.01), [.27 * h, .06 * h, .27 * h], Q, snow, snow, .1); sb.add(P(0, y + .5 * h, -.02), .08 * h, Q, snow, snow, .1); } // 圣诞帽
    else if (f.hat === 2) sb.add(P(0, y + .08 * h, -.01), [.25 * h, .17 * h, .25 * h], Q, f.hc, f.hc, .04); // 毛线帽
    if (f.scarf) sb.add(P(0, y - .15 * h, 0), [.26 * h, .08 * h, .24 * h], Q, f.scarf, f.scarf, .04); };
  const walker = (f, P, hold) => { const h = f.h, sw = Math.sin(f.ph) * .42, bob = Math.abs(Math.cos(f.ph)) * .03 * h, hy = .9 * h + bob, sy = 1.43 * h + bob, Lg = .88 * h, La = .6 * h;
    for (const s of [-1, 1]) { const a = s * sw, aa = s === hold ? .5 : -a * .8; bar(P(s * .1, hy, 0), P(s * .1, hy - Lg * Math.cos(a), Lg * Math.sin(a)), .14, .15, f.pants); bar(P(s * .24, sy, 0), P(s * .27, sy - La * Math.cos(aa), La * Math.sin(aa)), .1, .11, f.coat); }
    cb.add(P(0, 1.15 * h + bob, 0), [.4, .62 * h, .25], Q, f.coat, f.coat, .04); head(P, 1.62 * h + bob, f); return P(hold * .27, sy - La * Math.cos(.5), La * Math.sin(.5)); };
  const dog = (f, P) => { const k = f.ds, D = (lx, y, lf) => P(f.e * .55 + lx, y, .95 + lf), dy = .34 * k, tr = Math.sin(f.ph * 1.6) * .55, dk = scl(f.dc, .55);
    sb.add(D(0, dy, 0), [.24 * k, .24 * k, .56 * k], Q, f.dc, f.dc, .04); sb.add(D(0, dy + .15 * k, .33 * k), [.2 * k, .19 * k, .22 * k], Q, f.dc, f.dc, .04); sb.add(D(0, dy + .11 * k, .45 * k), [.1 * k, .09 * k, .13 * k], Q, dk, dk, .02);
    for (const sx of [-1, 1]) { cb.add(D(sx * .07 * k, dy + .25 * k, .31 * k), [.05 * k, .09 * k, .03 * k], Q, dk, dk, .02); for (const sz of [-1, 1]) { const a = sx * sz * tr, L = .3 * k, y0 = dy - .02 * k; bar(D(sx * .07 * k, y0, sz * .17 * k), D(sx * .07 * k, y0 - L * Math.cos(a), sz * .17 * k + L * Math.sin(a)), .06 * k, .06 * k, f.dc); } }
    bar(D(0, dy + .04 * k, -.26 * k), D(0, dy + .2 * k + Math.sin(f.ph * 5) * .03, -.4 * k), .04 * k, .04 * k, f.dc); return D(0, dy + .12 * k, .26 * k); }; // 返回项圈的位置
  const bike = (f, P) => { const h = f.h, Q2 = qAxis([0, 0, 1], Math.PI / 2); for (const lf of [-.52, .52]) Lv.fw.add(P(.02, .34, lf), [.34, .04, .34], Q2, dark, dark, 0);
    const bb = P(0, .34, -.02), seat = P(0, .86, -.22), hd = P(0, .9, .38), hl = P(0, .72, .42); for (const [a, b] of [[bb, seat], [seat, hd], [bb, hl], [hl, P(0, .34, .52)], [seat, P(0, .34, -.52)], [bb, P(0, .34, -.52)]]) bar(a, b, .04, .04, f.bc);
    bar(hd, P(0, 1, .42), .035, .035, dark); cb.add(P(0, 1, .42), [.54, .035, .035], Q, dark, dark, .02); cb.add(P(0, .9, -.24), [.13, .05, .26], Q, dark, dark, 0);
    bar(P(0, .96, -.22), P(0, 1.42 * h, .1), .38, .25, f.coat);
    for (const s of [-1, 1]) { bar(P(s * .2, 1.38 * h, .08), P(s * .25, 1, .42), .09, .1, f.coat); const th = f.ph + (s > 0 ? 0 : Math.PI), py = .34 + .17 * Math.cos(th), pf = -.02 + .17 * Math.sin(th), hy = .94, hf = -.2, dy = py - hy, df = pf - hf, dd = Math.hypot(dy, df), q = Math.sqrt(Math.max(0, .46 * .46 - dd * dd / 4)) / (dd || 1), ky = (hy + py) / 2 + df * q, kf = (hf + pf) / 2 - dy * q;
      bar(P(s * .11, hy, hf), P(s * .12, ky, kf), .13, .14, f.pants); bar(P(s * .12, ky, kf), P(s * .12, py, pf), .11, .12, f.pants); }
    head((lx, y, lf) => P(lx, y, lf + .16), 1.6 * h, f); sp.push([P(0, .9, .52), [.9, .88, .8], .45]); sp.push([P(0, .72, -.64), [1.3, .05, .04], .4]); }; // 车头白灯、车尾红灯
  const hi = d.uwin ? 125 : 28; for (const f of d.folk) { let P; if (f.hx) { f.x += f.hx * f.v * dt; f.z += adv; f.ph += f.v * dt * (f.k === 2 ? 2.6 : 4.2); if (Math.abs(f.x) > 22 || f.z > 12) { const e = Math.random() < .5 ? 1 : -1; f.hx = 0; f.x = e * (f.k === 2 ? rnd(12.3, 13.1) : rnd(16, 18.2)); f.e = -e; if (f.k === 2) f.dir = e; f.z = rnd(-142, -112); continue; } P = (lx, y, lf) => [f.x + f.hx * lf, y, f.z + lx]; } else { // 横穿马路的人走到身后、走出马路，就回到远处的人行道上
    let st = -f.dir * f.v * dt; if (waitZone(d.fh, f, st)) st = 0; f.z += adv + st; if (st) f.ph += f.v * dt * (f.k === 2 ? 2.6 : 4.2); else f.ph += (Math.round(f.ph / Math.PI) * Math.PI - f.ph) * Math.min(1, dt * 6); if (f.z > hi) f.z = hi === 28 ? f.z - 170 : rnd(-142, -120); else if (f.z < -142) f.z += 170; if (f.z < -128 || f.z > hi - 4) continue;
    P = (lx, y, lf) => [f.x + lx, y, f.z - f.dir * lf]; }
    if (f.k === 2) bike(f, P); else if (f.k === 1) { const hand = walker(f, P, f.e); bar(hand, dog(f, P), .015, .015, red); } else walker(f, P, 0); }
}
const SPEED = { slow: ['悠闲', 9], mid: ['正常', 14.5], fast: ['快些', 21] };
// 转弯：在路口前选好车道，停止线处让行，按圆弧开过去。开的时候世界冻住、绕着车转；出了路口换成新街道，画面接得上
const SL = 20, VT = { L: 7.5, R: 4.6, U: 3.6 }, TN = { L: '左转', R: '右转', U: '掉头' }, XR = [120, 0, 240, 360], XG = [1, -1, -1, 1];
const WS = d => SW(d.F * d.scr + d.off); // 这条街的滚动量：自己的车在街道坐标的 -WS 处
const kOf = s => ((Math.round(s / 120) % 4) + 4) % 4;
function crossOf(d, sI) { const k = kOf(sI), o = d.xo && d.xo.k === k ? d.xo : null; return o ? [o.s, o.F] : [XR[k], d.F * XG[k]]; } // 路口 sI 的横街：[横街上这个路口的位置, 横街方向]
function pathAt(m, s) { if (s < 0) return [m.x0, m.zs - s, 0]; const a = Math.min(s / m.R, m.ph), th = m.g * a, x = m.C[0] + m.R * m.g * Math.cos(a), z = m.C[1] - m.R * Math.sin(a); if (s <= m.R * m.ph) return [x, z, th]; const e = s - m.R * m.ph; return [x - Math.sin(th) * e, z - Math.cos(th) * e, th]; }
function turnGeo(T, x0, zs, zI) { const g = T === 'R' ? -1 : 1, R = T === 'L' ? zs - zI + 2 : T === 'R' ? zs - zI - 8.8 : (x0 + 8.8) / 2, ph = T === 'U' ? Math.PI : Math.PI / 2; return { type: T, g, x0, zs, zI, R, ph, C: [x0 - g * R, zs], end: R * ph + (T === 'U' ? 0 : Math.max(0, 22 - Math.abs(x0 - g * R))) }; }
function folkZone(m) { // 车开过人行道、非机动车道的地方：行人和骑车的人在旁边停一下
  return { e: m.type === 'L' ? -1 : 1, zc: x => { const q = m.g * (x - m.C[0]); return q >= 0 ? m.zs - Math.sqrt(Math.max(0, m.R * m.R - q * q)) : m.zs - m.R; } }; }
const inZone = (h, f, dz = 0, w = 3) => h && Math.sign(f.x) === h.e && Math.abs(f.x) > 11.5 && Math.abs(f.z + dz - h.zc(f.x)) < w;
const waitZone = (h, f, st) => { if (!h || Math.sign(f.x) !== h.e || Math.abs(f.x) <= 11.5) return false; const z = h.zc(f.x), a = Math.abs(f.z - z), b = Math.abs(f.z + st - z); return b < a && b < 3.6 && a >= 3; }; // 走到车道边上的先停下；已经走到中间的接着走过去
function slotCars(d, list, same) { const zs = same ? [-128, -141, 24, 19] : [-134, -150, -166, -182]; for (const c of list) c.z = 1e4; for (const c of list) { const o = []; for (const z of zs) for (const x of ROAD.lanes) o.push([(same ? 1 : -1) * x, z]); const s = o.filter(([x, z]) => !d.cars.some(q => q !== c && q.same === same && Math.abs(q.x - x) < 1.6 && Math.abs(q.z - z) < 12)); const p = s[Math.random() * Math.min(s.length, same ? 6 : 12) | 0] || o[0]; [c.x, c.z] = p; c.tx = c.x; } } // 新出现的车：前面雾里或身后看不见的地方，各占一个空位
function rebase(d, M) { // 转完弯：换成新的街道，自己的车回到画面原处、车头朝前
  const LS = ROAD.lanes, F = d.F, sI = -WS(d) + F * M.zI, max = (SPEED[S.opt.speed] || SPEED.mid)[1]; let nF, nS, nz;
  if (M.type === 'U') { nF = -F; nS = sI; nz = M.ez - M.zI; d.x = -M.ex; if (d.xo) { d.xo.F = -d.xo.F; d.xo.z = M.ez - d.xo.z; } for (const f of d.folk) if (f.hx) f.hx = -f.hx;
    for (const c of d.cars) { c.same = !c.same; c.x = -c.x; c.tx = -c.tx; c.z = M.ez - c.z; } for (const sm of [true, false]) { const L = d.cars.filter(c => c.same === sm && c.z > 26); slotCars(d, L, sm); for (const c of L) c.v = max * c.f; } for (const f of d.folk) { f.x = -f.x; f.z = M.ez - f.z; f.dir = -f.dir; f.e = -f.e; } } // 掉头：车和人都还在，只是换了个方向看
  else { const [sx, Fx] = crossOf(d, sI); nF = M.type === 'L' ? Fx : -Fx; nS = sx; nz = Math.abs(M.ex); d.x = M.type === 'L' ? M.zI - M.ez : M.ez - M.zI; d.xo = { k: kOf(sx), s: sI, F: M.type === 'L' ? -F : F, z: nz }; // 刚离开的那条街成了身后的横街
    for (const sm of [true, false]) { const L = d.cars.filter(c => c.same === sm); slotCars(d, L, sm); for (const c of L) c.v = max * c.f; }
    const c = Math.cos(M.th), s = Math.sin(M.th), tx = M.x0 - (c * M.ex - s * M.ez), tz = -(s * M.ex + c * M.ez);
    for (const f of d.folk) { const nx = c * f.x - s * f.z + tx, nz = s * f.x + c * f.z + tz; if (!f.hx && Math.abs(nx) < 21 && nz > -12 && nz < 30) { f.hx = s * f.dir; f.e *= s; f.x = nx; f.z = nz; } else if (!f.hx) f.z = Math.random() < .2 ? rnd(12, 26) : rnd(-142, -108); } } // 新街上的车和人从远处的雾里进来；路口边上看得到的行人接着横穿马路
  d.x = LS.reduce((a, b) => Math.abs(b - d.x) < Math.abs(a - d.x) ? b : a); d.F = nF; d.scr = SW(nz); d.off = SW(-nS); d.tx = d.x; d.man = null; d.plan = null; d.hold = false; d.fh = null; d.uwin = false; d.skipI = M.type === 'U' ? 999 : nz; d.seen = d.pidx = d.red = null; d.wt = 0; d.snapDots = 1; d.cool = 2;
}
function driveTick(dt, t) { // 自动驾驶：跟车、等红灯、超慢车、路口转弯
  const d = S.drive, max = (SPEED[S.opt.speed] || SPEED.mid)[1], LN = ROAD.cross, LS = ROAD.lanes, mod = (a, n) => ((a % n) + n) % n; d.cool -= dt; d.flash -= dt; d.ucool = d.ucool || 0;
  let M = d.man, iz, idx, stop, stopO; const at = () => { iz = -mod(-d.scr, LN) - (mod(-d.scr, LN) < 18 ? LN : 0); idx = Math.round((iz - d.scr) / LN); stop = iz + SL - .4; stopO = iz - SL + .4; }; at(); // 前方最近的路口；对向车的停止线在路口另一边
  if (d.seen !== idx && stop > -62) { d.seen = idx; const r = !(d.gap > 0) && Math.random() < .35; d.red = r ? idx : null; d.gap = r ? 3 : (d.gap || 0) - 1; d.wait = 0; } // 红灯少一些：亮过一次红灯后，至少连过三个绿灯
  if (d.pidx !== idx && !M) { d.pidx = idx; const r = Math.random(); d.plan = r < .2 ? 'L' : r < .4 ? 'R' : r < .48 && d.ucool <= 0 ? 'U' : null; d.ucool = d.plan === 'U' ? 3 : d.ucool - 1; d.uwin = d.plan === 'U'; d.wt = 0; } // 每个路口先想好：直行、左转、右转，偶尔掉头
  const PL = d.plan ? (d.plan === 'R' ? LS[2] : LS[0]) : null; if (PL !== null && stop > -34 && Math.abs(d.x - PL) > .3) { d.plan = null; d.uwin = false; } // 没能及时并到转弯车道，就直行
  const red = d.red === idx, row = d.cars.filter(c => c.same), on = (c, x) => Math.abs(c.x - x) < 1.6 || Math.abs(c.tx - x) < 1.6, ahead = (x, z, me) => row.filter(c => c !== me && on(c, x) && c.z < z).sort((a, b) => b.z - a.z)[0];
  let clear = true, why = ''; if (d.plan && !M && stop > -45) { const m = turnGeo(d.plan, PL, stop, iz); d.fh = d.plan === 'U' ? null : folkZone(m); if (d.plan !== 'R' && d.cars.some(c => !c.same && c.z < iz + 18 && (c.z + 2.4 > stopO + .3 || (c.v > .5 && stopO - .9 - c.z - 2.4 < c.v * c.v / 6.4 + 3)))) { clear = false; why = '等对向车辆通过'; } /* 对向车刹得住才转 */ if (d.folk.some(f => inZone(d.fh, f))) { clear = false; why = '礼让行人'; } } else if (!M) d.fh = null;
  const halt = red || (d.plan && !M && !clear), limR = (front, v) => red && front > stop - .5 ? Math.min(v, Math.sqrt(Math.max(0, 6.4 * (front - stop - .9)))) : v, limE = (front, v) => halt && front > stop - .5 ? Math.min(v, Math.sqrt(Math.max(0, 6.4 * (front - stop - .9)))) : v;
  const me = M ? { x: M.ex, z: M.ez, v: d.v } : { x: d.x, z: 0, v: d.v };
  const follow = (v, z, o) => o ? Math.min(v, Math.max(0, o.v + (z - o.z - 7.4) * .55)) : v, go = (v, w) => v + clamp(w - v, -7.5 * dt, 2.6 * dt);
  let want, adv; d.wish = null;
  if (!M) {
    const lead = ahead(d.tx, 0); want = limE(-2.4, follow(max, 0, lead)); const li = LS.indexOf(d.tx), nb = [li - 1, li + 1].filter(i => i >= 0 && i < LS.length).map(i => LS[i]), free = x => !row.some(c => on(c, x) && c.z > -15 && c.z < 11), roomy = x => { const o = ahead(x, 0); return !o || -o.z > max * 2.5 || o.v > lead.v + 1.5; }; // 超车先看左边那条道
    if (!d.plan && lead && -lead.z < 32 && lead.v < max * .9 && !red && stop < -26 && Math.abs(d.tx - d.x) < .15) { const o = nb.find(x => free(x) && roomy(x)); if (o === undefined) d.wish = nb.filter(roomy); else if (d.cool < 0) { d.tx = o; d.cool = 3.5; d.note = 'pass'; } } // 想超车但旁边有车：让旁边的车让一让（见下面）
    if (PL !== null && d.plan) { want = Math.min(want, Math.sqrt(VT[d.plan] ** 2 + 3.6 * Math.max(0, -stop))); if (Math.abs(d.tx - PL) > .1 && Math.abs(d.tx - d.x) < .15) { const nx = LS[li + Math.sign(LS.indexOf(PL) - li)]; if (d.cool < 0 && free(nx)) { d.tx = nx; d.cool = 2.2; d.note = 'turn'; } else { d.wish = [nx]; want = Math.min(want, max * .78); } } } // 提前并到转弯车道，旁边有车就请它让一让
    if (d.ask) { d.ask = 0; const o = nb.find(free); if (o !== undefined) { d.tx = o; d.cool = 6; d.note = 'ask'; } else toast('旁边有车，等一下再变道'); }
    d.v = go(d.v, want); adv = d.v * dt; const dx = d.tx - d.x; d.x += clamp(dx * 1.6, -2, 2) * dt * Math.min(1, d.v / 3); if (Math.abs(dx) < .15) d.note = '';
    if (d.plan && halt && d.v < .3 && stop > -6) d.wt += dt;
    if (d.plan && stop >= 0 && !red) { const T = d.plan; d.x = d.tx = PL; M = d.man = Object.assign(turnGeo(T, PL, T === 'U' ? iz + adv + 6 : 0, iz + adv), { ex: PL, ez: 0, th: 0 }); M.sig = M.zs; d.hold = T !== 'R'; d.note = ''; } // 过了停止线就开始转
  } else adv = 0;
  if (M) { let w = VT[M.type]; if (M.sig < 0) w = follow(w, M.ez, row.filter(c => Math.abs(c.x - M.x0) < 1.6 && c.z < M.ez).sort((a, b) => b.z - a.z)[0]); // 掉头前在路口里先往前开一小段
    want = w; d.v = go(d.v, w); M.sig += d.v * dt; [M.ex, M.ez, M.th] = pathAt(M, M.sig); d.x = d.tx = M.type === 'U' ? lerp(M.x0, 8.8, smooth(M.sig / (M.R * M.ph))) : M.x0; me.x = M.ex; me.z = M.ez;
    d.fh = M.type === 'U' ? null : folkZone(M); if (M.sig >= M.end) { rebase(d, M); M = null; at(); } }
  d.scr = mod(d.scr + adv, ROAD.len); d.dist += d.v * dt; d.spin += d.v * dt / .335; d.adv = adv; d.skipI = (d.skipI === undefined ? 999 : d.skipI) + adv; if (d.xo) { d.xo.z += adv; if (d.xo.z > 260) d.xo = null; }
  if (red && d.v < .25) d.wait += dt; if (d.wait > 3) { d.red = null; d.wait = 0; d.go = t; }
  const hi = d.uwin ? 125 : 26, hold = (d.hold && M) || (d.plan && d.plan !== 'R' && !M && d.wt > 2.5); // 要掉头时身后的车和人先别收走；等着左转、掉头久了，对向车让一让
  for (const c of d.cars) { if (c.same) { const yd = d.wish && c.z > -15 && c.z < 11 && d.wish.some(x => on(c, x)) ? (c.z > -4 ? -1 : 1) : 0, mine = M ? c.z > M.ez - 3 && Math.abs(c.x - M.ex) < 5.5 : 0 < c.z && (on(c, d.x) || on(c, d.tx)); let w = limR(c.z - 2.4, follow(max * (yd > 0 ? 1.08 : c.f), c.z, [ahead(c.x, c.z, c), ahead(c.tx, c.z, c), mine ? me : null].filter(Boolean).sort((a, b) => b.z - a.z)[0])); if (yd < 0) w = Math.min(w, Math.max(0, d.v - 2.5)); c.v = go(c.v, w); // 礼让：并排或在后面的松油门，在前面的加速开走
      c.cool = (c.cool === undefined ? rnd(2, 6) : c.cool) - dt; const L = ahead(c.tx, c.z, c); // 别的车也会变道超慢车，免得三条道被并排的慢车堵死
      if (!M && c.cool < 0 && Math.abs(c.tx - c.x) < .1 && c.z < 18 && c.z > -120 && L && c.z - L.z < 22 && L.v < max * c.f - 1.2) { const i = LS.indexOf(c.tx), o = [i - 1, i + 1].filter(j => j >= 0 && j < LS.length).map(j => LS[j]).filter(x => { const A = ahead(x, c.z, c); return (!A || A.z < L.z - 8 || A.v > L.v + 1.5) && !row.some(q => q !== c && on(q, x) && q.z > c.z - 14 && q.z < c.z + 10) && !(c.z > -10 && c.z < 14 && (Math.abs(d.x - x) < 1.6 || Math.abs(d.tx - x) < 1.6)); })[0]; if (o !== undefined) { c.tx = o; c.cool = rnd(5, 9); } }
      c.x += clamp((c.tx - c.x) * 1.6, -2, 2) * dt * Math.min(1, c.v / 3); c.z += adv - c.v * dt; if (c.z > hi || c.z < -142) { // 重新出现时找一个空位，不和别的车叠在一起
        const spots = c.z > hi ? [-112, -124, -136] : [25]; const ok = []; for (const x of ROAD.lanes) for (const z of spots) if (!row.some(o => o !== c && on(o, x) && Math.abs(o.z - z) < 13)) ok.push([x, z]); if (ok.length) { [c.x, c.z] = ok[Math.random() * ok.length | 0]; c.tx = c.x; c.v = Math.min(d.v, max * c.f); } } } else { // 对向车：跟车，遇红灯或有车在路口转弯时在路口另一边停下
      const o = d.cars.filter(q => !q.same && q !== c && Math.abs(q.x - c.x) < 1.6 && q.z > c.z).sort((a, b) => a.z - b.z)[0], fr = c.z + 2.4; let w = max * c.f; if (o) w = Math.min(w, Math.max(0, o.v + (o.z - c.z - 9) * 1.2)); if ((red || hold) && fr < stopO + .5) w = Math.min(w, Math.sqrt(Math.max(0, 6.4 * (stopO - .9 - fr))));
      c.v = go(c.v, w); c.z += adv + c.v * dt; if (o && c.z > o.z - 6.5) { c.z = o.z - 6.5; c.v = Math.min(c.v, o.v); } if (c.z > hi) { let z = -130; for (let k = 0; k < 8; k++) { z = -130 - rnd(40); if (!d.cars.some(q => !q.same && q !== c && Math.abs(q.x - c.x) < 1.6 && Math.abs(q.z - z) < 14)) break; } c.z = z; c.v = max * c.f; } } }
  const Lv = S.live, sp = S.sprites = []; for (const k in Lv) Lv[k].n = 0; const dx = d.tx - d.x, yaw = -Math.PI / 2 - (M ? 0 : clamp(dx * .07, -.16, .16) * Math.min(1, d.v / 6)), steer = M ? (M.sig >= 0 && M.sig <= M.R * M.ph ? M.g * Math.min(.55, 2.9 / M.R) : 0) : -clamp(dx * .1, -.2, .2);
  putCar(Lv.ego, Lv.wheel, [d.x, 0, 0], yaw, 1, d.col, d.meta, d.spin, steer, -3); const g0 = Lv.ego.geo, c0 = g0.car, brake = want < d.v - .4 || d.v < .3; S.lamp = [d.flash > 0 ? 3 : 1, brake ? 2.2 : .8];
  const sig = M ? (M.g > 0 ? -1 : 1) : d.plan && stop > -75 ? (d.plan === 'R' ? 1 : -1) : d.note ? Math.sign(dx) : 0; // 转向灯：要转弯、变道时闪
  for (const e of [-1, 1]) { sp.push([[d.x + e * g0.lampR[2], g0.rear, g0.lampR[0] + .05], scl([1.6, .06, .05], brake ? .22 : .05), brake ? .55 : .3, 1]); if (sig === e && Math.floor(t * 3) % 2) sp.push([[d.x + e * c0.W * .47, g0.rear + .02, c0.L / 2 - .1], [1.6, .7, .05], .8, 1]); }
  for (const c of d.cars) { const b = Lv[c.g + (c.z < -34 ? 'F' : '')], g = b.geo, L = g.car.L, W = g.car.W, f = c.same ? 1 : -1; if (c.z < -125 || c.z > hi - 13) continue; const cdx = c.same ? c.tx - c.x : 0; putCar(b, Lv.wheel, [c.x, 0, c.z], -Math.PI / 2 * f - clamp(cdx * .07, -.16, .16), 1, c.col, [.6, 0, 0], d.spin); if (Math.abs(cdx) > .15 && Math.floor(t * 3) % 2) sp.push([[c.x + Math.sign(cdx) * W * .47, g.rear, c.z + L / 2 - .1], [1.6, .7, .05], .6]); /* 变道打转向灯 */ for (const e of [-1, 1]) { sp.push([[c.x + e * g.lampR[2], g.rear, c.z + (g.lampR[0] + .04) * f], [.5, .02, .016], .32]); if (!c.same) sp.push([[c.x + e * g.lampF[2], g.head, c.z - g.lampF[0] + .05], [.55, .53, .48], .42]); } }
  for (const zI of [iz + 2 * LN, iz + LN, iz, iz - LN]) { if (zI > (d.uwin ? 150 : 40) || zI < -170 || Math.abs(zI - d.skipI) < 3) continue; const lit = zI === iz && red ? 0 : 2, gy = [.12, .13, .15], la = M ? 1 : d.signA; // 红绿灯：两个方向各一套，立杆在路口另一边的隔离带上，横臂伸过三条车道
    for (const e of [1, -1]) { const z = zI - e * 21; Lv.post.add([e * 11.1, 3.9, z], [.18, 7.8, .18], [0, 0, 0, 1], gy); Lv.post.add([e * 6, 7.7, z], [10.4, .15, .15], [0, 0, 0, 1], gy); for (const x0 of LS) { const x = e * x0; Lv.post.add([x, 7.2, z], [1.75, .62, .26], [0, 0, 0, 1], [.02, .02, .022]); const cx = x + e * (lit - 1) * .52; Lv.lamp.add([cx, 7.2, z + e * .15], .4, [0, 0, 0, 1], scl(lit ? [.08, 1.1, .4] : [1.3, .08, .05], la), [0, 0, 0], .9); sp.push([[cx, 7.2, z + e * .4], scl(lit ? [.1, 1.2, .45] : [1.5, .1, .06], la), 1.5]); } } }
  folkTick(d, adv, dt, sp);
  const k = 1 - Math.exp(-dt * (M ? 2.5 : 1.1)); d.dotA += ((M ? 0 : 1) - d.dotA) * k; d.signA += ((M && M.type !== 'U' ? 0 : 1) - d.signA) * k; // 转弯时路上的彩灯先淡出，换了街再淡入；掉头还在同一条街，路牌和红绿灯不用淡
  d.msg = M ? `正在${TN[M.type]}` : d.plan && stop > -45 && !clear && !red ? why : d.plan && stop > -95 ? `前方路口${TN[d.plan]}` : '';
  S.cx = lerp(S.cx || 0, d.x * .82, 1 - Math.exp(-dt * 2.2)); d.stop = halt ? stop : -999; d.iz = iz; d.stop0 = stop;
}
const cityAt = d => Math.floor(WS(d) / 160);

// ---------- 镜头和每帧 ----------
const FOV = 40 * Math.PI / 180;
const cam = { yaw: .3, pitch: .12, zoom: 1, tyaw: .3, tpitch: .12, tzoom: 1, shift: 0 };
let state = 'gather', uS = 0, loose = 0, heartW = 0, overW = 0, overG = .26, uTm = 0, intro = null, over = null, wave = 99, bgImg = null, bgAsp = 1, Q = 1, idle = 0, dim = 1;
const probe = { p: null, on: 0 };
let eye = [0, 0, 15], VP = null, fwd = [0, 0, -1], right = [1, 0, 0], upv = [0, 1, 0], VW = 1, VH = 1;
function setCam(w, h, shift = 0, dist) {
  const asp = w / h, T = Math.tan(FOV / 2), usable = 1 - Math.abs(shift), hw = S ? S.halfW : 5, hh = S ? S.halfH : 5; const d = (dist || Math.max(hh / T, hw / (T * asp * usable)) * 1.02) / cam.zoom, cy = S ? (S.zy !== undefined ? lerp(S.cy, S.zy, clamp((cam.zoom - 1) / 1.1)) : S.cy) : 0;
  const cp = Math.cos(cam.pitch), cx = S && S.cx || 0, t = [cx, cy, 0]; eye = [cx + Math.sin(cam.yaw) * cp * d, cy + Math.sin(cam.pitch) * d, Math.cos(cam.yaw) * cp * d];
  if (S) { const fl = S.drive ? .55 : S.water !== undefined ? S.water + .4 : S.lights ? -2.9 : -3.9; if (eye[1] < fl) eye[1] = fl; }
  fwd = norm(sub(t, eye)); right = norm(cross(fwd, [0, 1, 0])); upv = cross(right, fwd);
  const V = [right[0], upv[0], -fwd[0], 0, right[1], upv[1], -fwd[1], 0, right[2], upv[2], -fwd[2], 0, -dot(right, eye), -dot(upv, eye), dot(fwd, eye), 1];
  VP = mul(persp(FOV, asp, .3, S && S.drive ? 420 : 90, shift, 0), V); VW = w; VH = h; cam.d = d; cam.sh = shift;
}
// 屏幕上的点（-1..1）对应到穿过中心、正对镜头的平面
function unproject(x, y) { const T = Math.tan(FOV / 2), d = norm(add(add(fwd, right, (x - cam.sh) * T * VW / VH), upv, y * T)); return add(eye, d, dot(sub([S.cx || 0, S.cy, 0], eye), fwd) / dot(d, fwd)); }
function project(p) { const a = i => VP[i] * p[0] + VP[4 + i] * p[1] + VP[8 + i] * p[2] + VP[12 + i], w = a(3); return [a(0) / w, a(1) / w, w]; }

const DV = () => S.dots.v;
const hp = [0, 0, 0], pen = [0, 0, 0];
function simDots(dt, t) {
  const { N, k, delay, hSeg, helix, tgt } = S, p = S.dots.p, v = DV(), G0 = tgt.gather, B = tgt.burst, A = over || tgt[state], g = state === 'gather' && !over, it = intro ? intro.t : 99, on = probe.on > .02 && state !== 'gather' ? probe.p : null, spd = t * .035, inD = intro && intro.kind === 'spark', road = S.drive, inP = intro && intro.kind === 'pen', U = inP ? S.puff : null, flow = S.river && state === 'burst' && !over && !intro ? S.river : null; if (inP) helixRomance(clamp((it - 1.6) / 3.36), pen);
  for (let i = 0, o = 0; i < N; i++, o += 3) {
    let x = A[o], y = A[o + 1], z = A[o + 2], kk = over ? 34 + k[i] : k[i];
    if (inD) { if (it < .7) { x = B[o] * .02; y = B[o + 1] * .02 - .5; z = B[o + 2] * .02; kk = 30; } else if (it < 1.25 + delay[i] * 1.7) { x = B[o] * .55; y = B[o + 1] * .55; z = B[o + 2] * .55; kk = 9; } }
    let held = false;
    if (inP) { if (it < .7) { held = true; x = U[o] * .025; y = U[o + 1] * .025 - .5; z = U[o + 2] * .025; kk = 30; } else if (i < S.ambAt) { const td = 1.6 + delay[i] * 3; if (it < td) { held = true; const a = it * .5, c = Math.cos(a), s = Math.sin(a); x = U[o] * c - U[o + 2] * s; y = U[o + 1]; z = U[o] * s + U[o + 2] * c; kk = 9; } else if (it < td + .3) { held = true; x = pen[0]; y = pen[1]; z = pen[2]; kk = 70; } else kk = 16; } }
    else if (flow) { let f = B[o] + 16 + t * (.5 + k[i] * .035); f -= Math.floor(f / 32) * 32; riverPt(f - 16, flow[i * 2], flow[i * 2 + 1], hp); x = hp[0]; y = hp[1]; z = hp[2]; if (f < 1 && p[o] > 10) { p[o] = x; p[o + 1] = y; p[o + 2] = z; } }
    if (g && road && i < S.ambAt) { x *= road.F; let f = road.F * (z + WS(road)) + 130; f -= Math.floor(f / 160) * 160; z = f - 130; /* 160 米一铺，能整除 480，路面循环时光点不会集体飞走 */ p[o + 2] += road.adv || 0; if (Math.abs(z - p[o + 2]) > 60 || road.snapDots) { p[o] = x; p[o + 1] = y; p[o + 2] = z; v[o] = v[o + 1] = v[o + 2] = 0; } }
    if (g && i < hSeg[1] && !held && !(inD && it < 3.2)) { let u = i / hSeg[1] + spd; u -= Math.floor(u); helix(u, hp, i); x = hp[0]; y = hp[1]; z = hp[2]; const dx = x - p[o], dy = y - p[o + 1], dz = z - p[o + 2]; if (u < .012 && dy < -3) { p[o] = x; p[o + 1] = y; p[o + 2] = z; v[o] = v[o + 1] = v[o + 2] = 0; continue; } kk = 26; }
    const c = 1 / (1 + 1.75 * Math.sqrt(kk) * dt); let ax = (x - p[o]) * kk, ay = (y - p[o + 1]) * kk, az = (z - p[o + 2]) * kk;
    if (on) { const dx = p[o] - on[0], dy = p[o + 1] - on[1], dz = p[o + 2] - on[2], q = dx * dx + dy * dy + dz * dz; if (q < 7) { const f = (1 - q / 7) * 34 * probe.on; ax += (dx - dy * .9) * f; ay += (dy + dx * .9) * f; az += dz * f; } }
    v[o] = (v[o] + ax * dt) * c; v[o + 1] = (v[o + 1] + ay * dt) * c; v[o + 2] = (v[o + 2] + az * dt) * c;
    p[o] += v[o] * dt; p[o + 1] += v[o + 1] * dt; p[o + 2] += v[o + 2] * dt;
  }
  S.dots.up(0);
}
function simOrn(dt, t) {
  for (const k in S.dyn) S.dyn[k].n = 0; const g = state === 'gather', wait = intro && intro.t < intro.orn;
  for (const o of S.orn) {
    const T = g ? o.g : state === 'heart' ? o.h : o.b, c = 1 / (1 + 1.5 * Math.sqrt(o.k) * dt), fl = g && o.g !== o.b ? 0 : .35; if (!wait) for (let i = 0; i < 3; i++) { o.v[i] = (o.v[i] + (T[i] + fl * Math.sin(t * .5 * o.spin + i * 2 + o.k) - o.p[i]) * o.k * .7 * dt) * c; o.p[i] += o.v[i] * dt; }
    const star = o.kind === 'star', want = wait ? 0 : star ? (g ? 1 : 0) : g ? o.inG : 1; o.sc += (want - o.sc) * (1 - Math.exp(-dt * (star ? 3 : 4.5))); if (o.sc < .01) continue;
    if (fl) o.an += o.spin * dt * .9; else { const m = Math.round(o.an / TAU) * TAU; o.an += (m - o.an) * (1 - Math.exp(-dt * 3)); }
    const r = star ? qAxis([0, 1, 0], t * .5) : o.an ? qMul(qAxis(o.ax, o.an), o.rot) : o.rot; S.dyn[o.kind].add(o.p, o.sz * o.sc * (o.sz > .6 ? 1 - .45 * loose : 1), r, o.col, o.col2, star ? 1 : o.kind === 'oct' ? .22 : 0);
  }
}
function step(dt, t) {
  if (intro) { const a = intro.t; intro.t += dt; intro.on && intro.on(a, intro.t); if (intro && intro.t > intro.end) intro = null; }
  const solidOn = state === 'gather' && !over && !(intro && intro.t < intro.solid) ? 1 : 0; uS += clamp(solidOn - uS, -dt / .55, dt / 1.5);
  const e = r => 1 - Math.exp(-dt * r); loose += ((state === 'gather' ? 0 : 1) - loose) * e(2.5); heartW += ((state === 'heart' ? 1 : 0) - heartW) * e(2); overW += ((over ? 1 : 0) - overW) * e(9); wave += dt * 9; probe.on *= Math.exp(-dt * 1.6);
  if (S.candles) S.fire += ((S.lit ? 1 : 0) - S.fire) * e(S.lit ? 4 : 9); dim += ((S.candles && !S.lit ? .62 : 1) - dim) * e(2);
  if (S.tick) S.tick(dt, t); if (S.lights) lampShow(t); simDots(dt, t); simOrn(dt, t); fwStep(dt); glints(t);
}

// ---------- 照片 ----------
const photos = []; let focus = -1, focT = 0, focI = 0, demo = false;
const M4 = { on: w => { gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.TRIANGLES, 0, w); } };
let orbA = 0; // 照片绕圈的起点
function orbit(k, n, t) { const a = orbA + k / n * TAU + t * .09 + k * 13 * .02, y = (k % 3 - 1) * 1.75 + Math.sin(t * .5 + k * 2) * .25, r = 5.6 + (k % 2) * 1.3; return [Math.cos(a) * r + (S.cx || 0), y + S.cy + (S.drive ? 1.6 : 0), Math.sin(a) * r - (S.drive ? 6 : 0)]; }
const photoN = () => Math.min(photos.length, 14);
function drawPhoto(i, t, lin) {
  const n = Math.max(1, photoN()), ph = photos[i]; if (!ph) return; const f = i === focI ? smooth(focT) : 0, w = Math.max(loose, f); if (w < .02) return;
  let p = orbit(i % n, n, t), h = 1.05; const T = Math.tan(FOV / 2), d = 6, fh = Math.min(d * T * .66, d * T * VW / VH * .84 * (1 - Math.abs(cam.sh)) / ph.asp), q = add(add(eye, fwd, d), upv, d * T * .07);
  if (ph.o && t >= ph.t) { const e = 1 - Math.exp(-(t - ph.t) * 3); p = p.map((v, k) => lerp(ph.o[k], v, e)); } ph.o = p; ph.t = t; // 多了或少了一张时，其他照片慢慢让位，不会突然跳走
  p = p.map((v, k) => lerp(v, q[k], f)); h = lerp(h, fh, f) * smooth(w * 1.2); const tilt = Math.sin(i * 5 + t * .6) * .12 * (1 - f), R = add(scl(right, Math.cos(tilt)), upv, Math.sin(tilt)), U = add(scl(upv, Math.cos(tilt)), right, -Math.sin(tilt));
  ph.pos = p; ph.h = h; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ph.tex); P.quad.use({ uVP: VP, uP: p, uR: scl(R, h * ph.asp), uU: scl(U, h), uTex: 0, uM: 0, uAl: 1, uLin: lin ? .8 : 0 }); gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

// ---------- 画 ----------
function full() { gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.TRIANGLES, 0, 3); }
function quad(o) { P.quad.use(Object.assign({ uVP: VP, uTex: 0, uT: uTm, uHz: 0, uGnd: tone.gnd }, o)); gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
let fogC = [0, 0, 0], tone = { sky: [0, 0, 0], gnd: [0, 0, 0], far: [0, 0, 0] }, imgTone = null;
// 当前背景在天际和地面附近大概是什么颜色：雪地、圆台、江水、街道的远处都照着它上色，换哪种背景都接得上
function bgTone(key, B, img, glow) {
  let sky, gnd; if (img && imgTone) ({ sky, gnd } = imgTone); else { const a = [[0, 0, 0], [.01, .09, .065], [0, 0, 0], [0, 0, 0], [.045, .03, .016]][B.k]; sky = B.b.map((v, i) => v + (B.a[i] + glow[i] * .3) * .32 + a[i]); gnd = B.k === 2 ? [.095, .15, .25] : B.b.map((v, i) => v * .8 + B.c[i] * .2 + (B.a[i] + glow[i] * .3) * .10 + a[i] * .12); }
  return { sky: scl(sky, dim), gnd: scl(gnd, dim), far: scl(sky, dim * Math.min(1, .11 / Math.max(...sky, .001))) }; // far 给夜里的江面用：照片再亮也压到夜色
}
function lampShow(t) { if (!S.show) { S.lamp = [1, .7]; return; } const b = Math.floor(t * 4.27), p = b % 16; S.lamp = [[1, 0, 1, 0, 1, 1, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0][p] ? 2.6 : .12, [0, 1, 0, 1, 0, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0][p] ? 2.6 : .08]; if (t > S.show) { S.show = 0; drawDress(); say(); } } // 车灯随节拍闪
function crossX(d, M) { const sI = -WS(d) + d.F * M.zI, [sx, Fx] = crossOf(d, sI), Zc = M.type === 'L' ? -120 : 120, k2 = kOf(sx + Fx * Zc), bI = bndA(M.zI, d.F, -WS(d)), b2 = bndA(Zc, Fx, sx), a = Math.atan(bI[1]) + Math.PI / 2, c = Math.cos(a), sn = Math.sin(a), ph = a + Math.atan(b2[1]);
  return { P: [bI[0] + b2[0] * c + Zc * sn, M.zI - b2[0] * sn + Zc * c, Math.cos(ph), Math.sin(ph)], sx: XR[k2], Fx: Fx * XG[k2], k: kOf(sI), Zc }; }
function wu(d) { const M = d.man; let G = [1, 0, 0, 0]; if (M) { const c = Math.cos(M.th), s = Math.sin(M.th); G = [c, s, d.x - (c * M.ex - s * M.ez), -(s * M.ex + c * M.ez)]; } const xs = [0, 0, 0, 0], xf = [0, 0, 0, 0]; for (let k = 0; k < 4; k++) [xs[k], xf[k]] = crossOf(d, k * 120); const X2 = M && M.type !== 'U' ? crossX(d, M) : null; return { uF: d.F, uScr: WS(d), uG: G, uXs: xs, uXf: xf, X2, uX2a: X2 ? X2.P : [0, 0, 1, 0], uX2b: X2 ? [X2.sx, X2.Fx, X2.k, X2.Zc] : [0, 1, -1, 0] }; }
function crossList(d) { const sE = -WS(d), s0 = Math.round(sE / 120) * 120, out = []; for (let m = -2; m <= 2; m++) { const sI = s0 + m * 120, zI = d.F * (sI - sE); if (zI < -230 || zI > 90) continue; const [sx, Fx] = crossOf(d, sI), b = bndA(zI, d.F, sE), cs = 1 / Math.hypot(1, b[1]); out.push({ sx, Fx, P: [b[0], zI, cs, b[1] * cs] }); } const X2 = S.wu && S.wu.X2; if (X2) out.push(X2); return out; }
function navU(d) { const M = d.man, LS = ROAD.lanes; if (M) return { uNav: [M.x0, M.zs, M.R, M.g], uNav2: [M.ph, M.sig + 2.2, 999, 0] }; const x0 = d.plan === 'R' ? LS[2] : LS[0];
  if (d.plan && d.stop0 > -45 && Math.abs(d.x - x0) < .3) { const m = turnGeo(d.plan, x0, d.plan === 'U' ? d.iz + 6 : d.stop0, d.iz); return { uNav: [m.x0, m.zs, m.R, m.g], uNav2: [m.ph, m.zs + 2.2, d.stop > -900 ? -d.stop - 2.6 : 999, 0] }; } return { uNav: [0, 0, 0, 0], uNav2: [0, 0, 0, 0] }; }
function meshes(V, E, t, k, main) {
    const l = (x, y, z) => norm(add(add(scl(right, x), upv, y), fwd, -z)), fire = S.candles ? S.fire * (.9 + .1 * Math.sin(t * 13)) : uS;
  const U0 = { uVP: V, uS, uT: t, uEye: E, uL1: l(-.45, .75, .62), uL2: l(.9, .15, -.45), uRim: scl(S.pal.ring, .55), uGP: S.glowP || [0, 9, 0], uGC: scl(S.glowC || [0, 0, 0], fire * (S.candles ? 1.5 : 1)), uDim: k * lerp(.45, 1, clamp((dim - .5) * 2)) }; P.mesh.use(U0);
  const rd = S.drive, W = rd && S.wu, U = { uScr: rd ? W.uScr : 0, uF: rd ? rd.F : 1, uG: rd ? W.uG : [1, 0, 0, 0], uXm: 0, uXP: [0, 0, 1, 0], uXS: [0, 1], uBend: rd ? 1 : 0, uDis: S.lights ? 1 : 0, uFog: rd ? 1 : 0, uFogC: fogC, uDec: 0, uRt: main ? right : [right[0], -right[1], right[2]], uUp: main ? upv : [upv[0], -upv[1], upv[2]], uBk: main ? scl(fwd, -1) : [-fwd[0], fwd[1], -fwd[2]], uClip: main ? [0, 0, 0, 0] : [S.mirror, 0, 0, S.stageR], uLamp: S.lamp || [1, 1], uTex: 0, uGnd: tone.gnd }; P.mesh.set(U);
  let last = S.stat.concat(Object.values(S.live || {})).find(b => b.geo.car);
  const auto = b => { // 汽车有自己的材质；车轮跟着它所属的车
    const g = b.geo; if (g.car) last = b; const y = last.yaw || 0, C = Math.cos(y), N = Math.sin(y), k = last.k || 1, e = sub(E, last.at || [0, 0, 0]), q = last.geo, c = q.car; P.car.use(U0).set(U);
    P.car.set({ uM: b.mat, uAx: [C, N], uEyeL: [(e[0] * C - e[2] * N) / k, e[1] / k, (e[0] * N + e[2] * C) / k], uCarA: [c.L, c.fo, c.fo + c.wb, q.Ra], uCarB: [q.hood[0], q.rear, c.wr, c.W / 2], uCarC: [...q.door, q.belt], uDec: b.ego && S.decal ? 1 : 0, uLamp: b.ego ? S.lamp : [1, .7], uPlate: 2, uPl: q.plate, uPl2: q.plate2 }); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, plateTex); gl.activeTexture(gl.TEXTURE0);
    if (S.decal) gl.bindTexture(gl.TEXTURE_2D, S.decal); gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE); b.draw(); gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE); P.mesh.use(); };
  const a2c = m => m === 3 || m === 20 || m === 21 ? gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE) : gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  const stat = () => { for (const b of S.stat) { if (main ? b.onlyMir : b.noMir) continue; if (b.mat === 10 || b.mat === 13) { auto(b); continue; } a2c(b.mat); if (b.mat === 3) { gl.bindTexture(gl.TEXTURE_2D, b.tex || sprigTex); P.leaf.use(U0).set(U).set({ uM: 3 }); if (b.tex) b.draw(); else b.drawSec(Math.atan2(E[2], E[0]), (lite ? .6 : 1) * (main ? 1 : .55), uS < .97); P.mesh.use(); continue; } if (S.decal) gl.bindTexture(gl.TEXTURE_2D, S.decal); P.mesh.set({ uM: b.mat }); if (b.mat === 22) gl.enable(gl.BLEND); b.draw(); if (b.mat === 22) gl.disable(gl.BLEND); } };
  if (uS > .001) { stat(); if (rd) { for (const X of crossList(rd)) { Object.assign(U, { uXm: 1, uXS: [X.sx, X.Fx], uXP: X.P }); P.mesh.set(U); stat(); } U.uXm = 0; P.mesh.set(U); } } // 每个路口的横街：同一套街景转 90 度再画一遍
  for (const d in S.live || {}) { const b = S.live[d]; b.dirty = true; if (b.mat === 10 || b.mat === 13) { auto(b); continue; } P.mesh.set({ uM: b.mat }); b.draw(); }
  for (const d in S.dyn) { a2c(S.dyn[d].mat); P.mesh.set({ uM: S.dyn[d].mat }); if (S.dyn[d].fresh !== t) { S.dyn[d].fresh = t; S.dyn[d].dirty = true; } S.dyn[d].draw(); }
  gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
}
function signs(t) { if (uS < .05) return; const d = S.drive, Sw = WS(d); for (let c = 0; c < 3; c++) { let z = d.F * ([-30, -174, -334][c] + Sw); z = ((z + 240) % 480 + 480) % 480 - 240; if (z > 130 || z < -130) continue; (S.board = S.board || []).push([c, z, 9.4 * uS]); } }
function board() { const L = S.board, d = S.drive; S.board = null; if (!L || uS < .05 || d.signA < .02) return; for (const b of L) { const [c, z, y] = b, [bx, sl] = bndA(z, d.F, -WS(d)), cs = 1 / Math.hypot(1, sl), sn = sl * cs, G = S.wu.uG, T = (x, h, q) => [G[0] * x - G[1] * q, h, G[1] * x + G[0] * q], at = (x, h) => add(T(bx + x * cs, h, z - x * sn), [G[2], 0, G[3]]), fl = T(cs, 0, -sn)[0] < 0 ? -1 : 1, R = k => T(k * cs * fl, 0, -k * sn * fl), A = d.signA; gl.enable(gl.BLEND); for (const e of [-1, 1]) quad({ uM: 0, uP: at(e * 11.4, y / 2 + 1), uR: R(.14), uU: [0, y / 2 + 1, 0], uAl: A, uLin: .25 }); quad({ uM: 0, uP: at(0, y + 1.95), uR: R(11.5), uU: [0, .1, 0], uAl: A, uLin: .25 }); gl.bindTexture(gl.TEXTURE_2D, sign(...CITY[c])); quad({ uM: 0, uP: at(0, y), uR: R(5.4), uU: [0, 1.8, 0], uAl: A, uLin: 1 }); gl.disable(gl.BLEND); } }
// 心跳：一秒一下。0.09 秒猛地胀开，0.28 秒收回去，剩下 0.6 秒完全停住，这样才是一下一下的；返回 0..1
const BEAT = 1, BUP = .09, BDOWN = .28;
function heartBeat(t) { const x = t % BEAT; return x < BUP ? Math.sin(x / BUP * Math.PI / 2) : x < BUP + BDOWN ? .5 + .5 * Math.cos((x - BUP) / BDOWN * Math.PI) : 0; }
function render(w, h, t, bgKey) {
  const cw = w, ch = h; w = Math.max(2, Math.round(w * Q)); h = Math.max(2, Math.round(h * Q)); uTm = t; buffers(w, h);
  gl.bindFramebuffer(gl.FRAMEBUFFER, RT.ms); gl.viewport(0, 0, w, h); gl.depthMask(true); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE0);
  const pal = S ? S.pal : PAL.gold, img = bgKey === 'image' && bgImg, B = BGS[bgKey] || BGS.deep, asp = w / h; if (img) gl.bindTexture(gl.TEXTURE_2D, bgImg);
  tone = bgTone(bgKey, B, img, pal.glow); P.bg.use({ uA: B.a, uB: B.b, uC: B.c, uG: pal.glow, uT: t, uAsp: asp, uShift: S ? cam.sh : 0, uK: img ? 3 : B.k, uImg: 0, uDim: dim, uCov: asp > bgAsp ? [1, bgAsp / asp] : [asp / bgAsp, 1], uLook: [cam.yaw * .22, cam.pitch * .3], uPart: 0 }); const soft = !img && B.k !== 2; // 渐变类背景先画小图再放大，省下的力气用来画细节
  if (soft) { gl.bindFramebuffer(gl.FRAMEBUFFER, RT.sky.f); gl.viewport(0, 0, RT.sky.w, RT.sky.h); P.bg.set({ uPart: 1 }); full(); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.ms); gl.viewport(0, 0, w, h); gl.bindTexture(gl.TEXTURE_2D, RT.sky.t); P.sky.use({ uTex: 0, uT: t, uAsp: asp, uShift: S ? cam.sh : 0, uDim: dim, uK: B.k, uLook: [cam.yaw * .22, cam.pitch * .3] }); } full();
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  if (S && S.drive) S.wu = wu(S.drive); const px = h / 2 / Math.tan(FOV / 2) * 2.3, base = { uVP: VP, uBend: S && S.drive ? 1 : 0, uScr: S && S.drive ? S.wu.uScr : 0, uF: S && S.drive ? S.drive.F : 1, uG: S && S.drive ? S.wu.uG : [1, 0, 0, 0], uCull: 0, uPx: px, uT: t, uMax: Math.min(300, h * .4, PTMAX), uMir: -99, uTrail: 0, uWaveA: 0, uTintA: 0, uBeat: [0, 0, 0, 0], uClip: [0, 0, 0, 0], uTint: [1, 1, 1], uLoose: 0 };
  if (S) {
    const dotU = Object.assign({}, base, { uLoose: loose, uGain: lerp(S.gain, lerp(S.gainB, .15, heartW), loose) * lerp(1, overG, overW) * (S.drive ? S.drive.dotA : 1), uTintA: heartW * .8, uBeat: [...S.heartC, heartBeat(t) * heartW * heartW * (1 - overW) * .15], uTint: [1.5, .22, .42], uWave: wave, uWaveA: wave < 14 && S.water === undefined && !S.drive ? clamp(1.2 - wave / 14) : 0, uCull: S.drive ? 1 : 0 }), fwU = Object.assign({}, base, { uGain: .75, uTrail: .022 });
    if (S.water !== undefined) {
      const y = S.water, f = norm([fwd[0], 0, fwd[2]]), at = (d, h) => [f[0] * d, h, f[2] * d], half = (cam.d + 11) * Math.tan(FOV / 2) * w / h * (1 + Math.abs(cam.sh)) * 1.04, R = scl(right, Math.max(30, half)); gl.bindTexture(gl.TEXTURE_2D, S.sky); // 天际线始终正对镜头，水平线不会歪
      quad({ uM: 0, uP: at(11, y + 2.9), uR: R, uU: [0, 2.9, 0], uAl: 1, uLin: 1.7, uHz: .75, uGnd: tone.far }); quad({ uM: 2, uP: at(-4, y), uR: scl(right, Math.max(40, half)), uU: scl(f, 15), uC: pal.ring, uGnd: tone.far });
      gl.bindTexture(gl.TEXTURE_2D, S.sky); quad({ uM: 3, uP: at(11, y - 2.9), uR: R, uU: [0, -2.9, 0], uAl: .5 });
      P.pts.use(dotU).set({ uMir: y, uGain: S.gain * .3 }); S.dots.draw(); P.pts.set(Object.assign(fwU, { uMir: y, uGain: .22 })); FW.draw(lite ? 1 : 3); fwU.uMir = -99; fwU.uGain = .75;
    } else if (S.drive) {
      const d = S.drive; fogC = img ? scl(tone.sky, .8) : B.b.map((v, i) => (v * .9 + B.a[i] * .10) * dim); signs(t); P.road.use(Object.assign({ uVP: VP, uBend: 1, uScr: S.wu.uScr, uF: d.F, uG: S.wu.uG, uXs: S.wu.uXs, uXf: S.wu.uXf, uX2a: S.wu.uX2a, uX2b: S.wu.uX2b, uX: d.x, uTX: d.tx, uStop: d.stop === undefined ? -999 : d.stop, uV: d.v, uT: t, uDim: 1, uC: pal.ring, uFogC: fogC, uEye: eye }, navU(d))); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    } else {
      if (S.base && uS > .01) quad({ uM: 6, uP: [0, S.base[0], 0], uR: [S.base[2], 0, 0], uU: [0, 0, S.base[2]], uLin: S.base[1] / S.base[2], uC: scl(pal.ring, S.mirror !== undefined ? .10 : .035), uAl: smooth(uS) * (1 - .75 * smooth((cam.pitch - .3) / .5)) }); // 俯视时背景不跟着转，地面收淡一点
      if (S.mirror !== undefined && loose < .5) { // 镜面地板：把场景上下翻过来再画一遍，盖上一层半透明的地面
        const F = S.mirror, k = 1 - loose * 2, V2 = mul(VP, [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 2 * F, 0, 1]);
        if (!lite) { gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); meshes(V2, [eye[0], 2 * F - eye[1], eye[2]], t, .8 * k, false); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); }
        P.pts.use(dotU).set({ uMir: F, uGain: S.gain * .5 * k, uWaveA: 0, uClip: [...eye, S.stageR] }); S.dots.draw(); quad({ uM: 4, uP: [0, F, 0], uR: [S.stageR, 0, 0], uU: [0, 0, S.stageR], uC: scl(pal.ring, .16), uAl: k * smooth(uS * 2) }); if (S.shadow) { const [y, a, l, w0] = S.shadow, C = Math.cos(a), N = Math.sin(a); quad({ uM: 5, uP: [0, y + .004, 0], uR: [C * l * .74, 0, -N * l * .74], uU: [N * w0 * .92, 0, C * w0 * .92], uAl: .86 * smooth(uS * 1.5 - .3) * k }); }
      }
      quad({ uM: 1, uP: [0, S.floor[0] - .1, 0], uR: [S.floor[1], 0, 0], uU: [0, 0, S.floor[1]], uC: scl(pal.ring, .2), uAl: (S.mirror !== undefined ? .4 : 1) * (.35 + .65 * uS) });
    }
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    meshes(VP, eye, t, 1, true); if (S.drive) board();
    gl.enable(gl.BLEND); if (loose > .02 || focT > .01) for (let i = 0; i < photoN(); i++) if (!(focT > .01 && i === focI)) drawPhoto(i, t, true);
    gl.depthMask(false); P.pts.use(dotU); S.dots.draw(); if (fwAlive) { P.pts.set(fwU); FW.draw(lite ? 3 : 5); }
    glintsDraw(base);
  }
  gl.depthMask(false); P.snow.use({ uVP: VP, uT: t, uPx: px * .6, uEye: eye, uSpread: Math.max(1, Math.min(2.2, w / h / 1.7)) }); gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.POINTS, 0, Math.round((bgKey === 'snowy' ? 1500 : S && S.city ? 160   : 460) * (small || lite ? .6 : 1))); gl.depthMask(true);
  // 泛光
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, RT.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, RT.main.f); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); let src = RT.main; const M = RT.mips;
  M.forEach((m, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, m.f); gl.viewport(0, 0, m.w, m.h); gl.bindTexture(gl.TEXTURE_2D, src.t); P.down.use({ uTex: 0, uPxl: [1 / src.w, 1 / src.h], uTh: i ? 0 : HDR ? .75 : .6 }); full(); src = m; });
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); for (let i = M.length - 1; i > 0; i--) { gl.bindFramebuffer(gl.FRAMEBUFFER, M[i - 1].f); gl.viewport(0, 0, M[i - 1].w, M[i - 1].h); gl.bindTexture(gl.TEXTURE_2D, M[i].t); P.up.use({ uTex: 0, uPxl: [1 / M[i].w, 1 / M[i].h], uK: .85 }); full(); }
  gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cw, ch); gl.bindTexture(gl.TEXTURE_2D, RT.main.t); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, M[0].t); P.comp.use({ uTex: 0, uBl: 1, uT: t, uB: .36, uSh: Q < .99 ? 1.1 : 0, uPxl: [1 / w, 1 / h] }); full(); gl.activeTexture(gl.TEXTURE0);
  if (S && focT > .01) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); drawPhoto(focI, t, false); gl.disable(gl.BLEND); }
}
function glintsDraw(base) { if (!GL.n) return; P.pts.use(base).set({ uGain: 1 }); GL.draw(); }

// ---------- 声音 ----------
const XM = window.XM || { SONGS: [], music: false, sfx: true, track: 'auto', cur: 0, ownName: '', open() {}, on(f) { f(); }, setMusic() {}, setSfx(v) { this.sfx = v; }, setTrack() {}, setOwn: async () => false };
const FX = (() => { // 这里只管音效；背景音乐在 music.js，和其他游戏共用
  let ac = null, sg, rev, nb; const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  function on() { try { if (!ac) { ac = new (window.AudioContext || window.webkitAudioContext)(); sg = ac.createGain(); sg.gain.value = XM.sfx ? .8 : 0; sg.connect(ac.destination);
      rev = ac.createDelay(1); rev.delayTime.value = .31; const fb = ac.createGain(), lp = ac.createBiquadFilter(), w = ac.createGain(); fb.gain.value = .36; lp.frequency.value = 2600; w.gain.value = .3; rev.connect(lp).connect(fb).connect(rev); lp.connect(w).connect(sg);
      nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    if (ac.state === 'suspended' && !document.hidden) ac.resume(); } catch (e) { ac = null; } return ac; }
  function note(f, t, dur, vol, type, out) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0004, t + dur); o.connect(g); for (const x of out) g.connect(x); o.start(t); o.stop(t + dur + .02); }
  const chord = (a, st, v = .09) => { if (!XM.sfx || !on()) return; a.forEach((m, i) => note(hz(m), ac.currentTime + i * st, .9, v, 'sine', [sg, rev])); };
  return { on, sync() { if (sg) sg.gain.value = XM.sfx ? .8 : 0; }, hide(h) { if (ac) h ? ac.suspend() : ac.resume(); },
    boom(p) { if (!XM.sfx || !ac || ac.state !== 'running') return; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime; s.buffer = nb; f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(110, t + .7); g.gain.setValueAtTime(.22 * p, t); g.gain.exponentialRampToValueAtTime(.001, t + .9); s.connect(f).connect(g).connect(sg); s.start(t, Math.random() * .1, 1); },
    gather: () => chord([84, 79, 76, 72], .07), burst: () => chord([72, 76, 79, 84, 88, 91], .045), heart: () => chord([76, 79, 84, 88], .12), horn: () => chord([65, 69], 0, .16), tick: () => chord([88], 0, .14), tap: () => chord([91, 96], .06, .05), photo: () => chord([84, 91], .08, .07) };
})();

// ---------- 界面 ----------
const IC = { back: 'M19 12H5M11 6l-6 6 6 6', music: 'M9 18V6l10-2v12M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0zM19 16a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z', pen: 'M4 20l1-4L16.5 4.5a2 2 0 0 1 3 3L8 19z', help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 16.8v.1', hide: 'M4 4l16 16M10 5.3A10 10 0 0 1 12 5c5 0 8.5 4.5 9.5 7a13 13 0 0 1-2.7 3.7M6.5 7.2A13 13 0 0 0 2.5 12c1 2.5 4.5 7 9.5 7a9.6 9.6 0 0 0 4-.9M10 10.2a2.6 2.6 0 0 0 3.7 3.7',
  gather: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5', burst: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', photo: 'M4 5h16v14H4zM4 16l5-5 4 4 2.5-2.5L20 17M15.5 9v.1', heart: 'M12 20S4 15 4 9.3A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 8 2.3C20 15 12 20 12 20z', dress: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM9 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z', cam: 'M3 7h11v10H3zM14 11l6-3v8l-6-3', x: 'M6 6l12 12M18 6L6 18', go: 'M5 12h14M13 6l6 6-6 6', play: 'M8 5l11 7-11 7z', full: 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7' };
const ic = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${IC[k]}"/></svg>`;
let toastT, hush = 0;
function toast(m, ms = 2600) { const e = $('toast'); e.textContent = m; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), ms); }
const saved = store.get('xmas-wonder-opt', {}) || {}, opts = {};
for (const k in SCENES) opts[k] = Object.assign({}, SCENES[k].opt, saved[k]);
for (const k in opts) { const o = opts[k]; for (const c in CAR_KEYS) if (o[c] !== undefined && !CAR_KEYS[c][o[c]]) o[c] = SCENES[k].opt[c]; if (!PAL[o.pal]) o.pal = SCENES[k].opt.pal; if (!BGS[o.bg] && o.bg !== 'image') o.bg = SCENES[k].opt.bg; if (k === 'cake') o.candles = clamp(o.candles | 0, 1, 18); }
let wish = store.get('xmas-wonder-wish', null) || { n: '', t: '' };
const saveOpts = () => store.set('xmas-wonder-opt', opts);

const NAMES = { gather: '聚合', burst: '爆散', photo: '照片', heart: '比心' };
$('back').innerHTML = ic('back') + '<span>返回首页</span>';
$('tools').innerHTML = [['music', '音乐', 'music'], ['bless', '祝福', 'pen'], ['guide', '手势', 'help'], ['', '全屏', 'full'], ['', '隐藏界面', 'hide']].map(([o, n, i]) => `<button class="pill" ${o ? `data-open="${o}"` : `id="${i}Btn"`} aria-label="${n}">${ic(i)}<span>${n}</span></button>`).join('');
$('states').innerHTML = Object.keys(NAMES).map(k => `<button data-st="${k}" aria-pressed="false">${ic(k)}${NAMES[k]}</button>`).join('');
$('dressBtn').innerHTML = ic('dress') + '<span>装扮</span>'; $('albumBtn').innerHTML = ic('photo') + '<span>相册</span>'; $('dressBtn').setAttribute('aria-label', '装扮'); $('albumBtn').setAttribute('aria-label', '相册'); $('camBtn').innerHTML = ic('cam') + '<span>开启摄像头</span>';

const pick = (key, list) => `<div class="opts">${list.map(([v, n, css]) => `<button data-k="${key}" data-v="${v}" aria-pressed="${String(S.opt[key]) === String(v)}">${css ? `<i style="background:${css}"></i>` : ''}${n}</button>`).join('')}</div>`;
function drawDress() {
  const id = S.id; let h = `<h3>${S.opt.model ? '灯光配色' : '配色'}</h3>${pick('pal', Object.keys(PAL).map(k => [k, PAL[k].n, PAL[k].css]))}`;
  if (S.tree) h += `<h3>树身</h3>${pick('body', [['solid', '松枝'], ['cubes', '方块'], ['dots', '纯粒子']])}<h3>礼盒</h3>${pick('gifts', [['tree', '挂在树上'], ['float', '飘在四周'], ['burst', '爆散才出现']])}`;
  if (id === 'cake') h += `<h3>蛋糕</h3>${pick('cake', [['cream', '奶油'], ['rose', '玫瑰'], ['dots', '纯粒子']])}<h3>蜡烛</h3><div class="opts"><button data-a="less" aria-label="减少一支蜡烛">－</button><output>${S.opt.candles} 支</output><button data-a="more" aria-label="增加一支蜡烛">＋</button><button data-a="blow">${S.lit ? '吹灭' : '重新点亮'}</button></div>`;
  if (S.opt.model) h = `<h3>车型</h3>${pick('model', Object.keys(CARS).map(k => [k, CARS[k].n]))}<h3>车漆</h3>${pick('paint', Object.keys(PAINT).map(k => [k, PAINT[k][0], '#' + PAINT[k][1]]))}<h3>贴花</h3>${pick('decal', Object.keys(DECALS).map(k => [k, DECALS[k]]))}` + h;
  if (id === 'car') h += `<h3>灯光秀</h3><div class="opts"><button data-a="show" aria-pressed="${!!S.show}">${S.show ? '停下来' : '跟着音乐闪灯'}</button></div>`;
  if (S.drive) h += `<h3>开车</h3><div class="opts"><button data-a="lane">变道</button><button data-a="next">去下一座城</button></div><h3>车速</h3>${pick('speed', Object.keys(SPEED).map(k => [k, SPEED[k][0]]))}`;
  if (S.city) h += `<h3>倒数</h3><div class="opts"><button data-a="count">${id === 'year' ? '预演倒数 10 秒' : '再倒数 3 秒'}</button></div><h3>自动放烟花</h3>${pick('auto', [['off', '只听我的'], ['some', '偶尔'], ['many', '热闹']])}`;
  h += `<h3>背景</h3>${pick('bg', Object.keys(BGS).map(k => [k, BGS[k].n]).concat(bgImg ? [['image', '我的图片']] : [])).replace(/<\/div>$/, '')}<button data-a="upbg">${bgImg ? '换一张图片' : '上传图片'}</button></div><h3>画质</h3><div class="opts">${[['auto', '自动'], ['high', '最清晰'], ['low', '最流畅']].map(([k, n]) => `<button data-a="q-${k}" aria-pressed="${quality === k}">${n}</button>`).join('')}</div>`;
  $('dress').innerHTML = h;
}
const refocus = sel => { const b = $('dress').querySelector(sel); if (b) b.focus({ preventScroll: true }); };
const bgIn = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' });
bgIn.onchange = async () => { const f = bgIn.files[0]; bgIn.value = ''; if (!f || !S) return; try { const b = await shrink(f, 1920); await setBg(b); DB.set('bg', b); if (S) { S.opt.bg = 'image'; saveOpts(); drawDress(); } } catch (e) { toast('这张图片打不开，换一张试试'); } };
$('dress').onclick = e => {
  const b = e.target.closest('button'); if (!b) return; const { k, v, a } = b.dataset;
  if (k) { S.opt[k] = v; if (CAR_KEYS[k]) opts.car[k] = opts.fsd[k] = v; saveOpts(); if (k !== 'bg' && k !== 'auto' && k !== 'speed') rebuild(k === 'body' || k === 'cake'); drawDress(); refocus(`[data-k=${k}][data-v=${v}]`); }
  if (a === 'less' || a === 'more') { const n = clamp(S.opt.candles + (a === 'more' ? 1 : -1), 1, 18); if (n !== S.opt.candles) { S.opt.candles = n; saveOpts(); rebuild(false); drawDress(); refocus(`[data-a=${a}]`); } }
  if (a && a.startsWith('q-')) { setQuality(a.slice(2)); drawDress(); refocus(`[data-a=${a}]`); }
  if (a === 'blow') blow(!S.lit);
  if (a === 'show') { S.show = S.show ? 0 : T0 + 24; if (S.show) { XM.open(0, { loop: true, force: true }); if (!XM.music && XM.track !== 'app') XM.setMusic(true); say('灯光秀'); } else say(); drawDress(); refocus('[data-a=show]'); }
  if (a === 'lane') S.drive.ask = 1;
  if (a === 'next') { const d = S.drive; Object.assign(d, { man: null, plan: null, hold: false, fh: null, uwin: false, skipI: 999 }); d.scr = SW(d.F * ((cityAt(d) + 1) % 3 * 160 - d.off)); d.red = d.seen = d.pidx = null; dim = .2; }
  if (a === 'count') countdown(S.id === 'year' ? 10 : 3);
  if (a === 'upbg') bgIn.click();
};

function rebuild(regrow) {
  const o = S, wasLit = o.lit; S = buildScene(o.id, o.opt);
  if (S.N === o.N) { S.dots.p.set(o.dots.p); S.dots.v.set(o.dots.v); }
  const same = S.orn.length === o.orn.length;
  S.orn.forEach((x, i) => { if (same) { x.p = o.orn[i].p; x.v = o.orn[i].v; x.an = o.orn[i].an; x.sc = o.orn[i].sc; } else if (state !== 'gather') x.p = x.b.slice(); });
  if (S.candles && wasLit === false) { S.lit = false; S.fire = 0; }
  if (o.drive) { const col = S.drive.col, m = S.drive.meta; S.drive = Object.assign(o.drive, { col, meta: m }); } S.show = o.show;
  over = null; if (regrow) uS = 0; freeScene(o);
}

const showWish = () => { const w = $('wish'); w.hidden = !(S && (wish.n || wish.t) && focus < 0); w.children[0].textContent = wish.n; w.children[1].textContent = wish.t; };
const say = m => { $('sline').textContent = m || SCENES[S.id].lines[state]; };
const press = k => { for (const b of $('states').children) b.setAttribute('aria-pressed', b.dataset.st === k); };
const later = (fn, ms) => { const me = SID; setTimeout(() => S && me === SID && fn(), ms); }; // 只在还停留在同一次进入的场景时执行
let SID = 0;
function setState(st, quiet) {
  if (!S) return; if (st === 'photo') return nextPhoto();
  if (focus >= 0) closePhoto(); if (intro) { intro = null; over = null; } if ((cd && !quiet) || S.hold) { if (!quiet) cd = null; S.hold = 0; over = null; }
  const ch = state !== st; if (ch && st === 'heart') { cam.tyaw = Math.round(cam.tyaw / TAU) * TAU + .15; cam.tpitch = .04; } state = st; press(st); say();
  if (ch && !quiet) { FX[st](); wave = 0; if (S.city && st !== 'gather') for (let i = 0; i < 5; i++) later(() => boom([rnd(-5.5, 5.5), rnd(.5, 4.6), rnd(-3, 0)], rnd(.8, 1.25), st === 'heart' ? 'heart' : undefined), i * 170); }
}
function nextPhoto() { if (!photos.length) return; const n = focus >= 0 ? (focus + 1) % photos.length : seen ? (focI + 1) % photos.length : 0; if (state === 'gather') setState('burst'); openPhoto(n); }
let seen = false;
function openPhoto(i) { if (intro) { intro = null; over = null; } seen = true; focus = focI = i; focT = Math.min(focT, .12); FX.photo(); showWish(); press('photo'); say(demo ? '示例照片，打开相册换成你自己的' : `第 ${i + 1} 张，共 ${photos.length} 张`); }
function closePhoto() { focus = -1; showWish(); press(state); say(); }
$('states').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (S.city && b.dataset.st === 'burst' && state === 'burst' && focus < 0) launch(rnd(-5, 5), rnd(1.5, 4.8)); setState(b.dataset.st); };

function blow(on) {
  if (!S.candles || S.lit === on) return; S.lit = on;
  if (on) { FX.tap(); say(); }
  else {
    say('愿望收到了'); FX.gather();
    S.candles.forEach(p => { for (let i = 0; i < 4; i++) spark(p, [gauss() * .16, rnd(.35, 1), gauss() * .16], [.05, .05, .065], rnd(1, 2.2), .3, .7, -.25); });
    [[-3.4, 3], [3.4, 3.2], [-2, 4.4], [2.2, 4.6]].forEach((q, i) => later(() => { if (!i) FX.heart(); boom(q.concat(-1.5), .8, i % 2 ? 'ball' : 'heart'); }, 700 + i * 260));
  }
  drawDress();
}

let cd = null; // 倒数：{end, last, real, year}
function countdown(sec, real, end) { if (focus >= 0) closePhoto(); setState('gather', true); cd = { end: end || Date.now() + sec * 1000, last: -1, real, year: real ? nextYear() : showYear() }; hush = 6; }
function cdTick() {
  if (!cd) return; const left = Math.ceil((cd.end - Date.now()) / 1000); if (left === cd.last) return; cd.last = left;
  overG = .26; if (left > 0) { over = textPts(String(left), S.N, left > 9 ? 12 : 18, 1.2); FX.tick(); say(S.id === 'year' ? '一起数' : '准备点亮'); return; }
  const y = cd.year; cd = null; over = null; wave = 0; say(`${y} 年，新年快乐`); FX.burst(); hush = 9; if (S.id === 'year') { over = textPts(String(y), S.N, 10, 1.6); overG = .8; S.hold = T0 + 14; } // 天上的倒计时先让位给年份
  for (let i = 0; i < 34; i++) later(() => i % 3 ? launch(rnd(-6.5, 6.5), rnd(1.4, 5)) : boom([rnd(-6, 6), rnd(1, 5), rnd(-4, -.5)], rnd(.8, 1.4)), 200 + i * 260);
}
function clockTick() {
  if (S && S.drive) { const d = S.drive, c = cityAt(d), k = Math.round(d.v * 3.6); $('ckLabel').textContent = CITY.map((x, i) => i === c ? `【${x[0]}】` : x[0]).join(' → ') + ' · 动画演示'; $('ckTime').textContent = `${k} km/h`; const rl = d.red !== null && d.red !== undefined && d.stop > -900; if (state === 'gather' && focus < 0) say(rl && d.v < 1 ? '红灯，停车等待' : rl && d.stop > -45 ? '前方红灯，减速' : d.msg ? d.msg : d.note === 'pass' ? '前车较慢，变道超车' : d.note === 'ask' ? '正在变道' : `${CITY[c][0]}，自动巡航`); return; }
  if (!S || !S.clock) return; const s = leftSec(), d = Math.floor(s / 86400), at = yearAt(); setClock(S, clockStr()); if (s <= 10 && s > 0 && !(cd && cd.real)) countdown(s, true, at);
  $('ckLabel').textContent = `离 ${nextYear()} 年还有（北京时间）`; $('ckTime').textContent = state === 'gather' && !over ? (d ? `${d} 天` : '最后这几小时') : `${d} 天 ${clockStr()}`;
}
setInterval(clockTick, 250);

// ---------- 进出场景 ----------
function snap(st = 'gather') { S.dots.p.set(S.tgt[st]); S.dots.v.fill(0); }
const introSpark = () => ({ t: 0, kind: 'spark', orn: 2.4, solid: 1.9, end: 5, on: (a, b) => { if (a < .7 && b >= .7) FX.burst(); } });
const introPen = () => ({ t: 0, kind: 'pen', orn: 5.3, solid: 5, end: 6.6, on: (a, b) => { if (a < .7 && b >= .7) FX.burst(); if (a < 5 && b >= 5) { FX.gather(); wave = 0; } } });
const introDigits = () => { let shown = 0; return { t: 0, kind: 'digits', orn: 6.2, solid: 5.2, end: 7.5, on(a, b) {
  const n = 3 - Math.floor(b / .95); if (n > 0 && n !== shown) { shown = n; over = textPts(String(n), S.N, 18, .6); FX.tick(); }
  if (n <= 0 && over) { over = null; state = 'burst'; for (let i = 0; i < 12; i++) later(() => boom([rnd(-5, 5), rnd(0, 5), rnd(-3, 1)], rnd(.7, 1.2)), i * 190); }
  if (a < 4.9 && b >= 4.9) state = 'gather'; } }; };
function enter(id, o = {}) {
  FX.on(); freeScene(S); SID++; rockets.length = 0; cd = null; over = null; focus = -1; focT = 0; S = buildScene(id, opts[id]); state = 'gather'; uS = 0; loose = 0; heartW = 0; wave = 99; dim = 1; hush = 0; overG = .26;
  Object.assign(cam, S.drive ? { tyaw: 0, tpitch: .16, yaw: calm ? 0 : 1.1, pitch: .3 } : id === 'car' ? { tyaw: .15, tpitch: .15, yaw: calm ? .15 : -.9, pitch: .3 } : S.city ? { tyaw: 0, tpitch: .05, yaw: 0, pitch: .05 } : id === 'cake' ? { tyaw: .3, tpitch: .26, yaw: .9, pitch: .4 } : { tyaw: .3, tpitch: id === 'galaxy' ? .2 : .1, yaw: calm ? .3 : -.9, pitch: .22 }, { zoom: 1, tzoom: 1 });
  snap('burst'); intro = null; if (!S.city && !S.drive) { for (const x of S.orn) { x.p = x.b.slice(); x.sc = 0; } if (id === 'galaxy') intro = introDigits(); else { S.dots.p.fill(0); intro = S.river ? introPen() : introSpark(); } }
  XM.open(o.track === undefined ? SCENES[id].track : o.track, { loop: true, force: o.track !== undefined });
  $('home').hidden = true; $('ui').hidden = false; hideUI(false); $('sname').textContent = SCENES[id].n; $('clock').hidden = id !== 'year' && id !== 'fsd'; press('gather'); say(); drawDress(); showDress(!startClosed()); clockTick(); showWish();
  if (id === 'lights') countdown(3);
  if (!o.back) history.pushState({ s: id }, '');
}
function leave() { if (!S) return; camOff(); XM.open(0); hideUI(false); freeScene(S); S = null; SID++; intro = null; over = null; cd = null; focus = -1; focT = 0; dim = 1; rockets.length = 0; $('ui').hidden = true; $('home').hidden = false; showWish(); cam.tzoom = cam.zoom = 1; }
$('back').onclick = () => history.state && history.state.s ? history.back() : leave();
addEventListener('popstate', () => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); const s = history.state && history.state.s; if (SCENES[s]) enter(s, { back: 1 }); else leave(); });
$('dressBtn').onclick = () => showDress($('dress').hidden);
// 全屏：车机和平板上去掉浏览器的边框（iPhone 不支持，按钮不显示）
const root = document.documentElement, goFull = root.requestFullscreen || root.webkitRequestFullscreen, fullOn = () => document.fullscreenElement || document.webkitFullscreenElement;
$('fullBtn').hidden = !goFull || !(document.fullscreenEnabled || document.webkitFullscreenEnabled);
$('fullBtn').onclick = () => { if (fullOn()) (document.exitFullscreen || document.webkitExitFullscreen).call(document); else { const p = goFull.call(root); if (p && p.catch) p.catch(() => toast('这个浏览器不让全屏')); } };
for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => $('fullBtn').classList.toggle('on', !!fullOn()));
// 屏幕形状：竖屏和窄屏时面板从底部弹出，其余放左边，场景让到右边
const SHEET = matchMedia('(max-width: 640px), (orientation: portrait)'), startClosed = () => SHEET.matches || innerHeight < 440;
let panelW = 0, wasSheet = SHEET.matches;
function layout() { if (SHEET.matches !== wasSheet) { wasSheet = SHEET.matches; if (S) showDress(!startClosed()); } const r = $('dress').getBoundingClientRect(); panelW = S && !SHEET.matches && !$('dress').hidden && !$('ui').classList.contains('gone') ? Math.min(.42, (r.right + 6) / innerWidth) : 0; root.style.setProperty('--cx', panelW * innerWidth / 2 + 'px'); }
function showDress(on) { $('dress').hidden = !on; $('dressBtn').classList.toggle('on', on); layout(); }
addEventListener('resize', layout);
let hideT; const peek = () => { $('show').style.opacity = ''; clearTimeout(hideT); hideT = setTimeout(() => $('show').style.opacity = 0, 2600); };
function hideUI(on) { if (!S) return; $('ui').classList.toggle('gone', on); $('ui').inert = on; $('show').hidden = !on; if (on) peek(); layout(); }
$('hideBtn').onclick = () => { hideUI(true); toast('点一下画面，「显示界面」按钮会回来'); }; $('show').onclick = () => hideUI(false);
document.addEventListener('click', e => {
  const b = e.target.closest('[data-open]'); if (b) { const d = $(b.dataset.open), f = { album: drawAlbum, music: syncMusic, bless: fillBless }[d.id]; if (f) f(); d.showModal(); return; }
  if (e.target.tagName === 'DIALOG') { const r = e.target.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.target.close(); }
});
document.querySelectorAll('dialog').forEach(d => { const b = document.createElement('button'); b.innerHTML = ic('x'); b.setAttribute('aria-label', '关闭'); b.onclick = () => d.close(); d.querySelector('header').append(b); });
addEventListener('keydown', e => {
  if (!S || e.ctrlKey || e.metaKey || e.altKey || e.target.matches('input,textarea') || document.querySelector('dialog[open]')) return;
  const k = { 1: 'gather', 2: 'burst', 3: 'photo', 4: 'heart' }[e.key], gone = $('ui').classList.contains('gone');
  if (k) setState(k); else if (e.key === 'h' || e.key === 'H') hideUI(!gone);
  else if (e.key === 'Escape') { if (gone) hideUI(false); else if (focus >= 0) closePhoto(); else $('back').click(); }
  else if (e.key === 'ArrowLeft') cam.tyaw -= .25; else if (e.key === 'ArrowRight') cam.tyaw += .25;
});

// ---------- 音乐面板 ----------
const TIP = $('musicTip').textContent;
function syncMusic() {
  FX.sync(); $('musT').textContent = `音乐：${XM.music ? '开' : '关'}`; $('sfxT').textContent = `音效：${XM.sfx ? '开' : '关'}`; $('musT').classList.toggle('on', XM.music); $('sfxT').classList.toggle('on', XM.sfx);
  const t = $('tracks'), row = (v, name) => { const b = document.createElement('button'); b.innerHTML = ic(v === 'auto' ? 'music' : 'play'); b.append(name); b.setAttribute('aria-pressed', XM.track === v); b.onclick = () => { XM.setTrack(v); if (v !== 'app' && !XM.music) XM.setMusic(true); }; t.append(b); }; t.textContent = '';
  row('auto', '跟随场景自动换'); XM.SONGS.forEach((s, i) => row(i, s.n)); if (XM.ownName) row('own', XM.ownName); row('app', '用音乐 App 放歌');
  $('musicTip').textContent = XM.track === 'app' ? '游戏音乐已关掉，去你的音乐 App 里放歌吧，音效不受影响。' : TIP;
}
XM.on(syncMusic); XM.open(0);
$('musT').onclick = () => XM.setMusic(!XM.music); $('sfxT').onclick = () => XM.setSfx(!XM.sfx);
$('ownMusic').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { $('musicTip').textContent = await XM.setOwn(f) ? TIP : '浏览器存不下这个文件，只能在这一页播放。'; } catch (x) { $('musicTip').textContent = '这个音频文件播不了，换一个试试。'; } };

// ---------- 祝福和分享 ----------
function fillBless() { $('wName').value = wish.n; $('wText').value = wish.t; $('sysShare').hidden = !navigator.share; if (location.protocol === 'file:') $('shareTip').textContent = '现在是直接从本机打开的文件，链接发出去别人打不开。把页面放到网站上以后，再从这里复制链接。'; }
$('wName').oninput = $('wText').oninput = () => { wish = { n: $('wName').value.trim(), t: $('wText').value.trim() }; store.set('xmas-wonder-wish', wish); showWish(); };
const b64 = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
const shareUrl = () => { const id = S ? S.id : 'tree', o = Object.assign({}, opts[id]); if (o.bg === 'image') o.bg = SCENES[id].opt.bg; return location.href.split('#')[0] + '#g=' + b64(JSON.stringify({ s: id, o, w: wish, m: XM.cur })); };
$('copyLink').onclick = async () => { const u = shareUrl(); try { await navigator.clipboard.writeText(u); toast2('链接已复制'); } catch (e) { const t = document.createElement('textarea'); t.value = u; $('bless').append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); toast2(ok ? '链接已复制' : '浏览器不让复制，请换个浏览器试试'); } };
const toast2 = m => { const b = $('copyLink'); b.textContent = m; setTimeout(() => b.textContent = '复制链接', 2200); }; // 弹窗里提示写在按钮上
$('sysShare').onclick = () => navigator.share({ title: '送你一片星河', url: shareUrl() }).catch(() => {});
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
function readGift() {
  const m = location.hash.match(/^#g=([\w-]+)$/); if (!m) return;
  try {
    const g = JSON.parse(un64(m[1])); if (!own(SCENES, g.s)) throw 0; const base = SCENES[g.s].opt, o = Object.assign({}, base), src = g.o || {};
    for (const k in base) if (typeof src[k] === typeof base[k]) o[k] = src[k]; if (!own(PAL, o.pal)) o.pal = base.pal; if (!own(BGS, o.bg)) o.bg = base.bg; for (const c in CAR_KEYS) if (o[c] !== undefined && !own(CAR_KEYS[c], o[c])) o[c] = base[c]; if (o.candles) o.candles = clamp(o.candles | 0, 1, 18);
    const w = g.w || {}; wish = { n: String(w.n || '').slice(0, 20), t: String(w.t || '').slice(0, 80) }; opts[g.s] = o;
    $('gTitle').textContent = wish.n ? `${wish.n}，有人送你一片星河` : '有人送你一片星河'; $('openGift').onclick = () => { $('gift').close(); enter(g.s, { track: XM.SONGS[g.m] ? g.m : 0 }); }; $('gift').showModal();
  } catch (e) { toast('这个祝福链接不完整，请让对方重新复制一次', 4000); }
}

// ---------- 相册：只存在这个浏览器里 ----------
const DB = {
  open: () => DB.p || (DB.p = new Promise((ok, no) => { const r = indexedDB.open('xmas-wonder', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); })),
  async get(k) { try { const d = await DB.open(); return await new Promise((ok, no) => { const r = d.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => ok(r.result); r.onerror = no; }); } catch (e) {} },
  async set(k, v) { try { const d = await DB.open(); await new Promise((ok, no) => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = ok; t.onerror = t.onabort = no; }); return true; } catch (e) { return false; } },
};
const loadImg = b => new Promise((ok, no) => { const i = new Image(), u = URL.createObjectURL(b); i.onload = () => { ok(i); setTimeout(() => URL.revokeObjectURL(u), 1000); }; i.onerror = () => { URL.revokeObjectURL(u); no(new Error('img')); }; i.src = u; });
async function shrink(f, max) { const i = await loadImg(f), k = Math.min(1, max / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(i.naturalWidth * k)); c.height = Math.max(1, Math.round(i.naturalHeight * k)); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('blob')), 'image/jpeg', .88)); }
async function setBg(b) { const i = await loadImg(b);
  { const c = document.createElement('canvas'); c.width = c.height = 8; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, 8, 8); const av = (r0, n) => { const d = x.getImageData(1, r0, 6, n).data, o = [0, 0, 0]; for (let k = 0; k < d.length; k += 4) for (let q = 0; q < 3; q++) o[q] += Math.pow(d[k + q] / 255, 2.2) * .62 / (6 * n); return o; }; imgTone = { sky: av(3, 2), gnd: av(6, 2) }; }
  bgImg = texFrom(i, bgImg); bgAsp = i.naturalWidth / i.naturalHeight; }
function card(src, w, h) { // 加上拍立得白边
  const max = small ? 640 : 900, k = Math.min(1, max / Math.max(w, h)), a = Math.round(w * k), b = Math.round(h * k), m = Math.round(Math.max(a, b) * .045), c = document.createElement('canvas'); c.width = a + m * 2; c.height = Math.round(b + m * 4.2);
  const x = c.getContext('2d'); x.fillStyle = '#fbf7ee'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, m, m, a, b); return c; }
async function addPhoto(blob, first) { const i = await loadImg(blob), c = card(i, i.naturalWidth, i.naturalHeight); photos[first ? 'unshift' : 'push']({ blob, tex: texFrom(c), asp: c.width / c.height }); }
function wipe() { if (focus >= 0) closePhoto(); focT = 0; focI = 0; seen = false; photos.splice(0).forEach(p => gl.deleteTexture(p.tex)); }
function demoPhotos() {
  demo = true; const mk = f => { const c = document.createElement('canvas'); c.width = 640; c.height = 480; f(c.getContext('2d')); const k = card(c, 640, 480); photos.push({ tex: texFrom(k), asp: k.width / k.height, cv: c }); };
  const sky = (x, a, b) => { const g = x.createLinearGradient(0, 0, 0, 480); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, 640, 480); };
  const hill = (x, y, a, c, p) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, 480); for (let i = 0; i <= 640; i += 8) x.lineTo(i, y + Math.sin(i * .008 + p) * a); x.lineTo(640, 480); x.fill(); };
  const fir = (x, cx, y, s, c) => { x.fillStyle = c; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(cx, y - s * (1 - i * .24)); x.lineTo(cx + s * (.17 + i * .09), y - s * (.52 - i * .24)); x.lineTo(cx - s * (.17 + i * .09), y - s * (.52 - i * .24)); x.fill(); } };
  const dots = (x, l, c) => { x.fillStyle = c; for (const [a, b, r] of l) { x.beginPath(); x.arc(a, b, r, 0, TAU); x.fill(); } }, flakes = x => dots(x, Array.from({ length: 90 }, () => [rnd(640), rnd(480), rnd(1, 3.4)]), 'rgba(255,255,255,.8)');
  mk(x => { sky(x, '#17264d', '#f0a27c'); hill(x, 290, 26, '#3d4a78', 0); hill(x, 340, 20, '#dfe6f4', 2); fir(x, 110, 372, 190, '#1f3d3a'); fir(x, 540, 366, 150, '#274a45'); x.fillStyle = '#7a3b2c'; x.fillRect(262, 268, 150, 100); x.fillStyle = '#f7f4ee'; x.beginPath(); x.moveTo(240, 274); x.lineTo(337, 196); x.lineTo(434, 274); x.fill(); x.fillStyle = '#ffd98a'; x.fillRect(286, 296, 34, 34); x.fillRect(354, 296, 34, 34); hill(x, 400, 14, '#f6f8fc', 4); flakes(x); });
  mk(x => { sky(x, '#0d3b45', '#8fd0c4'); hill(x, 330, 24, '#e6f1f4', 1); dots(x, [[320, 330, 82], [320, 226, 58], [320, 148, 42]], '#fff'); x.fillStyle = '#c8323a'; x.fillRect(270, 178, 100, 18); x.fillRect(338, 186, 20, 58); x.fillStyle = '#22262e'; x.fillRect(284, 82, 72, 34); x.fillRect(266, 112, 108, 9); dots(x, [[306, 142, 5], [334, 142, 5], [320, 222, 5], [320, 246, 5]], '#22262e'); x.fillStyle = '#ee8a3a'; x.beginPath(); x.moveTo(318, 150); x.lineTo(362, 158); x.lineTo(318, 164); x.fill(); flakes(x); });
  mk(x => { sky(x, '#2a1338', '#c0566e'); dots(x, [[470, 120, 46]], '#ffeccb'); hill(x, 330, 34, '#54234f', 3); for (let i = 0; i < 9; i++) fir(x, 30 + i * 74, 400 + (i % 3) * 14, 120 + (i * 37 % 60), i % 2 ? '#341a3f' : '#43204b'); hill(x, 412, 10, '#f3dfe6', 1); flakes(x); });
}
const persist = async () => { if (!await DB.set('photos', photos.filter(p => p.blob).map(p => p.blob))) $('albumTip').textContent += '浏览器不让存储，关掉页面后照片会消失。'; };
$('addPhoto').onchange = async e => {
  const fs = [...e.target.files]; e.target.value = ''; if (!fs.length) return; let bad = 0; const bs = []; $('albumTip').textContent = '正在放进相册…';
  for (const f of fs) try { bs.push(await shrink(f, 1400)); } catch (x) { bad++; }
  if (bs.length && demo) { wipe(); demo = false; } for (const b of bs) await addPhoto(b); drawAlbum(); if (bad) $('albumTip').textContent += `有 ${bad} 张打不开，没有放进来。`; if (bs.length) await persist();
};
$('clearPhoto').onclick = () => { if (!confirm('把相册里的照片全部删掉？')) return; wipe(); demoPhotos(); drawAlbum(); persist(); };
function drawAlbum() {
  const g = $('photoGrid'); g.querySelectorAll('img').forEach(i => URL.revokeObjectURL(i.src)); g.textContent = ''; $('clearPhoto').hidden = demo;
  $('albumTip').textContent = demo ? '现在放的是三张示例图。添加你的照片后，它们会在爆散时飘在星尘里，捏合手指就能抓一张出来看。照片只存在这个浏览器里。' : `${photos.length} 张，只存在这个浏览器里。${photos.length > 14 ? '画面里最多同时飘 14 张，其余的会在翻看时出现。' : ''}`;
  photos.forEach((p, i) => {
    const d = document.createElement('div'), b = document.createElement('button'), m = new Image(); m.src = p.blob ? URL.createObjectURL(p.blob) : p.cv.toDataURL('image/jpeg', .8); m.alt = `第 ${i + 1} 张照片`; b.append(m); d.append(b);
    b.onclick = () => { $('album').close(); if (!S) enter('tree'); if (state === 'gather' || intro) setState('burst'); openPhoto(i); };
    if (!demo) { const x = document.createElement('button'); x.innerHTML = ic('x'); x.setAttribute('aria-label', `删除第 ${i + 1} 张`); x.onclick = () => { if (focus >= 0) closePhoto(); focT = 0; focI = 0; seen = false; gl.deleteTexture(p.tex); photos.splice(i, 1); if (!photos.length) demoPhotos(); drawAlbum(); persist(); }; d.append(x); }
    g.append(d);
  });
}

// ---------- 触摸和鼠标 ----------
const ptr = new Map(); let moved = 0, pd = 0, lastTap = 0;
const ndc = e => [e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2];
cv.addEventListener('pointerdown', e => { if (!S) return; cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 1) moved = 0; pd = 0; idle = 0; if (SHEET.matches && !$('dress').hidden) { $('dressBtn').click(); moved = 99; } });
cv.addEventListener('pointermove', e => {
  if (!S) return; if (e.pointerType === 'mouse' || ptr.size) { probe.p = unproject(...ndc(e)); probe.on = 1; }
  const q = ptr.get(e.pointerId); if (!q) return; const dx = e.clientX - q[0], dy = e.clientY - q[1]; q[0] = e.clientX; q[1] = e.clientY; moved += Math.abs(dx) + Math.abs(dy); idle = 0;
  if (ptr.size === 1) { cam.tyaw -= dx * .0062; cam.tpitch += dy * .0045; } else { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pd) cam.tzoom *= d / pd; pd = d; moved = 99; }
});
const up = e => { if (!ptr.delete(e.pointerId)) return; pd = 0; if (!S || e.type !== 'pointerup' || ptr.size || moved >= 9) return; const n = performance.now(); if (n - lastTap < 300) { Object.assign(cam, { tzoom: 1, tpitch: S.id === 'cake' ? .26 : S.drive ? .16 : .1 }); lastTap = 0; } else { lastTap = n; tap(...ndc(e)); } };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { if (!S) return; e.preventDefault(); cam.tzoom *= Math.exp(-e.deltaY * .0011); }, { passive: false });
function tap(x, y) {
  if ($('ui').classList.contains('gone')) peek(); if (focus >= 0) return closePhoto(); const asp = VW / VH, T = Math.tan(FOV / 2);
  if (loose > .5) for (let i = 0; i < photoN(); i++) { const p = photos[i]; if (!p.pos) continue; const q = project(p.pos), h = p.h / (T * q[2]); if (q[2] > 0 && Math.abs(q[1] - y) < h && Math.abs(q[0] - x) * asp < h * p.asp) return openPhoto(i); }
  if (S.city) { const p = unproject(x, y); p[1] = Math.max(p[1], -1.6); boom(p, rnd(.9, 1.3)); hush = 2.5; return; }
  if (S.candles && state === 'gather') { const q = project([0, S.glowP[1] - .8, 0]); if (Math.hypot((q[0] - x) * asp, q[1] - y) < .24) return blow(!S.lit); }
  if (S.drive) { S.drive.flash = .5; FX.horn(); return; }
  wave = 0; FX.tap();
}

// ---------- 摄像头手势 ----------
// 先用网站自己的 vendor/hands/，不行再从公共镜像加载。直接双击打开文件时浏览器不让读本地模型，只能用镜像
const HV = '0.4.1675469240', HSRC = [...(location.protocol === 'file:' ? [] : ['vendor/hands/']), `https://cdn.jsdelivr.net/npm/@mediapipe/hands@${HV}/`, `https://registry.npmmirror.com/@mediapipe/hands/${HV}/files/`, `https://unpkg.com/@mediapipe/hands@${HV}/`];
const HB = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
const GN = { gather: '握拳', burst: '张开手掌', heart: '比心', photo: '捏合', snap: '比 V 字' };
function classify(L, asp = 1) { // 21 个关节点 → 手势
  const D = (a, b) => Math.hypot((L[a].x - L[b].x) * asp, L[a].y - L[b].y), s = D(0, 9) || 1e-6, ext = [8, 12, 16, 20].map(i => D(i, 0) > D(i - 2, 0) * 1.12), n = ext[1] + ext[2] + ext[3], pin = D(4, 8) / s;
  if (n === 3 && ext[0] && pin > .5) return 'burst';
  if (n >= 2 && pin < .32) return 'photo';
  if (ext[0] && ext[1] && !ext[2] && !ext[3] && pin > .45 && D(8, 12) > s * .25) return 'snap'; // 食指中指张开成 V
  const iUp = D(8, 0) > D(5, 0) * 1.25, tUp = D(4, 0) > D(5, 0) * 1.12;
  if (n === 0 && iUp && tUp && pin < .55) return 'heart';
  return n === 0 && !iUp ? 'gather' : '';
}
function twoHeart(A, B, asp) { const D = (p, q) => Math.hypot((p.x - q.x) * asp, p.y - q.y), s = (D(A[0], A[9]) + D(B[0], B[9])) / 2; return D(A[8], B[8]) < s * .5 && D(A[4], B[4]) < s * .6 && (A[4].y + B[4].y) - (A[8].y + B[8].y) > s * .6; }
const HAND = { on: false, run: 0, stream: null, video: null, api: null, res: null, cand: '', since: 0, fired: '', px: null, ps: 0, zs: 0, lost: 0, fw: 0, loading: null, wait: false, msg: '', snap: false };
// 比 V 字拍照：倒数三秒，屏幕中间有取景框；拍好先亮相，再飘进画面，同时放进相册
async function takeShot() {
  if (HAND.snap || !HAND.video) return; HAND.snap = true; const run = HAND.run, sid = SID, ok = () => run === HAND.run && S && sid === SID, box = $('snap'), c = box.querySelector('canvas'), num = box.querySelector('b'), x = c.getContext('2d'), v = HAND.video, wait = ms => new Promise(r => setTimeout(r, ms));
  try {
    if (focus >= 0) closePhoto(); hint('看镜头，笑一个'); c.width = v.videoWidth || 640; c.height = v.videoHeight || 480; x.translate(c.width, 0); x.scale(-1, 1); num.textContent = ''; box.classList.remove('flash'); box.hidden = false; // 和照镜子一样左右翻转
    const t0 = performance.now(); let shown = 0;
    for (;;) { const left = 3 - (performance.now() - t0) / 1000; if (!ok()) return; x.drawImage(v, 0, 0, c.width, c.height); if (left <= 0) break; const n = Math.ceil(left); if (n !== shown) { shown = n; num.textContent = n; FX.tick(); } await wait(33); }
    num.textContent = ''; if (!calm) box.classList.add('flash');
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .92)); if (!blob || !ok()) return;
    if (demo) { wipe(); demo = false; } await addPhoto(blob, true); if (!ok()) { persist(); return; }
    if (state === 'gather') setState('burst', true); openPhoto(0); focT = 1; say('拍好了'); persist(); if ($('album').open) drawAlbum(); // 聚合时看不到照片，先散开
    await wait(calm ? 0 : 260); box.hidden = true; await wait(1500); if (ok() && focus === 0) { orbA = Math.PI / 2 - cam.yaw - .2 - T0 * .09; photos[0].o = null; closePhoto(); await wait(700); } // 新照片先从镜头前面飘过去
  } finally { box.hidden = true; HAND.snap = false; HAND.fired = HAND.cand = 'snap'; HAND.since = performance.now(); HAND.px = null; HAND.zs = 0; } // 手没放下不会接着拍
}
const hint = m => { if ($('camMsg').textContent !== m) $('camMsg').textContent = m; };
const script = u => new Promise((ok, no) => { const s = document.createElement('script'), t = setTimeout(() => { s.remove(); no(new Error('timeout')); }, 15000); s.src = u; if (u.startsWith('http')) s.crossOrigin = 'anonymous'; s.onload = () => { clearTimeout(t); ok(); }; s.onerror = () => { clearTimeout(t); s.remove(); no(new Error('load')); }; document.head.append(s); });
// 手势模型只下载一次：存进浏览器的 Cache Storage，以后打开直接从本地读，不走网络。换模型版本时改 HV，旧的会自动清掉
const HSTORE = `xmas-hands-${HV}`, HSIMD = (() => { try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); } catch (e) { return false; } })();
const HFILES = [['hands.js', 46e3], ['hands_solution_packed_assets_loader.js', 8e3], ['hands_solution_packed_assets.data', 4.33e6], ['hands.binarypb', 550], small ? ['hand_landmark_lite.tflite', 2.07e6] : ['hand_landmark_full.tflite', 5.48e6], ...['js', 'wasm'].map(x => [`hands_solution_${HSIMD ? 'simd_' : ''}wasm_bin.${x}`, x === 'js' ? 276e3 : 6e6])];
const hKey = f => new URL(`vendor/hands/${f}?v=${HV}`, location.href).href;
const hStore = async () => { try { return await caches.open(HSTORE); } catch (e) { return null; } }; // 直接双击打开网页时没有 Cache Storage
async function handsSaved() { try { if (!await caches.has(HSTORE)) return false; const c = await caches.open(HSTORE); return (await Promise.all(HFILES.map(([f]) => c.match(hKey(f))))).every(Boolean); } catch (e) { return false; } }
async function fetchHand(url, type, got) { // 20 秒一点数据都没来才算失败，网慢不会被打断
  const ab = new AbortController(); let t; const alive = () => { clearTimeout(t); t = setTimeout(() => ab.abort(), 20000); }; alive();
  try { const r = await fetch(url, { signal: ab.signal }); if (!r.ok) throw new Error(url); if (!r.body) return new Blob([await r.arrayBuffer()], { type }); const rd = r.body.getReader(), parts = []; for (;;) { const { done, value } = await rd.read(); if (done) break; alive(); parts.push(value); got(value.length); } return new Blob(parts, { type }); } finally { clearTimeout(t); }
}
async function handFiles(base) { // 文件名 → 本地地址；没存过的才下载
  const c = await hStore(), all = HFILES.reduce((n, f) => n + f[1], 0), map = {}; let n = 0;
  try {
    await Promise.all(HFILES.map(async ([f, size]) => {
      const hit = c && await c.match(hKey(f)); let b;
      if (hit) { b = await hit.blob(); n += size; } else {
        b = await fetchHand(base + f, f.endsWith('.js') ? 'text/javascript' : f.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream', k => { n += k; HAND.msg = `第一次用，正在下载手势模型 ${Math.min(99, Math.round(n / all * 100))}%，以后就不用再下了`; if (HAND.wait) hint(HAND.msg); });
        if (c) try { await c.put(hKey(f), new Response(b)); } catch (e) { console.info('手势模型没能存下来，下次要重新下载', e); }
      }
      map[f] = URL.createObjectURL(b);
    }));
  } catch (e) { Object.values(map).forEach(u => URL.revokeObjectURL(u)); throw e; }
  return map;
}
function loadHands() { return HAND.api ? Promise.resolve() : HAND.loading || (HAND.loading = startHands().finally(() => { HAND.loading = null; })); }
async function startHands() {
  for (const b of HSRC) { let full = false; try {
    const m = await handFiles(b); full = true; const at = f => m[f] || b + f; await script(at('hands.js')); if (!window.Hands) throw new Error('hands');
    const h = new window.Hands({ locateFile: at }); h.setOptions({ maxNumHands: 2, modelComplexity: small ? 0 : 1, minDetectionConfidence: .6, minTrackingConfidence: .55 }); h.onResults(onHands); await Promise.race([h.initialize(), new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 90000))]); HAND.api = h;
    try { for (const k of await caches.keys()) if (k.startsWith('xmas-hands-') && k !== HSTORE) await caches.delete(k); } catch (e) {} return;
  } catch (e) { console.info('手势模型来源不可用，换下一个', b); if (full) try { await caches.delete(HSTORE); } catch (x) {} } } // 文件齐了却启动不了，多半是坏了，删掉重新下载；只是断网就留着已下好的
  throw new Error('model');
}
const warmHands = async () => { if (!HAND.api && await handsSaved()) loadHands().catch(() => {}); }; // 用过手势的人，进页面就在后台备好，点开摄像头不用等
async function camOn() {
  if (HAND.on) return camOff();
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return toast('摄像头只能在 https 网址或本机打开的页面里用，先用下面的按钮玩吧', 4600);
  const run = ++HAND.run, gone = () => run !== HAND.run; HAND.on = true; $('cam').hidden = false; $('camBtn').classList.add('on'); $('camBtn').querySelector('span').textContent = '关闭摄像头'; hint('浏览器询问时，请选「允许」');
  try {
    const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false }); if (gone()) return st.getTracks().forEach(t => t.stop());
    HAND.stream = st; const v = HAND.video = document.createElement('video'); v.playsInline = v.muted = true; v.srcObject = st; await v.play();
  } catch (e) { if (gone()) return; camOff(); return toast(e.name === 'NotAllowedError' ? '没有拿到摄像头权限。在地址栏旁边改成「允许」后再点一次' : '没有找到能用的摄像头，先用下面的按钮玩吧', 4600); }
  if (gone()) return; camPaint(run);
  try { HAND.wait = true; if (!HAND.api) hint(HAND.msg || '正在准备手势识别'); try { await loadHands(); } finally { HAND.wait = false; HAND.msg = ''; } if (gone()) return; hint('把手举到镜头前'); } catch (e) { if (!gone()) { camOff(); toast('手势模型没有下载下来，检查一下网络再试。按钮都还能用', 4600); } return; }
  while (!gone()) { const v = HAND.video; if (v && v.readyState >= 2 && !document.hidden) try { await HAND.api.send({ image: v }); } catch (e) { console.warn(e); } await new Promise(r => setTimeout(r, small ? 45 : 25)); }
}
function camOff() { HAND.run++; HAND.on = false; if (HAND.stream) HAND.stream.getTracks().forEach(t => t.stop()); HAND.stream = HAND.video = HAND.res = null; HAND.fired = HAND.cand = ''; HAND.px = null; HAND.zs = 0; $('cam').hidden = true; $('camBtn').classList.remove('on'); $('camBtn').querySelector('span').textContent = '开启摄像头'; }
$('camBtn').onclick = camOn;
function camPaint(run) {
  if (run !== HAND.run) return; requestAnimationFrame(() => camPaint(run)); const c = $('cam').querySelector('canvas'), x = c.getContext('2d'), v = HAND.video, W = c.width, H = c.height; if (!v || !v.videoWidth) return;
  x.save(); x.translate(W, 0); x.scale(-1, 1); x.drawImage(v, 0, 0, W, H); x.fillStyle = 'rgba(5,9,19,.25)'; x.fillRect(0, 0, W, H);
  for (const L of HAND.res || []) { x.strokeStyle = 'rgba(255,214,140,.9)'; x.lineWidth = 2; x.beginPath(); for (const [a, b] of HB) { x.moveTo(L[a].x * W, L[a].y * H); x.lineTo(L[b].x * W, L[b].y * H); } x.stroke(); x.fillStyle = '#fff'; for (const p of L) { x.beginPath(); x.arc(p.x * W, p.y * H, 2.6, 0, TAU); x.fill(); } }
  x.restore();
}
function onHands(r) {
  if (!HAND.on || !S) return; const L = r.multiHandLandmarks || [], now = performance.now(); HAND.res = L; if (HAND.snap) { idle = 0; return; } // 拍照时随便摆姿势，不会触发别的手势
  if (!L.length) { if (HAND.lost++ > 8) { HAND.px = null; HAND.zs = 0; HAND.fired = HAND.cand = ''; hint('把手举到镜头前'); } return; } HAND.lost = 0; idle = 0;
  const v = HAND.video, asp = v && v.videoHeight ? v.videoWidth / v.videoHeight : 4 / 3, A = L[0], g = L[1] && twoHeart(L[0], L[1], asp) ? 'heart' : classify(A, asp), cx = 1 - (A[0].x + A[9].x + A[5].x + A[17].x) / 4, cy = (A[0].y + A[9].y) / 2, s = Math.hypot((A[0].x - A[9].x) * asp, A[0].y - A[9].y);
  const nx = clamp((cx - .5) * 1.25 + .5) * 2 - 1, ny = 1 - clamp((cy - .5) * 1.25 + .5) * 2; probe.p = unproject(nx, ny); probe.on = g === 'burst' ? 1 : .4;
  if (HAND.px !== null && L.length === 1 && g !== 'photo' && g !== 'snap') { const d = cx - HAND.px, k = HAND.ps ? s / HAND.ps : 1; if (Math.abs(d) > .004 && Math.abs(d) < .25) cam.tyaw += d * 3.4; if (g === 'gather' && HAND.fired === 'gather' && k > 1.09 && wave > 7) { wave = 0; FX.tap(); } }
  // 张开手靠近或远离：手掌看起来大 1.5 倍，画面放大约 2.4 倍。取掌长和掌宽里大的那个，手歪一点也不会误缩；先平滑，免得手抖被一起放大
  if (g === 'burst' && HAND.fired === 'burst' && L.length === 1) { const z = Math.max(s, Math.hypot((A[5].x - A[17].x) * asp, A[5].y - A[17].y) * 1.25), z0 = HAND.zs || z; HAND.zs = lerp(z0, z, .45); cam.tzoom = clamp(cam.tzoom * Math.pow(clamp(HAND.zs / z0, .8, 1.25), 2.2), .55, 2.6); } else HAND.zs = 0;
  HAND.px = cx; HAND.ps = s; if (g !== HAND.cand) { HAND.cand = g; HAND.since = now; } const hold = now - HAND.since; hint(g ? `${GN[g]}：${g === 'snap' ? '拍照' : NAMES[g]}` : '看到手了，换个手势试试');
  const bloom = () => { HAND.fw = now; hush = 2.5; boom(unproject(nx, Math.max(ny, -.35)), rnd(.9, 1.3)); };
  if (g && hold > (g === 'photo' || g === 'snap' ? 380 : 260) && HAND.fired !== g) { HAND.fired = g; if (g === 'snap') takeShot(); else if (g === 'photo' || state !== g || focus >= 0) setState(g); if (S.city && g === 'burst') bloom(); }
  else if (S.city && g === 'burst' && HAND.fired === 'burst' && now - HAND.fw > 750) bloom();
  if (!g && hold > 260) HAND.fired = '';
}
// 手势图：用同一套关节点画
const POSE = {
  burst: [[50,95],[35,82],[24,71],[16,61],[9,52],[36,56],[32,39],[29,27],[27,16],[48,52],[48,33],[48,20],[48,8],[59,55],[62,37],[65,25],[67,14],[69,62],[75,48],[79,39],[83,30]],
  gather: [[50,95],[37,86],[29,76],[34,66],[45,65],[36,56],[34,45],[38,54],[40,63],[47,53],[47,42],[48,53],[49,63],[58,55],[59,45],[58,55],[57,64],[67,60],[69,51],[66,60],[64,67]],
  heart: [[50,95],[40,84],[42,66],[42,47],[34,30],[38,56],[30,45],[35,35],[46,26],[49,54],[50,44],[50,54],[50,63],[59,56],[60,46],[59,56],[58,64],[68,61],[69,52],[67,60],[65,67]],
  snap: [[50,95],[38,86],[32,76],[40,68],[52,69],[37,56],[31,39],[27,26],[23,13],[48,53],[52,36],[55,23],[59,10],[59,56],[61,47],[59,57],[57,66],[67,61],[70,52],[66,61],[64,68]],
  photo: [[50,95],[36,84],[25,74],[19,62],[24,50],[37,57],[26,48],[21,46],[24,49],[48,53],[48,34],[49,21],[50,9],[59,55],[62,38],[65,26],[67,16],[69,61],[75,49],[79,40],[83,32]],
};
const handG = k => { const p = POSE[k], l = a => 'M' + a.map(i => p[i].join(' ')).join('L'); return `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${l([0, 5, 9, 13, 17])}Z" fill="#ecc98d" stroke="#ecc98d" stroke-width="13"/>${[17, 13, 9, 5, 1].map(f => l([f, f + 1, f + 2, f + 3])).map(d => `<path d="${d}" stroke="#131b33" stroke-width="13.5"/><path d="${d}" stroke="#ecc98d" stroke-width="10.5"/>`).join('')}</g>`; };
const handSvg = g => `<svg viewBox="-4 -2 108 112" aria-hidden="true">${g}</svg>`, arrows = d => handSvg(`<g transform="translate(24 24) scale(.52)">${handG('burst')}</g><path d="${d}" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`);
$('hands').innerHTML = [[handSvg(handG('gather')), '握拳', '星尘聚回原形'], [handSvg(handG('burst')), '张开手掌', '散成漫天星尘'], [handSvg(handG('heart')), '比心', '单手或双手都行'], [handSvg(handG('photo')), '捏合', '抓一张照片，再捏换下一张'], [handSvg(handG('snap')), '比 V 字', '倒数三秒，给自己拍一张'], [arrows('M18 40L6 52l12 12M82 40l12 12-12 12'), '左右移动', '转动场景'], [arrows('M20 8H8v12M80 8h12v12M20 98H8V86M80 98h12V86'), '靠近或远离', '张开手时放大缩小']].map(([v, a, b]) => `<figure>${v}<b>${a}</b><span>${b}</span></figure>`).join('');

// ---------- 主循环 ----------
let last = 0, slow = .016, tAuto = 2, T0 = 0, started = 0;
function size() { const D = Math.min(devicePixelRatio || 1, small ? 1.75 : 2, Math.sqrt((small ? 2.4e6 : 4.2e6) / (innerWidth * innerHeight))), // 高分屏限制总像素，免得发烫
     w = Math.max(2, Math.round(innerWidth * D)), h = Math.max(2, Math.round(innerHeight * D)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } }
// 画质：自动模式先保清晰度，真的卡了才一步步省；恢复流畅后再升回来
let level = 0, settle = 0, okFor = 0, ceil = 0; const STEPS = [[1, false], [.86, false], [.86, true], [.72, true], [.6, true], [.5, true]];
let quality = ['auto', 'high', 'low'].includes(store.get('xmas-wonder-q', 'auto')) ? store.get('xmas-wonder-q', 'auto') : 'auto';
const setLevel = n => { level = n; [Q, lite] = STEPS[n]; settle = T0 + 2.5; slow = .02; okFor = 0; };
function setQuality(q) { quality = q; store.set('xmas-wonder-q', q); ceil = 0; setLevel(q === 'low' ? 3 : 0); }
function tuneQuality(raw) { if (quality !== 'auto' || raw > .5 || !S || (intro && intro.t < 3)) return; slow = lerp(slow, raw, .04); if (T0 < settle) return;
  if (slow > .052 && level < STEPS.length - 1) { ceil = level + 1; setLevel(level + 1); } else if (slow < .026) { okFor += raw; if (okFor > 8 && level > ceil) setLevel(level - 1); else if (okFor > 60 && level > 0) { ceil = level - 1; setLevel(level - 1); } } else okFor = 0; }
function tick(now) {
  requestAnimationFrame(tick); const raw = (now - last) / 1000; last = now; if (raw <= 0) return; const dt = Math.min(raw, .055); T0 += dt; size();
  tuneQuality(raw);
  cam.shift += (panelW - cam.shift) * (1 - Math.exp(-dt * 4));
  if (S) {
    idle += dt; if (S.city) { cam.tyaw = clamp(cam.tyaw, -.4, .4); cam.tpitch = clamp(cam.tpitch, .01, .3); } else { cam.tpitch = clamp(cam.tpitch, -.12, 1.1); if (!calm && !ptr.size && focus < 0 && idle > .4) { if (S.drive) { if (idle > 4) cam.tyaw += (Math.round(cam.tyaw / TAU) * TAU + Math.sin(T0 * .16) * .22 - cam.tyaw) * (1 - Math.exp(-dt * .9)); } else if (state === 'heart' || (S.river && state === 'burst')) cam.tyaw += (Math.round(cam.tyaw / TAU) * TAU + (state === 'heart' ? Math.sin(T0 * .35) * .16 : Math.sin(T0 * .5) * .4) - cam.tyaw) * (1 - Math.exp(-dt * 1.6)); else cam.tyaw += dt * .13; } }
    cam.tzoom = clamp(cam.tzoom, .55, 2.6); const e = 1 - Math.exp(-dt * 6); cam.yaw += (cam.tyaw - cam.yaw) * e; cam.pitch += (cam.tpitch - cam.pitch) * e; cam.zoom += (cam.tzoom - cam.zoom) * e;
    if (S.hold && T0 > S.hold) { S.hold = 0; over = null; say(); } focT = clamp(focT + (focus >= 0 ? dt / .7 : -dt / .5)); cdTick(); hush -= dt; tAuto -= dt; if (S.city && tAuto < 0) { const m = S.opt.auto; tAuto = S.id === 'lights' && state === 'burst' ? rnd(.16, .42) : m === 'many' ? rnd(.25, .8) : rnd(1.6, 3.4); if (m !== 'off' && hush < 0 && !cd) launch(rnd(-6.5, 6.5), rnd(1.2, 4.9)); }
    setCam(cv.width, cv.height, cam.shift); step(dt, T0); render(cv.width, cv.height, T0, S.opt.bg);
  } else { cam.yaw = Math.sin(T0 * .03) * .4; cam.pitch = .05; setCam(cv.width, cv.height, 0, 14); render(cv.width, cv.height, T0, 'deep'); }
}
document.addEventListener('visibilitychange', () => FX.hide(document.hidden));
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => { if (S) FX.on(); }, true);

// ---------- 圣诞币：在场景里待满 1 分钟算一次 ----------
{ let sec = 0, day = 0; setInterval(() => {
  if (!started || !S || document.hidden) return; const now = Kit.dayKey(); if (day !== now) { day = now; sec = 0; }
  if (++sec !== 60) return; const first = store.get('xmas-wonder-day') !== now; store.set('xmas-wonder-day', now);
  const html = Coins.finish('wonder', { visit: 1, first }); if (html) Coins.toast(html);
}, 1000); }

// ---------- 首页卡片：直接用场景渲染预览图 ----------
$('cards').innerHTML = Object.keys(SCENES).map(k => `<button class="card" data-s="${k}"><canvas width="720" height="405"></canvas><canvas class="tall" width="450" height="600"></canvas><div><h2>${SCENES[k].n}</h2><p>${SCENES[k].d}</p>${ic('go')}</div></button>`).join('');
$('cards').onclick = e => { const b = e.target.closest('.card'); if (!b) return; if (started) enter(b.dataset.s); else { wanted = b.dataset.s; toast('正在布置场景，马上就好', 6000); } }; // 还没加载完就先记下来
let wanted = '';
function thumb(id) {
  S = buildScene(id, SCENES[id].opt); if (S.drive) S.drive.scr = 184; snap(); if (S.drive) for (let i = 0; i < S.ambAt; i++) { let f = S.dots.p[i * 3 + 2] + 184 + 130; S.dots.p[i * 3 + 2] = f - Math.floor(f / 160) * 160 - 130; } for (const o of S.orn) o.sc = o.inG; state = 'gather'; uS = 1; loose = 0; wave = 99; dim = 1;
  if (S.city) { for (const [x, y, p] of [[-4.4, 3.9, 1], [4.6, 4.2, 1.15], [-.6, 5, .75], [2.4, -.4, .45]]) boom([x, y, -2], p, 'ball'); for (let i = 0; i < 22; i++) fwStep(.025); }
  document.querySelectorAll(`[data-s=${id}] canvas`).forEach((c, i) => {
    if (S.drive) S.drive.scr = 184; Object.assign(cam, S.drive ? { yaw: .12, pitch: .17, zoom: i ? .95 : 1.05 } : id === 'car' ? { yaw: .15, pitch: .15, zoom: i ? 1.04 : 1 } : { yaw: S.city ? 0 : i ? .3 : .35, pitch: S.city ? .05 : id === 'tree' ? .1 : id === 'romance' ? .13 : .24, zoom: S.city ? (i ? 1 : 1.2) : id === 'cake' ? 1.02 : i ? 1.06 : .98 }); cv.width = c.width; cv.height = c.height; setCam(c.width, c.height);
    step(.001, 5); render(c.width, c.height, 5, SCENES[id].opt.bg); c.getContext('2d').drawImage(cv, 0, 0);
  });
  freeScene(S); S = null; FW.life.fill(0); FW.c.fill(0); fwAlive = false;
}
(async () => {
  if (quality !== 'auto') setQuality(quality); const q0 = [Q, lite]; Q = 1; lite = false;
  cv.style.opacity = 0; // 预览图画好之前先藏起画布
  const frame = () => new Promise(r => { const t = setTimeout(r, 60); requestAnimationFrame(() => { clearTimeout(t); setTimeout(r, 0); }); }); // 让进度条先画出来，再去忙
  Loading.set(44); await frame();
  const kf = kuaiLe(); if (kf && kf.status !== 'loaded') { await Promise.race([kf.load().catch(() => {}), new Promise(r => setTimeout(r, 2500))]); kf.loaded.then(() => { for (const k in GLYPH) delete GLYPH[k]; }, () => {}); } // 光点拼的数字也用快乐体：等它下载完再画预览图，最多等 2.5 秒；更晚才到的话，之后的数字换成新字体
  { const ids = Object.keys(SCENES); for (let i = 0; i < ids.length; i++) { Loading.set(44 + (i + 1) / ids.length * 54, `正在布置：${SCENES[ids[i]].n}`); await frame(); thumb(ids[i]); } }
  [Q, lite] = q0; cam.zoom = 1; started = 1; last = performance.now(); requestAnimationFrame(tick); await Loading.end(); cv.style.opacity = ''; cv.animate([{ opacity: 0 }, { opacity: 1 }], 700); if (wanted) { $('toast').classList.remove('on'); enter(wanted); } else readGift(); warmHands();
  const b = await DB.get('photos'); if (Array.isArray(b)) for (const x of b) try { await addPhoto(x); } catch (e) {} if (!photos.length) demoPhotos();
  const g = await DB.get('bg'); if (g) try { await setBg(g); if (S) drawDress(); } catch (e) {}
})();
}
