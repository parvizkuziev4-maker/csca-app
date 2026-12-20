// Тесты по темам: данные из quiz/quiz.json, сборка теста на 30 вопросов, результаты,
// тетрадь ошибок и пометки «не та тема». Всё хранится в localStorage (всегда в try/catch).
// Модуль без DOM — его же использует проверка tools/quiz-check.mjs.

export const TEST_SIZE = 30;
export const PASS_PCT = 80;           // 24 из 30
export const DONE_KEY = 'csca-done';  // отметки дней плана — тот же ключ, что в plan.html
const KEY = 'csca-quiz-v1';
const RUN_KEY = 'csca-quiz-run';

// ---------- Хранилище ----------
function read(key, fallback) {
  try { const v = JSON.parse(localStorage.getItem(key)); return v && typeof v === 'object' ? v : fallback; } catch { return fallback; }
}
function write(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch { /* память переполнена или запрещена — приложение работает дальше */ }
}

function emptyQuiz() {
  return {
    results: {},   // { topicId: [{ at, score, total, day }] } — последние тесты по теме
    tests: [],     // [{ at, title, topics, day, score, total }] — все тесты подряд
    mist: {},      // { qid: { streak, at, n } } — тетрадь ошибок
    notTopic: {},  // { 'topicId|qid': 1 } — «не та тема»
  };
}

export function quizState() {
  const s = read(KEY, null);
  const base = emptyQuiz();
  if (!s) return base;
  for (const k of Object.keys(base)) if (!s[k] || typeof s[k] !== typeof base[k] || Array.isArray(s[k]) !== Array.isArray(base[k])) s[k] = base[k];
  return s;
}
export function updateQuiz(fn) {
  const s = quizState();
  fn(s);
  write(KEY, s);
  return s;
}
export function resetQuiz() { write(KEY, null); write(RUN_KEY, null); }

export function doneDays() { return read(DONE_KEY, {}); }
export function setDayDone(date, on) {
  const d = doneDays();
  if (on) d[date] = 1; else delete d[date];
  write(DONE_KEY, d);
}

export function loadRun() { return read(RUN_KEY, null); }
export function saveRun(run) { write(RUN_KEY, run); }

// ---------- Данные ----------
let dataPromise = null;
export function loadQuiz() {
  if (!dataPromise) {
    dataPromise = fetch('quiz/quiz.json').then((r) => {
      if (!r.ok) throw new Error('quiz/quiz.json');
      return r.json();
    }).then(indexQuiz).catch((e) => { dataPromise = null; throw e; });
  }
  return dataPromise;
}

export function indexQuiz(data) {
  const topics = data.topics || [];
  const questions = data.questions || [];
  return {
    topics,
    days: data.days || {},
    questions,
    topicById: new Map(topics.map((t) => [t.id, t])),
    qById: new Map(questions.map((q) => [q.id, q])),
  };
}

// «Ноябрь 2026, №15» или «Mock Test #7, №12»
export function sourceOf(q) { return `${q.exam_name}, №${q.number}`; }
export const answerOf = (q) => String(q.answer).trim().toUpperCase();

function shuffle(arr, rnd = Math.random) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Сборка теста. topicIds — темы дня (одна или две).
// На каждую тему поровну (30 или 15+15). Сначала настоящие экзамены, потом пробные,
// потом другие темы из её pool. Вариантов на картинке не трогаем — меняется только порядок вопросов.
export function buildTest(data, topicIds, { size = TEST_SIZE, notTopic = {}, rnd = Math.random } = {}) {
  const ids = topicIds.filter((id) => data.topicById.has(id));
  const used = new Set();
  const slot = {};   // qid → тема, для которой взят вопрос
  const picked = [];
  const quotas = ids.map((_, i) => Math.floor(size / ids.length) + (i < size % ids.length ? 1 : 0));

  const candidates = (tid) => {
    const t = data.topicById.get(tid);
    const pool = [tid, ...(t.pool || []).filter((p) => p !== tid)];
    const ok = (q) => !used.has(q.id) && !notTopic[`${tid}|${q.id}`];
    const list = [];
    for (const p of pool) {
      const own = data.questions.filter((q) => q.topic === p && ok(q));
      list.push(...shuffle(own.filter((q) => q.source === 'real'), rnd), ...shuffle(own.filter((q) => q.source !== 'real'), rnd));
    }
    return list;
  };

  ids.forEach((tid, i) => {
    for (const q of candidates(tid)) {
      if (picked.filter((id) => slot[id] === tid).length >= quotas[i]) break;
      if (used.has(q.id)) continue;
      used.add(q.id); slot[q.id] = tid; picked.push(q.id);
    }
  });
  return { ids: shuffle(picked, rnd), slot, short: picked.length < size };
}

