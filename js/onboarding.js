// Инструкция при первом входе: 6 слайдов на весь экран. Показывается один раз (флаг в localStorage),
// снова — кнопкой «Показать инструкцию снова» во вкладке «Ещё».
const FLAG = 'csca-onboarded';

const SLIDES = [
  { icon: '🎯', text: 'Это твой помощник для экзамена CSCA по математике. Цель — 90 баллов.' },
  { icon: '📅', text: 'План: каждый день одна тема. Смотришь видео, учишь формулы, решаешь задачку дня.' },
  { icon: '✅', text: 'Прошёл тему — реши тест из 30 вопросов. 27 правильных — тема сдана.' },
  { icon: '✗', text: 'Ошибки сами попадают во вкладку «Ошибки». Перерешивай их, пока не уйдут.' },
  { icon: '📲', text: 'Прогресс хранится на этом телефоне и сохраняется сам. Чтобы он не пропал, добавь приложение на экран «Домой» (iPhone: Поделиться → На экран «Домой»; Android: меню ⋮ → Добавить на главный экран).' },
  { icon: '🔄', sync: true, title: 'Синхронизация между устройствами',
    text: 'Хочешь, чтобы прогресс был одинаковым на телефоне и компьютере? Зайди в Настройки → Аккаунт → Регистрация. '
      + 'Настоящая почта не нужна: можно придумать любой адрес, например pancho2027@gmail.com, даже если такой почты не существует. '
      + 'Он нужен только как логин. Главное: запомни этот адрес и пароль и введи их на втором устройстве. '
      + 'Письма на эту почту не приходят, поэтому восстановить забытый пароль сам не сможешь.' },
];

function markSeen() { try { localStorage.setItem(FLAG, '1'); } catch { /* ignore */ } }

export function maybeShowOnboarding() {
  let seen = false;
  try { seen = localStorage.getItem(FLAG) === '1'; } catch { /* нет доступа — не показываем навязчиво */ seen = true; }
  if (!seen) showOnboarding();
}

export function showOnboarding() {
  document.querySelector('.onb')?.remove();
  let i = 0;
  const box = document.createElement('div');
  box.className = 'onb';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-label', 'Инструкция');
  const close = () => { markSeen(); box.remove(); };

  function render() {
    const last = i === SLIDES.length - 1;
    const sl = SLIDES[i];
    box.innerHTML = `
      <div class="onb-top">${last ? '<span></span>' : '<button class="onb-skip" data-a="skip">Пропустить</button>'}</div>
      <div class="onb-body${sl.sync ? ' onb-long' : ''}">
        <div class="onb-icon" aria-hidden="true">${sl.icon}</div>
        ${sl.title ? `<h2 class="onb-title">${sl.title}</h2>` : ''}
        <p class="onb-text">${sl.text}</p>
      </div>
      <div class="onb-dots" aria-label="Слайд ${i + 1} из ${SLIDES.length}">${SLIDES.map((_, j) => `<span class="${j === i ? 'on' : ''}"></span>`).join('')}</div>
      <div class="onb-actions">
        ${sl.sync
          ? '<button class="onb-btn ghost" data-a="setup">Настроить сейчас</button><button class="onb-btn" data-a="start">Понятно</button>'
          : `${i > 0 ? '<button class="onb-btn ghost" data-a="back">Назад</button>' : ''}
        <button class="onb-btn" data-a="${last ? 'start' : 'next'}">${last ? 'Начать' : 'Дальше'}</button>`}
      </div>`;
    box.querySelector('[data-a="next"],[data-a="start"]')?.focus();
  }

  box.addEventListener('click', (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'next') { i++; render(); }
    if (a === 'back') { i--; render(); }
    if (a === 'skip' || a === 'start') close();
    // Настройки → Аккаунт (вход по-прежнему необязательный)
    if (a === 'setup') {
      close();
      if (location.hash !== '#settings') location.hash = '#settings'; // блок «Аккаунт» — первый на экране
      else window.scrollTo(0, 0);
    }
  });
  // Свайп влево/вправо
  let x0 = null;
  box.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  box.addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    x0 = null;
    if (dx < -50 && i < SLIDES.length - 1) { i++; render(); }
    if (dx > 50 && i > 0) { i--; render(); }
  });
  render();
  document.body.appendChild(box);
}
