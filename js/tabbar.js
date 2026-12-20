// Нижняя панель в стиле Liquid Glass — перенесено из приложения «Мой день» (components/TabBar.tsx).
// Только внешний вид и жесты панели: переход на вкладку — обычная смена адреса (#plan, #quiz…).
// Нажал — переходишь на вкладку, линза плавно перетекает. Зажал и ведёшь пальцем — линза едет за пальцем,
// отпустил — открывается вкладка под пальцем.

const PAD = 4; // внутренний отступ капсулы
// Спокойное «перетекание» на вкладку: около полусекунды, с мягкой пружинкой в конце
const GLIDE = 'transform 0.55s cubic-bezier(0.3, 1.18, 0.45, 1), opacity 0.25s ease, background-color 0.25s ease, box-shadow 0.25s ease';
const SOFT = 'opacity 0.2s ease, background-color 0.2s ease, box-shadow 0.2s ease';

let bar, lens, links = [], N = 0;
let active = 0;
let hover = null;
let geom = { left: 0, inner: 0, tabW: 0 };
let handled = false;
const gesture = { mode: 'idle', startX: 0, timer: undefined };
const motor = { raf: 0, last: 0, x: 0, target: 0, scale: 1 };

/** Пока страница прокручивается — класс is-scrolling на <html>: панель без живого размытия (не тормозит) */
function scrollingClass() {
  const root = document.documentElement;
  let timer;
  let on = false;
  window.addEventListener('scroll', () => {
    if (!on) { on = true; root.classList.add('is-scrolling'); }
    clearTimeout(timer);
    timer = setTimeout(() => { on = false; root.classList.remove('is-scrolling'); }, 160);
  }, { passive: true });
}

/** Линза в покое — на активной вкладке */
function placeAtRest(index) {
  if (!lens) return;
  lens.style.transition = GLIDE;
  lens.style.transform = `translate3d(${Math.max(0, index) * 100}%, 0, 0) scale(1)`;
  lens.style.opacity = index < 0 ? '0' : '1';
}

const tabAt = (clientX) => Math.max(0, Math.min(N - 1, Math.floor((clientX - geom.left) / geom.tabW)));

/** Подсветка вкладки под пальцем */
function paintHover(i) {
  if (i === hover) return;
  if (hover !== null) links[hover]?.removeAttribute('data-lit');
  if (i !== null) links[i]?.setAttribute('data-lit', '');
  hover = i;
}

function aim(clientX) {
  motor.target = Math.max(0, Math.min(geom.inner - geom.tabW, clientX - geom.left - geom.tabW / 2));
  paintHover(tabAt(clientX));
}

/** «Моторчик»: каждый кадр мягко подтягивает линзу к пальцу */
function runMotor() {
  const tick = (now) => {
    const dt = Math.min(64, now - (motor.last || now));
    motor.last = now;
    const k = 1 - Math.pow(0.35, dt / 16.67);
    motor.x += (motor.target - motor.x) * k;
    motor.scale += (1.1 - motor.scale) * k;
    if (Math.abs(motor.target - motor.x) < 0.3) motor.x = motor.target;
    lens.style.transform = `translate3d(${motor.x.toFixed(2)}px, 0, 0) scale(${motor.scale.toFixed(3)})`;
    motor.raf = requestAnimationFrame(tick);
  };
  cancelAnimationFrame(motor.raf);
  motor.last = 0;
  motor.raf = requestAnimationFrame(tick);
}

function startDrag(clientX) {
  clearTimeout(gesture.timer);
  gesture.mode = 'drag';
  const box = lens.getBoundingClientRect();
  motor.x = box.left + box.width / 2 - geom.left - geom.tabW / 2;
  motor.scale = 1;
  lens.style.transition = SOFT;
  lens.style.opacity = '1';
  lens.classList.add('glass-lens-held');
  bar.classList.add('is-dragging');
  aim(clientX);
  runMotor();
}

function end(goTo) {
  clearTimeout(gesture.timer);
  cancelAnimationFrame(motor.raf);
  const wasDrag = gesture.mode === 'drag';
  gesture.mode = 'idle';
  paintHover(null);
  bar.classList.remove('is-dragging');
  lens.classList.remove('glass-lens-held');
  const target = goTo ?? active;
  if (wasDrag || target !== active) placeAtRest(target);
  if (goTo !== null && goTo !== active) {
    handled = true;
    setTimeout(() => { handled = false; }, 400);
    location.hash = links[goTo].getAttribute('href');
  }
}

export function initTabBar() {
  bar = document.querySelector('.glass-bar');
  lens = document.querySelector('.glass-lens');
  if (!bar || !lens) return;
  links = [...bar.querySelectorAll('a')];
  N = links.length;
  scrollingClass();

  bar.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try { bar.setPointerCapture(e.pointerId); } catch { /* не страшно */ }
    const r = bar.getBoundingClientRect();
    const inner = r.width - PAD * 2;
    geom = { left: r.left + PAD, inner, tabW: inner / N };
    gesture.mode = 'pending';
    gesture.startX = e.clientX;
    const x = e.clientX;
    gesture.timer = setTimeout(() => gesture.mode === 'pending' && startDrag(x), 220);
  });
  bar.addEventListener('pointermove', (e) => {
    if (gesture.mode === 'pending') { if (Math.abs(e.clientX - gesture.startX) > 8) startDrag(e.clientX); return; }
    if (gesture.mode === 'drag') aim(e.clientX);
  });
  bar.addEventListener('pointerup', (e) => { if (gesture.mode !== 'idle') end(tabAt(e.clientX)); });
  bar.addEventListener('pointercancel', () => { if (gesture.mode !== 'idle') end(null); });
  // переход уже сделан жестом — второй раз не нужен (клавиатура работает как обычно)
  links.forEach((a) => a.addEventListener('click', (e) => { if (handled) { e.preventDefault(); handled = false; } }));
}

/** Вызывается при каждой смене экрана: линза перетекает на активную вкладку */
export function setActiveTab(tab) {
  if (!links.length) return;
  active = links.findIndex((a) => a.dataset.tab === tab);
  links.forEach((a, i) => (i === active ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  if (gesture.mode !== 'drag') placeAtRest(active);
}
