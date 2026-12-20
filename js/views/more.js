// Экран «Ещё»: старые разделы приложения — расписание, теория, результаты карточек, настройки.
export default function more(el) {
  const items = [
    ['#today', '⏱', 'Расписание на день', 'Блоки дня, намазы, текущее занятие'],
    ['#topics', '☰', 'Теория по темам', 'Подтемы с отметками «понял / повторить»'],
    ['#results', '▤', 'Результаты карточек', 'Экзамены на время и стопка ошибок карточек'],
    ['#settings', '⚙', 'Настройки', 'Тема, уведомления, обновление, экспорт прогресса'],
  ];
  el.innerHTML = `<div class="more-list">${items.map(([href, ic, t, sub]) => `
    <a class="card more-item" href="${href}"><span class="more-ic">${ic}</span><span><b>${t}</b><span class="muted small">${sub}</span></span><span class="tl-arrow">›</span></a>`).join('')}</div>`;
}
