// Экран «Расписание»: отсчёт до экзамена 23 января 2027 и дни плана (массив D из plan-data.js)
// с 4 шагами учёбы на 2 часа после школы. Время по Душанбе (UTC+5).
import { dushanbeNow, formatDateRu, dayNumber, plural } from '../time.js';
import { esc } from '../ui.js';
import { D, CORE, EXAM_DATE } from '../plan-data.js';
import { doneDays } from '../quiz.js';

let viewDate = null; // выбранный день (null = сегодня или ближайший день плана)

const DATES = D.map((x) => x.d);
const dayOf = (date) => D.find((x) => x.d === date);

// Сегодня, если он есть в плане; иначе ближайший день плана
function defaultDate(today) {
  if (DATES.includes(today)) return today;
  return today < DATES[0] ? DATES[0] : DATES[DATES.length - 1];
}

export default function today(el) {
  function render() {
    const now = dushanbeNow();
    const date = viewDate || defaultDate(now.date);
    const idx = DATES.indexOf(date);
    const x = D[idx];
    const todayPlan = dayOf(now.date);
    const done = doneDays();
    const prev = idx > 0 ? DATES[idx - 1] : null;
    const next = idx < DATES.length - 1 ? DATES[idx + 1] : null;
    const home = defaultDate(now.date);

    el.innerHTML = `
      ${countdown(now.date)}

      ${todayPlan ? `
        <section class="card now">
          <div class="now-label">Сегодня</div>
          <div class="now-task">${esc(todayPlan.t)}</div>
          <div class="now-meta">${esc(todayPlan.ru)}${done[todayPlan.d] ? ' · <span class="ok-t"><b>сделано ✓</b></span>' : ''}</div>
        </section>` : ''}

      <section class="card daynav">
        <button class="btn ghost" data-go="${prev || ''}" ${prev ? '' : 'disabled'} aria-label="Предыдущий день">‹</button>
        <div class="daynav-mid">
          <select id="day-select" aria-label="Выбрать день">
            ${D.map((d) => `<option value="${d.d}" ${d.d === date ? 'selected' : ''}>
              ${formatDateRu(d.d)}${d.d === now.date ? ' — сегодня' : ''}</option>`).join('')}
          </select>
          ${date === home ? '' : `<button class="link" data-go="${home}">${DATES.includes(now.date) ? 'Вернуться к сегодня' : 'К ближайшему дню'}</button>`}
        </div>
        <button class="btn ghost" data-go="${next || ''}" ${next ? '' : 'disabled'} aria-label="Следующий день">›</button>
      </section>

      <section class="card">
        <div class="muted small">${esc(formatDateRu(x.d))}${x.d === now.date ? ' · сегодня' : ''}</div>
        <h2 class="day-title">${esc(x.t)}</h2>
        <div class="muted">${esc(x.ru)}</div>
        ${done[x.d] ? '<div class="ok-t small" style="margin-top:6px"><b>✓ День сделан</b></div>' : ''}
      </section>

      <ol class="timeline">
        ${x.ex ? examDay(x) : studyDay(x)}
      </ol>`;
  }

  el.addEventListener('click', (e) => {
    const go = e.target.closest('[data-go]');
    if (go && go.dataset.go) { viewDate = go.dataset.go; render(); window.scrollTo(0, 0); }
  });
  el.addEventListener('change', (e) => {
    if (e.target.id === 'day-select') { viewDate = e.target.value; render(); }
  });

  render();
  // Раз в минуту — на случай, если экран открыт в полночь
  const rerender = setInterval(render, 60000);
  return () => clearInterval(rerender);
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
