// Точка входа: загружает данные, переключает вкладки, применяет тему,
// регистрирует service worker и следит за уведомлениями.
import * as store from './store.js';
import { makeSchedule } from './schedule.js';
import { dushanbeNow } from './time.js';
import { toast, applyTheme } from './ui.js';
import { APP_VERSION } from './version.js';
import { parseHash } from './links.js';
import today from './views/today.js';
import topics from './views/topics.js';
import cards from './views/cards.js';
import results from './views/results.js';
import cheatsheet from './views/cheatsheet.js';
import settings from './views/settings.js';
import plan from './views/plan.js';
import quiz from './views/quiz.js';
import notebook from './views/notebook.js';
import more from './views/more.js';
import progress from './views/progress.js';
import { maybeShowOnboarding } from './onboarding.js';
import { initTabBar, setActiveTab } from './tabbar.js';
import { initSync } from './sync.js';
import { initBackNav, clearSwipe } from './backnav.js';
import { reducedMotion } from './fx.js';

const VIEWS = { plan, quiz, notebook, today, topics, cards, results, cheatsheet, settings, more, progress };
const TITLES = {
  plan: 'План', quiz: 'Темы', notebook: 'Тетрадь ошибок',
  today: 'Расписание', topics: 'Теория', cards: 'Карточки',
  results: 'Результаты', cheatsheet: 'Шпаргалка', settings: 'Настройки', more: 'Ещё', progress: 'Прогресс',
};
// Экраны без своей вкладки подсвечивают «Ещё»
const TAB_OF = { today: 'more', topics: 'more', results: 'more', settings: 'more', progress: 'more' };
const HOME = 'plan';
// Страницы из «Ещё»: у них кнопка «‹ Ещё», и из меню они открываются отдельным адресом #more/<имя>
const SUBS = new Set(Object.keys(TAB_OF));

const ctx = { schedule: null, cards: [], cardsById: new Map(), exams: [] };
let active = null; // { name, cleanup }

let scheduleText = '';

async function loadData() {
  const [sch, crd] = await Promise.all([
    // ?t=… и no-store — чтобы ни браузер, ни кэш GitHub не подсунули старое расписание
    fetch(`schedule.json?t=${Date.now()}`, { cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error('schedule.json'); return r.json(); }),
    fetch('cards.json').then((r) => { if (!r.ok) throw new Error('cards.json'); return r.json(); }),
  ]);
  scheduleText = JSON.stringify(sch);
  ctx.schedule = makeSchedule(sch);
  ctx.cards = Array.isArray(crd) ? crd : (crd.cards || []);
  ctx.cardsById = new Map(ctx.cards.map((c) => [String(c.id), c]));
  // Список экзаменов в порядке появления
  const seen = new Map();
  for (const c of ctx.cards) {
    if (!seen.has(c.exam)) seen.set(c.exam, { id: c.exam, name: c.exam_name || String(c.exam), count: 0 });
    seen.get(c.exam).count++;
  }
  ctx.exams = [...seen.values()];
}

