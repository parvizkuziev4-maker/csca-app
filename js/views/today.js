// Экран «Расписание»: отсчёт до экзамена 23 января 2027 и дни плана (массив D из plan-data.js)
// с 4 шагами учёбы на 2 часа после школы. Время по Душанбе (UTC+5).
import { dushanbeNow, formatDateRu, dayNumber, plural } from '../time.js';
import { esc } from '../ui.js';
import { D, CORE, EXAM_DATE } from '../plan-data.js';
import { doneDays } from '../quiz.js';
import { swapContent, onSwipe, revealIfHidden } from '../fx.js';

let viewDate = null; // выбранный день (null = сегодня или ближайший день плана)

const DATES = D.map((x) => x.d);
const dayOf = (date) => D.find((x) => x.d === date);

// Сегодня, если он есть в плане; иначе ближайший день плана
function defaultDate(today) {
  if (DATES.includes(today)) return today;
  return today < DATES[0] ? DATES[0] : DATES[DATES.length - 1];
}

export default function today(el) {
  let shownDate = null; // дата (по Душанбе), на которую нарисован экран

  // Верх экрана + карточка выбранного дня. Целиком — только при открытии и когда наступила новая дата.
  function render() {
    const now = dushanbeNow();
    shownDate = now.date;
    const date = viewDate || defaultDate(now.date);
    const todayPlan = dayOf(now.date);
    const done = doneDays();

    el.innerHTML = `
      ${countdown(now.date)}

      ${todayPlan ? `
        <section class="card now">
          <div class="now-label">Сегодня</div>
          <div class="now-task">${esc(todayPlan.t)}</div>
          <div class="now-meta">${esc(todayPlan.ru)}${done[todayPlan.d] ? ' · <span class="ok-t"><b>сделано ✓</b></span>' : ''}</div>
        </section>` : ''}

      <section class="card daynav">
        <button class="btn ghost" data-step="-1" aria-label="Предыдущий день">‹</button>
        <div class="daynav-mid">
          <select id="day-select" aria-label="Выбрать день">
            ${D.map((d) => `<option value="${d.d}">
              ${formatDateRu(d.d)}${d.d === now.date ? ' — сегодня' : ''}</option>`).join('')}
          </select>
          <button class="link" data-home>${DATES.includes(now.date) ? 'Вернуться к сегодня' : 'К ближайшему дню'}</button>
        </div>
        <button class="btn ghost" data-step="1" aria-label="Следующий день">›</button>
      </section>

      <div class="swap-host" id="day-swap"></div>`;
    const host = el.querySelector('#day-swap');
    onSwipe(host, (dir) => step(dir));
    showDay(date, 0);
  }

  // Смена дня: обновляются только карточка дня и выбор дня, верх экрана остаётся на месте
  function showDay(date, dir) {
    const now = dushanbeNow();
    const idx = DATES.indexOf(date);
    viewDate = date;
    el.querySelector('[data-step="-1"]').disabled = idx <= 0;
    el.querySelector('[data-step="1"]').disabled = idx >= DATES.length - 1;
    el.querySelector('#day-select').value = date;
    // ссылка «Вернуться к сегодня» всегда занимает своё место — карточка под ней не сдвигается
    const home = el.querySelector('[data-home]');
    const atHome = date === defaultDate(now.date);
    home.style.visibility = atHome ? 'hidden' : '';
    home.tabIndex = atHome ? -1 : 0;
    home.setAttribute('aria-hidden', atHome ? 'true' : 'false');
    const host = el.querySelector('#day-swap');
    swapContent(host, dayHtml(D[idx], now.date, doneDays()), dir);
    if (dir) revealIfHidden(host);
  }

  function step(dir) {
    const idx = DATES.indexOf(viewDate) + dir;
    if (idx >= 0 && idx < DATES.length) showDay(DATES[idx], dir);
  }

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.step) step(+b.dataset.step);
    else if (b.hasAttribute('data-home')) {
      const home = defaultDate(dushanbeNow().date);
      showDay(home, Math.sign(DATES.indexOf(home) - DATES.indexOf(viewDate)));
    }
  });
  el.addEventListener('change', (e) => {
    if (e.target.id !== 'day-select') return;
    const to = e.target.value;
    showDay(to, Math.sign(DATES.indexOf(to) - DATES.indexOf(viewDate)));
  });

  render();
  // Раз в минуту: наступила новая дата — экран целиком; иначе только текст отсчёта
  const tick = setInterval(() => {
    const now = dushanbeNow();
    if (now.date !== shownDate) { viewDate = null; render(); return; }
    const cd = el.querySelector('.countdown');
    const fresh = countdown(now.date);
    if (cd && cd.outerHTML !== fresh.trim()) cd.outerHTML = fresh;
  }, 60000);
  return () => clearInterval(tick);
}

// Карточка выбранного дня и 4 шага
function dayHtml(x, todayDate, done) {
  return `
      <section class="card">
        <div class="muted small">${esc(formatDateRu(x.d))}${x.d === todayDate ? ' · сегодня' : ''}</div>
        <h2 class="day-title">${esc(x.t)}</h2>
        <div class="muted">${esc(x.ru)}</div>
        ${done[x.d] ? '<div class="ok-t small" style="margin-top:6px"><b>✓ День сделан</b></div>' : ''}
      </section>

      <ol class="timeline">
        ${x.ex ? examDay(x) : studyDay(x)}
      </ol>`;
}

// «До экзамена N дней» по дате в Душанбе; в день экзамена и после — свой текст
function countdown(todayDate) {
  const left = dayNumber(EXAM_DATE) - dayNumber(todayDate);
  const label = `<div class="cd-label">Экзамен CSCA · ${formatDateRu(EXAM_DATE, false)} 2027</div>`;
  if (left === 0) return `<section class="countdown card">${label}<div class="cd-done">Сегодня экзамен. Удачи!</div></section>`;
  if (left < 0) return `<section class="countdown card">${label}<div class="cd-done">Экзамен прошёл</div></section>`;
  return `<section class="countdown card">${label}
    <div class="cd-days"><span>До экзамена</span> <b>${left}</b> <span>${plural(left, 'день', 'дня', 'дней')}</span></div>
  </section>`;
}

function step(time, title, body) {
  return `
    <li class="tl-item plan-step">
      <div class="tl-time">${time}</div>
      <div class="tl-body">
        <div class="tl-task">${title}</div>
        ${body ? `<div class="plan-step-body">${body}</div>` : ''}
      </div>
    </li>`;
}

const list = (items) => `<ul>${items.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`;

function studyDay(x) {
  const rest = Object.keys(x.p || {}).filter((k) => !CORE.includes(k));
  return [
    step('30 мин', 'Теория и формулы', list(x.L)),
    step('10 мин', 'Задачка дня', x.q ? `<span class="chip">${esc(x.q[0])}</span> ${esc(x.q[1])}` : ''),
    step('60 мин', 'Практика', x.p ? `<div><b>${CORE.map((k) => `${esc(k)}: ${esc(x.p[k])}`).join('<br>')}</b></div>
      ${rest.length ? `<div class="muted small">Выходные: ${rest.map((k) => `${esc(k)} ${esc(x.p[k])}`).join('; ')}</div>` : ''}` : ''),
    step('20 мин', 'Разбор ошибок', ''),
  ].join('');
}

// Дни экзаменов на время, повторов и лёгкий день — как написано в плане
function examDay(x) {
  return step('План', 'Что делать', list(x.L));
}
