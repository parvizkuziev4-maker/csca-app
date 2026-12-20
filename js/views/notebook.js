// Экран «Тетрадь ошибок»: все вопросы, на которых была ошибка в любом тесте.
// Перерешать — тот же вид, что тест. 2 верных ответа подряд — вопрос уходит из тетради.
import { esc, zoomImage } from '../ui.js';
import { loadQuiz, loadRun, quizState, sourceOf, answerOf } from '../quiz.js';
import { mountRun, newRetryRun, startRun, imgSrc } from './runner.js';

export default function notebook(el) {
  el.innerHTML = '<p class="muted center pad">Загрузка…</p>';
  let alive = true;
  loadQuiz().then((data) => { if (alive) open(data); }).catch(() => {
    el.innerHTML = '<div class="card pad"><h2>Не удалось загрузить вопросы</h2><p>Проверь интернет и открой ещё раз.</p></div>';
  });

  function open(data) {
    const run = loadRun();
    if (run && run.home === 'notebook') return mountRun(el, data, () => list(data));
    list(data);
  }

  function list(data) {
    const mist = quizState().mist;
    const ids = Object.keys(mist).filter((id) => data.qById.has(id)).sort((a, b) => mist[b].at - mist[a].at);
    if (!ids.length) {
      el.innerHTML = `<section class="card center pad">
        <h2>Тетрадь ошибок пуста</h2>
        <p class="muted">Сюда попадают вопросы, на которых ты ошибся в любом тесте. Решил верно 2 раза подряд — вопрос уходит.</p>
        <a class="btn primary" href="#quiz">К темам</a></section>`;
      return;
    }
    // Группируем по темам в порядке списка тем
    const groups = data.topics.map((t) => ({ t, ids: ids.filter((id) => data.qById.get(id).topic === t.id) })).filter((g) => g.ids.length);
    const run = loadRun();
    const busy = run && run.home !== 'notebook' && !run.finished;
    el.innerHTML = `
      <section class="card">
        <h2>Тетрадь ошибок: ${ids.length}</h2>
        <p class="muted small">Перерешай: 2 верных ответа подряд — вопрос уходит из тетради.</p>
        ${busy ? '<p class="small"><a href="#quiz">Сначала закончи начатый тест →</a></p>' : ''}
        <button class="btn primary wide" data-all>Перерешать все (${ids.length})</button>
      </section>
      ${groups.map((g) => `
        <h2 class="section-h">${esc(g.t.title_en)} <span class="muted small">· ${esc(g.t.title_ru)} · ${g.ids.length}</span></h2>
        <button class="btn small" data-topic="${esc(g.t.id)}">Перерешать эту тему (${g.ids.length})</button>
        <ul class="qz-errs">${g.ids.map((id) => {
          const q = data.qById.get(id);
          const m = mist[id];
          return `<li class="card">
            <button class="qz-imgbtn" data-zoom="${esc(id)}"><img class="qz-thumb" src="${esc(imgSrc(q))}" alt="" loading="lazy"></button>
            <div class="small"><span class="muted">${esc(sourceOf(q))}</span> · верно <b class="ok-t">${answerOf(q)}</b> ·
              ошибок: ${m.n || 1} · подряд верно: ${m.streak || 0} из 2</div>
          </li>`;
        }).join('')}</ul>`).join('')}`;

    el.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.zoom) return zoomImage(imgSrc(data.qById.get(b.dataset.zoom)));
      let pick = null, title = 'Тетрадь ошибок';
      if (b.hasAttribute('data-all')) pick = ids;
      if (b.dataset.topic) { pick = ids.filter((id) => data.qById.get(id).topic === b.dataset.topic); title = `Ошибки: ${data.topicById.get(b.dataset.topic).title_en}`; }
      if (!pick) return;
      const cur = loadRun();
      if (cur && !cur.finished && cur.home !== 'notebook' && Object.keys(cur.answers).length
        && !confirm(`Сейчас идёт тест «${cur.title}». Прервать его и перерешивать ошибки?`)) return;
      el.onclick = null;
      startRun(newRetryRun(pick, { title, home: 'notebook', kind: 'notebook' }), data);
      window.scrollTo(0, 0);
      mountRun(el, data, () => list(data));
    };
  }

  return () => { alive = false; };
}
