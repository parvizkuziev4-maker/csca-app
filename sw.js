// Service worker: кэширует приложение, данные и все картинки карточек, чтобы всё работало без интернета.
// Картинки тестов (quiz/images, 1248 шт.) сохраняются по мере открытия: тест заранее подгружает свои 30.
const VERSION = 'csca-20261220-2107'; // при публикации (npm run deploy) номер ставится автоматически

const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/style.css',
  'js/app.js',
  'js/version.js',
  'js/links.js',
  'js/ui.js',
  'js/time.js',
  'js/schedule.js',
  'js/store.js',
  'js/views/today.js',
  'js/views/topics.js',
  'js/views/cards.js',
  'js/views/results.js',
  'js/views/cheatsheet.js',
  'js/views/settings.js',
  'js/views/plan.js',
  'js/views/quiz.js',
  'js/views/notebook.js',
  'js/views/runner.js',
  'js/views/more.js',
  'js/views/progress.js',
  'js/onboarding.js',
  'js/safe-storage.js',
  'js/sync.js',
  'js/sync-merge.js',
  'js/backup.js',
  'js/fx.js',
  'js/tabbar.js',
  'js/backnav.js',
  'js/plan-data.js',
  'js/quiz.js',
  'quiz/quiz.json',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-180.png',
  'schedule.json',
  'cards.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    // cache: 'reload' — брать файлы из сети, а не из HTTP-кэша браузера (иначе может закэшироваться старая версия)
    await cache.addAll(SHELL.map(fresh));
    // Картинки не меняются: переносим их из старого кэша (быстро, без интернета).
    // Чего нет — докачаем после активации, чтобы новая версия включилась сразу.
    for (const url of await imageUrls(cache)) {
      if (await cache.match(url)) continue;
      const old = await caches.match(url);
      if (old) await cache.put(url, old);
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    await self.clients.claim();
    for (const key of await caches.keys()) if (key !== VERSION) await caches.delete(key);
    // Докачать недостающие картинки (если не получится — докачаются при следующем запуске или при просмотре)
    const cache = await caches.open(VERSION);
    const missing = [];
    for (const url of await imageUrls(cache)) if (!(await cache.match(url))) missing.push(url);
    for (let i = 0; i < missing.length; i += 24) {
      await Promise.all(missing.slice(i, i + 24).map((u) =>
        fetch(fresh(u)).then((r) => r.ok && cache.put(u, r)).catch(() => {})));
    }
  })());
});

// Приложение спрашивает версию, чтобы понять, не устарел ли service worker
self.addEventListener('message', (event) => {
  if (event.data === 'version' && event.ports[0]) event.ports[0].postMessage(VERSION);
});

function fresh(url) { return new Request(url, { cache: 'reload' }); }

async function imageUrls(cache) {
  const res = await cache.match('cards.json');
  if (!res) return [];
  const data = await res.json();
  const cards = Array.isArray(data) ? data : data.cards || [];
  return [...new Set(cards.map((c) => {
    const img = String(c.image || '');
    return img.includes('/') ? img : `images/${img}`;
  }))];
}

// Код и данные: сначала сеть (чтобы сразу видеть новое расписание), без интернета — из кэша.
// Картинки: сначала кэш (они не меняются).
self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  // Supabase (вход и синхронизация) — всегда напрямую в сеть, без кэша
  if (url.hostname.endsWith('supabase.co')) return;
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  const isImage = /\/images\//.test(req.url);
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    if (isImage) {
      const cached = await cache.match(req, { ignoreSearch: true });
      if (cached) return cached;
      const res = await fetch(req).catch(() => null);
      if (res && res.ok) cache.put(req, res.clone());
      return res || Response.error();
    }
    try {
      const res = await Promise.race([
        fetch(req, { cache: 'no-cache' }),
        new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 4000)),
      ]);
      if (res.ok) cache.put(req.url.split('?')[0], res.clone());
      return res;
    } catch {
      const cached = await cache.match(req, { ignoreSearch: true });
      return cached || (req.mode === 'navigate' ? cache.match('index.html') : Response.error());
    }
  })());
});

// Нажатие на уведомление открывает приложение
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window' });
    if (all.length) return all[0].focus();
    return self.clients.openWindow('./#plan');
  })());
});
