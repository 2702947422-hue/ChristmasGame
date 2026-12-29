if (window.XM) { // 音乐：在这里选了，所有游戏都跟着变
  const { $, XM } = Kit, list = $('songs'); let msg = '';
  const draw = () => {
    $('tapHint').hidden = !XM.blocked; $('musicBtn').classList.toggle('wait', !!XM.blocked); // 浏览器不让自动出声时，提示点一下
    for (const [id, on, t] of [['musicBtn', XM.music, '🎵 音乐：'], ['sfxBtn', XM.sfx, '🔊 音效：']]) { $(id).textContent = t + (on ? '开' : '关'); $(id).setAttribute('aria-pressed', on); }
    $('trackBtn').textContent = '🎶 '; const s = document.createElement('span'); s.textContent = XM.label; $('trackBtn').append(s, list.hidden ? ' ▾' : ' ▴'); $('trackBtn').setAttribute('aria-expanded', !list.hidden);
    list.textContent = ''; const add = (v, n) => { const b = document.createElement('button'); b.textContent = n; b.setAttribute('aria-pressed', XM.track === v); b.onclick = () => { msg = ''; XM.setTrack(v); if (v !== 'app' && !XM.music) XM.setMusic(true); }; list.append(b); };
    add('auto', '自动换歌'); XM.SONGS.forEach((x, i) => add(i, x.n)); if (XM.ownName) add('own', XM.ownName); add('app', '用音乐 App 放歌');
    const l = document.createElement('label'), i = document.createElement('input'), p = document.createElement('p'); i.type = 'file'; i.accept = 'audio/*'; l.append(XM.ownName ? '换一首自己的' : '用我自己的音乐', i); list.append(l, p);
    i.onchange = async () => { if (!i.files[0]) return; try { msg = await XM.setOwn(i.files[0]) ? '' : '浏览器存不下这个文件，只能在这一页播放。'; } catch (e) { msg = '这个音频文件播不了，换一个试试。'; } draw(); };
    p.textContent = msg || (XM.track === 'app' ? '游戏音乐已关掉，去你的音乐 App 里放歌吧，音效不受影响。' : XM.track === 'auto' ? '每个游戏从自己的曲子开始，一首接一首换。' : '所有游戏都会放这一首。');
  };
  $('musicBtn').onclick = () => XM.setMusic(!XM.music); $('sfxBtn').onclick = () => XM.setSfx(!XM.sfx); $('trackBtn').onclick = () => { list.hidden = !list.hidden; draw(); };
  XM.on(draw); XM.open(0, { auto: true });
} else document.getElementById('sound').remove();
{
  const { $ } = Kit, { get } = Kit.store;
  // 从游戏返回时页面可能来自缓存，所以每次显示都重新读最高分
  function bests() {
    const s = get('xmas-best-story', 0), e = get('xmas-best-endless', 0), m = get('xmas-merge-best', 0), k = get('xmas-ski-best', 0);
    const t = [].concat(get('xmas-tree-stars', []));
    $('bestCatch').textContent = s || e ? `最高分 闯关 ${s} · 无尽 ${e}` : '';
    $('bestMerge').textContent = m ? `最高分 ${m}` : '';
    $('bestTree').textContent = t.length ? `已点亮\u00a0${t.length}/24 · ⭐\u00a0${t.reduce((a, b) => a + (b || 0), 0)}` : '';
    const kb = get('xmas-kart-best', 0), kf = Math.floor(kb / 60), ks = (kb - kf * 60).toFixed(1).padStart(4, '0');
    $('bestKart').textContent = kb ? `最快\u00a0${kf}:${ks} · 最好第\u00a0${get('xmas-kart-rank', 0)}\u00a0名` : '';
    const w = get('xmas-snow', 0) || {}; $('bestSnow').textContent = w.best ? `最久\u00a0${Math.floor(w.best / 60)}:${String(w.best % 60).padStart(2, '0')}${w.wins ? ` · 通关\u00a0${w.wins}\u00a0次` : ''}` : '';
    const g = (get('xmas-gomoku', 0) || {}).win, o = (get('xmas-go', 0) || {}).win, sum = v => Object.values(v || {}).reduce((a, b) => a + (+b || 0), 0);
    $('bestGomoku').textContent = sum(g) ? `赢过电脑\u00a0${sum(g)}\u00a0盘` : ''; $('bestGo').textContent = sum(o) ? `赢过电脑\u00a0${sum(o)}\u00a0盘` : '';
    $('bestSki').textContent = k ? `最高分\u00a0${k} · 最远\u00a0${get('xmas-ski-dist', 0)}\u00a0米` : '';
    const p = [].concat((get('xmas-park', 0) || {}).st || []); $('bestPark').textContent = p.length ? `已停好\u00a0${p.length}/20 · ⭐\u00a0${p.reduce((a, b) => a + (b || 0), 0)}` : '';
    const mo = get('moto', 0) || {}, mb = Object.keys(mo.best || {}); $('bestMoto').textContent = mb.length ? `拿下\u00a0${mb.filter(x => mo.best[x] <= 3).length}/15\u00a0场` : '';
    const mj = get('xmas-mahjong', 0) || {}, di = get('xmas-dinner', 0) || {}, ds = [].concat(di.st || []).filter(Boolean), ca = [].concat((get('xmas-cat', 0) || {}).st || []).filter(Boolean), bits = v => (v & 1) + (v >> 1 & 1) + (v >> 2 & 1);
    $('bestMahjong').textContent = mj.best ? `最大一手\u00a0${mj.best}\u00a0分${mj.wins ? ` · 通关\u00a0${mj.wins}\u00a0次` : ''}` : '';
    $('bestDinner').textContent = ds.length ? `已办好\u00a0${ds.length}/10\u00a0桌 · ⭐\u00a0${ds.reduce((a, b) => a + b, 0)}` : '';
    $('bestCat').textContent = ca.length ? `闯过\u00a0${ca.filter(v => v & 1).length}/10 · ⭐\u00a0${ca.reduce((a, b) => a + bits(b), 0)}` : '';
    const wa = get('xmas-watch', 0) || {}, li = Object.values((get('xmas-lion', 0) || {}).g || {}).filter(v => Math.max(...[].concat(v).map(x => +x || 0)) > 0).length, du = get('xmas-duo', 0) || {};
    $('bestWatch').textContent = wa.n || (wa.seen || []).length ? `熬过\u00a0${wa.n || 0}/5\u00a0夜 · 见过\u00a0${(wa.seen || []).length}/59\u00a0种` : '';
    $('bestLion').textContent = li ? `会跳\u00a0${li}/7\u00a0首` : ''; $('bestDuo').textContent = du.n ? `比过\u00a0${du.n}\u00a0场` : '';
    const sa = Object.keys((get('xmas-salt', 0) || {}).w || {}).length; $('bestSalt').textContent = sa ? `拿下\u00a0${sa}/12\u00a0场` : '';
    const n = get('book-night', 0) || {}; $('bestBook').textContent = n.best ? `最远守住第\u00a0${n.best}\u00a0波` : '';
  }
  window.addEventListener('pageshow', bests); bests();
}
