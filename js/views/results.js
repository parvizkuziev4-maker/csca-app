// Экран «Результаты»: баллы пробных экзаменов (таблица + график) и состав стопки ошибок.
import * as store from '../store.js';
import { esc, pct } from '../ui.js';

const dateFmt = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Asia/Dushanbe', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
});

export default function results(el, ctx) {
  function render() {
    const s = store.get();
    const runs = [...s.exams].sort((a, b) => a.at - b.at);
    const mistakeIds = Object.keys(s.mistakes).filter((id) => ctx.cardsById.has(id));
    const byExam = ctx.exams.map((x) => ({
      ...x, n: mistakeIds.filter((id) => String(ctx.cardsById.get(id).exam) === String(x.id)).length,
    }));
    const practiced = Object.values(s.cards).filter((c) => c.correct + c.wrong > 0).length;

    el.innerHTML = `
      <section class="card">
        <h2>Пробные экзамены</h2>
        ${runs.length ? chart(runs) : '<p class="muted">Пока нет результатов. Решите экзамен во вкладке «Карточки» → «Режим Экзамен».</p>'}
      </section>

      ${runs.length ? `
      <section class="card table-wrap">
        <table class="tbl">
          <thead><tr><th>Дата</th><th>Экзамен</th><th>Баллы</th><th>%</th></tr></thead>
          <tbody>
            ${runs.slice().reverse().map((r) => `
              <tr><td>${dateFmt.format(r.at)}</td><td>${esc(r.examName)}</td>
              <td><b>${r.score}</b>/${r.total}</td><td>${pct(r.score, r.total)}%</td></tr>`).join('')}
          </tbody>
        </table>
      </section>` : ''}

      <section class="card">
        <div class="row between">
          <h2>Стопка ошибок</h2>
          <div class="big-pct">${mistakeIds.length}</div>
        </div>
        <ul class="mist-list">
          ${byExam.map((x) => `
            <li><span>${esc(x.name)}</span>
              <span class="mist-bar"><span style="width:${pct(x.n, x.count)}%"></span></span>
              <b>${x.n}</b></li>`).join('')}
        </ul>
        <p class="muted small">Карточек решено хотя бы раз: ${practiced} из ${ctx.cards.length}.</p>
        ${mistakeIds.length ? '<a class="btn primary wide" href="#cards" data-mistakes>Тренировать стопку ошибок</a>' : ''}
      </section>`;
  }

  el.addEventListener('click', (e) => {
    if (e.target.closest('[data-mistakes]')) {
      // Открыть карточки сразу с фильтром «стопка ошибок»
      sessionStorage.setItem('csca-filter', 'mistakes');
    }
  });

  render();
}

// Простой SVG-график: баллы (из 48) по датам
function chart(runs) {
  const W = 600, H = 300, P = { l: 48, r: 20, t: 30, b: 40 };
  const max = Math.max(...runs.map((r) => r.total), 48);
  const n = runs.length;
  const x = (i) => P.l + (n === 1 ? (W - P.l - P.r) / 2 : (i * (W - P.l - P.r)) / (n - 1));
  const y = (v) => P.t + (1 - v / max) * (H - P.t - P.b);
  const grid = [0, 12, 24, 36, 48].filter((v) => v <= max);
  const pts = runs.map((r, i) => `${x(i)},${y(r.score)}`).join(' ');
  const shortDate = new Intl.DateTimeFormat('ru-RU', { timeZone: 'Asia/Dushanbe', day: 'numeric', month: 'numeric' });
  const every = Math.ceil(n / 6);
  return `
    <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="График баллов за пробные экзамены">
      ${grid.map((v) => `<line x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}" class="grid"/>
        <text x="${P.l - 6}" y="${y(v) + 7}" text-anchor="end" class="axis">${v}</text>`).join('')}
      ${n > 1 ? `<polyline points="${pts}" class="line"/>` : ''}
      ${runs.map((r, i) => `<circle cx="${x(i)}" cy="${y(r.score)}" r="8" class="dot"><title>${esc(r.examName)}: ${r.score}/${r.total}</title></circle>
        ${i % every === 0 || i === n - 1 ? `<text x="${x(i)}" y="${H - 10}" text-anchor="middle" class="axis">${shortDate.format(r.at)}</text>` : ''}
        ${n <= 12 ? `<text x="${x(i)}" y="${y(r.score) - 16}" text-anchor="middle" class="val">${r.score}</text>` : ''}`).join('')}
    </svg>`;
}
