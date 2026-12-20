// Возврат назад со страниц из «Ещё»: Esc, свайп от левого края (как в iPhone), свайп двумя пальцами по тачпаду Mac.
// Только внешний вид и навигация: данные и прогресс не трогаются.
import { reducedMotion } from './fx.js';

const EDGE = 24;          // свайп начинается в первых 24 px от левого края
const PARALLAX = 30;      // меню «Ещё» под страницей сдвинуто на 30 % и выезжает вместе с жестом

const UA = navigator.userAgent;
const isIOS = /iP(hone|ad|od)/.test(navigator.platform) || /iPhone|iPad|iPod/.test(UA)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1 && !/Android/i.test(UA)); // iPad выдаёт себя за Mac
const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

let under = null; // страница «Ещё» под уезжающей страницей

// Убрать всё, что осталось от жеста (вызывается при смене экрана)
export function clearSwipe() {
  const view = document.getElementById('view');
  view.classList.remove('swipe-top');
  view.style.transform = '';
  under?.remove();
  under = null;
}

/**
 * isSub()      — открыта страница из «Ещё»
 * goBack(opts) — вернуться в «Ещё» ({ replace: true } — заменить адрес, а не идти по истории)
 * renderMore(el) — нарисовать меню «Ещё» в элемент (для подложки во время свайпа)
 * swipeDone()  — свайп завершён: страница уже уехала, открыть «Ещё» без второй анимации
 */
export function initBackNav({ isSub, goBack, renderMore, swipeDone }) {
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || !isSub()) return;
    if (document.querySelector('.onb, [aria-modal="true"]')) return; // сначала закрывается открытое окно
    goBack();
  });
  initEdgeSwipe({ isSub, renderMore, swipeDone });
  initTrackpad({ isSub, goBack });
}

// ---------- Свайп от левого края (телефон) ----------
function initEdgeSwipe({ isSub, renderMore, swipeDone }) {
  // В обычном Safari на iPhone есть свой свайп назад по истории — не мешаем ему
  if (isIOS && !standalone()) return;
  const view = document.getElementById('view');
  let g = null;

  const paint = (dx) => {
    const p = Math.min(1, dx / window.innerWidth);
    view.style.transform = `translate3d(${dx}px,0,0)`;
    if (under) {
      under.style.transform = `translate3d(${(p - 1) * PARALLAX}%,0,0)`;
      under.style.setProperty('--dim', String(0.18 * (1 - p)));
    }
  };

  function start() {
    under = document.createElement('main');
    under.className = 'swipe-under';
    under.setAttribute('aria-hidden', 'true');
    under.inert = true;
    under.style.top = `${document.querySelector('.topbar')?.offsetHeight || 0}px`;
    const inner = document.createElement('div');
    under.appendChild(inner);
    renderMore(inner);
    document.body.appendChild(under);
    view.classList.add('swipe-top');
  }

  function finish(go) {
    const dx = g.dx || 0;
    g = null;
    const to = go ? window.innerWidth : 0;
    const done = () => (go ? swipeDone() : clearSwipe());
    if (reducedMotion() || dx === to) { paint(to); done(); return; }
    const ms = Math.max(120, Math.min(280, Math.abs(to - dx) * 0.8));
    const ease = 'cubic-bezier(.2,.8,.2,1)';
    const p0 = dx / window.innerWidth, p1 = to / window.innerWidth;
    view.animate([{ transform: `translate3d(${dx}px,0,0)` }, { transform: `translate3d(${to}px,0,0)` }], { duration: ms, easing: ease });
    under?.animate([
      { transform: `translate3d(${(p0 - 1) * PARALLAX}%,0,0)` },
      { transform: `translate3d(${(p1 - 1) * PARALLAX}%,0,0)` },
    ], { duration: ms, easing: ease });
    paint(to);
    setTimeout(done, ms);
  }

  document.addEventListener('touchstart', (e) => {
    g = null;
    if (e.touches.length !== 1 || !isSub() || under || document.querySelector('.onb')) return;
    const t = e.touches[0];
    if (t.clientX > EDGE) return;
    g = { x0: t.clientX, y0: t.clientY, mode: 'pending', dx: 0, pts: [{ x: t.clientX, t: e.timeStamp }] };
  }, { passive: true });

  document.addEventListener('touchmove', (e) => {
    if (!g) return;
    const t = e.touches[0];
    const dx = t.clientX - g.x0, dy = t.clientY - g.y0;
    if (g.mode === 'pending') {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      // Только если движение в основном горизонтальное — вертикальная прокрутка не ломается
      if (dx <= 0 || Math.abs(dx) < Math.abs(dy) * 1.2) { g = null; return; }
      g.mode = 'drag';
      start();
    }
    if (e.cancelable) e.preventDefault();
    g.dx = Math.max(0, dx);
    g.pts.push({ x: t.clientX, t: e.timeStamp });
    if (g.pts.length > 5) g.pts.shift();
    paint(g.dx);
  }, { passive: false });

  const end = (cancel) => {
    if (!g) return;
    if (g.mode !== 'drag') { g = null; return; }
    const a = g.pts[0], b = g.pts[g.pts.length - 1];
    const v = b.t > a.t ? (b.x - a.x) / (b.t - a.t) : 0; // px/мс
    // Дальше трети экрана или быстрый рывок вправо — назад; иначе страница возвращается на место
    finish(!cancel && (g.dx > window.innerWidth / 3 || (v > 0.5 && g.dx > 30)));
  };
  document.addEventListener('touchend', () => end(false));
  document.addEventListener('touchcancel', () => end(true));
}

// ---------- Тачпад Mac: свайп двумя пальцами вправо ----------
function canScrollLeft(el) {
  for (let n = el instanceof Element ? el : null; n && n !== document.body; n = n.parentElement) {
    if (n.scrollLeft > 0 && n.scrollWidth > n.clientWidth && /auto|scroll/.test(getComputedStyle(n).overflowX)) return true;
  }
  return false;
}

function initTrackpad({ isSub, goBack }) {
  let sum = 0, last = 0, fired = false;
  window.addEventListener('wheel', (e) => {
    if (e.ctrlKey) return; // это масштаб, а не свайп
    if (e.timeStamp - last > 300) { sum = 0; fired = false; } // новый жест
    last = e.timeStamp;
    if (fired || !isSub()) return;
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) * 1.5) { sum = 0; return; }
    if (canScrollLeft(e.target)) return; // таблица с горизонтальной прокруткой — прокручиваем её
    sum += e.deltaX;
    if (sum < -140) {
      fired = true;
      // Заменяем адрес, а не идём по истории: если браузер тоже сделает «назад», лишнего шага не будет
      goBack({ replace: true });
    }
  }, { passive: true });
}
