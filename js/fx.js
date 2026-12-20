// Небольшие визуальные эффекты: счёт баллов от 0 и салют из конфетти на canvas (без библиотек).
// Только внешний вид — данные и логика здесь не меняются. «Уменьшить движение» в телефоне — эффектов нет.

export const reducedMotion = () => {
  try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
};

// Число в элементе растёт от 0 до target за ms миллисекунд
export function countUp(node, target, ms = 800) {
  if (!node) return;
  if (reducedMotion() || target <= 0) { node.textContent = String(target); return; }
  const t0 = performance.now();
  const step = (t) => {
    const k = Math.min(1, (t - t0) / ms);
    const eased = 1 - Math.pow(1 - k, 3);
    node.textContent = String(Math.round(target * eased));
    if (k < 1 && node.isConnected) requestAnimationFrame(step);
  };
  node.textContent = '0';
  requestAnimationFrame(step);
}

// Салют из конфетти на 1.5 секунды поверх экрана (нажатия проходят насквозь)
export function confetti(ms = 1500) {
  if (reducedMotion()) return;
  const c = document.createElement('canvas');
  c.className = 'fx-confetti';
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = innerWidth, H = innerHeight;
  c.width = W * dpr; c.height = H * dpr;
  document.body.appendChild(c);
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);
  const colors = ['#ffd84a', '#3fbf87', '#5fc0d6', '#0b4f63', '#ff8a7a', '#ffffff'];
  const parts = Array.from({ length: 140 }, (_, i) => {
    const fromLeft = i % 2 === 0;
    const angle = (fromLeft ? -60 : -120) + (Math.random() * 40 - 20);
    const speed = 9 + Math.random() * 7;
    return {
      x: fromLeft ? -10 : W + 10, y: H * 0.7,
      vx: Math.cos(angle * Math.PI / 180) * speed, vy: Math.sin(angle * Math.PI / 180) * speed,
      w: 6 + Math.random() * 6, h: 8 + Math.random() * 8,
      rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.4,
      color: colors[i % colors.length],
    };
  });
  const t0 = performance.now();
  const frame = (t) => {
    const el = t - t0;
    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = el > ms - 400 ? Math.max(0, (ms - el) / 400) : 1;
    for (const p of parts) {
      p.vy += 0.32; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.color; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.rot * 2)) + 2);
      ctx.restore();
    }
    if (el < ms) requestAnimationFrame(frame); else c.remove();
  };
  requestAnimationFrame(frame);
}

// ---------- Смена дня: карточка уезжает, новая въезжает, высота меняется плавно ----------
// wrap — контейнер карточки (его рамка остаётся на месте), html — новое содержимое,
// dir: 1 — вперёд (новая въезжает справа), -1 — назад (слева), 0 — без анимации.
export function swapContent(wrap, html, dir = 0) {
  wrap.querySelectorAll(':scope > .swap-pane.leaving').forEach((p) => p.remove()); // быстрые нажатия подряд
  const old = wrap.querySelector(':scope > .swap-pane');
  const pane = document.createElement('div');
  pane.className = 'swap-pane';
  pane.innerHTML = html;
  if (!old || !dir || reducedMotion()) {
    const y = scrollY;
    wrap.style.minHeight = '';
    if (old) old.replaceWith(pane); else wrap.replaceChildren(pane);
    // карточка стала короче — держим высоту, чтобы страница осталась на месте
    const short = y + innerHeight - document.documentElement.scrollHeight;
    if (old && short > 0) { wrap.style.minHeight = (wrap.offsetHeight + short) + 'px'; window.scrollTo(0, y); }
    return pane;
  }
  const h0 = wrap.offsetHeight;
  wrap.style.height = h0 + 'px'; // фиксируем до любых изменений — страница не дёрнется
  wrap.style.minHeight = '';
  // старая карточка остаётся там же, но больше не занимает место
  Object.assign(old.style, { position: 'absolute', top: old.offsetTop + 'px', left: old.offsetLeft + 'px', width: old.offsetWidth + 'px', pointerEvents: 'none' });
  old.classList.add('leaving');
  old.setAttribute('aria-hidden', 'true');
  wrap.appendChild(pane);
  const cs = getComputedStyle(wrap);
  const pad = ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'].reduce((a, k) => a + (parseFloat(cs[k]) || 0), 0);
  const h1 = pad + pane.offsetHeight;
  // Карточка стала короче, а страница прокручена вниз — браузер сам потянул бы её вверх.
  // Держим высоту так, чтобы страница осталась на месте (внизу просто будет немного пустого места).
  const docH = document.documentElement.scrollHeight - h0 + h1;
  const short = scrollY + innerHeight - docH;
  wrap.style.minHeight = short > 0 ? (h1 + short) + 'px' : '';
  wrap.classList.add('swapping');
  // браузер не подкручивает страницу сам, пока меняется высота карточки
  document.documentElement.classList.add('no-anchor');
  // высота — плавно, чтобы то, что ниже, не прыгало
  void wrap.offsetHeight;
  wrap.style.transition = 'height .25s ease';
  wrap.style.height = h1 + 'px';
  const D = 24;
  old.animate([{ transform: 'none', opacity: 1 }, { transform: `translateX(${-dir * D}px)`, opacity: 0 }],
    { duration: 200, easing: 'ease-in', fill: 'forwards' }).onfinish = () => old.remove();
  pane.animate([{ transform: `translateX(${dir * D}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
    { duration: 240, easing: 'cubic-bezier(.2,.8,.3,1)' });
  clearTimeout(wrap._swapT);
  wrap._swapT = setTimeout(() => {
    wrap.style.height = ''; wrap.style.transition = ''; wrap.classList.remove('swapping');
    document.documentElement.classList.remove('no-anchor');
  }, 260);
  return pane;
}

// Свайп влево/вправо по элементу: cb(1) — следующий день, cb(-1) — предыдущий. Прокрутке не мешает.
export function onSwipe(node, cb) {
  let x0 = null, y0 = 0;
  node.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) { x0 = null; return; }
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
  }, { passive: true });
  node.addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - x0, dy = t.clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) cb(dx < 0 ? 1 : -1);
  }, { passive: true });
}

// Прокрутить к карточке, только если её совсем не видно на экране. Если видна хоть часть — страница стоит на месте.
export function revealIfHidden(node) {
  const r = node.getBoundingClientRect();
  const top = document.querySelector('.topbar')?.getBoundingClientRect().bottom || 0;
  const bottom = document.querySelector('.glass-bar')?.getBoundingClientRect().top || innerHeight;
  if (r.bottom < top || r.top > bottom) {
    window.scrollTo({ top: scrollY + r.top - top - 8, behavior: reducedMotion() ? 'auto' : 'smooth' });
  }
}
