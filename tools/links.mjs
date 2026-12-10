// Проверка переходов: проходит по всем блокам всех дней schedule.json и печатает таблицу
// «дата — время — текст — ссылка». Запуск из папки csca-app:  node tools/links.mjs
// Ошибка, если: учебный блок (video, topic, test, review) без ссылки, намаз — ссылка,
// или секунды видео не совпадают с контрольными.
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { linkFor } from '../js/links.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(readFileSync(resolve(root, 'schedule.json'), 'utf8'));
const quiet = process.argv.includes('--quiet');
const STUDY = new Set(['video', 'topic', 'test', 'review']);
const problems = [];

const rows = [];
for (const day of data.days) {
  for (const b of day.blocks) {
    const l = linkFor(b, day);
    rows.push([day.date, `${b.start}–${b.end}`, b.task, l ? l.href : '—']);
    if (STUDY.has(b.type) && !l) problems.push(`учебный блок без ссылки: ${day.date} ${b.start} ${b.task}`);
    if (/^Намаз:/.test(b.task) && l) problems.push(`намаз со ссылкой: ${day.date} ${b.start} ${b.task}`);
  }
}

// Контрольные секунды видео из задания
const SECONDS = { '01:48:40': 6520, '03:13:00': 11580, '04:46:46': 17206, '06:03:39': 21819, '07:53:23': 28403, '09:09:55': 32995, '10:32:03': 37923 };
for (const [hms, sec] of Object.entries(SECONDS)) {
  const l = linkFor({ task: `Видео ${hms} → 99:00:00`, type: 'video' }, null);
  if (!l || !l.href.endsWith(`&t=${sec}s`)) problems.push(`видео ${hms}: ожидалось t=${sec}s, получено ${l?.href}`);
}

if (!quiet) {
  const cut = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);
  console.log('| Дата | Время | Блок | Ссылка |\n|---|---|---|---|');
  for (const [d, t, task, href] of rows) console.log(`| ${d.slice(8)}.${d.slice(5, 7)} | ${t} | ${cut(task, 70)} | ${href} |`);
  console.log();
}
const linked = rows.filter((r) => r[3] !== '—').length;
console.log(`Блоков: ${rows.length}, со ссылкой: ${linked}, без ссылки: ${rows.length - linked}`);
if (problems.length) {
  console.log('❌ Проблемы:\n  ' + problems.join('\n  '));
  process.exit(1);
}
console.log('✅ Все учебные блоки со ссылкой, ни один намаз не ссылка, секунды видео верные');
