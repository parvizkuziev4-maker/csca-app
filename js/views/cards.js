// Экран «Карточки»: тренировка (с ответом и решением сразу) и режим «Экзамен» (48 вопросов, 60 минут).
// Правильные ответы и решения берутся только из cards.json.
import * as store from '../store.js';
import { esc, imageUrl, toast, pct } from '../ui.js';

const LETTERS = ['A', 'B', 'C', 'D'];
const EXAM_MINUTES = 60;

// Состояние экрана живёт между переключениями вкладок
const st = {
  filter: 'all',   // 'all' | 'mistakes' | 'mistakes:<id экзамена>' | id экзамена
  mode: 'menu',    // 'menu' | 'train' | 'exam' | 'examResult'
  order: [],       // id карточек для тренировки
  pos: 0,
  picked: null,    // выбранный вариант в тренировке
  exam: null,      // { examId, ids, answers: {}, pos, endsAt }
  lastResult: null,
};

const answerOf = (card) => String(card.answer).trim().toUpperCase();

export default function cards(el, ctx, params = {}) {
  const byId = ctx.cardsById;
  let timer = null;
  const examName = (id) => ctx.exams.find((x) => String(x.id) === String(id))?.name || String(id);
  // Переход со страницы «Результаты» → сразу стопка ошибок
  try {
    if (sessionStorage.getItem('csca-filter')) {
      st.filter = sessionStorage.getItem('csca-filter');
      sessionStorage.removeItem('csca-filter');
      if (st.mode === 'train' || st.mode === 'examResult') st.mode = 'menu';
    }
  } catch { /* ignore */ }

  function filtered() {
    const s = store.get();
    if (st.filter === 'all') return ctx.cards;
    if (st.filter === 'mistakes') return ctx.cards.filter((c) => s.mistakes[String(c.id)]);
    if (st.filter.startsWith('mistakes:')) {
      const ex = st.filter.slice(9);
      return ctx.cards.filter((c) => s.mistakes[String(c.id)] && String(c.exam) === ex);
    }
    return ctx.cards.filter((c) => String(c.exam) === st.filter);
  }

  function render() {
    clearInterval(timer);
    if (st.mode === 'train') return renderTrain();
    if (st.mode === 'exam') return renderExam();
    if (st.mode === 'examResult') return renderExamResult();
    renderMenu();
  }

  // ---------- Меню ----------
  function renderMenu() {
    const s = store.get();
    const mistakesCount = Object.keys(s.mistakes).filter((id) => byId.has(id)).length;
    const list = filtered();
    el.innerHTML = `
      <section class="card">
        <h2>Тренировка</h2>
        <label class="field">
          <span>Какие карточки</span>
          <select id="filter">
            <option value="all" ${st.filter === 'all' ? 'selected' : ''}>Все экзамены (${ctx.cards.length})</option>
            <option value="mistakes" ${st.filter === 'mistakes' ? 'selected' : ''}>Стопка ошибок (${mistakesCount})</option>
            ${st.filter.startsWith('mistakes:') ? `<option value="${esc(st.filter)}" selected>Стопка ошибок: ${esc(examName(st.filter.slice(9)))} (${list.length})</option>` : ''}
            ${ctx.exams.map((x) => `<option value="${esc(x.id)}" ${st.filter === String(x.id) ? 'selected' : ''}>${esc(x.name)} (${x.count})</option>`).join('')}
          </select>
        </label>
        <div class="btn-row">
          <button class="btn primary wide" data-act="train" ${list.length ? '' : 'disabled'}>Начать по порядку</button>
          <button class="btn wide" data-act="train-shuffle" ${list.length ? '' : 'disabled'}>Вперемешку</button>
        </div>
        ${!list.length && st.filter.startsWith('mistakes') ? '<p class="muted">Стопка ошибок пуста — отлично!</p>' : ''}
        <p class="muted small">Ошибка → карточка попадает в стопку ошибок. 3 верных ответа подряд → уходит из стопки.</p>
      </section>

      <section class="card">
        <h2>Режим «Экзамен»</h2>
        <p class="muted small">48 вопросов одного экзамена, ${EXAM_MINUTES} минут, без подсказок. В конце — баллы и разбор ошибок.</p>
        <div class="exam-grid">
          ${ctx.exams.map((x) => {
            const best = s.exams.filter((r) => String(r.examId) === String(x.id));
            const last = best[best.length - 1];
            return `<button class="btn exam-btn" data-exam="${esc(x.id)}">
              <b>${esc(x.name)}</b>
              <span class="muted small">${last ? `последний: ${last.score}/${last.total}` : 'ещё не решали'}</span>
            </button>`;
          }).join('')}
        </div>
        ${st.exam ? `<button class="btn primary wide" data-act="resume">Продолжить начатый экзамен</button>` : ''}
      </section>`;
  }

  // ---------- Тренировка ----------
  function renderTrain() {
    const id = st.order[st.pos];
    const card = byId.get(id);
    if (!card) { st.mode = 'menu'; return render(); }
    const s = store.get();
    const rec = s.cards[id] || { correct: 0, wrong: 0, streak: 0 };
    const correct = answerOf(card);
    const answered = st.picked !== null;
    const inMistakes = !!s.mistakes[id];

    el.innerHTML = `
      <div class="train-top">
        <button class="btn ghost" data-act="menu">‹ Назад</button>
        <span class="muted">${st.pos + 1} / ${st.order.length}</span>
      </div>
      <section class="card qcard">
        <div class="row between small muted">
          <span>${esc(card.exam_name)} · вопрос ${esc(card.number)}</span>
          <span title="Сколько раз решено без ошибки">✓ ${rec.correct}${rec.wrong ? ` · ✗ ${rec.wrong}` : ''}</span>
        </div>
        ${inMistakes ? `<div class="mist-flag">В стопке ошибок · верно подряд: ${rec.streak} из 3</div>` : ''}
        <img class="qimg" src="${esc(imageUrl(card))}" alt="Вопрос ${esc(card.number)}" loading="eager">
        <div class="answers">
          ${LETTERS.map((L) => {
            let cls = '';
            if (answered) {
              if (L === correct) cls = 'right';
              else if (L === st.picked) cls = 'wrong';
              else cls = 'dim';
            }
            return `<button class="ans ${cls}" data-pick="${L}" ${answered ? 'disabled' : ''}>${L}</button>`;
          }).join('')}
        </div>
        ${answered ? `
          <div class="verdict ${st.picked === correct ? 'ok' : 'bad'}">
            ${st.picked === correct ? 'Верно!' : `Неверно. Правильный ответ: <b>${correct}</b>`}
          </div>
          ${solution(card)}
        ` : ''}
      </section>
      <div class="btn-row sticky-actions">
        <button class="btn" data-act="prev" ${st.pos === 0 ? 'disabled' : ''}>‹ Пред.</button>
        <button class="btn ${answered ? 'primary' : ''}" data-act="next">${st.pos === st.order.length - 1 ? 'Готово' : answered ? 'Дальше ›' : 'Пропустить ›'}</button>
      </div>`;
  }

  // ---------- Экзамен ----------
  // count — сколько первых вопросов (по номеру), minutes — таймер
  function startExam(examId, count = 48, minutes = EXAM_MINUTES) {
    const ids = ctx.cards.filter((c) => String(c.exam) === String(examId))
      .sort((a, b) => Number(a.number) - Number(b.number)).map((c) => String(c.id))
      .slice(0, count);
    st.exam = { examId, ids, answers: {}, pos: 0, minutes, endsAt: Date.now() + minutes * 60000 };
    st.mode = 'exam';
    render();
  }

  function renderExam() {
    const ex = st.exam;
    if (Date.now() >= ex.endsAt) return finishExam(true);
    const id = ex.ids[ex.pos];
    const card = byId.get(id);
    const answeredCount = Object.keys(ex.answers).length;
    el.innerHTML = `
      <div class="exam-bar">
        <span id="exam-timer" class="timer"></span>
        <span class="muted">${answeredCount}/${ex.ids.length} отвечено</span>
        <button class="btn small danger" data-act="finish">Завершить</button>
      </div>
      <section class="card qcard">
        <div class="small muted">${esc(card.exam_name)} · вопрос ${esc(card.number)} (${ex.pos + 1} из ${ex.ids.length}) · ${ex.minutes || EXAM_MINUTES} мин</div>
        <img class="qimg" src="${esc(imageUrl(card))}" alt="Вопрос ${esc(card.number)}">
        <div class="answers">
          ${LETTERS.map((L) => `<button class="ans ${ex.answers[id] === L ? 'sel' : ''}" data-xpick="${L}">${L}</button>`).join('')}
        </div>
      </section>
      <div class="btn-row sticky-actions">
        <button class="btn" data-act="xprev" ${ex.pos === 0 ? 'disabled' : ''}>‹ Пред.</button>
        <button class="btn primary" data-act="xnext">${ex.pos === ex.ids.length - 1 ? 'К списку' : 'Дальше ›'}</button>
      </div>
      <section class="card">
        <div class="small muted">Перейти к вопросу:</div>
        <div class="qgrid">
          ${ex.ids.map((qid, i) => `<button class="${i === ex.pos ? 'cur' : ''} ${ex.answers[qid] ? 'has' : ''}" data-jump="${i}">${i + 1}</button>`).join('')}
        </div>
      </section>`;
    const tick = () => {
      const left = ex.endsAt - Date.now();
      if (left <= 0) { finishExam(true); return; }
      const m = Math.floor(left / 60000), sec = Math.floor((left % 60000) / 1000);
      const t = el.querySelector('#exam-timer');
      if (t) { t.textContent = `⏱ ${m}:${String(sec).padStart(2, '0')}`; t.classList.toggle('low', left < 5 * 60000); }
    };
    tick();
    timer = setInterval(tick, 1000);
  }

  function finishExam(timeUp = false) {
    clearInterval(timer);
    const ex = st.exam;
    if (!ex) return;
    const wrongIds = [];
    let score = 0;
    for (const id of ex.ids) {
      const ok = ex.answers[id] === answerOf(byId.get(id));
      if (ok) score++; else wrongIds.push(id);
      store.recordAnswer(id, ok); // ошибки (и пропуски) уходят в стопку
    }
    const exam = ctx.exams.find((x) => String(x.id) === String(ex.examId));
    const result = {
      examId: ex.examId, at: Date.now(),
      examName: (exam?.name || String(ex.examId)) + (ex.ids.length < (exam?.count || 48) ? ` (вопросы 1–${ex.ids.length}, ${ex.minutes} мин)` : ''),
      score, total: ex.ids.length, answers: ex.answers, wrongIds,
      minutes: Math.min(ex.minutes || EXAM_MINUTES, Math.round((Date.now() - (ex.endsAt - (ex.minutes || EXAM_MINUTES) * 60000)) / 60000)),
    };
    store.update((s) => { s.exams.push(result); });
    st.lastResult = result;
    st.exam = null;
    st.mode = 'examResult';
    if (timeUp) toast('Время вышло!');
    render();
  }

  function renderExamResult() {
    const r = st.lastResult;
    if (!r) { st.mode = 'menu'; return render(); }
    el.innerHTML = `
      <section class="card center">
        <div class="muted">${esc(r.examName)}</div>
        <div class="score">${r.score}<span>/${r.total}</span></div>
        <div class="big-pct">${pct(r.score, r.total)}%</div>
        <p class="muted small">Время: ${r.minutes} мин · Ошибок: ${r.wrongIds.length} (добавлены в стопку ошибок)</p>
        <button class="btn primary wide" data-act="menu">Готово</button>
      </section>
      ${r.wrongIds.length ? `<h2 class="section-h">Ошибки и решения</h2>` : '<p class="center pad">Без ошибок!</p>'}
      ${r.wrongIds.map((id) => {
        const c = byId.get(id);
        const mine = r.answers[id];
        return `<section class="card qcard">
          <div class="small muted">Вопрос ${esc(c.number)}</div>
          <img class="qimg" src="${esc(imageUrl(c))}" alt="Вопрос ${esc(c.number)}" loading="lazy">
          <div class="verdict bad">Ваш ответ: <b>${mine || '—'}</b> · Правильный: <b>${answerOf(c)}</b></div>
          ${solution(c)}
        </section>`;
      }).join('')}`;
  }

  // ---------- События ----------
  el.addEventListener('change', (e) => {
    if (e.target.id === 'filter') { st.filter = e.target.value; render(); }
  });

  el.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    const act = t.dataset.act;

    if (act === 'train' || act === 'train-shuffle') {
      st.order = filtered().map((c) => String(c.id));
      if (act === 'train-shuffle') shuffle(st.order);
      st.pos = 0; st.picked = null; st.mode = 'train';
      return render();
    }
    if (act === 'menu') { st.mode = 'menu'; return render(); }
    if (t.dataset.pick && st.picked === null) {
      const id = st.order[st.pos];
      st.picked = t.dataset.pick;
      store.recordAnswer(id, st.picked === answerOf(byId.get(id)));
      return render();
    }
    if (act === 'next' || act === 'prev') {
      if (act === 'next' && st.pos === st.order.length - 1) { st.mode = 'menu'; toast('Подборка пройдена'); return render(); }
      st.pos += act === 'next' ? 1 : -1;
      st.picked = null;
      render();
      return window.scrollTo(0, 0);
    }

    if (t.dataset.exam) {
      if (st.exam && !confirm('Начать заново? Текущий экзамен будет сброшен.')) return;
      return startExam(t.dataset.exam);
    }
    if (act === 'resume') { st.mode = 'exam'; return render(); }
    if (t.dataset.xpick) { st.exam.answers[st.exam.ids[st.exam.pos]] = t.dataset.xpick; return render(); }
    if (act === 'xnext' || act === 'xprev' || t.dataset.jump) {
      const ex = st.exam;
      if (t.dataset.jump) ex.pos = Number(t.dataset.jump);
      else if (act === 'xnext' && ex.pos === ex.ids.length - 1) { el.querySelector('.qgrid')?.scrollIntoView({ behavior: 'smooth' }); return; }
      else ex.pos += act === 'xnext' ? 1 : -1;
      render();
      return window.scrollTo(0, 0);
    }
    if (act === 'finish') {
      const left = st.exam.ids.length - Object.keys(st.exam.answers).length;
      if (confirm(left ? `Без ответа осталось ${left}. Завершить экзамен?` : 'Завершить экзамен?')) finishExam();
    }
  });

  // ---------- Переход из расписания (#cards?…) ----------
  function applyParams(p) {
    const exam = p.exam && ctx.exams.some((x) => String(x.id) === p.exam) ? p.exam : null;
    if (p.exam && !exam) { toast(`Экзамен «${p.exam}» не найден`); return; }

    if (p.filter === 'mistakes') {
      st.filter = exam ? `mistakes:${exam}` : 'mistakes';
      st.order = filtered().map((c) => String(c.id));
      st.pos = 0; st.picked = null;
      st.mode = st.order.length ? 'train' : 'menu';
      if (!st.order.length) toast(exam ? `В стопке ошибок нет вопросов «${examName(exam)}»` : 'Стопка ошибок пуста');
      return;
    }
    if (exam && p.mode === 'exam') {
      const count = Math.max(1, Math.min(48, Number(p.count) || 48));
      const minutes = Math.max(1, Math.min(180, Number(p.minutes) || EXAM_MINUTES));
      // Тот же экзамен уже идёт — продолжаем, а не сбрасываем
      if (st.exam && String(st.exam.examId) === exam && st.exam.ids.length === count && st.exam.minutes === minutes) {
        st.mode = 'exam';
        return;
      }
      if (st.exam && !confirm('Начать новый экзамен? Текущий начатый экзамен будет сброшен.')) { st.mode = 'exam'; return; }
      startExam(exam, count, minutes);
      return;
    }
    if (exam) {
      // Тренировка по порядку с первого нерешённого (ещё ни разу не решён верно) вопроса
      st.filter = exam;
      st.order = filtered().sort((a, b) => Number(a.number) - Number(b.number)).map((c) => String(c.id));
      const s = store.get();
      const first = st.order.findIndex((id) => !(s.cards[id]?.correct > 0));
      st.pos = first === -1 ? 0 : first;
      st.picked = null;
      st.mode = 'train';
      if (first === -1) toast('Все вопросы уже решены — начинаем с первого');
      else if (first > 0) toast(`Продолжаем с вопроса ${first + 1}`);
    }
  }

  if (Object.keys(params).some((k) => k !== 'from')) applyParams(params);
  render(); // render() сам останавливает прошлый таймер, повторный вызов безопасен
  return () => clearInterval(timer);
}

function solution(card) {
  const steps = Array.isArray(card.steps) ? card.steps : [];
  if (!steps.length) return '';
  return `<div class="solution">
    <div class="sol-h">Решение</div>
    <ol>${steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
  </div>`;
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
