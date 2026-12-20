// Экран «Темы»: прогресс по 25 темам и тест на 30 вопросов по любой теме в любой день.
// #quiz?day=2026-12-21 — тест дня из плана; #quiz?topic=sets — тест одной темы.
import { esc } from '../ui.js';
import { loadQuiz, loadRun, saveRun, quizState, topicStatus, STATUS_RU, pctOf } from '../quiz.js';
import { mountRun, newTopicRun, startRun } from './runner.js';
import { formatDateRu } from '../time.js';

const dateOf = (ms) => new Date(ms).toISOString().slice(0, 10);

export default function quiz(el, ctx, params = {}) {
  el.innerHTML = '<p class="muted center pad">Загрузка вопросов…</p>';
  let alive = true;
  loadQuiz().then((data) => { if (alive) open(data); }).catch(() => {
    el.innerHTML = '<div class="card pad"><h2>Не удалось загрузить вопросы</h2><p>Нужен интернет при первом открытии теста. Попробуй ещё раз.</p></div>';
  });

  function open(data) {
    let topics = null, day = null;
    if (params.day && data.days[params.day]) { topics = data.days[params.day]; day = params.day; }
    else if (params.topic && data.topicById.has(params.topic)) topics = [params.topic];
    // Адрес без параметров: обновление страницы не начнёт тест заново
    if (params.day || params.topic) history.replaceState(null, '', '#quiz');
    if (topics) {
      const cur = loadRun();
      const same = cur && !cur.finished && cur.kind === 'topic' && cur.day === day && cur.topics.join() === topics.join();
      if (!same) {
        if (cur && !cur.finished && Object.keys(cur.answers).length && !confirm(`Сейчас идёт тест «${cur.title}». Начать новый вместо него?`)) {
          // оставляем старый
        } else startRun(newTopicRun(data, topics, { day, home: 'quiz' }), data);
      }
    }
    const run = loadRun();
    if (run && run.home === 'quiz') return mountRun(el, data, (r) => {
      if (r?.day) location.hash = '#plan'; else list(data);
    });
    list(data);
  }

  function list(data) {
    const s = quizState();
    const st = data.topics.map((t) => ({ t, ...topicStatus(t.id, s) }));
    const nPass = st.filter((x) => x.status === 'passed').length;
    const nRep = st.filter((x) => x.status === 'repeat').length;
    const nAlm = st.filter((x) => x.status === 'almost').length;
    const run = loadRun();
    const otherRun = run && run.home !== 'quiz' && !run.finished;
    el.innerHTML = `
      <section class="card">
        <h2>Прогресс по темам</h2>
        <div class="qz-sum"><span class="st-chip passed">Сдано: ${nPass}</span><span class="st-chip almost">Почти: ${nAlm}</span><span class="st-chip repeat">Повторить: ${nRep}</span><span class="st-chip none">Не начато: ${data.topics.length - nPass - nRep - nAlm}</span></div>
        <div class="bar"><div style="width:${pctOf(nPass, data.topics.length)}%"></div></div>
        <p class="muted small">Тест — 30 вопросов: сначала настоящие экзамены, потом пробные. 27 из 30 (90%) — тема сдана, 24–26 — почти.</p>
        ${otherRun ? '<p class="small"><a href="#notebook">Идёт перерешивание ошибок — продолжить →</a></p>' : ''}
      </section>
      <div class="qz-topics">
        ${st.map(({ t, status, best, last, tries }, i) => `
          <details class="card qz-topic ${status}">
            <summary>
              <span class="topic-num">${i + 1}</span>
              <span class="topic-name"><b>${esc(t.title_en)}</b><span class="muted small">${esc(t.title_ru)}</span></span>
              <span class="st-chip ${status}">${best ? `${pctOf(best.score, best.total)}%` : STATUS_RU[status]}</span>
            </summary>
            <div class="qz-topic-body">
              ${best ? `<p class="small">Лучший результат: <b>${best.score} / ${best.total}</b> (${pctOf(best.score, best.total)}%) · ${STATUS_RU[status]}<br>
                Последний тест: ${esc(formatDateRu(dateOf(last.at), false))}, ${last.score} / ${last.total} · попыток: ${tries}</p>`
                : '<p class="small muted">Тест ещё не проходил.</p>'}
              <p class="small muted">Вопросов по теме: ${t.count}${t.pool_count > t.count ? ` (+ ${t.pool_count - t.count} из близких тем)` : ''}</p>
              <a class="btn primary wide" href="#quiz?topic=${esc(t.id)}">Начать тест (30 вопросов)</a>
            </div>
          </details>`).join('')}
      </div>`;
  }

  return () => { alive = false; };
}
