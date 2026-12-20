// Проверка правил слияния прогресса двух устройств (js/sync-merge.js).
//   node tools/sync-check.mjs
import assert from 'node:assert/strict';
import { mergeAll, cloudView, stable } from '../js/sync-merge.js';

const A = {
  'csca-done': { '2026-12-01': 1, '2026-12-02': 1 },
  'csca-progress-v1': {
    version: 1,
    done: { '2026-12-01#0': true },
    subtopics: { 't1|0': { done: true }, 't1|1': { mark: 'repeat' } },
    cards: { c1: { streak: 0, correct: 1, wrong: 2, last: 100 }, c2: { streak: 3, correct: 3, wrong: 0, last: 50 } },
    mistakes: { c1: true },
    exams: [{ examId: 'jan', at: 10, score: 20, total: 48 }],
    settings: { theme: 'dark', notify: true, lessonsEnd: '17:00' },
  },
  'csca-quiz-v1': {
    v: 1,
    results: { alg: [{ at: 1, score: 28, total: 30, day: null }, { at: 3, score: 20, total: 30, day: null }] },
    tests: [{ at: 1, title: 'Алгебра', score: 28, total: 30 }, { at: 3, title: 'Алгебра', score: 20, total: 30 }],
    mist: { q1: { streak: 0, at: 5, n: 1 } },
    notTopic: { 'alg|q9': 1 },
  },
  'csca-quiz-run': null,
};
const B = {
  'csca-done': { '2026-12-03': 1 },
  'csca-progress-v1': {
    version: 1,
    done: { '2026-12-03#1': true },
    subtopics: { 't1|1': { mark: 'ok' }, 't2|0': { done: true } },
    cards: { c1: { streak: 3, correct: 4, wrong: 2, last: 200 }, c3: { streak: 0, correct: 0, wrong: 1, last: 70 } },
    mistakes: { c3: true },
    exams: [{ examId: 'jan', at: 10, score: 20, total: 48 }, { examId: 'feb', at: 20, score: 40, total: 48 }],
  },
  'csca-quiz-v1': {
    v: 1,
    results: { alg: [{ at: 3, score: 20, total: 30, day: null }, { at: 4, score: 25, total: 30, day: null }], geo: [{ at: 6, score: 30, total: 30 }] },
    tests: [{ at: 3, title: 'Алгебра', score: 20, total: 30 }, { at: 4, title: 'Алгебра', score: 25, total: 30 }],
    mist: { q1: { streak: 1, at: 9, n: 1 }, q2: { streak: 0, at: 8, n: 2 } },
    notTopic: {},
  },
  'csca-quiz-run': { ids: ['q1'], pos: 0 },
};

// Облако (B) новее
const m = mergeAll(A, B, false);
assert.deepEqual(Object.keys(m['csca-done']).sort(), ['2026-12-01', '2026-12-02', '2026-12-03'], 'дни объединяются');
const p = m['csca-progress-v1'];
assert.deepEqual(Object.keys(p.done).sort(), ['2026-12-01#0', '2026-12-03#1'], 'блоки объединяются');
assert.deepEqual(p.subtopics, { 't1|0': { done: true }, 't1|1': { mark: 'ok' }, 't2|0': { done: true } }, 'подтемы');
assert.equal(p.cards.c1.last, 200, 'карточка — более свежая запись');
assert.ok(p.cards.c2 && p.cards.c3, 'карточки с обеих сторон');
assert.deepEqual(Object.keys(p.mistakes).sort(), ['c3'], 'c1 решена на другом устройстве и ушла из ошибок; c3 добавлена');
assert.equal(p.exams.length, 2, 'экзамены без дублей');
assert.deepEqual(p.settings, A['csca-progress-v1'].settings, 'настройки устройства остаются свои');
const q = m['csca-quiz-v1'];
assert.deepEqual(q.results.alg.map((r) => r.at), [1, 3, 4], 'история попыток без дублей');
assert.ok(q.results.geo, 'тема с другого устройства');
assert.equal(q.tests.length, 3, 'все тесты без дублей');
assert.equal(q.mist.q1.at, 9, 'ошибка — более свежая запись');
assert.ok(q.mist.q2 && q.notTopic['alg|q9'], 'ошибки и пометки объединяются');
assert.deepEqual(m['csca-quiz-run'], B['csca-quiz-run'], 'незаконченный тест — с более свежей стороны');

