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
