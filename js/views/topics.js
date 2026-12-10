// Экран «Темы»: 13 тем из schedule.json, подтемы с галочками и пометками «понял» / «надо повторить».
import * as store from '../store.js';
import { esc, pct, progressBar } from '../ui.js';

let onlyRepeat = false;
const openTopics = new Set();

const subName = (s) => (typeof s === 'string' ? s : s?.name || s?.title || '');
const subKey = (topicId, i) => `${topicId}|${i}`;

export default function topics(el, ctx, params = {}) {
  const list = ctx.schedule.data.topics || [];
  // #topics?id=func,ineq — раскрыть эти темы (остальные свернуть) и прокрутить к первой
  const wanted = String(params.id || '').split(',').filter((id) => list.some((t) => t.id === id));
  if (wanted.length) {
    onlyRepeat = false;
    openTopics.clear();
    wanted.forEach((id) => openTopics.add(id));
  }

  function stats(t, s) {
    const n = t.sub.length;
    const done = t.sub.filter((_, i) => s.subtopics[subKey(t.id, i)]?.done).length;
    const repeat = t.sub.filter((_, i) => s.subtopics[subKey(t.id, i)]?.mark === 'repeat').length;
    return { n, done, repeat };
  }

  function render() {
    const s = store.get();
    let all = 0, allDone = 0, allRepeat = 0;
    for (const t of list) { const st = stats(t, s); all += st.n; allDone += st.done; allRepeat += st.repeat; }
    const total = pct(allDone, all);

    el.innerHTML = `
      <section class="card">
        <div class="row between">
          <div><div class="muted small">Пройдено всего</div><h2>${allDone} из ${all} подтем</h2></div>
          <div class="big-pct">${total}%</div>
        </div>
        ${progressBar(total)}
        <div class="seg" role="group" aria-label="Фильтр">
          <button class="${onlyRepeat ? '' : 'on'}" data-filter="all">Все темы</button>
          <button class="${onlyRepeat ? 'on' : ''}" data-filter="repeat">Надо повторить (${allRepeat})</button>
        </div>
      </section>

      ${list.map((t, ti) => {
        const st = stats(t, s);
        const p = pct(st.done, st.n);
        const subs = t.sub.map((sub, i) => ({ sub, i, rec: s.subtopics[subKey(t.id, i)] || {} }))
          .filter((x) => !onlyRepeat || x.rec.mark === 'repeat');
        if (onlyRepeat && !subs.length) return '';
        const open = onlyRepeat || openTopics.has(t.id);
        return `
        <details class="card topic" ${open ? 'open' : ''} data-topic="${esc(t.id)}">
          <summary>
            <span class="topic-num">${ti + 1}</span>
            <span class="topic-name">${esc(t.name)}</span>
            <span class="topic-pct">${p}%</span>
          </summary>
          ${progressBar(p, 'thin')}
          <div class="muted small">${st.done} из ${st.n} пройдено${st.repeat ? ` · повторить: ${st.repeat}` : ''}</div>
          <ul class="subs">
            ${subs.map(({ sub, i, rec }) => `
              <li class="${rec.done ? 'done' : ''} ${rec.mark === 'repeat' ? 'repeat' : ''}">
                <button class="check ${rec.done ? 'on' : ''}" data-sub="${esc(subKey(t.id, i))}" data-act="done"
                  aria-pressed="${!!rec.done}" aria-label="Пройдено: ${esc(subName(sub))}">${rec.done ? '✓' : ''}</button>
                <span class="sub-name">${esc(subName(sub))}</span>
                <span class="sub-marks">
                  <button class="pill ${rec.mark === 'ok' ? 'ok on' : ''}" data-sub="${esc(subKey(t.id, i))}" data-act="ok">Понял</button>
                  <button class="pill ${rec.mark === 'repeat' ? 'warn on' : ''}" data-sub="${esc(subKey(t.id, i))}" data-act="repeat">Повторить</button>
                </span>
              </li>`).join('')}
          </ul>
        </details>`;
      }).join('')}
      ${onlyRepeat && !allRepeat ? '<p class="muted center pad">Нет подтем с пометкой «надо повторить».</p>' : ''}
    `;
  }

  el.addEventListener('click', (e) => {
    const f = e.target.closest('[data-filter]');
    if (f) { onlyRepeat = f.dataset.filter === 'repeat'; render(); return; }
    const b = e.target.closest('[data-sub]');
    if (!b) return;
    const key = b.dataset.sub, act = b.dataset.act;
    store.update((s) => {
      const r = { ...(s.subtopics[key] || {}) };
      if (act === 'done') r.done = !r.done;
      else {
        r.mark = r.mark === act ? undefined : act;
        if (act === 'ok' && r.mark) r.done = true; // «понял» — значит, пройдено
      }
      if (!r.done && !r.mark) delete s.subtopics[key];
      else s.subtopics[key] = r;
    });
    render();
  });
  el.addEventListener('toggle', (e) => {
    const d = e.target.closest?.('details[data-topic]');
    if (!d || onlyRepeat) return;
    if (d.open) openTopics.add(d.dataset.topic); else openTopics.delete(d.dataset.topic);
  }, true);

  render();
  if (wanted.length) {
    const opened = wanted.map((id) => el.querySelector(`details[data-topic="${id}"]`)).filter(Boolean);
    opened.forEach((d) => d.classList.add('flash'));
    const first = el.querySelector('details.topic.flash'); // первая из нужных по порядку на экране
    requestAnimationFrame(() => first?.scrollIntoView({ block: 'start' }));
  }
}
