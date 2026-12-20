// Проверка тестов по темам. Запуск из папки csca-app: node tools/quiz-check.mjs
// Тест 21 декабря = 15 Sets + 15 Coordinates, у всех дней плана с темами 30 вопросов,
// сначала настоящие экзамены, картинки на месте, контрольные ответы верные.
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { indexQuiz, buildTest, answerOf } from '../js/quiz.js';
import { D } from '../js/plan-data.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
const ok = (c, m) => { console.log(`${c ? '✅' : '❌'} ${m}`); if (!c) failed++; };
const data = indexQuiz(JSON.parse(readFileSync(resolve(root, 'quiz/quiz.json'), 'utf8')));

ok(data.topics.length === 25, `тем: ${data.topics.length}`);
ok(data.questions.length === 1229, `вопросов: ${data.questions.length}`);
ok(data.questions.every((q) => /^[ABCD]$/.test(answerOf(q))), 'у всех вопросов ответ A–D');
ok(data.questions.every((q) => data.topicById.has(q.topic)), 'у всех вопросов тема из списка');
const missing = data.questions.filter((q) => !existsSync(resolve(root, 'quiz', q.image)));
ok(!missing.length, `все картинки на месте${missing.length ? ': нет ' + missing.slice(0, 5).map((q) => q.image).join(', ') : ''}`);
for (const q of [...data.questions].sort(() => Math.random() - 0.5).slice(0, 3)) {
  const b = readFileSync(resolve(root, 'quiz', q.image));
  ok(b[0] === 0x89 && b[1] === 0x50 && b.length > 1000, `картинка ${q.image} — PNG, ${b.length} байт`);
}
for (const [id, a] of [['dec25_01', 'D'], ['nov26_03', 'B'], ['m01_36', 'D']]) ok(answerOf(data.qById.get(id)) === a, `${id}: ответ ${answerOf(data.qById.get(id))} (ожидается ${a})`);

const planDays = new Set(D.map((x) => x.d));
ok(Object.keys(data.days).every((d) => planDays.has(d)), 'все дни с темами есть в плане');
ok(D.filter((x) => !x.ex).every((x) => data.days[x.d]), 'у каждого учебного дня плана есть темы для теста');

const t21 = buildTest(data, data.days['2026-12-21']);
const cnt = {};
for (const id of t21.ids) cnt[t21.slot[id]] = (cnt[t21.slot[id]] || 0) + 1;
const own = t21.ids.every((id) => data.qById.get(id).topic === t21.slot[id]);
ok(t21.ids.length === 30 && cnt.sets === 15 && cnt.coord === 15 && own, `21 декабря: ${t21.ids.length} вопросов — Sets ${cnt.sets}, Coordinates ${cnt.coord}`);
ok(new Set(t21.ids).size === 30, '21 декабря: вопросы не повторяются');

for (const [day, topics] of Object.entries(data.days)) {
  const t = buildTest(data, topics);
  const q = topics.map((_, i) => Math.floor(30 / topics.length) + (i < 30 % topics.length ? 1 : 0));
  // По каждой теме: взято min(своих настоящих, квота) настоящих; всего min(30, сколько есть в pool)
  const realOk = topics.every((tid, i) => {
    const ownReal = data.questions.filter((x) => x.topic === tid && x.source === 'real').length;
    const got = t.ids.filter((id) => t.slot[id] === tid && data.qById.get(id).topic === tid && data.qById.get(id).source === 'real').length;
    return got === Math.min(ownReal, q[i]);
  });
  const avail = topics.reduce((n, tid, i) => n + Math.min(q[i], data.topicById.get(tid).pool_count), 0);
  const real = t.ids.filter((id) => data.qById.get(id).source === 'real').length;
  const borrowed = t.ids.filter((id) => data.qById.get(id).topic !== t.slot[id]).length;
  ok(t.ids.length === avail && realOk,
    `${day} ${topics.join('+')}: ${t.ids.length} вопросов${t.ids.length < 30 ? ' (больше нет)' : ''}, настоящих ${real}${borrowed ? `, из близких тем ${borrowed}` : ''}`);
}
// «Не та тема»: помеченный вопрос не попадает в тест этой темы
const flagged = data.questions.find((q) => q.topic === 'vec');
const tv = buildTest(data, ['vec'], { notTopic: { [`vec|${flagged.id}`]: 1 } });
ok(!tv.ids.includes(flagged.id), `«Не та тема» работает (vec, ${tv.ids.length} вопросов без ${flagged.id})`);
for (const t of data.topics) {
  const n = buildTest(data, [t.id]).ids.length;
  if (n < 30) console.log(`ℹ️  ${t.title_en}: тест короче — ${n} вопросов`);
}

console.log(failed ? `\n❌ Ошибок: ${failed}` : '\n✅ Тесты по темам в порядке');
process.exit(failed ? 1 : 0);
