// Экран «Сегодня»: обратный отсчёт, текущий и следующий блок, лента блоков дня.
import * as store from '../store.js';
import { dushanbeNow, parseExamStart, formatDateRu, minToHm, plural } from '../time.js';
import { NON_STUDY, TYPE_LABELS } from '../schedule.js';
import { esc, pct, progressBar } from '../ui.js';
import { linkFor } from '../links.js';

let viewDate = null; // выбранный день (null = сегодня)

export default function today(el, ctx) {
  const { schedule } = ctx;
  const examMs = parseExamStart(schedule.data.exam_start);
  const dates = schedule.days.map((d) => d.date);

  function render() {
    const now = dushanbeNow();
    const s = store.get();
    const lessonsEnd = s.settings.lessonsEnd;
    const date = viewDate || now.date;
    const isToday = date === now.date;
    const day = schedule.getDay(date);
    const blocks = schedule.blocksFor(date, lessonsEnd);
    const { current, next } = schedule.locate(now.date, now.ms, lessonsEnd);
    // Куда ведёт блок (правила в links.js)
    for (const b of blocks) b.go = linkFor(b, day);
    if (current) current.go = linkFor(current, schedule.getDay(current.date));

    const study = blocks.filter((b) => !NON_STUDY.has(b.type) && !b.prayer);
    const prayers = blocks.filter((b) => b.prayer);
    const prayersDone = prayers.filter((b) => s.done[b.key]).length;
    const studyDone = study.filter((b) => s.done[b.key]).length;
    const dayPct = pct(studyDone, study.length);

    const idx = dates.indexOf(date);
    const prev = idx > 0 ? dates[idx - 1] : (idx === -1 ? nearestBefore(dates, date) : null);
    const nextDate = idx !== -1 && idx < dates.length - 1 ? dates[idx + 1] : (idx === -1 ? nearestAfter(dates, date) : null);

    el.innerHTML = `
      <section class="countdown card" id="countdown"></section>

      ${isToday ? nowCard(current, next, now.ms, s) : ''}

      <section class="card daynav">
        <button class="btn ghost" data-go="${prev || ''}" ${prev ? '' : 'disabled'} aria-label="Предыдущий день">‹</button>
        <div class="daynav-mid">
          <select id="day-select" aria-label="Выбрать день">
            ${!day ? `<option value="${date}" selected>${formatDateRu(date)}</option>` : ''}
            ${schedule.days.map((d) => `<option value="${d.date}" ${d.date === date ? 'selected' : ''}>
              ${formatDateRu(d.date)}${d.date === now.date ? ' — сегодня' : ''}</option>`).join('')}
          </select>
          ${isToday ? '' : `<button class="link" data-go="${now.date}">Вернуться к сегодня</button>`}
        </div>
        <button class="btn ghost" data-go="${nextDate || ''}" ${nextDate ? '' : 'disabled'} aria-label="Следующий день">›</button>
      </section>

      ${day ? `
        <section class="card">
          <div class="row between">
            <div>
              <div class="muted small">${esc(day.weekday || '')}</div>
              <h2 class="day-title">${esc(day.title || formatDateRu(date))}</h2>
            </div>
            <div class="big-pct">${dayPct}%</div>
          </div>
          ${progressBar(dayPct)}
          <div class="muted small">Сделано учебных блоков: ${studyDone} из ${study.length}</div>
          ${prayers.length ? `<div class="prayer-count">🕌 Намазы: ${prayersDone} из ${prayers.length}</div>` : ''}
        </section>

        <ol class="timeline">
          ${blocks.map((b) => blockRow(b, s, now.ms, current)).join('')}
        </ol>
      ` : `<section class="card pad"><p>На этот день в расписании ничего нет.</p></section>`}
    `;
    updateCountdown();
  }

  function updateCountdown() {
    const box = el.querySelector('#countdown');
    if (!box) return;
    const left = examMs - Date.now();
    if (left <= 0) {
      box.innerHTML = `<div class="cd-label">Экзамен CSCA</div><div class="cd-done">Экзамен начался. Удачи!</div>`;
      return;
    }
    const totalMin = Math.floor(left / 60000);
    const d = Math.floor(totalMin / 1440), h = Math.floor((totalMin % 1440) / 60), m = totalMin % 60;
    box.innerHTML = `
      <div class="cd-label">До экзамена CSCA · 19 декабря, 08:00 (Душанбе)</div>
      <div class="cd-nums">
        <div><b>${d}</b><span>${plural(d, 'день', 'дня', 'дней')}</span></div>
        <div><b>${h}</b><span>${plural(h, 'час', 'часа', 'часов')}</span></div>
        <div><b>${m}</b><span>${plural(m, 'минута', 'минуты', 'минут')}</span></div>
      </div>`;
  }

  el.addEventListener('click', (e) => {
    const go = e.target.closest('[data-go]');
    if (go && go.dataset.go) { viewDate = go.dataset.go === dushanbeNow().date ? null : go.dataset.go; render(); window.scrollTo(0, 0); return; }
    const chk = e.target.closest('[data-done]');
    if (!chk) {
      // Нажатие на блок (не на галочку) — переход
      const item = e.target.closest('[data-href]');
      if (item) { e.preventDefault(); openLink(item.dataset.href, item.dataset.external === '1'); return; }
    }
    if (chk) {
      const key = chk.dataset.done;
      store.update((s) => { if (s.done[key]) delete s.done[key]; else s.done[key] = true; });
      render();
    }
  });
  el.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.tl-item[data-href]')) {
      e.preventDefault();
      openLink(e.target.dataset.href, e.target.dataset.external === '1');
    }
  });
  el.addEventListener('change', (e) => {
    if (e.target.id === 'day-select') {
      viewDate = e.target.value === dushanbeNow().date ? null : e.target.value;
      render();
    }
  });

  render();
  // Прокрутить к текущему блоку при открытии
  el.querySelector('.tl-item.current')?.scrollIntoView({ block: 'center' });

  const tick = setInterval(updateCountdown, 1000);
  const rerender = setInterval(render, 30000);
  return () => { clearInterval(tick); clearInterval(rerender); };
}

