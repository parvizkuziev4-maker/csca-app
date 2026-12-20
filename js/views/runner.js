// Прохождение теста (общий экран для «Тем» и «Тетради ошибок»): один вопрос на экране,
// большие кнопки A B C D, сразу видно верно/неверно, решение по шагам, итог со списком ошибок.
import { esc, toast, zoomImage } from '../ui.js';
import {
  loadRun, saveRun, buildTest, replacement, noteAnswer, markNotTopic, scoreRun, saveTopicResult,
  pctOf, passed, grade, quizState, setDayDone, doneDays, sourceOf, answerOf, TEST_SIZE, PASS_PCT, STATUS_RU, topicStatus,
} from '../quiz.js';
import { formatDateRu } from '../time.js';
import { countUp, confetti } from '../fx.js';

const LETTERS = ['A', 'B', 'C', 'D'];
export const imgSrc = (q) => `quiz/${q.image}`;

// Новый тест по темам (дня или одной темы)
export function newTopicRun(data, topicIds, { day = null, home = 'quiz' } = {}) {
  const { ids, slot } = buildTest(data, topicIds, { notTopic: quizState().notTopic });
  const names = topicIds.map((t) => data.topicById.get(t)?.title_en || t);
  return {
    home, kind: 'topic', title: names.join(' + '), topics: topicIds, day,
    ids, slot, pos: 0, answers: {}, finished: false, startedAt: Date.now(),
  };
}

// Перерешать: те же вопросы без влияния на статус темы (только тетрадь ошибок)
export function newRetryRun(ids, { title, home, kind = 'retry' }) {
  return { home, kind, title, topics: [], day: null, ids: [...ids], slot: {}, pos: 0, answers: {}, finished: false, startedAt: Date.now() };
}

export function prefetch(run, data) {
  // Картинки теста грузим заранее: service worker их сохранит, и тест пройдёт даже без интернета
  for (const id of run.ids) { const q = data.qById.get(id); if (q) new Image().src = imgSrc(q); }
}

export function startRun(run, data) {
  saveRun(run);
  prefetch(run, data);
  if (run.ids.length < TEST_SIZE && run.kind === 'topic') toast(`Вопросов нашлось только ${run.ids.length}`);
}

