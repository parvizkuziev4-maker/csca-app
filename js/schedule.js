// Расписание: превращает блоки из schedule.json в отрезки абсолютного времени
// (с учётом сна через полночь и сдвига после доп. уроков) и ищет текущий/следующий блок.
import { hmToMin, dushanbeToMs, addDays } from './time.js';

export const DEFAULT_LESSONS_END = '17:00';

// Типы, которые не считаются учебными для полосы прогресса дня
export const NON_STUDY = new Set(['life', 'sleep', 'break']);

export const TYPE_LABELS = {
  life: 'Быт', video: 'Видео', break: 'Перерыв', test: 'Тест', review: 'Повторение',
  topic: 'Тема', lessons: 'Уроки', gym: 'Спорт', csca: 'CSCA', exam: 'Экзамен', sleep: 'Сон',
};

// Ключ отметки «сделано»: дата + время начала (уникально в пределах дня).
// Не по номеру блока — иначе при обновлении расписания галочки «переехали» бы на другие блоки.
export function blockKey(date, start) {
  return `${date}@${start}`;
}

// Намаз — блок, текст которого начинается с «Намаз:». Не входит в прогресс дня, но у него есть галочка.
export const isPrayer = (b) => /^Намаз:/.test(b.task || '');

// Блоки одного дня с учётом сдвига. Возвращает массив:
// { key, index, date, task, type, startMin, endMin, startMs, endMs }
// startMin/endMin — минуты от полуночи этого дня (endMin может быть > 1440, если блок через полночь).
export function resolveDay(day, lessonsEnd = DEFAULT_LESSONS_END) {
  if (!day) return [];
  const blocks = day.blocks.map((b, index) => {
    const startMin = hmToMin(b.start);
    let endMin = hmToMin(b.end);
    if (endMin <= startMin) endMin += 1440; // переход через полночь (сон)
    return { ...b, index, date: day.date, key: blockKey(day.date, b.start), prayer: isPrayer(b), startMin, endMin };
  });

  // Сдвиг: всё, что после блока «lessons», двигается на ту же разницу.
  // У сна сдвигается только начало, время подъёма остаётся прежним.
  // Доп. уроки — блок «lessons», который по расписанию заканчивается в 17:00
  // (в дни с двумя блоками уроков это второй блок, 15:35–17:00; меняется только его конец).
  // В дни, где уроки кончаются раньше (в 15:20, потом пробный экзамен в фиксированное время), ничего не сдвигаем.
  const li = blocks.findIndex((b) => b.type === 'lessons' && b.endMin === hmToMin(DEFAULT_LESSONS_END));
  const delta = hmToMin(lessonsEnd) - hmToMin(DEFAULT_LESSONS_END);
  if (li !== -1 && delta !== 0) {
    const lessons = blocks[li];
    const origEnd = lessons.endMin;
    const d = Math.max(delta, lessons.startMin + 5 - origEnd); // уроки не короче 5 минут
    lessons.endMin = origEnd + d;
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (i === li || b.startMin < origEnd) continue;
      b.startMin += d;
      if (b.type !== 'sleep') b.endMin += d;
      if (b.endMin <= b.startMin) b.endMin = b.startMin + 1; // защита от «нулевых» блоков
    }
    blocks.forEach((b) => { b.shifted = d !== 0 && (b === lessons || b.startMin >= origEnd + d); });
  }

  for (const b of blocks) {
    b.startMs = dushanbeToMs(day.date, b.startMin);
    b.endMs = dushanbeToMs(day.date, b.endMin);
  }
  return blocks.sort((a, b) => a.startMs - b.startMs);
}

export function makeSchedule(data) {
  const byDate = new Map(data.days.map((d) => [d.date, d]));
  return {
    data,
    days: data.days,
    getDay: (date) => byDate.get(date),
    blocksFor(date, lessonsEnd) {
      const blocks = resolveDay(byDate.get(date), lessonsEnd);
      // Сон через полночь заканчивается не позже первого блока следующего утра
      // (например, сон «22:00–06:00», а подъём в 05:45 → показываем сон до 05:45).
      const nextFirst = resolveDay(byDate.get(addDays(date, 1)), lessonsEnd)[0];
      if (nextFirst) {
        for (const b of blocks) {
          if (b.type === 'sleep' && b.endMs > nextFirst.startMs && b.startMs < nextFirst.startMs) {
            b.endMin -= (b.endMs - nextFirst.startMs) / 60000;
            b.endMs = nextFirst.startMs;
          }
        }
      }
      return blocks;
    },
    // Текущий и следующий блок для момента nowMs; date — сегодняшняя дата по Душанбе.
    // Смотрим вчера (сон через полночь), сегодня и завтра.
    locate(date, nowMs, lessonsEnd) {
      const all = [-1, 0, 1].flatMap((n) => this.blocksFor(addDays(date, n), lessonsEnd));
      let current = null;
      for (const b of all) {
        if (b.startMs <= nowMs && nowMs < b.endMs && (!current || b.startMs >= current.startMs)) current = b;
      }
      const next = all.filter((b) => b.startMs > nowMs && b !== current)
        .sort((a, b) => a.startMs - b.startMs)[0] || null;
      return { current, next };
    },
  };
}