function route() {
  // Адрес вида #cards?exam=jan26&mode=train: имя экрана + параметры, экран сразу открывается в нужном состоянии
  const { name, params } = parseHash(location.hash);
  const path = location.hash.replace(/^#/, '').split('?')[0];
  // #more/results — страница «Результаты», открытая из меню «Ещё»
  const sub = name === 'more' && path.startsWith('more/') ? path.slice(5) : null;
  const view = sub ? (SUBS.has(sub) ? sub : 'more') : (VIEWS[name] ? name : HOME);
  const prev = active?.name;
  // Пришли из меню «Ещё» прямо сейчас — тогда «‹ Ещё» вернёт назад по истории (как кнопка браузера)
  backViaHistory = !!sub && prev === 'more';
  // Назад в «Ещё» со страницы из него: старая страница уезжает вправо
  const goingBack = view === 'more' && SUBS.has(prev);
  const fromSwipe = swipeBack;
  swipeBack = false;
  const ghost = goingBack && !fromSwipe && !reducedMotion() ? makeGhost() : null;
  clearSwipe();
  if (active?.cleanup) active.cleanup();
  const tab = TAB_OF[view] || view;
  document.querySelectorAll('.tabbar a').forEach((a) => a.classList.toggle('active', a.dataset.tab === tab));
  document.getElementById('page-title').textContent = TITLES[view];
  document.getElementById('back-btn').hidden = !SUBS.has(view);
  // Каждый экран получает новый контейнер, чтобы обработчики старого экрана не копились
  const el = document.createElement('div');
  const parts = [el];
  // Пришли из расписания — сверху кнопка назад
  if (params.from === 'today' && view !== 'today') {
    const back = document.createElement('div');
    back.className = 'backbar';
    back.innerHTML = '<a class="btn ghost" href="#today">← к расписанию</a>';
    parts.unshift(back);
  }
  document.getElementById('view').replaceChildren(...parts);
  // Внешний вид: плавное появление экрана и линза под активной вкладкой
  const viewBox = document.getElementById('view');
  viewBox.classList.remove('view-enter');
  if (!goingBack) {
    void viewBox.offsetWidth; // перезапуск анимации
    viewBox.classList.add('view-enter');
  }
  setActiveTab(tab);
  window.scrollTo(0, 0);
  const cleanup = VIEWS[view](el, ctx, params);
  active = { name: view, cleanup };
  if (ghost) playBack(ghost, viewBox);
}

// ---- Назад в «Ещё» ----
let swipeBack = false;
let backViaHistory = false;
function isSub() { return SUBS.has(active?.name); }
function goBack({ replace = false } = {}) {
  if (!isSub()) return;
  const here = location.hash;
  if (!replace && backViaHistory) {
    history.back(); // как кнопка «Назад» в браузере: запись меню «Ещё» — прямо перед этой
    // Если по истории вернуться не вышло — открываем «Ещё» напрямую
    setTimeout(() => { if (location.hash === here && isSub()) location.replace('#more'); }, 400);
  } else {
    location.replace('#more'); // открыли не из меню — без лишней записи в истории
  }
}

// Копия уходящей страницы поверх экрана (только на время анимации)
function makeGhost() {
  document.querySelectorAll('.back-ghost').forEach((g) => g.remove());
  const view = document.getElementById('view');
  const r = view.getBoundingClientRect();
  const g = view.cloneNode(true);
  g.removeAttribute('id');
  g.classList.remove('view-enter');
  g.classList.add('back-ghost');
  g.setAttribute('aria-hidden', 'true');
  g.inert = true;
  g.style.top = `${r.top}px`;
  document.body.appendChild(g);
  return g;
}
function playBack(ghost, view) {
  const ease = 'cubic-bezier(.2,.8,.2,1)';
  view.animate([{ transform: 'translate3d(-30%,0,0)', opacity: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 280, easing: ease });
  ghost.animate([{ transform: 'none' }, { transform: 'translate3d(100%,0,0)' }], { duration: 280, easing: ease, fill: 'forwards' });
  setTimeout(() => ghost.remove(), 300); // по таймеру: в свёрнутой вкладке анимация может не доиграть
}

document.getElementById('back-btn').addEventListener('click', () => goBack());
// Повторное нажатие на «Ещё» в нижней панели на странице из «Ещё» — тоже назад в меню
document.querySelector('.tabbar a[data-tab="more"]')?.addEventListener('click', (e) => {
  if (!isSub() || e.defaultPrevented) return;
  e.preventDefault();
  goBack();
});

// Перерисовать текущий экран на месте (пришли данные с другого устройства): без прокрутки вверх и без анимации.
// Не трогаем экран, пока идёт тест или человек что-то вводит.
function rerender() {
  if (!active) return;
  const view = document.getElementById('view');
  if (view.querySelector('.qz-head, .qz-result')) return;
  const f = document.activeElement;
  if (f && view.contains(f) && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName)) return;
  const y = window.scrollY;
  const keep = view.offsetHeight;
  view.style.minHeight = `${keep}px`; // чтобы страница не укоротилась и не сдвинула прокрутку
  if (active.cleanup) active.cleanup();
  const { params } = parseHash(location.hash);
  const el = document.createElement('div');
  const back = view.querySelector(':scope > .backbar');
  view.replaceChildren(...(back ? [back, el] : [el]));
  active = { name: active.name, cleanup: VIEWS[active.name](el, ctx, params) };
  window.scrollTo(0, y);
  requestAnimationFrame(() => { view.style.minHeight = ''; window.scrollTo(0, Math.min(y, document.documentElement.scrollHeight)); });
}

// ---- Тема ----
document.getElementById('theme-btn').addEventListener('click', () => {
  const order = ['auto', 'light', 'dark'];
  const cur = store.get().settings.theme;
  const nextTheme = order[(order.indexOf(cur) + 1) % order.length];
  store.update((s) => { s.settings.theme = nextTheme; });
  applyTheme();
  toast(nextTheme === 'auto' ? 'Тема: как в системе' : nextTheme === 'light' ? 'Тема: светлая' : 'Тема: тёмная');
});
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);

