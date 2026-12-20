// ПРАВИЛО: не менять ключи и формат без миграции — у пользователей хранится прогресс.
//
// Слияние прогресса двух устройств (локального и облачного). Модуль без DOM — его проверяет tools/sync-check.mjs.
// Правила:
//   • дни, блоки и подтемы: у каждой отметки есть время последнего изменения (ключ csca-marks, «отмечено» или
//     «снято»). Побеждает более свежее изменение — поэтому снятая отметка не возвращается с другого устройства.
//     Для старых отметок без времени — объединение (если отмечено где-то, значит отмечено);
//   • результаты тестов и экзаменов: вся история попыток без дублей (лучший результат остаётся);
//   • тетрадь ошибок, карточки — по каждой записи берётся более свежая;
//   • всё остальное — со стороны, которая изменялась позже (localNewer).
//   • настройки внешнего вида и устройства (settings) всегда остаются локальными и в облако не уходят.

export const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const obj = (v) => (isObj(v) ? v : {});
const arr = (v) => (Array.isArray(v) ? v : []);
const at = (x) => Number(x?.at) || 0;
const ratio = (r) => (r?.total ? r.score / r.total : 0);
const keysOf = (...objs) => [...new Set(objs.flatMap((o) => Object.keys(obj(o))))];

// csca-marks: { 'day|2026-12-21': { on: true, at: 1766… }, 'blk|2026-12-21#0': {…}, 'sub|t1|0': {…} }
export const MARKS_KEY = 'csca-marks';

// Время изменения отметки, если запись о ней совпадает с данными (иначе 0 — время неизвестно)
function markAt(marks, id, present) {
  const m = obj(marks)[id];
  return isObj(m) && !!m.on === !!present ? Number(m.at) || 0 : 0;
}
// Кто победил для одной отметки: 'L' | 'C' | 'tie' (одинаковое/неизвестное время)
function winner(mL, mC, id, inL, inC) {
  const a = markAt(mL, id, inL), b = markAt(mC, id, inC);
  return a > b ? 'L' : b > a ? 'C' : 'tie';
}
// Отметки «есть / нет» (дни, блоки): более свежее изменение, при равенстве — объединение
function mergeFlags(L, C, mL, mC, prefix) {
  const a = obj(L), b = obj(C), out = {};
  for (const k of keysOf(a, b)) {
    const w = winner(mL, mC, `${prefix}|${k}`, !!a[k], !!b[k]);
    const v = w === 'L' ? a[k] : w === 'C' ? b[k] : (a[k] || b[k]);
    if (v) out[k] = v;
  }
  return out;
}
// Записи времени: по каждой отметке — более позднее изменение
export function mergeMarks(a, b) {
  const out = { ...obj(a) };
  for (const [k, m] of Object.entries(obj(b))) if (isObj(m) && (!isObj(out[k]) || (Number(m.at) || 0) > (Number(out[k].at) || 0))) out[k] = m;
  return out;
}

function unionTruthy(a, b) {
  const out = { ...obj(a) };
  for (const [k, v] of Object.entries(obj(b))) if (v && !out[k]) out[k] = v;
  return out;
}

// История попыток без дублей, по времени
function history(a, b, keyOf) {
  const seen = new Map();
  for (const x of [...arr(a), ...arr(b)]) {
    if (!isObj(x)) continue;
    const k = keyOf(x);
    if (!seen.has(k)) seen.set(k, x);
  }
  return [...seen.values()].sort((x, y) => at(x) - at(y));
}

// Последние n попыток; лучшая попытка не теряется, даже если она старше
function keepLast(list, n) {
  if (list.length <= n) return list;
  const tail = list.slice(-n);
  const best = list.reduce((x, y) => (ratio(y) > ratio(x) ? y : x));
  return tail.includes(best) ? tail : [best, ...tail];
}

