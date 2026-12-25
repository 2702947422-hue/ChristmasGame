// 首页的圣诞币部分：余额、签到、每日任务和商店。规则和存档都在 shared/coins.js 里，这里只管显示。
{
  const { $ } = Kit, { GOODS, GAMES, SIGN, ALL_PAY, icon } = Coins;
  const TYPES = [['item', '开局道具', '买了放进背包，开局自动用上；也可以在游戏菜单里先留着'], ['sled', '雪橇颜色', ''], ['car', '抽象赛车新车', ''], ['deco', '首页装饰', '']];

  function drawDaily() {
    const s = Coins.sign, tasks = Coins.tasks, all = tasks.every(t => t.ok), open = $('daily').classList.contains('open');
    $('taskBtn').innerHTML = `<b>今天的任务</b><span>完成 ${tasks.filter(t => t.ok).length}/${tasks.length}</span><i aria-hidden="true">${open ? '▴' : '▾'}</i>`; $('taskBtn').setAttribute('aria-expanded', open);
    $('coinN').innerHTML = `${icon}<b>${Coins.n}</b><span class="wide"> 圣诞币</span>`;
    $('signBtn').disabled = s.ok; $('signBtn').innerHTML = s.ok ? `已签到 ${s.run} 天` : `签到 ${icon}+${s.pay}`;
    $('tasks').innerHTML = tasks.map(t => `<li><a class="task${t.ok ? ' ok' : ''}" href="${GAMES[t.game].url}"><span class="t-game">${GAMES[t.game].n}</span><span class="t-pay">${t.ok ? '✓ 完成' : icon + t.pay}</span><b>${t.t}</b><span class="t-bar"><i style="width:${t.cur / t.goal * 100}%"></i></span><span class="t-num">${t.cur}/${t.goal}</span></a></li>`).join('');
    $('taskTip').innerHTML = all ? `今天的任务全做完了，已经多给你 ${ALL_PAY} 个。明天换三个新的` : `三个都做完，再多给 ${ALL_PAY} 个`;
  }

  const pic = g => g.type === 'sled' ? `<i class="swatch" style="background:linear-gradient(100deg,${g.c.join(',')})"></i>` : `<span class="g-e">${g.e}</span>`;
  function action(g) {
    const have = g.type === 'item' ? 0 : Coins.owned(g.id);
    if (have && g.type === 'car') return '<a class="g-btn on" href="kart.html">去开</a>';
    if (have) { const on = Coins.active(g.id); return `<button class="g-btn${on ? ' on' : ''}" data-toggle="${g.id}" aria-pressed="${on}">${on ? '使用中' : '换上'}</button>`; }
    if (g.type === 'item' && Coins.full(g.id)) return '<button class="g-btn" disabled>带满了</button>';
    return `<button class="g-btn buy" data-buy="${g.id}"${Coins.n < g.price ? ' disabled' : ''} aria-label="花 ${g.price} 圣诞币买${g.n}">${icon}${g.price}</button>`;
  }
  function drawShop() {
    $('shopN').innerHTML = `${icon}<b>${Coins.n}</b>`;
    $('goods').innerHTML = TYPES.map(([type, name, tip]) => `<h3>${name}</h3>${tip ? `<p>${tip}</p>` : ''}<ul>${GOODS.filter(g => g.type === type).map(g => { const c = type === 'item' ? Coins.count(g.id) : 0; return `<li>${pic(g)}<div><b>${g.n}${c ? `<small>有 ${c} 个</small>` : ''}</b><span>${g.d}</span></div>${action(g)}</li>`; }).join('')}</ul>`).join('');
  }
  Coins.on(() => { drawDaily(); if ($('shop').open) drawShop(); });

  $('signBtn').onclick = () => { const n = Coins.signIn(); if (n) Coins.toast(`<div class="earn"><span class="earn-n">${icon}<b>+${n}</b> 签到成功</span><span class="earn-task">明天再来能领 ${SIGN[Coins.sign.day % 7]} 个</span></div>`); };
  $('taskBtn').onclick = () => { $('daily').classList.toggle('open'); drawDaily(); }; // 手机上任务默认收成一条，别把游戏挤到下一屏
  $('shopBtn').onclick = () => { drawShop(); $('shop').showModal(); document.body.style.overflow = 'hidden'; };
  $('shop').addEventListener('close', () => { document.body.style.overflow = ''; });
  $('shopX').onclick = () => $('shop').close();
  $('shop').addEventListener('click', e => {
    if (e.target === $('shop')) { $('shop').close(); return; } // 点窗口外面也能关
    const b = e.target.closest('[data-buy],[data-toggle]'); if (!b) return;
    const id = b.dataset.buy || b.dataset.toggle; if (b.dataset.buy) Coins.buy(id); else Coins.toggle(id);
    const again = $('goods').querySelector(`[data-buy="${id}"],[data-toggle="${id}"]`); if (again) again.focus({ preventScroll: true }); // 重画以后焦点留在原来的商品上
  });
}