// Замена вопроса, убранного кнопкой «Не та тема»: следующий подходящий из той же темы/pool
export function replacement(data, tid, usedIds, notTopic) {
  const t = data.topicById.get(tid);
  if (!t) return null;
  const used = new Set(usedIds);
  for (const p of [tid, ...(t.pool || []).filter((x) => x !== tid)]) {
    const own = data.questions.filter((q) => q.topic === p && !used.has(q.id) && !notTopic[`${tid}|${q.id}`]);
    const real = own.filter((q) => q.source === 'real');
    const list = real.length ? real : own;
    if (list.length) return list[Math.floor(Math.random() * list.length)].id;
  }
  return null;
}

// ---------- Ответы и результаты ----------

// Любой ответ в любом режиме: ошибка → в тетрадь; 2 верных подряд → из тетради.
export function noteAnswer(qid, correct) {
  updateQuiz((s) => {
    const m = s.mist[qid];
    if (!correct) s.mist[qid] = { streak: 0, at: Date.now(), n: (m?.n || 0) + 1 };
    else if (m) {
      m.streak = (m.streak || 0) + 1;
      if (m.streak >= 2) delete s.mist[qid];
    }
  });
}

export function markNotTopic(tid, qid) {
  updateQuiz((s) => { s.notTopic[`${tid}|${qid}`] = 1; });
}

// Итог теста по темам: по каждой теме — свой счёт (при двух темах — из своих 15 вопросов).
export function scoreRun(run, data) {
  let score = 0;
  const byTopic = {};
  for (const id of run.ids) {
    const tid = run.slot?.[id];
    const ok = run.answers[id] != null && run.answers[id] === answerOf(data.qById.get(id));
    if (ok) score++;
    if (tid) {
      byTopic[tid] = byTopic[tid] || { score: 0, total: 0 };
      byTopic[tid].total++;
      if (ok) byTopic[tid].score++;
    }
  }
  return { score, total: run.ids.length, byTopic };
}

export const pctOf = (score, total) => (total ? Math.round((score / total) * 100) : 0);
export const passed = (score, total) => total > 0 && score / total >= PASS_PCT / 100;

export function saveTopicResult(run, res) {
  const at = Date.now();
  updateQuiz((s) => {
    for (const [tid, r] of Object.entries(res.byTopic)) {
      const list = s.results[tid] || (s.results[tid] = []);
      list.push({ at, score: r.score, total: r.total, day: run.day || null });
      if (list.length > 30) list.splice(0, list.length - 30);
    }
    s.tests.push({ at, title: run.title, topics: run.topics, day: run.day || null, score: res.score, total: res.total });
    if (s.tests.length > 200) s.tests.splice(0, s.tests.length - 200);
  });
}

// Статус темы: none (серая) | repeat (оранжевая) | passed (зелёная) — по лучшему результату
export function topicStatus(tid, s = quizState()) {
  const list = s.results[tid] || [];
  if (!list.length) return { status: 'none', best: null, last: null, tries: 0 };
  const best = list.reduce((a, b) => (b.score / b.total > a.score / a.total ? b : a));
  const last = list[list.length - 1];
  return { status: passed(best.score, best.total) ? 'passed' : 'repeat', best, last, tries: list.length };
}

export const STATUS_RU = { none: 'Не начата', repeat: 'Повторить', passed: 'Сдана' };
