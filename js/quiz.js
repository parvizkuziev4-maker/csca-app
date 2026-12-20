// ПРАВИЛО: не менять ключи и формат без миграции — у пользователей хранится прогресс.
// Ключи csca-quiz-v1, csca-quiz-run, csca-done никогда не переименовывать и не удалять.
// Новое поле или другой формат → поднять QUIZ_DATA_VERSION и дописать шаг в MIGRATIONS.
//
// Тесты по темам: данные из quiz/quiz.json, сборка теста на 30 вопросов, результаты,
// тетрадь ошибок и пометки «не та тема». Всё хранится в localStorage (всегда в try/catch).
// Модуль без DOM — его же использует проверка tools/quiz-check.mjs.
import { readJSON, writeJSON, backup, backupKey, isPlainObject } from './safe-storage.js';

export const TEST_SIZE = 30;
export const PASS_PCT = 90;           // 27 из 30 — «Сдана»
export const ALMOST_PCT = 80;         // 24–26 из 30 — «Почти»
export const DONE_KEY = 'csca-done';  // отметки дней плана — тот же ключ, что в plan.html
const KEY = 'csca-quiz-v1';
const RUN_KEY = 'csca-quiz-run';

// ---------- Хранилище ----------
export const QUIZ_DATA_VERSION = 1;
// Шаг миграции: из версии N в N+1. Данные только дополняются/переносятся, не стираются.
const MIGRATIONS = {
  // 0 → 1: первая версия без номера; формат тот же, просто ставим номер
  0: (s) => { s.v = 1; return s; },
};

function emptyQuiz() {
  return {
    v: QUIZ_DATA_VERSION,
    results: {},   // { topicId: [{ at, score, total, day }] } — последние тесты по теме
    tests: [],     // [{ at, title, topics, day, score, total }] — все тесты подряд
    mist: {},      // { qid: { streak, at, n } } — тетрадь ошибок
    notTopic: {},  // { 'topicId|qid': 1 } — «не та тема»
  };
}

// Миграции + проверка полей. Если что-то пришлось исправить — сначала копия в csca-backup-<дата>.
export function normalizeQuiz(s) {
  let changed = false;
  let ver = Number.isInteger(s.v) ? s.v : 0;
  if (ver < QUIZ_DATA_VERSION) {
    backup(`csca-quiz-v1: перед миграцией с версии ${ver}`, { [KEY]: JSON.stringify(s) });
    while (ver < QUIZ_DATA_VERSION) { s = MIGRATIONS[ver](s) || s; ver++; }
    s.v = QUIZ_DATA_VERSION;
    changed = true;
  }
  const base = emptyQuiz();
  const bad = Object.keys(base).filter((k) => k !== 'v' && (s[k] === undefined || s[k] === null
    || (Array.isArray(base[k]) ? !Array.isArray(s[k]) : !isPlainObject(s[k]))));
  if (bad.length) {
    backup(`csca-quiz-v1: неожиданный тип полей ${bad.join(', ')}`, { [KEY]: JSON.stringify(s) });
    for (const k of bad) s[k] = base[k];
    changed = true;
  }
  return { s, changed };
}

export function quizState() {
  const raw = readJSON(KEY, null, isPlainObject);
  if (!raw) return emptyQuiz();
  const { s, changed } = normalizeQuiz(raw);
  if (changed) writeJSON(KEY, s);
  return s;
}
export function updateQuiz(fn) {
  const s = quizState();
  fn(s);
  writeJSON(KEY, s);
  return s;
}
// Сброс: копия → пустые значения (ключи остаются)
export function resetQuiz() {
  backupKey(KEY, 'сброс прогресса');
  writeJSON(KEY, emptyQuiz());
  writeJSON(RUN_KEY, null);
}

export function doneDays() { return readJSON(DONE_KEY, {}, isPlainObject); }
export function setDayDone(date, on) {
  const d = doneDays();
  if (on) d[date] = 1; else delete d[date];
  writeJSON(DONE_KEY, d);
}

export function loadRun() { return readJSON(RUN_KEY, null, (r) => isPlainObject(r) && Array.isArray(r.ids)); }
// Тест закончен — пишем null (ключ не удаляем)
export function saveRun(run) { writeJSON(RUN_KEY, run ?? null); }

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
export const almost = (score, total) => total > 0 && !passed(score, total) && score / total >= ALMOST_PCT / 100;
// 'passed' (27+ из 30) | 'almost' (24–26) | 'repeat' (меньше 24)
export const grade = (score, total) => (passed(score, total) ? 'passed' : almost(score, total) ? 'almost' : 'repeat');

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

// Статус темы: none (серая) | repeat (оранжевая) | almost (жёлтая) | passed (зелёная) — по лучшему результату
export function topicStatus(tid, s = quizState()) {
  const list = s.results[tid] || [];
  if (!list.length) return { status: 'none', best: null, last: null, tries: 0 };
  const best = list.reduce((a, b) => (b.score / b.total > a.score / a.total ? b : a));
  const last = list[list.length - 1];
  return { status: grade(best.score, best.total), best, last, tries: list.length };
}

export const STATUS_RU = { none: 'Не начата', repeat: 'Повторить', almost: 'Почти', passed: 'Сдана' };
