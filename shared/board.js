// 五子棋和围棋共用：后台算棋、在棋盘上点位置、菜单里的单选按钮。要在 kit.js 之后引入。
(() => {
  'use strict';
  const { $ } = Kit;

  // ---------- 后台算棋：把棋手函数原样放进 Worker，算的时候画面不卡 ----------
  // 用 Blob 建 Worker，直接双击打开 html 也能用；万一建不了，就在页面里算
  function brain(make) {
    const src = `const E=(${make})();onmessage=e=>{const[i,f,a]=e.data;let r=null,x='';try{r=E[f](a)}catch(k){x=String(k&&k.stack||k)}postMessage([i,r,x])}`;
    let w = null, broken = false, id = 0, job = null, here = null;
    const local = j => setTimeout(() => { if (job !== j) return; here = here || make(); job = null; j.ok(here[j.f](j.a)); }, 60);
    function boot() {
      if (w || broken) return;
      try {
        const u = URL.createObjectURL(new Blob([src], { type: 'text/javascript' })); w = new Worker(u);
        w.onmessage = e => { const [i, r, x] = e.data, j = job; if (!j || j.id !== i) return; job = null; URL.revokeObjectURL(u); if (x) { console.error(x); j.no(new Error(x)); } else j.ok(r); };
        w.onerror = () => { broken = true; w = null; if (job) local(job); };
      } catch (e) { broken = true; w = null; }
    }
    boot();
    const self = {
      get busy() { return !!job; },
      stop() { if (!job) return; job = null; if (w) { w.terminate(); w = null; boot(); } }, // 悔棋、重开时不等它算完
      ask(f, a) { self.stop(); return new Promise((ok, no) => { const j = job = { id: ++id, f, a, ok, no }; boot(); if (w) w.postMessage([j.id, f, a]); else local(j); }); },
    };
    return self;
  }

  // ---------- 在棋盘上选位置 ----------
  // o.geom() 返回 { x, y, cell, n }：左上角交叉点的位置、格子大小、路数
  // o.ready() 现在能不能点；o.can(i) 这格能不能下；o.place(i) 落子；o.change() 要重画
  // 格子小、又是手指点的时候，先出一颗虚的，再点一下才落子，免得点错
  function pointer(cv, o) {
    let g = null, down = false, keyAt = -1; // g：正在选的位置 { i, kind }，kind 是 hover / press / wait / key
    const set = (i, kind) => { const n = i < 0 ? null : { i, kind }; if ((g && g.i) !== (n && n.i) || (g && g.kind) !== (n && n.kind)) { g = n; o.change(); } };
    const hit = e => {
      const G = o.geom(), x = (e.clientX - G.x) / G.cell, y = (e.clientY - G.y) / G.cell, u = Math.round(x), v = Math.round(y);
      return u < 0 || v < 0 || u >= G.n || v >= G.n || Math.hypot(x - u, y - v) > .72 ? -1 : v * G.n + u;
    };
    const small = e => e.pointerType !== 'mouse' && o.geom().cell < 31;
    const go = i => { set(-1); if (i >= 0) o.place(i); };
    let from = -1; // 手指按下之前，虚的那颗在哪
    cv.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button || !o.ready()) return;
      e.preventDefault(); down = true; from = g && g.kind === 'wait' ? g.i : -1; keyAt = -1;
      let i = hit(e); const n = o.geom().n;
      if (from >= 0 && i >= 0 && Math.abs(i % n - from % n) <= 1 && Math.abs(Math.floor(i / n) - Math.floor(from / n)) <= 1 && !(o.can(i) === false)) { const G = o.geom(); if (Math.hypot(e.clientX - G.x - from % n * G.cell, e.clientY - G.y - Math.floor(from / n) * G.cell) < Math.max(G.cell * .5, 15)) i = from; }
      set(i, 'press'); try { cv.setPointerCapture(e.pointerId); } catch (x) {}
    });
    cv.addEventListener('pointermove', e => {
      if (!e.isPrimary || !o.ready()) return;
      if (down) { const i = hit(e); if (i !== from || !g || g.i !== from) set(i, 'press'); } else if (e.pointerType === 'mouse') set(hit(e), 'hover');
    });
    cv.addEventListener('pointerup', e => {
      if (!down || !e.isPrimary) return; down = false; if (!o.ready()) return set(-1);
      const i = g ? g.i : -1; if (i < 0) return set(-1);
      if (small(e) && o.can(i) && i !== from && !(o.direct && o.direct())) { set(i, 'wait'); if (o.waiting) o.waiting(); } else go(i);
    });
    cv.addEventListener('pointercancel', () => { down = false; set(-1); });
    cv.addEventListener('pointerleave', () => { if (!down && g && g.kind === 'hover') set(-1); });
    cv.addEventListener('contextmenu', e => e.preventDefault());
    return {
      get at() { return g; }, clear() { down = false; set(-1); },
      key(k) { // 方向键选格子，空格或回车落子；处理了就返回真
        const n = o.geom().n, d = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
        if (d) { if (keyAt < 0) keyAt = g ? g.i : (n * n - 1) / 2; else keyAt = Math.max(0, Math.min(n - 1, Math.floor(keyAt / n) + d[1])) * n + Math.max(0, Math.min(n - 1, keyAt % n + d[0])); set(keyAt, 'key'); return true; }
        if ((k === ' ' || k === 'enter') && g) { const i = g.i; go(i); if (keyAt >= 0 && o.ready()) set(keyAt, 'key'); return true; }
        return false;
      },
    };
  }

  // 一排单选按钮；list 是 [值, 文字, 说明]。点了以后由页面改设置再重画菜单
  const choice = (name, label, list, value) => `<div class="pick" role="group" aria-label="${label}"><span>${label}</span><div>${list.map(([v, t, d]) => `<button data-set="${name}" data-v="${v}" aria-pressed="${v === value}">${t}${d ? `<small>${d}</small>` : ''}</button>`).join('')}</div></div>`;

  // 画布：铺满屏幕，按屏幕清晰度放大；棋盘放在 #slot 占的地方
  function stage(cv, fit) {
    const S = { W: 0, H: 0, D: 1, box: { x: 0, y: 0, s: 0 }, ctx: cv.getContext('2d') };
    S.resize = () => {
      S.W = innerWidth; S.H = innerHeight; S.D = Math.min(window.devicePixelRatio || 1, 2.5); cv.width = Math.round(S.W * S.D); cv.height = Math.round(S.H * S.D);
      const r = $('slot').getBoundingClientRect(), s = Math.max(0, Math.min(r.width, r.height)); S.box = { x: Math.round(r.left + (r.width - s) / 2), y: Math.round(r.top + (r.height - s) / 2), s: Math.floor(s) }; fit(S);
    };
    addEventListener('resize', S.resize); addEventListener('orientationchange', () => setTimeout(S.resize, 250));
    return S;
  }
  const coord = (i, n) => 'ABCDEFGHJKLMNOPQRST'[i % n] + (n - Math.floor(i / n));

  window.Boards = { brain, pointer, choice, stage, coord, calm: matchMedia('(prefers-reduced-motion: reduce)') };
})();
