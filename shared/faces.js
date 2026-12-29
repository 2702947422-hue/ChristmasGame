// 画人：一个人写成一行设定，这里拼成 svg 头像。街坊麻将、年夜饭保卫战和一屏两人共用。
// 设定：skin 肤色，hair 发型，hc 发色，top 衣服颜色，glass 眼镜，beard 胡子，hat 帽子，ear 耳环，kid 小孩（脸更圆，眼睛更大）
// 表情：ok 平常 / happy 高兴 / sly 坏笑 / shock 吃惊 / angry 生气 / sleep 闭眼 / sad 难过
(() => {
  'use strict';
  const INK = '#33211f';
  const dim = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k))); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; };

  // 头发分两层：back 在脸后面，front 盖在额头上
  const HAIR = {
    short: { front: c => `<path d="M26 47C22 22 38 13 52 13s27 9 22 34q-3-11-9-16-16 5-31-1-6 6-8 17z" fill="${c}"/>` },
    comb: { front: c => `<path d="M26 45q-2-17 9-24M74 45q2-17-9-24" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round"/><path d="M34 21q16-9 33 1M33 25q17-8 34 0" fill="none" stroke="${c}" stroke-width="2.200" stroke-linecap="round"/>` },
    bald: { front: () => '<path d="M38 20q8-5 16-3" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".6"/>' },
    perm: { back: c => `<g fill="${c}"><circle cx="27" cy="36" r="12"/><circle cx="73" cy="36" r="12"/><circle cx="24" cy="52" r="10"/><circle cx="76" cy="52" r="10"/><circle cx="38" cy="20" r="13"/><circle cx="62" cy="20" r="13"/><circle cx="50" cy="15" r="12"/></g>`, front: c => `<g fill="${c}"><circle cx="36" cy="27" r="7.500"/><circle cx="47" cy="24" r="7.500"/><circle cx="58" cy="25" r="7.500"/><circle cx="67" cy="30" r="6"/></g>` },
    bun: { back: c => `<circle cx="50" cy="10" r="10" fill="${c}"/>`, front: c => `<path d="M25 48C21 23 37 14 50 14s29 9 25 34q-4-16-25-22-21 6-25 22z" fill="${c}"/><path d="M43 14q7 4 14 0" stroke="#e5484d" stroke-width="4" fill="none" stroke-linecap="round"/>` },
    bob: { back: c => `<path d="M20 66C14 28 32 10 50 10s36 18 30 56q-6 5-12 1V40H32v27q-6 4-12-1z" fill="${c}"/>`, front: c => `<path d="M25 43q-1-28 25-28 26 0 25 28-25-6-50 0z" fill="${c}"/>` },
    long: { back: c => `<path d="M20 84C12 30 30 10 50 10s38 20 30 74z" fill="${c}"/>`, front: c => `<path d="M25 48q-2-31 27-33 25 2 23 33-4-14-21-19-10 14-29 19z" fill="${c}"/>` },
    tails: { back: c => `<g fill="${c}"><ellipse cx="17" cy="46" rx="9" ry="15"/><ellipse cx="83" cy="46" rx="9" ry="15"/></g><circle cx="25" cy="33" r="4.500" fill="#e5484d"/><circle cx="75" cy="33" r="4.500" fill="#e5484d"/>`, front: c => `<path d="M26 46C22 22 38 14 50 14s28 8 24 32q-5-13-24-13t-24 13z" fill="${c}"/>` },
    tuft: { front: c => `<path d="M38 24q2-13 12-16-1 6 3 6 8 0 10 11-12-4-25-1z" fill="${c}"/>` },
    spiky: { front: c => `<path d="M24 45l2-17-6-3 11-5 1-10 10 6 8-9 7 9 11-6 1 10 11 5-6 3 2 17q-5-14-13-17-15 5-28 0-7 4-11 17z" fill="${c}"/>` },
  };
  const HAT = {
    beanie: c => `<path d="M24 34q0-25 26-25t26 25z" fill="${c}"/><rect x="21" y="30" width="58" height="10" rx="5" fill="${dim(c, .35)}"/><circle cx="50" cy="8" r="6" fill="${dim(c, .5)}"/>`,
    cap: c => `<path d="M25 33q0-23 25-23t25 23z" fill="${c}"/><path d="M22 32h47q17 1 20 8-20-3-67-1z" fill="${dim(c, -.25)}"/>`,
    straw: c => `<ellipse cx="50" cy="32" rx="44" ry="8" fill="${dim(c, -.15)}"/><path d="M28 31q2-22 22-22t22 22q-22 5-44 0z" fill="${c}"/><path d="M28 28q22 6 44 0v4q-22 5-44 0z" fill="#b8323a"/>`,
    chef: () => '<g fill="#fff"><circle cx="35" cy="17" r="12"/><circle cx="65" cy="17" r="12"/><circle cx="50" cy="12" r="13"/><path d="M30 20h40v17H30z"/></g><path d="M30 32h40v5H30z" fill="#d9dfe8"/>',
    skull: c => `<path d="M26 32q0-22 24-22t24 22z" fill="${c}"/><circle cx="50" cy="10" r="4" fill="#d6303a"/>`,
    band: c => `<path d="M25 34q25-9 50 0v-7q-25-9-50 0z" fill="${c}"/>`,
  };
  const EYE = {
    ok: (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/><circle cx="${x + r * .35}" cy="${y - r * .35}" r="${r * .35}" fill="#fff"/>`,
    happy: (x, y, r) => `<path d="M${x - r * 1.5} ${y + 1.500}q${r * 1.5}-${r * 2.2} ${r * 3} 0" fill="none" stroke="${INK}" stroke-width="2.800" stroke-linecap="round"/>`,
    sleep: (x, y, r) => `<path d="M${x - r * 1.5} ${y}q${r * 1.5} ${r * 1.7} ${r * 3} 0" fill="none" stroke="${INK}" stroke-width="2.800" stroke-linecap="round"/>`,
    shock: (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r * 1.7}" fill="#fff" stroke="${INK}" stroke-width="1.800"/><circle cx="${x}" cy="${y}" r="${r * .7}" fill="${INK}"/>`,
    sly: (x, y, r) => `<path d="M${x - r * 1.6} ${y - 1}h${r * 3.2}a${r * 1.6} ${r * 1.6} 0 0 1-${r * 3.2} 0z" fill="${INK}"/>`,
  };
  EYE.angry = EYE.ok; EYE.sad = EYE.ok;
  const MOUTH = {
    ok: '<path d="M43 66q7 5 14 0" fill="none" stroke="#7a2b26" stroke-width="2.800" stroke-linecap="round"/>',
    happy: '<path d="M40 63h20q-1 12-10 12t-10-12z" fill="#7a2b26"/><path d="M44 71q6-4 12 0-2 4-6 4t-6-4z" fill="#ff8d86"/>',
    sly: '<path d="M42 67q10 4 17-5" fill="none" stroke="#7a2b26" stroke-width="2.800" stroke-linecap="round"/>',
    shock: '<ellipse cx="50" cy="69" rx="5" ry="6.500" fill="#7a2b26"/>',
    angry: '<path d="M42 70q8-7 16 0" fill="none" stroke="#7a2b26" stroke-width="3" stroke-linecap="round"/>',
    sad: '<path d="M43 70q7-6 14 0" fill="none" stroke="#7a2b26" stroke-width="2.800" stroke-linecap="round"/>',
    sleep: '<path d="M46 67h8" fill="none" stroke="#7a2b26" stroke-width="2.800" stroke-linecap="round"/>',
  };
  const BROW = { angry: [5, -5], sad: [-4, 4], shock: [-4, -4], sly: [2, -4] };
  const GLASS = {
    round: '<g fill="rgba(255,255,255,.28)" stroke="#33211f" stroke-width="2.200"><circle cx="38" cy="50" r="9"/><circle cx="62" cy="50" r="9"/><path d="M47 49q3-3 6 0" fill="none"/></g>',
    read: '<g fill="rgba(255,255,255,.35)" stroke="#a8742a" stroke-width="2.200"><path d="M29 52h18v3a9 7 0 0 1-18 0zM53 52h18v3a9 7 0 0 1-18 0zM47 53h6"/></g>',
    sun: '<g fill="#1c1a26"><path d="M27 44h21l-2 11q-9 5-17-1zM52 44h21l-2 10q-8 6-17 1z"/><path d="M46 45h8v3h-8z"/></g><path d="M32 47l5 0-4 6zM57 47l5 0-4 6z" fill="#fff" opacity=".35"/>',
  };
  const BEARD = {
    long: c => `<path d="M36 64q14-7 28 0 5 14-14 32-19-18-14-32z" fill="${c}"/><path d="M34 63q10-7 16-1 6-6 16 1-8 5-16 2-8 3-16-2z" fill="${dim(c, -.12)}"/>`,
    tache: c => `<path d="M35 64q8-7 15-2 7-5 15 2-8 3-15 0-7 3-15 0z" fill="${c}"/>`,
    goatee: c => `<path d="M45 75h10l-5 14z" fill="${c}"/><path d="M36 63q8-5 14-1 6-4 14 1" stroke="${c}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
    stubble: () => '<g fill="#6d5a55" opacity=".55"><circle cx="38" cy="68" r="1"/><circle cx="42" cy="73" r="1"/><circle cx="47" cy="76" r="1"/><circle cx="53" cy="76" r="1"/><circle cx="58" cy="73" r="1"/><circle cx="62" cy="68" r="1"/></g>',
  };

  function inner(p, mood = 'ok') {
    const skin = p.skin || '#f6c9a2', hc = p.hc || '#2f2426', top = p.top || '#3b78c4', h = HAIR[p.hair || 'short'], y = p.kid ? 53 : 50, r = p.kid ? 4 : 3.2, [bl, br] = BROW[mood] || [0, 0];
    const eye = p.glass === 'sun' ? '' : (EYE[mood] || EYE.ok)(38, y, r) + (EYE[mood] || EYE.ok)(62, y, r);
    const brow = p.glass === 'sun' ? '' : `<path d="M32 ${41 - bl / 2}L44 ${41 + bl / 2}M56 ${41 - (bl ? br : 0) / 2}L68 ${41 + (bl ? br : 0) / 2}" stroke="${p.hair === 'bald' ? '#8a7a74' : hc}" stroke-width="3" stroke-linecap="round"/>`;
    return `${h.back ? h.back(hc) : ''}<path d="M14 100q0-20 24-23h24q24 3 24 23z" fill="${top}"/><path d="M40 72h20v8q-10 9-20 0z" fill="${dim(skin, -.14)}"/>${p.collar !== 0 ? `<path d="M38 78l12 10 12-10 4 3-12 14h-8L34 81z" fill="${dim(top, -.25)}"/>` : ''}
      <circle cx="25" cy="52" r="6" fill="${dim(skin, -.08)}"/><circle cx="75" cy="52" r="6" fill="${dim(skin, -.08)}"/>${p.ear ? `<circle cx="24" cy="60" r="3" fill="${p.ear}"/><circle cx="76" cy="60" r="3" fill="${p.ear}"/>` : ''}
      <path d="M26 46q0-28 24-28t24 28q0 ${p.kid ? 33 : 35}-24 ${p.kid ? 33 : 35}t-24-${p.kid ? 33 : 35}z" fill="${skin}"/>
      <g fill="#f0705e" opacity="${mood === 'angry' ? .6 : p.kid || mood === 'happy' ? .45 : .26}"><ellipse cx="33" cy="60" rx="5.500" ry="3.600"/><ellipse cx="67" cy="60" rx="5.500" ry="3.600"/></g>
      ${h.front ? h.front(hc) : ''}${brow}${eye}<path d="M49 56q3 2 0 4" fill="none" stroke="${dim(skin, -.35)}" stroke-width="2" stroke-linecap="round"/>${p.beard && p.beard !== 'tache' ? BEARD[p.beard](p.bc || hc) : ''}${MOUTH[mood] || MOUTH.ok}${p.beard === 'tache' ? BEARD.tache(p.bc || hc) : ''}${p.glass ? GLASS[p.glass] : ''}${p.mole ? '<circle cx="60" cy="69" r="1.800" fill="#4a2a22"/>' : ''}${p.hat ? HAT[p.hat](p.htc || '#b8323a') : ''}${p.x || ''}`;
  }
  const svg = (p, mood, cls = 'face') => `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true">${inner(p, mood)}</svg>`;
  // 画布上用：同一个人同一个表情只做一次图
  const cache = new Map();
  function img(p, mood = 'ok') {
    let m = cache.get(p); if (!m) cache.set(p, m = {});
    if (!m[mood]) { const i = m[mood] = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 100 100">${inner(p, mood)}</svg>`); }
    return m[mood];
  }
  window.Faces = { svg, img, inner, dim };
})();
