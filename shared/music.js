// 所有页面共用的背景音乐和声音开关。
// 开关和选中的曲目存在 localStorage 里，在任何一页改了，其他页面都跟着变（同时开着的标签页也会马上跟上）。
// 「书店夜猫」「上路」「茶馆」「猫步」「夜班」「醒狮」「盐原」是给几款游戏新写的，其他都是公有领域的旋律，用 Web Audio 实时合成，不需要音频文件。
(() => {
  'use strict';
  if (window.XM) return;
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const rep = (...parts) => [].concat(...parts), G = [67, 1.5, 69, .5, 67, 1, 64, 3], A2 = [69, 2, 69, 1, 72, 1.5, 71, .5, 69, 1].concat(G);
  const OT = [60, .5, 65, .75, 65, .25, 65, 1.5, 67, .5, 69, .75, 69, .25, 69, 1.5, 69, .5, 67, .5, 69, .5, 70, 1, 64, 1, 67, 1, 65, 1.5];
  const FA = [67, .5, 69, .5, 70, .5, 67, .5, 69, 1.5, 67, .5, 65, 1, 64, 1, 65, 2], DK = [72, 1.5, 70, .5, 69, 1, 67, 1, 65, 1, 67, 1, 69, 1, 65, 1];
  const ML = [64,1,64,.5,67,.5,69,.5,72,.5,72,.5,69,.5,67,1,67,.5,69,.5,67,2];
  const bars = (s, d) => [...s].reduce((o, c) => o.concat({ F: 53, C: 48, B: 46, G: 43 }[c], d), []);
  // n 名称，b 速度，m 旋律，c 低音；都是「音高, 拍数」交替
  const SONGS = [
    { n: '铃儿响叮当', b: 128, m: [76,1,76,1,76,2,76,1,76,1,76,2,76,1,79,1,72,1.5,74,.5,76,4,77,1,77,1,77,1.5,77,.5,77,1,76,1,76,1,76,.5,76,.5,76,1,74,1,74,1,76,1,74,2,79,2,76,1,76,1,76,2,76,1,76,1,76,2,76,1,79,1,72,1.5,74,.5,76,4,77,1,77,1,77,1,77,1,77,1,76,1,76,1,76,.5,76,.5,79,1,79,1,77,1,74,1,72,4], c: bars('CCCCFCGGCCCCFCGC', 4) },
    { n: '祝你圣诞快乐', b: 150, m: [67,1,72,1,72,.5,74,.5,72,.5,71,.5,69,1,69,1,69,1,74,1,74,.5,76,.5,74,.5,72,.5,71,1,67,1,67,1,76,1,76,.5,77,.5,76,.5,74,.5,72,1,69,1,67,.5,67,.5,69,1,74,1,71,1,72,2], c: [0,1,48,3,53,3,50,3,43,3,52,3,45,3,50,1.5,43,1.5,48,2] },
    { n: '平安夜', b: 92, m: rep(G, G, [74,2,74,1,71,3,72,2,72,1,67,3], A2, A2, [74,2,74,1,77,1.5,74,.5,71,1,72,3,76,3,72,1,67,1,64,1,67,1.5,65,.5,62,1,60,3,0,3]), c: bars('CCCCGGCCFFCCFFCCGGCCCGCC', 3) },
    { n: '友谊地久天长', b: 96, m: [60,1,65,1.5,65,.5,65,1,69,1,67,1.5,65,.5,67,1,69,1,65,1.5,65,.5,69,1,72,1,74,3,74,1,72,1.5,69,.5,69,1,65,1,67,1.5,65,.5,67,1,69,1,65,1.5,62,.5,62,1,60,1,65,3,74,1,72,1.5,69,.5,69,1,65,1,67,1.5,65,.5,67,1,74,1,72,1.5,69,.5,69,1,72,1,74,3,74,1,72,1.5,69,.5,69,1,65,1,67,1.5,65,.5,67,1,69,1,65,1.5,62,.5,62,1,60,1,65,3], c: [0,1,53,4,48,4,53,4,58,4,53,4,48,4,46,2,48,2,53,4,53,4,48,4,53,4,58,4,53,4,48,4,46,2,48,2,53,3] },
    { n: '生日快乐', b: 104, m: [67,.75,67,.25,69,1,67,1,72,1,71,2,67,.75,67,.25,69,1,67,1,74,1,72,2,67,.75,67,.25,79,1,76,1,72,1,71,1,69,1,77,.75,77,.25,76,1,72,1,74,1,72,2], c: [0,1,48,3,43,3,43,3,48,3,48,3,53,3,43,3,48,2] },
    { n: '圣诞树之歌', b: 100, m: rep(OT, OT, [72,.5,72,.5,69,.5,74,1.5,72,.5,72,.5,70,.5,70,1.5,70,.5,70,.5,67,.5,72,1.5,70,.5,70,.5,69,.5,69,1.5], OT), c: [0, .5].concat(bars('FFCFFFCFFCCFFFCF', 3)) },
    { n: '装饰大厅', b: 156, m: rep(DK, FA, DK, FA, [67,1.5,69,.5,70,1,67,1,69,1.5,70,.5,72,1,67,1,69,.5,71,.5,72,1,74,.5,76,.5,77,1,76,1,74,1,72,2], DK, [74,.5,74,.5,74,.5,74,.5,72,1.5,70,.5,69,1,67,1,65,2]), c: bars('FFFFCFCFFFFFCFCFCCFCFFGCFFFFBFCF', 2) },
    { n: '欢乐颂', b: 132, m: rep([76,1,76,1,77,1,79,1,79,1,77,1,76,1,74,1,72,1,72,1,74,1,76,1,76,1.5,74,.5,74,2], [76,1,76,1,77,1,79,1,79,1,77,1,76,1,74,1,72,1,72,1,74,1,76,1,74,1.5,72,.5,72,2], [74,1,74,1,76,1,72,1,74,1,76,.5,77,.5,76,1,72,1,74,1,76,.5,77,.5,76,1,74,1,72,1,74,1,67,2], [76,1,76,1,77,1,79,1,79,1,77,1,76,1,74,1,72,1,72,1,74,1,76,1,74,1.5,72,.5,72,2]), c: bars('CGCGCGCCGGGGCGCC', 4) },
    { n: '茉莉花', b: 72, m: rep(ML, ML, [67,1,67,1,67,1,64,.5,67,.5,69,1,69,1,67,2], [64,1,62,.5,64,.5,67,1,64,.5,62,.5,60,1,60,.5,62,.5,60,2], [64,.5,62,.5,60,.5,64,.5,62,1.5,64,.5,67,1,69,.5,72,.5,67,2], [62,1,64,.5,67,.5,62,.5,64,.5,60,.5,57,.5,55,2,57,1,60,1], [62,1.5,64,.5,60,.5,62,.5,60,.5,57,.5,55,4]), c: bars('CCCCCFCCGCGCGC', 4) },
    { n: '书店夜猫', b: 132, m: [69,1,72,.5,69,.5,76,1,75,.5,74,.5,72,1.5,69,.5,64,2,65,1,69,.5,65,.5,74,1,72,.5,71,.5,68,1.5,71,.5,64,2,69,1,72,.5,69,.5,76,1,79,1,77,.5,76,.5,74,1,72,1,69,1,71,.5,72,.5,71,.5,68,.5,64,1,68,1,69,3,0,1,72,1.5,76,.5,79,1,76,1,74,1.5,71,.5,67,2,69,1.5,72,.5,77,1,74,1,76,1,75,1,76,2,81,1,79,.5,76,.5,72,1,69,1,74,.5,72,.5,69,1,65,1,69,1,68,1,71,1,74,1,71,1,69,3,0,1], c: [45,4,45,4,50,4,52,4,45,4,50,4,52,4,45,4,48,4,43,4,53,4,52,4,45,4,50,4,52,4,45,4] },
    { n: '上路', b: 152, rock: 1, m: [64,.5,64,.5,67,.5,64,.5,69,.5,70,.5,69,.5,67,.5,64,1,62,.5,64,1.5,0,1,64,.5,64,.5,67,.5,64,.5,69,.5,70,.5,69,.5,67,.5,67,.5,69,.5,67,.5,64,.5,62,1,64,1,64,.5,64,.5,67,.5,64,.5,69,.5,70,.5,69,.5,67,.5,64,1,62,.5,64,1.5,0,1,64,.5,64,.5,67,.5,64,.5,69,.5,70,.5,69,.5,67,.5,67,.5,69,.5,67,.5,64,.5,62,1,64,1,71,1,71,.5,69,.5,67,1,69,1,71,1.5,74,.5,71,2,72,1,72,.5,71,.5,69,1,67,1,66,1,69,1,71,2,71,1,71,.5,69,.5,67,1,69,1,71,1.5,74,.5,71,2,72,1,72,.5,71,.5,69,1,67,1,66,1,69,1,71,2,64,.5,64,.5,67,.5,64,.5,69,.5,70,.5,69,.5,67,.5,64,1,62,.5,64,1.5,0,1,64,.5,64,.5,67,.5,64,.5,69,.5,70,.5,69,.5,67,.5,67,.5,69,.5,67,.5,64,.5,62,1,64,1,76,1.5,74,.5,71,1,69,1,71,.5,69,.5,67,.5,69,.5,64,2,76,1.5,79,.5,76,1,74,1,71,1,69,1,67,.5,66,.5,64,1,76,1.5,74,.5,71,1,69,1,71,.5,69,.5,67,.5,69,.5,64,2,76,1.5,79,.5,76,1,74,1,71,1,69,1,67,.5,66,.5,64,1], c: [40,4,40,4,43,2,45,2,40,4,40,4,40,4,43,2,45,2,40,4,43,4,40,4,48,4,47,4,43,4,40,4,48,4,47,4,40,4,40,4,43,2,45,2,40,4,40,4,45,2,43,2,48,4,47,2,40,2,40,4,45,2,43,2,48,4,47,2,40,2] }, // rock：用失真音色和鼓来放
    { n: '新年好', b: 138, m: rep([65,.5,65,.5,65,1,60,1,69,.5,69,.5,69,1,65,1,65,.5,69,.5,72,1.5,72,.5,70,.5,69,.5,67,2,67,.5,69,.5,70,1,70,1,69,.5,67,.5,69,1,65,1,65,.5,69,.5,67,1.5,60,.5,64,.5,67,.5,65,2], [77,.5,77,.5,77,1,72,1,81,.5,81,.5,81,1,77,1,77,.5,81,.5,84,1.5,84,.5,82,.5,81,.5,79,2,79,.5,81,.5,82,1,82,1,81,.5,79,.5,81,1,77,1,77,.5,81,.5,79,1.5,72,.5,76,.5,79,.5,77,2]), c: bars('FFFCBFCFFFFCBFCF', 3) },
    { n: '茶馆', b: 88, m: [69,1,72,.5,74,.5,76,1.5,74,.5,72,.5,69,.5,67,1,69,2,64,1,67,.5,69,.5,72,1,69,1,67,.5,64,.5,62,1,64,2,69,.5,69,.5,72,1,74,.5,76,.5,79,1,76,1,74,.5,72,.5,74,2,72,.5,74,.5,72,.5,69,.5,67,1,64,.5,67,.5,69,3,0,1,76,1.5,79,.5,81,1,79,.5,76,.5,74,1,72,.5,74,.5,76,2,74,1,72,.5,69,.5,67,1,69,.5,72,.5,69,1,67,.5,64,.5,62,2,64,.5,67,.5,69,1,72,.5,69,.5,74,1,76,.5,74,.5,72,.5,69,.5,67,2,72,1,74,.5,72,.5,69,1,67,1,69,3,0,1], c: [45,4,41,4,48,4,40,4,45,4,43,4,40,4,45,4,45,4,48,4,41,4,43,4,48,4,50,4,41,2,43,2,45,4] },
    { n: '猫步', b: 116, m: [64,.75,67,.25,69,.5,0,.5,70,.5,69,.5,67,1,64,.75,62,.25,64,1,0,2,64,.75,67,.25,69,.5,0,.5,72,.5,71,.5,69,1,67,.75,69,.25,64,1,0,2,69,.75,72,.25,74,.5,0,.5,75,.5,74,.5,72,1,69,.75,67,.25,69,1,0,2,71,.75,69,.25,68,.5,0,.5,71,.5,72,.5,74,1,76,.5,75,.5,76,1,0,2], c: [40,4,40,4,40,4,45,4,45,4,45,4,47,4,40,4] },
    { n: '夜班', b: 56, m: [64,3,0,1,63,2,0,2,67,1.5,66,.5,62,2,0,4,64,2,71,2,70,3,0,1,59,1,62,1,61,2,0,4], c: [40,8,36,4,35,4,40,8,42,4,35,4] },
    { n: '醒狮', b: 126, m: [69,1,69,.5,72,.5,74,1,74,1,76,.5,74,.5,72,.5,74,.5,69,2,67,1,67,.5,69,.5,72,1,72,1,74,.5,72,.5,69,.5,67,.5,69,2,76,1,76,.5,79,.5,81,1,81,1,79,.5,76,.5,74,.5,76,.5,79,2,74,1,76,.5,74,.5,72,.5,69,.5,67,1,69,.5,72,.5,74,1,69,2,81,.5,81,.5,79,1,76,.5,76,.5,74,1,72,.5,74,.5,76,.5,79,.5,76,2,74,.5,74,.5,72,1,69,.5,69,.5,67,1,69,.5,67,.5,69,.5,72,.5,74,2,69,1,72,1,74,1,76,1,79,.5,81,.5,79,.5,76,.5,74,2,76,.5,74,.5,72,.5,69,.5,67,.5,69,.5,72,.5,74,.5,69,1,69,1,69,2], c: [45,4,45,4,48,4,45,4,45,4,48,4,43,4,45,4,45,4,48,4,43,4,43,4,45,4,43,4,48,4,45,4] },
    { n: '盐原', b: 100, m: [62,1.5,69,.5,67,1,65,1,64,1,60,1,62,2,62,1.5,69,.5,72,1,71,1,69,3,0,1,74,1.5,72,.5,71,1,69,1,67,1,69,.5,67,.5,64,2,65,1,64,.5,62,.5,60,1,64,1,62,3,0,1,69,.5,69,.5,74,1,76,1,74,1,72,1,71,.5,69,.5,67,2,69,.5,69,.5,74,1,77,1,76,1,74,3,0,1,76,1,74,.5,72,.5,71,1,67,1,69,1,65,1,64,1,60,1,62,1.5,64,.5,65,1,64,.5,60,.5,62,3,0,1], c: [50,4,48,4,50,4,45,4,43,4,48,4,46,4,50,4,50,4,48,4,46,4,50,4,43,4,41,4,45,4,50,4] },
  ];
  const ROTATE = [0, 1, 5, 6, 2, 3]; // 自动换歌时的顺序（生日快乐只在生日场景出现，欢乐颂和茉莉花是五子棋和围棋的，书店夜猫是旧书店夜战的，上路是暴力摩托的，新年好以后的五首是新年那几款的，盐原是盐原烽火的）
  const okTrack = v => v === 'auto' || v === 'own' || v === 'app' || (Number.isInteger(v) && v >= 0 && v < SONGS.length) ? v : 'auto';

  let music = get('xmas-music', true) !== false, sfx = get('xmas-sfx', true) !== false, track = okTrack(get('xmas-track', 'auto'));
  let def = 0, loop = false, force = null, cur = 0, ownName = get('xmas-own-name', ''), el = null, touched = false, blocked = false, want = false;
  let held = false, ac = null, out = null, rev = null, end = 0; const live = new Set(), subs = new Set(), VOL = .5;
  const tell = () => subs.forEach(f => { try { f(); } catch (e) { console.error(e); } });

  // track 为 'app' 时用别的音乐 App 放歌：游戏音乐一直关着，只留音效；苹果设备上要声明「可混音」，音效才不会打断它
  const mix = () => { try { if (navigator.audioSession) navigator.audioSession.type = track === 'app' ? 'ambient' : 'auto'; } catch (e) {} };
  if (track === 'app') music = false;
  mix();

  // ---- 自己的音乐文件：存在浏览器里，每一页都能播 ----
  const db = () => new Promise((ok, no) => { const r = indexedDB.open('xmas-music', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  async function own(blob) { const d = await db(); return new Promise((ok, no) => { const t = d.transaction('kv', blob ? 'readwrite' : 'readonly'), s = t.objectStore('kv'), r = blob ? s.put(blob, 'own') : s.get('own'); t.oncomplete = () => { d.close(); ok(r.result); }; t.onerror = t.onabort = () => { d.close(); no(t.error); }; }); }
  const dropEl = () => { if (el) { el.pause(); URL.revokeObjectURL(el.src); el = null; } };
  const useEl = blob => { dropEl(); el = new Audio(URL.createObjectURL(blob)); el.loop = true; el.volume = .8; el.playbackRate = rate; };

  // ---- 合成 ----
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  function ctx() {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = music ? VOL : 0; out.connect(ac.destination);
        rev = ac.createDelay(1); rev.delayTime.value = .31; const fb = ac.createGain(), lp = ac.createBiquadFilter(), w = ac.createGain(); fb.gain.value = .38; lp.frequency.value = 2600; w.gain.value = .3; rev.connect(lp); lp.connect(fb); fb.connect(rev); lp.connect(w); w.connect(out);
      }
      if (ac.state === 'suspended' && !document.hidden) ac.resume();
    } catch (e) { ac = null; }
    return ac;
  }
  function note(f, t, dur, vol, type, wet) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0004, t + dur); o.connect(g); g.connect(out); if (wet) g.connect(rev); o.start(t); o.stop(t + dur + .02); live.add(o); o.onended = () => live.delete(o); }
  // 摇滚的音色：锯齿波过一层失真当吉他和贝斯，噪声当军鼓和镲
  let amp = null, hush = null, bus = null; // bus：摇滚天生比别的曲子响，统一压低一半
  function rock(e, t, spb) {
    if (!amp) {
      bus = ac.createGain(); bus.gain.value = .5; bus.connect(out);
      amp = ac.createWaveShaper(); const cv = new Float32Array(257); for (let i = 0; i < 257; i++) cv[i] = Math.tanh((i / 128 - 1) * 5); amp.curve = cv; const lp = ac.createBiquadFilter(), v = ac.createGain(); lp.type = 'lowpass'; lp.frequency.value = 2300; v.gain.value = .13; amp.connect(lp); lp.connect(v); v.connect(bus); v.connect(rev);
      hush = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate); const d = hush.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const tone = (f, len, vol, type, to, f2) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + len); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .006); g.gain.setTargetAtTime(.0001, t + len * .7, len * .12); o.connect(g); g.connect(to); o.start(t); o.stop(t + len + .1); live.add(o); o.onended = () => live.delete(o); };
    const hit = (len, vol, type, f) => { const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = hush; q.type = type; q.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0005, t + len); s.connect(q); q.connect(g); g.connect(bus); s.start(t); s.stop(t + len); live.add(s); s.onended = () => live.delete(s); };
    if (e.mel) { tone(hz(e.m), e.d * spb * .92, .34, 'sawtooth', amp); tone(hz(e.m) * 1.006, e.d * spb * .92, .2, 'sawtooth', amp); }
    else if (e.drum) { if (e.drum === 1) tone(150, .16, .5, 'sine', bus, 44); else if (e.drum === 2) { hit(.16, .2, 'highpass', 1500); tone(210, .09, .16, 'triangle', bus, 130); } hit(.045, .05, 'highpass', 7500); }
    else { tone(hz(e.m), spb * .44, .5, 'sawtooth', amp); tone(hz(e.m + 7), spb * .44, .3, 'sawtooth', amp); tone(hz(e.m - 12), spb * .46, .16, 'triangle', bus); }
  }
  // 每首歌先展开成按拍子排好的音符表，播放时只往前排一小段，这样中途能改速度
  const EV = SONGS.map(s => {
    const ev = []; let t = 0, u = 0;
    for (let k = 0; k < s.m.length; k += 2) { const m = s.m[k], d = s.m[k + 1]; if (m) ev.push({ at: t, m, d, mel: 1 }); t += d; }
    if (s.rock) { // 贝斯跟着八分音符走，鼓是动次打次
      for (let k = 0; k < s.c.length; k += 2) { const d = s.c[k + 1]; for (let q = 0; q < d; q += .5) ev.push({ at: u + q, m: s.c[k] }); u += d; }
      for (let q = 0; q < u; q += .5) ev.push({ at: q, drum: q % 2 === 1 ? 2 : q % 2 === 0 || q % 4 === 2.5 ? 1 : 3 });
    } else for (let k = 0; k < s.c.length; k += 2) { const m = s.c[k], d = s.c[k + 1]; if (m) { ev.push({ at: u, m, d }); const A = [12, 19, 24, 19]; for (let q = 0; q * .5 < d; q++) ev.push({ at: u + q * .5, m: m + A[q % 4], arp: 1 }); } u += d; }
    ev.sort((a, b) => a.at - b.at); ev.len = Math.max(t, u) + (s.rock ? 0 : 1); return ev;
  });
  let rate = 1, song = null; // song：正在放的歌、排到第几个音、拍子和时间的对应关系
  const timeAt = b => song.t0 + (b - song.b0) * 60 / SONGS[song.i].b / rate;
  function play(i, t0) { song = { i, k: 0, b0: 0, t0, done: 0 }; feed(); }
  function feed() { // 把接下来约 0.6 秒的音符排进去
    if (!song) return; const ev = EV[song.i], spb = 60 / SONGS[song.i].b / rate, horizon = ac.currentTime + .6;
    while (song.k < ev.length && timeAt(ev[song.k].at) < horizon) {
      const e = ev[song.k++], t = Math.max(timeAt(e.at), ac.currentTime);
      if (SONGS[song.i].rock) rock(e, t, spb);
      else if (e.mel) { const L = Math.max(1.1, e.d * spb * 1.6); note(hz(e.m), t, L, .20, 'sine', 1); note(hz(e.m + 12), t, L * .6, .07, 'sine', 1); note(hz(e.m) * 4.02, t, .22, .025, 'sine', 0); }
      else if (e.arp) note(hz(e.m), t, .8, .035, 'sine', 1); else note(hz(e.m), t, e.d * spb * 1.1, .13, 'triangle', 0);
      song.done = e.at;
    }
    end = timeAt(ev.len);
  }
  const cut = () => { live.forEach(o => { try { o.stop(); } catch (e) {} }); live.clear(); end = 0; song = null; };
  const pickNow = () => force !== null ? force : typeof track === 'number' ? track : def;
  let fresh = true; // 换了页面或曲目后，从头开始选
  function tick() {
    if (!touched || !music || held || document.hidden) return;
    if (track === 'own' && force === null) { if (el && el.paused) el.play().catch(() => {}); if (el) return; }
    if (!ac || ac.state !== 'running') return;
    if (song && song.k < EV[song.i].length) return feed(); // 这首还没排完，接着排
    if (end < ac.currentTime + .05) end = ac.currentTime + .15; else if (end - ac.currentTime > .6) return;
    if (fresh || loop || force !== null || typeof track === 'number') cur = pickNow(); else cur = ROTATE[(ROTATE.indexOf(cur) + 1) % ROTATE.length];
    fresh = false; play(cur, end); tell();
  }
  setInterval(tick, 100);
  function restart() { cut(); fresh = true; if (el) el.pause(); cur = pickNow(); if (track === 'own' && !el) own().then(b => { if (b && track === 'own') { useEl(b); tick(); } else if (!b && track === 'own') { XM.setTrack('auto'); } }).catch(() => {}); tick(); }

  const XM = window.XM = {
    SONGS,
    get music() { return music; }, get sfx() { return sfx; }, get track() { return track; }, get cur() { return cur; }, get ownName() { return ownName; },
    get label() { return track === 'auto' ? '自动换歌' : track === 'own' ? ownName || '我的音乐' : track === 'app' ? '音乐 App' : SONGS[track].n; },
    // 每个页面报到：默认从第几首开始；loop 为真时只循环这一首
    // auto 为真时一打开就试着播放；浏览器不允许时 blocked 变真，等用户点一下
    open(i, o = {}) { def = i; loop = !!o.loop; const f = o.force ? i : null, same = pickNow(); force = f; if (pickNow() !== cur || fresh || same !== pickNow() || track === 'auto') restart(); if (o.auto) { want = true; auto(); } },
    get blocked() { return blocked && music && !touched; },
    setMusic(v) { if (v && track === 'app') XM.setTrack('auto'); music = !!v; put('xmas-music', music); apply(); }, setSfx(v) { sfx = !!v; put('xmas-sfx', sfx); tell(); },
    setTrack(v) { track = okTrack(v); force = null; if (track === 'app' && music) XM.setMusic(false); put('xmas-track', track); mix(); if (track !== 'own') dropEl(); restart(); tell(); },
    next() { const seq = ['auto', ...SONGS.keys(), ...(ownName ? ['own'] : [])]; XM.setTrack(seq[(seq.indexOf(track) + 1) % seq.length]); },
    async setOwn(file) { await new Promise((ok, no) => { const a = new Audio(), u = URL.createObjectURL(file); a.onloadedmetadata = () => { URL.revokeObjectURL(u); ok(); }; a.onerror = () => { URL.revokeObjectURL(u); no(new Error('format')); }; a.src = u; }); let kept = true; try { await own(file); } catch (e) { kept = false; } ownName = file.name.replace(/\.[^.]+$/, '').slice(0, 40); put('xmas-own-name', kept ? ownName : ''); useEl(file); track = 'own'; force = null; mix(); if (!music) XM.setMusic(true); put('xmas-track', kept ? 'own' : 'auto'); cut(); tick(); tell(); return kept; },
    on(f) { subs.add(f); f(); }, wake,
    // 播放速度，1 是原速；游戏可以跟着自己的节奏调，已经排好的音不变，后面的按新速度排
    setRate(r) {
      r = Math.max(.5, Math.min(2, +r || 1)); if (Math.abs(r - rate) < .004) return;
      if (song && ac) { const b = Math.max(song.done, song.b0 + (ac.currentTime - song.t0) * SONGS[song.i].b / 60 * rate); song.t0 = timeAt(b); song.b0 = b; }
      rate = r; if (el) el.playbackRate = r; if (song && ac) end = timeAt(EV[song.i].len);
    },
    // 舞狮鼓点自己放曲子时让背景音乐先停下，打完再还回来；不动用户的开关
    hold(v) { v = !!v; if (v === held) return; held = v; if (v) { cut(); if (el) el.pause(); } else { fresh = true; tick(); } },
    get rate() { return rate; },
  };
  function apply() { if (out) { out.gain.cancelScheduledValues(ac.currentTime); out.gain.setTargetAtTime(music ? VOL : 0, ac.currentTime, .06); } if (el) music && touched && !held && !document.hidden ? el.play().catch(() => {}) : el.pause(); if (music) tick(); tell(); }
  function wake() { const b = blocked; touched = true; blocked = false; ctx(); if (track === 'own' && !el) restart(); if (b) tell(); }
  // 不等点击直接试：从别的游戏页回来、或浏览器认为这个网站常用时，可以直接出声
  function auto() {
    if (touched || !music || document.hidden) return; const a = ctx(); if (!a) return;
    const ok = () => { if (touched || a.state !== 'running') return; touched = true; blocked = false; tick(); tell(); };
    if (a.state === 'running') return ok(); a.resume().then(ok, () => {});
    setTimeout(() => { if (!touched && !blocked) { blocked = true; tell(); } }, 500);
  }
  for (const ev of ['pointerdown', 'touchend', 'keydown', 'click']) addEventListener(ev, wake, true); // 浏览器要求先点一下才能出声
  document.addEventListener('visibilitychange', () => { if (want && !touched && !document.hidden) auto(); if (ac) document.hidden ? ac.suspend() : ac.resume(); if (el) document.hidden || !music || !touched || held ? el.pause() : el.play().catch(() => {}); });
  addEventListener('pageshow', e => { if (e.persisted) sync(); });
  addEventListener('storage', e => { if (!e.key || /^xmas-(music|sfx|track|own-name)$/.test(e.key)) sync(); });
  function sync() { const m = get('xmas-music', true) !== false, t = okTrack(get('xmas-track', 'auto')); sfx = get('xmas-sfx', true) !== false; const n = get('xmas-own-name', ''), re = t !== track || (t === 'own' && n !== ownName); ownName = n; if (re) { track = t; mix(); dropEl(); restart(); } if (m !== music) { music = m; apply(); } tell(); }
})();
