import * as store from './store.js';

// Мелкие общие помощники для экранов.

// Экранирование текста перед вставкой в HTML
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Путь к картинке карточки: берём как есть из cards.json; если там только имя файла — ищем в images/
export function imageUrl(card) {
  const img = String(card.image || '');
  return img.includes('/') ? img : `images/${img}`;
}

export function toast(text) {
  let t = document.querySelector('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('show'), 2200);
}

export function pct(part, total) {
  return total ? Math.round((part / total) * 100) : 0;
}

export function progressBar(percent, extraClass = '') {
  return `<div class="bar ${extraClass}" role="progressbar" aria-valuenow="${percent}" aria-valuemin="0" aria-valuemax="100">
    <div style="width:${percent}%"></div></div>`;
}

// Применяет тему из настроек: auto (как в системе) | light | dark
export function applyTheme() {
  const t = store.get().settings.theme;
  if (t === 'auto') document.documentElement.removeAttribute('data-theme');
  else document.documentElement.setAttribute('data-theme', t);
  const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = dark ? '#0c1b22' : '#0b4f63';
}

// Картинка на весь экран: можно листать вбок и увеличивать пальцами. Закрыть — × или «Назад» по фону.
export function zoomImage(src) {
  const box = document.createElement('div');
  box.className = 'zoom';
  box.innerHTML = `<button class="zoom-x" aria-label="Закрыть">×</button>
    <div class="zoom-scroll"><img src="${esc(src)}" alt=""></div>
    <div class="zoom-hint">Двигай пальцем вбок · поверни телефон для крупного вида</div>`;
  const close = () => box.remove();
  box.querySelector('.zoom-x').addEventListener('click', close);
  box.addEventListener('click', (e) => { if (e.target === box) close(); });
  window.addEventListener('hashchange', close, { once: true });
  document.body.appendChild(box);
}