// Рисует текущий тест в el. onExit(where) — когда тест закрыт.
export function mountRun(host, data, onExit) {
  let showSteps = false;
  // Только для анимаций: откуда плавно растёт полоска и был ли тест только что завершён
  let barFrom = 0;
  let justFinished = false;
  // Свой контейнер: когда тест закрыт и экран перерисован, старые обработчики не мешают
  const el = document.createElement('div');
  host.replaceChildren(el);

  function run() { return loadRun(); }

  function render() {
    const r = run();
    if (!r) return onExit();
    // Удалённые из данных вопросы просто пропускаем
    r.ids = r.ids.filter((id) => data.qById.has(id));
    if (r.finished || r.pos >= r.ids.length) return renderResult(r);
    renderQuestion(r);
  }

  function renderQuestion(r) {
    const id = r.ids[r.pos];
    const q = data.qById.get(id);
    const right = answerOf(q);
    const ans = r.answers[id];
    const answered = ans && ans !== 'skip';
    const n = r.ids.length;
    const tid = r.slot?.[id];
    const topicName = tid ? data.topicById.get(tid)?.title_en : data.topicById.get(q.topic)?.title_en;
    el.innerHTML = `
      <div class="qz-head">
        <div class="qz-title">${esc(r.title)}</div>
        <div class="qz-count"><b>${r.pos + 1}</b> / ${n}</div>
      </div>
      <div class="bar thin qz-bar"><div style="transform:scaleX(${barFrom})"></div></div>
      <section class="card qcard qz-card">
        <button class="qz-imgbtn" data-act="zoom" aria-label="Увеличить картинку">
          <img class="qimg" src="${esc(imgSrc(q))}" alt="Вопрос ${esc(sourceOf(q))}" decoding="async">
        </button>
        <div class="qz-src">${esc(sourceOf(q))}${topicName ? ` · ${esc(topicName)}` : ''}<span class="qz-zoomhint">нажми на картинку — увеличится</span></div>
        <div class="answers qz-answers">
          ${LETTERS.map((L) => {
            let cls = 'ans';
            if (answered) cls += L === right ? ' right' : L === ans ? ' wrong' : ' dim';
            return `<button class="${cls}" data-ans="${L}" ${answered ? 'disabled' : ''}>${L}</button>`;
          }).join('')}
        </div>
        ${answered ? `<div class="verdict ${ans === right ? 'ok' : 'bad'}">${ans === right ? '✓ Верно!' : `✗ Неверно. Правильный ответ: <b>${right}</b>`}</div>` : ''}
        ${answered && q.steps?.length ? `
          <button class="btn wide qz-steps-btn" data-act="steps">${showSteps ? 'Скрыть решение' : 'Решение по шагам'}</button>
          ${showSteps ? `<div class="solution"><ol>${q.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol></div>` : ''}` : ''}
        <div class="btn-row">
          ${answered
            ? `<button class="btn primary" data-act="next">${r.pos + 1 >= n ? 'Завершить тест' : 'Дальше →'}</button>`
            : `<button class="btn" data-act="skip">Пропустить</button>`}
        </div>
        <div class="qz-foot">
          ${r.kind === 'topic' && tid ? '<button class="link qz-nottopic" data-act="nottopic">Не та тема</button>' : '<span></span>'}
          <button class="link" data-act="quit">Прервать тест</button>
        </div>
      </section>`;
    // Полоска прогресса плавно дорастает до нового значения
    const to = r.pos / n;
    const bar = el.querySelector('.qz-bar > div');
    requestAnimationFrame(() => { if (bar) bar.style.transform = `scaleX(${to})`; });
    barFrom = to;
  }

  function finish(r) {
    justFinished = true;
    r.finished = true;
    const res = scoreRun(r, data);
    r.result = { score: res.score, total: res.total, byTopic: res.byTopic };
    if (r.kind === 'topic') {
      saveTopicResult(r, res);
      if (r.day && passed(res.score, res.total)) setDayDone(r.day, true);
    }
    saveRun(r);
  }

  function renderResult(r) {
    if (!r.finished) finish(r);
    const { score, total, byTopic } = r.result;
    const p = pctOf(score, total);
    const ok = passed(score, total);
    const g = grade(score, total);
    const need = Math.ceil(total * PASS_PCT / 100);
    const dayDone = r.day && doneDays()[r.day];
    const wrong = r.ids.filter((id) => r.answers[id] !== answerOf(data.qById.get(id)));
    const inBook = Object.keys(quizState().mist).length;
    const topicRows = r.kind === 'topic' ? Object.entries(byTopic).map(([tid, t]) => {
      const st = topicStatus(tid).status;
      const tp = data.topicById.get(tid);
      return `<li class="qz-tres ${st}"><span><b>${esc(tp?.title_en || tid)}</b><br><span class="muted small">${esc(tp?.title_ru || '')}</span></span>
        <span class="qz-tres-r">${t.score} / ${t.total}<br><span class="st-chip ${st}">${STATUS_RU[st]}</span></span></li>`;
    }).join('') : '';
    el.innerHTML = `
      <section class="card center qz-result ${r.kind === 'topic' ? { passed: 'pass', almost: 'almost', repeat: 'fail' }[g] : ''}">
        <div class="muted">${esc(r.title)}</div>
        <div class="score"><b class="score-n">${score}</b> <span>/ ${total}</span></div>
        <div class="big-pct">${p}%</div>
        ${r.kind === 'topic' ? `<div class="qz-verdict">${g === 'passed'
          ? `✓ Тема сдана${r.day ? `. День ${esc(formatDateRu(r.day, false))} отмечен сделанным` : ''}`
          : g === 'almost'
            ? `Почти: перереши ошибки. Для «Сдана» нужно ${need} из ${total}${r.day ? (dayDone ? '. День отмечен сделанным' : ', но день можно отметить сделанным') : ''}`
            : `Повторить: для «Сдана» нужно ${PASS_PCT}% (${need} из ${total})`}</div>`
          : `<div class="qz-verdict">В тетради ошибок сейчас: ${inBook}</div>`}
        ${total < TEST_SIZE && r.kind === 'topic' ? `<p class="muted small">В тесте ${total} вопросов: больше по этой теме нет.</p>` : ''}
      </section>
      ${topicRows ? `<ul class="qz-tlist">${topicRows}</ul>` : ''}
      <div class="btn-col">
        ${r.kind === 'topic' && g === 'repeat' ? '<button class="btn primary" data-act="again">Пройти тест ещё раз</button>' : ''}
        ${wrong.length ? `<button class="btn ${r.kind === 'topic' && g === 'repeat' ? '' : 'primary'}" data-act="retry">Перерешать ошибки (${wrong.length})</button>` : ''}
        ${r.kind === 'topic' && g === 'almost' && r.day && !dayDone ? '<button class="btn ok" data-act="markday">✓ Отметить день сделанным</button>' : ''}
        ${r.kind === 'topic' && g !== 'repeat' ? '<button class="btn" data-act="again">Пройти тест ещё раз</button>' : ''}
        <button class="btn ghost" data-act="close">${r.day ? 'К плану' : 'Готово'}</button>
      </div>
      ${wrong.length ? `
        <h2 class="section-h">Ошибки (${wrong.length})</h2>
        <ul class="qz-errs">${wrong.map((id) => {
          const q = data.qById.get(id);
          const a = r.answers[id];
          return `<li class="card">
            <button class="qz-imgbtn" data-zoom="${esc(id)}"><img class="qz-thumb" src="${esc(imgSrc(q))}" alt="" loading="lazy"></button>
            <div class="small"><span class="muted">${esc(sourceOf(q))}</span> ·
              ${a && a !== 'skip' ? `твой ответ <b class="bad-t">${a}</b>, ` : 'пропущен, '}верно <b class="ok-t">${answerOf(q)}</b></div>
          </li>`;
        }).join('')}</ul>` : ''}`;
    if (justFinished) {
      justFinished = false;
      countUp(el.querySelector('.score-n'), score, 800);
      if (r.kind === 'topic' && g === 'passed') confetti(1500);
    }
  }

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const r = run();
    if (!r) return;
    if (b.dataset.zoom) { const q = data.qById.get(b.dataset.zoom); if (q) zoomImage(imgSrc(q)); return; }
    const id = r.ids[r.pos];
    const act = b.dataset.act;
    if (b.dataset.ans && !r.finished) {
      if (r.answers[id] && r.answers[id] !== 'skip') return;
      const q = data.qById.get(id);
      r.answers[id] = b.dataset.ans;
      noteAnswer(id, b.dataset.ans === answerOf(q));
      saveRun(r);
      showSteps = false;
      render();
      el.querySelector('.qz-answers')?.classList.add('just'); // анимация «верно/неверно» только сразу после ответа
      el.querySelector('.verdict')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      return;
    }
    if (act === 'zoom') { zoomImage(imgSrc(data.qById.get(id))); return; }
    if (act === 'steps') { showSteps = !showSteps; render(); return; }
    if (act === 'skip' || act === 'next') {
      if (act === 'skip') r.answers[id] = 'skip';
      r.pos++;
      showSteps = false;
      if (r.pos >= r.ids.length) finish(r); else saveRun(r);
      render();
      window.scrollTo(0, 0);
      return;
    }
    if (act === 'nottopic') {
      const tid = r.slot[id];
      const name = data.topicById.get(tid)?.title_en || tid;
      if (!confirm(`Убрать этот вопрос из темы «${name}» навсегда?`)) return;
      markNotTopic(tid, id);
      const rep = replacement(data, tid, r.ids, quizState().notTopic);
      delete r.answers[id];
      delete r.slot[id];
      if (rep) { r.ids[r.pos] = rep; r.slot[rep] = tid; new Image().src = imgSrc(data.qById.get(rep)); }
      else r.ids.splice(r.pos, 1);
      if (r.pos >= r.ids.length) finish(r); else saveRun(r);
      toast(rep ? 'Убрал. Вместо него — другой вопрос' : 'Убрал. Вопросов по теме больше нет');
      showSteps = false;
      render();
      return;
    }
    if (act === 'quit') {
      if (!confirm('Прервать тест? Результат не сохранится.')) return;
      saveRun(null);
      onExit(r);
      return;
    }
    if (act === 'again') {
      const nr = newTopicRun(data, r.topics, { day: r.day, home: r.home });
      startRun(nr, data);
      render();
      window.scrollTo(0, 0);
      return;
    }
    if (act === 'retry') {
      const wrong = r.ids.filter((x) => r.answers[x] !== answerOf(data.qById.get(x)));
      startRun(newRetryRun(wrong, { title: `Ошибки: ${r.title}`, home: r.home }), data);
      render();
      window.scrollTo(0, 0);
      return;
    }
    if (act === 'markday') { setDayDone(r.day, true); toast('День отмечен сделанным'); render(); return; }
    if (act === 'close') { saveRun(null); onExit(r); }
  });

  render();
}