// csca-progress-v1
export function mergeProgress(L, C, localNewer, mL = {}, mC = {}) {
  if (!isObj(L)) return isObj(C) ? { ...C } : L;
  if (!isObj(C)) return L;
  const [N, O] = localNewer ? [L, C] : [C, L];
  const out = { ...O, ...N };
  out.version = Math.max(Number(L.version) || 0, Number(C.version) || 0) || N.version;
  out.done = mergeFlags(L.done, C.done, mL, mC, 'blk');

  const subs = {};
  for (const k of keysOf(L.subtopics, C.subtopics)) {
    const sl = obj(L.subtopics)[k], sc = obj(C.subtopics)[k];
    const w = winner(mL, mC, `sub|${k}`, !!sl, !!sc);
    if (w !== 'tie') { const r = w === 'L' ? sl : sc; if (r) subs[k] = r; continue; }
    const n = obj(N.subtopics)[k], o = obj(O.subtopics)[k];
    const r = n ? { ...obj(o), ...n, mark: n.mark } : { ...obj(o) };
    if (n?.done || o?.done) r.done = true;
    if (!r.mark) delete r.mark;
    if (r.done || r.mark) subs[k] = r;
  }
  out.subtopics = subs;

  const cards = {}, mistakes = {};
  const cL = obj(L.cards), cC = obj(C.cards), xL = obj(L.mistakes), xC = obj(C.mistakes);
  for (const id of keysOf(cL, cC)) {
    const a = cL[id], b = cC[id];
    if (a && b) {
      const total = (x) => (Number(x.correct) || 0) + (Number(x.wrong) || 0);
      const takeB = (Number(b.last) || 0) > (Number(a.last) || 0)
        || ((Number(b.last) || 0) === (Number(a.last) || 0) && total(b) > total(a));
      cards[id] = takeB ? b : a;
      if (takeB ? xC[id] : xL[id]) mistakes[id] = true;
    } else {
      cards[id] = a || b;
    }
  }
  // Ошибки по карточкам, решённым только на одном устройстве, — объединяются
  for (const id of keysOf(xL, xC)) if (!(cL[id] && cC[id]) && (xL[id] || xC[id])) mistakes[id] = true;
  out.cards = cards;
  out.mistakes = mistakes;

  out.exams = history(L.exams, C.exams, (x) => `${x.examId}|${x.at}|${x.score}|${x.total}`);
  out.settings = L.settings; // настройки устройства — свои на каждом телефоне
  if (out.settings === undefined) delete out.settings;
  return out;
}

// csca-quiz-v1
export function mergeQuiz(L, C, localNewer) {
  if (!isObj(L)) return isObj(C) ? { ...C } : L;
  if (!isObj(C)) return L;
  const [N, O] = localNewer ? [L, C] : [C, L];
  const out = { ...O, ...N };
  out.v = Math.max(Number(L.v) || 0, Number(C.v) || 0) || N.v;

  const results = {};
  for (const tid of keysOf(L.results, C.results)) {
    results[tid] = keepLast(history(obj(L.results)[tid], obj(C.results)[tid], (x) => `${x.at}|${x.score}|${x.total}`), 30);
  }
  out.results = results;

  const tests = history(L.tests, C.tests, (x) => `${x.at}|${x.title}|${x.score}|${x.total}`);
  out.tests = tests.slice(-200);

  const mist = {};
  const a = obj(L.mist), b = obj(C.mist);
  for (const q of keysOf(a, b)) mist[q] = a[q] && b[q] ? (at(b[q]) > at(a[q]) ? b[q] : a[q]) : (a[q] || b[q]);
  out.mist = mist;

  out.notTopic = unionTruthy(L.notTopic, C.notTopic);
  return out;
}

// Все ключи сразу. local/cloud — { ключ: значение }
export function mergeAll(local, cloud, localNewer) {
  const out = {};
  const mL = obj(local?.[MARKS_KEY]), mC = obj(cloud?.[MARKS_KEY]);
  for (const k of keysOf(local, cloud)) {
    const inL = k in obj(local), inC = k in obj(cloud);
    const l = local?.[k], c = cloud?.[k];
    if (!inC) { out[k] = l; continue; }
    if (!inL) { out[k] = k === 'csca-progress-v1' && isObj(c) ? withoutSettings(c) : c; continue; }
    switch (k) {
      case 'csca-done': out[k] = isObj(l) && isObj(c) ? mergeFlags(l, c, mL, mC, 'day') : (localNewer ? l : c); break;
      case 'csca-progress-v1': out[k] = mergeProgress(l, c, localNewer, mL, mC); break;
      case MARKS_KEY: out[k] = mergeMarks(l, c); break;
      case 'csca-quiz-v1': out[k] = mergeQuiz(l, c, localNewer); break;
      default: out[k] = localNewer ? l : c; // csca-quiz-run и прочее — более свежее
    }
  }
  return out;
}

function withoutSettings(p) {
  const { settings, ...rest } = p;
  return rest;
}

// То, что уходит в облако: без настроек устройства (тема, уведомления, время уроков)
export function cloudView(data) {
  const out = { ...obj(data) };
  if (isObj(out['csca-progress-v1'])) out['csca-progress-v1'] = withoutSettings(out['csca-progress-v1']);
  return out;
}

// Сравнение без учёта порядка ключей
export function stable(v) {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => `${JSON.stringify(k)}:${stable(v[k])}`).join(',')}}`;
  }
  return JSON.stringify(v === undefined ? null : v);
}