// ---- Уведомления о начале блока (пока приложение открыто) ----
let lastNotifiedKey = null;
function checkNotify() {
  const s = store.get().settings;
  if (!s.notify || !ctx.schedule || !('Notification' in window) || Notification.permission !== 'granted') return;
  const now = dushanbeNow();
  const { current } = ctx.schedule.locate(now.date, now.ms, s.lessonsEnd);
  if (!current) return;
  // Уведомляем только в первые 2 минуты блока и один раз
  const fresh = now.ms - current.startMs < 2 * 60000;
  const sentKey = 'csca-notified';
  const sent = (() => { try { return localStorage.getItem(sentKey); } catch { return null; } })();
  if (!fresh || lastNotifiedKey === current.key || sent === current.key) return;
  lastNotifiedKey = current.key;
  try { localStorage.setItem(sentKey, current.key); } catch { /* ignore */ }
  const title = current.prayer ? `🕌 ${current.task}` : `Начинается: ${current.task}`;
  const body = `До ${new Date(current.endMs).toLocaleTimeString('ru-RU', { timeZone: 'Asia/Dushanbe', hour: '2-digit', minute: '2-digit' })}`;
  if (navigator.serviceWorker?.controller) {
    navigator.serviceWorker.ready.then((reg) => reg.showNotification(title, { body, icon: 'icons/icon-192.png', tag: current.key }));
  } else {
    new Notification(title, { body, icon: 'icons/icon-192.png', tag: current.key });
  }
}

// ---- Старт ----
// Старый service worker (до этой версии) отдаёт всё из своего кэша, и расписание не обновляется.
// Спрашиваем у него версию; если ответ не совпадает с версией кода — снимаем его и перезагружаемся (один раз за сеанс).
async function replaceStaleWorker() {
  const sw = navigator.serviceWorker;
  if (!sw?.controller || !navigator.onLine) return false;
  const version = await new Promise((resolve) => {
    const ch = new MessageChannel();
    ch.port1.onmessage = (e) => resolve(e.data);
    setTimeout(() => resolve(null), 1500);
    sw.controller.postMessage('version', [ch.port2]);
  });
  if (version === APP_VERSION) return false;
  if (sessionStorage.getItem('csca-sw-fixed') === APP_VERSION) return false;
  sessionStorage.setItem('csca-sw-fixed', APP_VERSION);
  for (const r of await sw.getRegistrations()) await r.unregister();
  // Код и данные из кэша — удалить; картинки остаются, новый service worker заберёт их без скачивания
  for (const key of await caches.keys()) {
    const cache = await caches.open(key);
    for (const req of await cache.keys()) if (!/\/images\//.test(req.url)) await cache.delete(req);
  }
  location.reload();
  return true;
}

async function start() {
  applyTheme();
  initTabBar();
  // Просим браузер не стирать данные приложения при нехватке места (прогресс хранится только здесь)
  try { navigator.storage?.persist?.().catch(() => {}); } catch { /* ignore */ }
  try { if (await replaceStaleWorker()) return; } catch { /* не страшно */ }
  try {
    await loadData();
  } catch (e) {
    document.getElementById('view').innerHTML = `
      <div class="card pad">
        <h2>Не удалось загрузить данные</h2>
        <p>Файл <b>${e.message}</b> не найден. Положите <code>schedule.json</code>, <code>cards.json</code>
        и папку <code>images/</code> рядом с <code>index.html</code> и откройте приложение через локальный сервер
        (см. README.md).</p>
      </div>`;
    return;
  }
  // При запуске всегда открываем «План». Иконка на телефоне, установленная раньше, запускает старый адрес #today.
  if (!location.hash || location.hash === '#today') history.replaceState(null, '', '#plan');
  window.addEventListener('hashchange', route);
  route();
  maybeShowOnboarding();
  // Синхронизация между устройствами (только если человек вошёл). Любая ошибка — приложение работает как раньше.
  try { initSync({ rerender }); } catch { /* ignore */ }
  initBackNav({
    isSub,
    goBack,
    renderMore: (el) => VIEWS.more(el, ctx, {}),
    swipeDone: () => { swipeBack = true; goBack(); },
  });
  setInterval(checkNotify, 20000);
  checkNotify();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    // Если вышла новая версия (новый service worker взял управление) — один раз перезагружаемся,
    // чтобы сразу показать новое расписание, а не старое из кэша.
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded) return;
      reloaded = true;
      location.reload();
    });
    navigator.serviceWorker.register('sw.js').then((reg) => reg.update()).catch(() => { /* офлайн недоступен, но приложение работает */ });
  }

  // iPhone не перезапускает приложение, когда его открывают из фона.
  // Поэтому при каждом возвращении проверяем обновления сами.
  let lastCheck = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || Date.now() - lastCheck < 60000) return;
    lastCheck = Date.now();
    checkForUpdate();
  });
}

// Проверка обновления: новый service worker и/или новое расписание → перезагрузка.
export async function checkForUpdate() {
  try { (await navigator.serviceWorker?.getRegistration())?.update(); } catch { /* ignore */ }
  try {
    const r = await fetch('schedule.json', { cache: 'no-cache' });
    if (r.ok && JSON.stringify(await r.json()) !== scheduleText) { location.reload(); return true; }
  } catch { /* нет интернета */ }
  return false;
}

start();
