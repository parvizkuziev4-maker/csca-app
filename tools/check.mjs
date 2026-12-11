// Проверка данных и логики расписания. Запуск из папки csca-app:
//   node tools/check.mjs
// Проверяет: все картинки на месте и читаются, ответы A–D из cards.json,
// нет пересечений, намазы в каждом дне (меньше 5 — предупреждение), текущий блок в 12:25, 15:25, 23:00 и 00:30, сдвиг после уроков.
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeSchedule } from '../js/schedule.js';
import { dushanbeToMs, minToHm, addDays, parseExamStart } from '../js/time.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
const ok = (cond, msg) => { console.log(`${cond ? '✅' : '❌'} ${msg}`); if (!cond) failed++; };

// ---------- Карточки ----------
const raw = JSON.parse(readFileSync(resolve(root, 'cards.json'), 'utf8'));
const cards = Array.isArray(raw) ? raw : raw.cards;
ok(cards.length === 288, `карточек: ${cards.length} (ожидается 288)`);
ok(new Set(cards.map((c) => String(c.id))).size === cards.length, 'все id карточек уникальны');

const byExam = {};
for (const c of cards) byExam[c.exam] = (byExam[c.exam] || 0) + 1;
ok(Object.keys(byExam).length === 6 && Object.values(byExam).every((n) => n === 48),
  `экзаменов: ${Object.keys(byExam).length}, вопросов в каждом: ${Object.values(byExam).join(', ')}`);

const badAnswers = cards.filter((c) => !/^[ABCD]$/.test(String(c.answer).trim().toUpperCase()));
ok(badAnswers.length === 0, `у всех карточек ответ A/B/C/D${badAnswers.length ? ' — плохие: ' + badAnswers.map((c) => c.id).join(', ') : ''}`);
const noSteps = cards.filter((c) => !Array.isArray(c.steps) || !c.steps.length);
ok(noSteps.length === 0, `у всех карточек есть шаги решения${noSteps.length ? ' — без шагов: ' + noSteps.length : ''}`);

// Картинки: файл существует, не пустой и это действительно PNG/JPEG/WebP/GIF
const sig = (b) => (b[0] === 0x89 && b[1] === 0x50) ? 'png' : (b[0] === 0xff && b[1] === 0xd8) ? 'jpg'
  : (b.slice(8, 12).toString() === 'WEBP') ? 'webp' : (b.slice(0, 3).toString() === 'GIF') ? 'gif' : /^\s*<(\?xml|svg)/.test(b.slice(0, 100).toString()) ? 'svg' : null;
const missing = [], broken = [];
for (const c of cards) {
  const img = String(c.image || '');
  const p = resolve(root, img.includes('/') ? img : `images/${img}`);
  if (!existsSync(p)) { missing.push(img); continue; }
  const buf = readFileSync(p);
  if (statSync(p).size < 100 || !sig(buf)) broken.push(img);
}
ok(missing.length === 0, `все картинки на месте${missing.length ? ' — нет: ' + missing.slice(0, 10).join(', ') : ''}`);
ok(broken.length === 0, `все картинки читаются как изображения${broken.length ? ' — битые: ' + broken.slice(0, 10).join(', ') : ''}`);

// ---------- Расписание ----------
const data = JSON.parse(readFileSync(resolve(root, 'schedule.json'), 'utf8'));
const sch = makeSchedule(data);
ok(data.timezone === 'Asia/Dushanbe', `timezone = ${data.timezone}`);
const exam = new Date(parseExamStart(data.exam_start));
ok(exam.toISOString() === '2026-12-19T03:00:00.000Z', `exam_start = ${data.exam_start} → ${exam.toISOString()} (08:00 Душанбе = 03:00 UTC)`);
ok((data.topics || []).length === 13, `тем: ${(data.topics || []).length} (ожидается 13)`);

function at(date, hm) {
  const [h, m] = hm.split(':').map(Number);
  return sch.locate(date, dushanbeToMs(date, h * 60 + m), '17:00');
}
const describe = (b) => b ? `${b.date} ${minToHm(b.startMin)}–${minToHm(b.endMin)} [${b.type}] ${b.task}` : 'нет';

// Нет пересечений блоков (во всём расписании, включая сон через полночь)
const allBlocks = data.days.flatMap((d) => sch.blocksFor(d.date, '17:00')).sort((a, b) => a.startMs - b.startMs);
const overlaps = allBlocks.slice(1).filter((b, i) => b.startMs < allBlocks[i].endMs)
  .map((b, i) => `${describe(allBlocks.find((x) => x.endMs > b.startMs && x !== b && x.startMs <= b.startMs))} ⟂ ${describe(b)}`);
ok(overlaps.length === 0, `блоки не пересекаются${overlaps.length ? ':\n   ' + overlaps.join('\n   ') : ''}`);
const overlapsShift = data.days.flatMap((d) => sch.blocksFor(d.date, '18:00'))
  .filter((b, i, arr) => arr.some((x) => x !== b && x.date === b.date && x.startMs < b.endMs && b.startMs < x.endMs));
