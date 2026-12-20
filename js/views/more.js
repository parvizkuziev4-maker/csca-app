import { showOnboarding } from '../onboarding.js';

// Экран «Ещё»: старые разделы приложения — расписание, теория, результаты карточек, настройки.
export default function more(el) {
  const items = [
    ['#today', '⏱', 'Расписание на день', 'Тема дня и 4 шага на 2 часа'],
    ['#topics', '☰', 'Теория по темам', 'Подтемы с отметками «понял / повторить»'],
    ['#results', '▤', 'Результаты карточек', 'Экзамены на время и стопка ошибок карточек'],
    ['#progress', '💾', 'Прогресс', 'Копировать и вставить прогресс, файл, сброс'],
    ['#settings', '⚙', 'Настройки', 'Тема, уведомления, обновление'],
  ];
  el.innerHTML = `<div class="more-list">${items.map(([href, ic, t, sub]) => `
    <a class="card more-item" href="${href}"><span class="more-ic">${ic}</span><span><b>${t}</b><span class="muted small">${sub}</span></span><span class="tl-arrow">›</span></a>`).join('')}
    <button class="btn wide" data-act="intro" style="margin-top:8px">❓ Показать инструкцию снова</button></div>`;
  el.addEventListener('click', (e) => { if (e.target.closest('[data-act="intro"]')) showOnboarding(); });
}
