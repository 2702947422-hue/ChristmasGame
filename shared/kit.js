// 每个游戏都要用的小工具：取元素、存档、弹出面板、音效和声音开关。
// 普通脚本（不是 ES 模块），这样直接双击打开 html 也能用；要在 music.js 之后、游戏脚本之前引入。
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const store = {
    get(k, d = 0) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };
  const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`); // 自己的音乐文件名可能带特殊字符
  const HOME = '<a class="btn alt home" href="index.html">选游戏</a>';

  // 今天的日期，写成 20261224 这样的数；off 是往后（或往前）几天
  const dayKey = (off = 0) => { const d = new Date(); d.setDate(d.getDate() + off); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
  // 固定种子的随机数：种子一样，出来的数就一样
  const rng = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // 弹出面板：换内容、滚到顶、把焦点放到主按钮上
  const shower = panel => html => {
    panel.innerHTML = html; panel.classList.remove('hidden'); panel.scrollTop = 0;
    const p = panel.querySelector('[data-primary]'); if (p) p.focus({ preventScroll: true });
  };

  // ---------- 声音 ----------
  // 背景音乐、开关和选曲都在 music.js 里，所有页面共用；万一没加载到，游戏照样能玩
  const XM = window.XM || { music: false, sfx: true, label: '无', open() {}, on(f) { f(); }, setMusic() {}, setSfx(v) { this.sfx = v; }, next() {}, setRate() {} };

  // 一个页面调用一次。panel 里的「音乐 / 音效 / 曲目」按钮和右上角的 #musBtn、#mute 会自动跟着变
  function sound(panel) {
    let ac = null, out = null;
    function audio() {
      try {
        if (!ac) {
          ac = new (window.AudioContext || window.webkitAudioContext)();
          out = ac.createGain(); out.gain.value = XM.sfx ? 1 : 0; out.connect(ac.destination);
        }
        if (ac.state === 'suspended' && !document.hidden) ac.resume();
      } catch (e) { ac = null; }
      return ac;
    }
    // f2 有值时音高从 f 滑到 f2
    function note(f, t, dur, type, vol, f2) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
      g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
      o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02);
    }
    function seq(notes, step, type = 'triangle', vol = .14) { // 一串音，0 是停一拍
      if (!XM.sfx || !audio()) return;
      try { notes.forEach((f, i) => f && note(f, ac.currentTime + i * step, step * 1.3 + .04, type, vol)); } catch (e) {}
    }
    function slide(f, f2, dur, type = 'sine', vol = .16, delay = 0) {
      if (!XM.sfx || !audio()) return;
      try { note(f, ac.currentTime + delay, dur, type, vol, f2); } catch (e) {}
    }
    const toggleHtml = () => `<div class="toggles"><button class="tg${XM.music ? ' on' : ''}" data-act="music">🎵 背景音乐：${XM.music ? '开' : '关'}</button><button class="tg${XM.sfx ? ' on' : ''}" data-act="sfx">🔊 音效：${XM.sfx ? '开' : '关'}</button><button class="tg on" data-act="track">🎶 曲目：${esc(XM.label)}</button></div>`;
    function sync() {
      if (out) out.gain.value = XM.sfx ? 1 : 0;
      $('musBtn').classList.toggle('off', !XM.music); $('mute').classList.toggle('off', !XM.sfx); $('mute').textContent = XM.sfx ? '🔊' : '🔇';
      const box = panel.querySelector('.toggles'); if (box) box.outerHTML = toggleHtml();
    }
    const toggleMusic = () => { XM.setMusic(!XM.music); sync(); }, toggleSfx = () => { XM.setSfx(!XM.sfx); sync(); };
    // 浏览器要求用户先点一下才能出声：第一次点击、触摸或按键时准备好
    for (const ev of ['pointerdown', 'touchend', 'keydown', 'click']) window.addEventListener(ev, () => audio(), true);
    document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });
    return {
      get on() { return XM.sfx; }, get ac() { return ac; }, get out() { return out; },
      audio, seq, slide, toggleHtml, toggleMusic, toggleSfx,
      // 面板按钮的 data-act 交给它处理
      click(act) { if (act === 'music') toggleMusic(); else if (act === 'sfx') toggleSfx(); else if (act === 'track') XM.next(); },
      open(i, o) { XM.on(sync); XM.open(i, o); },
      rate(r) { if (XM.setRate) XM.setRate(r); },
    };
  }

  window.Kit = { $, clamp, store, esc, dayKey, rng, HOME, XM, shower, sound };
})();