// Локальное новее
assert.equal(mergeAll(A, B, true)['csca-quiz-run'], null, 'незаконченный тест — локальный, если он новее');
// Слияние симметрично по отметкам и не зависит от порядка
assert.equal(stable(mergeAll(A, B, false)['csca-done']), stable(mergeAll(B, A, true)['csca-done']));
// Повторное слияние ничего не меняет
assert.equal(stable(mergeAll(m, B, false)), stable(m), 'повторное слияние стабильно');
// Пустое облако — локальные данные целиком
assert.equal(stable(mergeAll(A, {}, false)), stable(A), 'пустое облако ничего не затирает');
// Пустое устройство — данные облака (без чужих настроек)
assert.equal(mergeAll({}, B, false)['csca-done']['2026-12-03'], 1);
// В облако не уходят настройки
assert.equal(cloudView(A)['csca-progress-v1'].settings, undefined, 'настройки не уходят в облако');
assert.equal(A['csca-progress-v1'].settings.theme, 'dark', 'исходные данные не изменены');

// Лучший результат не теряется при обрезке до 30 попыток
const many = Array.from({ length: 40 }, (_, i) => ({ at: i + 1, score: i === 0 ? 30 : 10, total: 30 }));
const r = mergeAll({ 'csca-quiz-v1': { v: 1, results: { t: many.slice(0, 20) }, tests: [], mist: {}, notTopic: {} } },
  { 'csca-quiz-v1': { v: 1, results: { t: many.slice(20) }, tests: [], mist: {}, notTopic: {} } }, false)['csca-quiz-v1'].results.t;
assert.ok(r.some((x) => x.score === 30), 'лучший результат сохранён');

// ---- Снятие отметок: побеждает более свежее изменение ----
{
  const day = '2026-12-21';
  // A отметил день (t=100), синхронизировал; B получил и снял (t=200)
  const A1 = { 'csca-done': { [day]: 1 }, 'csca-marks': { [`day|${day}`]: { on: true, at: 100 } } };
  const B1 = { 'csca-done': {}, 'csca-marks': { [`day|${day}`]: { on: false, at: 200 } } };
  const onA = mergeAll(A1, B1, false);
  assert.equal(onA['csca-done'][day], undefined, 'снятая на B отметка не возвращается на A');
  assert.equal(onA['csca-marks'][`day|${day}`].on, false, 'запись «снято» сохраняется');
  const onB = mergeAll(B1, A1, true);
  assert.equal(onB['csca-done'][day], undefined, 'и на B не возвращается');
  // Потом A снова отметил (t=300) — отметка возвращается
  const A2 = { 'csca-done': { [day]: 1 }, 'csca-marks': { [`day|${day}`]: { on: true, at: 300 } } };
  assert.equal(mergeAll(B1, A2, true)['csca-done'][day], 1, 'новая отметка свежее снятия');
  // Старые отметки без времени — объединяются, как раньше
  assert.equal(mergeAll({ 'csca-done': { [day]: 1 } }, { 'csca-done': {} }, false)['csca-done'][day], 1, 'без времени — объединение');

  // Блоки и подтемы
  const P = (done, subtopics) => ({ version: 1, done, subtopics, cards: {}, mistakes: {}, exams: [] });
  const L = { 'csca-progress-v1': P({ 'x#0': true }, { 't1|0': { done: true }, 't1|1': { mark: 'repeat' } }),
    'csca-marks': { 'blk|x#0': { on: true, at: 10 }, 'sub|t1|0': { on: true, at: 10 }, 'sub|t1|1': { on: true, at: 50 } } };
  const C = { 'csca-progress-v1': P({}, { 't1|1': { mark: 'ok' } }),
    'csca-marks': { 'blk|x#0': { on: false, at: 20 }, 'sub|t1|0': { on: false, at: 20 }, 'sub|t1|1': { on: true, at: 40 } } };
  const pm = mergeAll(L, C, true)['csca-progress-v1'];
  assert.deepEqual(pm.done, {}, 'снятый блок не возвращается');
  assert.deepEqual(pm.subtopics, { 't1|1': { mark: 'repeat' } }, 'снятая подтема не возвращается; у t1|1 свежее локальное');
  // Тесты — по-прежнему вся история
  assert.equal(mergeAll({ 'csca-quiz-v1': A['csca-quiz-v1'], 'csca-marks': {} }, { 'csca-quiz-v1': B['csca-quiz-v1'] }, false)['csca-quiz-v1'].tests.length, 3);
}

console.log('✅ Слияние прогресса: все проверки пройдены');