ok(overlapsShift.length === 0, 'при уроках до 18:00 блоки внутри дня тоже не пересекаются');

// Ключи отметок уникальны
const keys = allBlocks.map((b) => b.key);
ok(new Set(keys).size === keys.length, `ключи блоков уникальны (${keys.length})`);

// Намазы: 5 в каждый день, тип life, не учебные
// Меньше 5 — не ошибка (например, поздний подъём без Фаджра), только предупреждение
const prayerCounts = data.days.map((d) => [d.date, sch.blocksFor(d.date, '17:00').filter((b) => b.prayer).length]);
for (const [date, n] of prayerCounts) if (n !== 5) console.log(`⚠️  ${date}: намазов ${n} из 5`);
ok(prayerCounts.every(([, n]) => n >= 1 && n <= 5),
  `намазы есть в каждом из ${data.days.length} дней (по 5: ${prayerCounts.filter(([, n]) => n === 5).length})`);

// Текущий блок в 12:25 и 15:25 (намазы Зухр и Аср)
for (const day of data.days.slice(0, 3)) {
  for (const hm of ['12:25', '15:25']) {
    const r = at(day.date, hm);
    const [h, m] = hm.split(':').map(Number);
    const exp = sch.blocksFor(day.date, '17:00').filter((x) => x.startMin <= h * 60 + m && h * 60 + m < x.endMin).pop() || null;
    ok((r.current?.key || null) === (exp?.key || null), `${day.date} ${hm} → ${describe(r.current)}`);
  }
}

// Берём дни, у которых есть «вчера» в расписании
let sleepChecks = 0;
for (const day of data.days.slice(1)) {
  const sleepY = sch.blocksFor(addDays(day.date, -1), '17:00').find((b) => b.type === 'sleep' && b.endMin > 1440);
  if (!sleepY) continue;
  // 00:30 сегодня → должен быть сон, начатый вчера
  const a = at(day.date, '00:30');
  ok(a.current && a.current.type === 'sleep' && a.current.date === addDays(day.date, -1),
    `${day.date} 00:30 → ${describe(a.current)}`);
  sleepChecks++;
  if (sleepChecks >= 3) break;
}
ok(sleepChecks > 0, 'нашлись дни со сном через полночь');

for (const day of data.days.slice(0, 3)) {
  const b = at(day.date, '23:00');
  const expected = sch.blocksFor(day.date, '17:00').filter((x) => x.startMin <= 23 * 60 && 23 * 60 < x.endMin).pop();
  ok(b.current && expected && b.current.key === expected.key, `${day.date} 23:00 → ${describe(b.current)}; дальше: ${describe(b.next)}`);
}

// Сдвиг после уроков: 17:30 → блоки после уроков на 30 минут позже, подъём тот же
const withLessons = data.days.find((d) => d.blocks.some((b) => b.type === 'lessons' && b.end === '17:00'));
if (withLessons) {
  const base = sch.blocksFor(withLessons.date, '17:00');
  const moved = sch.blocksFor(withLessons.date, '17:30');
  const li = base.findIndex((b) => b.type === 'lessons' && b.endMin === 17 * 60);
  const after = base.slice(li + 1).filter((b) => b.type !== 'sleep');
  const shiftedOk = after.every((b) => {
    const m = moved.find((x) => x.key === b.key);
    return m.startMin - b.startMin === 30 && m.endMin - b.endMin === 30;
  });
  const sleepB = base.find((b) => b.type === 'sleep'), sleepM = moved.find((b) => b.type === 'sleep');
  ok(shiftedOk && (!sleepB || sleepB.endMin === sleepM.endMin),
    `${withLessons.date}: уроки до 17:30 → ${after.length} блоков сдвинуты на 30 мин, подъём не изменился`);
}

// Уроки разбиты на два блока: меняется только конец второго (15:35–17:00), первый (14:00–15:20) на месте
if (withLessons) {
  const moved = sch.blocksFor(withLessons.date, '17:30').filter((b) => b.type === 'lessons');
  ok(moved.length === 2 && minToHm(moved[0].startMin) === '14:00' && minToHm(moved[0].endMin) === '15:20'
    && minToHm(moved[1].startMin) === '15:35' && minToHm(moved[1].endMin) === '17:30',
    `${withLessons.date}: уроки до 17:30 → ${moved.map((b) => minToHm(b.startMin) + '–' + minToHm(b.endMin)).join(' и ')}`);
}

const shortDays = data.days.filter((d) => d.blocks.some((b) => b.type === 'lessons') && !d.blocks.some((b) => b.type === 'lessons' && b.end === '17:00'));
for (const d of shortDays) {
  const same = JSON.stringify(sch.blocksFor(d.date, '17:00').map((b) => [b.startMs, b.endMs]))
    === JSON.stringify(sch.blocksFor(d.date, '18:30').map((b) => [b.startMs, b.endMs]));
  ok(same, `${d.date}: уроки до 15:20 + пробный экзамен — при смене настройки расписание не меняется`);
}

console.log(failed ? `\n❌ Ошибок: ${failed}` : '\n✅ Все проверки пройдены');
process.exit(failed ? 1 : 0);