function nowCard(current, next, nowMs, s) {
  const leftMin = current ? Math.max(0, Math.ceil((current.endMs - nowMs) / 60000)) : 0;
  const total = current ? (current.endMs - current.startMs) / 60000 : 1;
  const passed = current ? pct(total - leftMin, total) : 0;
  const nextIn = next ? Math.ceil((next.startMs - nowMs) / 60000) : 0;
  return `
    <section class="card now ${current ? 'type-' + current.type : ''} ${current?.prayer ? 'prayer' : ''}">
      <div class="now-label">Сейчас</div>
      ${current ? `
        <div class="now-task">${current.prayer ? '🕌 ' : ''}${esc(current.task)}</div>
        <div class="now-meta">
          ${chip(current)}
          ${minToHm(current.startMin)}–${minToHm(current.endMin)}
          ${current.date !== dushanbeNow().date ? '<span class="muted">(со вчера)</span>' : ''}
        </div>
        <div class="now-left">Осталось <b>${fmtLeft(leftMin)}</b></div>
        ${progressBar(passed, 'thin')}
        ${current.go ? `<button class="btn wide go-btn" data-href="${esc(current.go.href)}" data-external="${current.go.external ? 1 : 0}">
          ${esc(current.go.label)} ›</button>` : ''}
        ${current.type !== 'sleep' ? `<button class="btn ${s.done[current.key] ? 'ok' : 'primary'} wide" data-done="${current.key}">
          ${s.done[current.key] ? '✓ Сделано' : 'Отметить «сделано»'}</button>` : ''}
      ` : `<div class="now-task">Свободное время</div>`}
      ${next ? `
        <div class="next">
          <span class="muted">Дальше через ${fmtLeft(nextIn)}:</span>
          <b>${minToHm(next.startMin)}</b> ${next.prayer ? '🕌 ' : ''}${esc(next.task)}
        </div>` : ''}
    </section>`;
}

function blockRow(b, s, nowMs, current) {
  const done = !!s.done[b.key];
  const isCurrent = current && current.key === b.key;
  const past = b.endMs <= nowMs;
  const missed = past && !done && !NON_STUDY.has(b.type) && !b.prayer;
  const special = b.type === 'csca' || b.type === 'exam';
  const leftMin = isCurrent ? Math.ceil((b.endMs - nowMs) / 60000) : 0;
  return `
    <li ${b.go ? `data-href="${esc(b.go.href)}" data-external="${b.go.external ? 1 : 0}" tabindex="0" role="link"` : ''}
      class="tl-item type-${b.type} ${b.go ? 'has-link' : ''} ${isCurrent ? 'current' : ''} ${done ? 'done' : ''} ${missed ? 'missed' : ''} ${special ? 'special' : ''} ${b.prayer ? 'prayer' : ''} ${past && !missed ? 'past' : ''}">
      <div class="tl-time">${minToHm(b.startMin)}<span>${minToHm(b.endMin)}</span></div>
      <div class="tl-body">
        <div class="tl-task">${b.prayer ? '<span class="prayer-icon" aria-hidden="true">🕌</span> ' : ''}${esc(b.task)}</div>
        <div class="tl-meta">
          ${chip(b)}
          ${isCurrent ? `<span class="now-badge">сейчас · ещё ${fmtLeft(leftMin)}</span>` : ''}
          ${missed ? '<span class="missed-badge">не сделано</span>' : ''}
          ${b.shifted ? '<span class="muted small">сдвинуто</span>' : ''}
        </div>
        ${b.go ? `<div class="tl-go">${b.go.external ? '↗ ' : ''}${esc(b.go.label)}</div>` : ''}
      </div>
      ${b.go ? '<span class="tl-arrow" aria-hidden="true">›</span>' : ''}
      <button class="check ${done ? 'on' : ''}" data-done="${b.key}" aria-pressed="${done}"
        aria-label="${done ? 'Снять отметку' : 'Отметить сделанным'}: ${esc(b.task)}">${done ? '✓' : ''}</button>
    </li>`;
}

function chip(b) {
  return b.prayer
    ? '<span class="chip prayer">Намаз</span>'
    : `<span class="chip type-${b.type}">${TYPE_LABELS[b.type] || b.type}</span>`;
}

// Внутренние ссылки — переход по #адресу (с пометкой «из расписания»), внешние — в новой вкладке
function openLink(href, external) {
  if (external) { window.open(href, '_blank', 'noopener'); return; }
  location.hash = href.replace(/^#/, '') + (href.includes('?') ? '&' : '?') + 'from=today';
}

function fmtLeft(min) {
  if (min < 60) return `${min} ${plural(min, 'минута', 'минуты', 'минут')}`;
  const h = Math.floor(min / 60), m = min % 60;
  return `${h} ч ${m ? m + ' мин' : ''}`.trim();
}

function nearestBefore(dates, date) {
  const r = dates.filter((d) => d < date);
  return r.length ? r[r.length - 1] : null;
}
function nearestAfter(dates, date) {
  return dates.find((d) => d > date) || null;
}

