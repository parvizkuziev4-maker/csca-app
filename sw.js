// Service worker: кэширует приложение, данные и все картинки карточек, чтобы всё работало без интернета.
// При изменении кода увеличьте VERSION — телефон скачает новую версию.
const VERSION = 'csca-v1';

const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/style.css',
  'js/app.js',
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
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'schedule.json',
  'cards.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    // cache: 'reload' — брать файлы из сети, а не из HTTP-кэша браузера (иначе может закэшироваться старая версия)
    const fresh = (url) => new Request(url, { cache: 'reload' });
    await cache.addAll(SHELL.map(fresh));
    // Картинки всех карточек — по списку из cards.json
    const res = await cache.match('cards.json');
    const data = await res.json();
    const cards = Array.isArray(data) ? data : data.cards || [];
    const urls = [...new Set(cards.map((c) => {
      const img = String(c.image || '');
      return img.includes('/') ? img : `images/${img}`;
    }))];
    // Партиями, чтобы не перегружать телефон
    for (let i = 0; i < urls.length; i += 24) {
      await cache.addAll(urls.slice(i, i + 24).map(fresh));
    }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== VERSION) await caches.delete(key);
    await self.clients.claim();
  })());
});

// Сначала кэш (быстро и офлайн), в фоне обновляем код и JSON из сети.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const cached = await cache.match(req, { ignoreSearch: true });
    const isImage = /\/images\//.test(req.url);
    const network = fetch(req).then((res) => {
      if (res.ok && !isImage) cache.put(req, res.clone());
      return res;
    }).catch(() => null);
    if (cached) {
      if (!isImage) event.waitUntil(network);
      return cached;
    }
    return (await network) || (req.mode === 'navigate' ? cache.match('index.html') : Response.error());
  })());
});

// Нажатие на уведомление открывает приложение
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window' });
    if (all.length) return all[0].focus();
    return self.clients.openWindow('./#today');
  })());
});
