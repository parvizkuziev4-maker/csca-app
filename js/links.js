// Переходы из блоков расписания: по тексту и типу блока возвращаем, куда вести.
// Правила живут здесь, в коде, а не в schedule.json: при замене schedule.json переходы не пропадают.
// Поле block.link (если есть) главнее правил.

export const VIDEO_ID = 'bUUaTQ0hqjA';
export const CSCA_SITE = 'https://www.csca.cn';

// «Декабрь 2025» → dec25 и т. д. (все месяцы — на случай новых экзаменов)
const MONTHS = {
  январь: 'jan', февраль: 'feb', март: 'mar', апрель: 'apr', май: 'may', июнь: 'jun',
  июль: 'jul', август: 'aug', сентябрь: 'sep', октябрь: 'oct', ноябрь: 'nov', декабрь: 'dec',
};
const EXAM_RE = new RegExp(`(${Object.keys(MONTHS).join('|')})\\s+(20\\d\\d)`, 'i');

export function examCode(text) {
  const m = String(text || '').match(EXAM_RE);
  return m ? MONTHS[m[1].toLowerCase()] + m[2].slice(2) : null;
}

// Темы по ключевым словам (порядок важен: первое совпадение побеждает)
const TOPIC_WORDS = [
  [/функции и неравенства|functions (and|&) inequalities/i, ['func', 'ineq']],
  [/множеств|\bsets?\b/i, ['sets']],
  [/чётност|четност|обратн\S* функци|odd\s*\/\s*even|inverse function/i, ['func']],
  [/комплексн|complex number/i, ['complex']],
  [/вектор|vector/i, ['vect']],
  [/эллипс|гипербол|парабол|кривые|ellipse|hyperbola|parabola|conic/i, ['conics']],
  [/статистик|дисперси|вероятност|statistic|variance|probability/i, ['prob']],
  [/объёмн|объемн|solid geometry/i, ['solid']],
];

export function topicsFor(text) {
  for (const [re, ids] of TOPIC_WORDS) if (re.test(text)) return ids;
  return null;
}

// Экзамен дня: из блока «Настоящий экзамен …», иначе из любого блока дня, где назван экзамен
function dayExam(day) {
  const blocks = day?.blocks || [];
  const real = blocks.find((b) => /Настоящий экзамен/i.test(b.task) && examCode(b.task));
  if (real) return examCode(real.task);
  const any = blocks.find((b) => /экзамен|Повтор на время/i.test(b.task) && examCode(b.task));
  return any ? examCode(any.task) : null;
}

const NO_LINK = /^Намаз:|Сон|Обед|Перерыв|Дорога|Зал|Дополнительные уроки|Отдых/i;
const STUDY = new Set(['video', 'topic', 'test', 'review']);

// Возвращает { href, external, label } или null
export function linkFor(block, day) {
  if (!block) return null;
  if (block.link) {
    const external = /^https?:/i.test(block.link);
    return { href: block.link, external, label: external ? 'Открыть ссылку' : 'Открыть' };
  }
  const t = String(block.task || '');
  if (/^Намаз:/i.test(t) || block.type === 'sleep') return null;

  const exam = examCode(t);

  // 1–2. Повтор на время
  if (/Повтор на время/i.test(t) && exam) {
    if (/вопросы\s*1\s*[–-]\s*24\s*за\s*30\s*минут/i.test(t)) {
      return { href: `#cards?exam=${exam}&mode=exam&count=24&minutes=30`, label: 'Экзамен на время: вопросы 1–24, 30 минут' };
    }
    if (/целиком/i.test(t)) {
      return { href: `#cards?exam=${exam}&mode=exam&count=48&minutes=60`, label: 'Экзамен на время: 48 вопросов, 60 минут' };
    }
  }
  // 3. Настоящий экзамен <месяц год> → тренировка с первого нерешённого
  if (/Настоящий экзамен/i.test(t) && exam) {
    return { href: `#cards?exam=${exam}&mode=train`, label: 'Тренировка с первого нерешённого вопроса' };
  }
  // 4. Непонятные вопросы → стопка ошибок экзамена этого дня
  if (/Непонятные вопросы/i.test(t)) {
    const de = dayExam(day);
    return de
      ? { href: `#cards?filter=mistakes&exam=${de}`, label: 'Стопка ошибок этого экзамена' }
      : { href: '#cards?filter=mistakes', label: 'Стопка ошибок' };
  }
  // 4б. Разбор: <экзамен> (после «Повтора на время») → стопка ошибок этого экзамена
  if (/^Разбор/i.test(t) && exam) {
    return { href: `#cards?filter=mistakes&exam=${exam}`, label: 'Стопка ошибок этого экзамена' };
  }
  // 5. Стопка ошибок / повтор карточек → вся стопка ошибок
  if (/Стопка ошибок|повтор карточек/i.test(t)) {
    return { href: '#cards?filter=mistakes', label: 'Стопка ошибок, все экзамены' };
  }
  // 6. Видео ЧЧ:ММ:СС → YouTube с этой секунды
  const v = t.match(/Видео\s+(\d{1,2}):(\d{2}):(\d{2})/i);
  if (v) {
    const sec = Number(v[1]) * 3600 + Number(v[2]) * 60 + Number(v[3]);
    return { href: `https://www.youtube.com/watch?v=${VIDEO_ID}&t=${sec}s`, external: true, label: `Видео с ${v[1]}:${v[2]}:${v[3]}` };
  }
  // 7. Новая тема / Повтор: → экран «Темы»
  if (/Новая тема:|Повтор:/i.test(t)) {
    const ids = topicsFor(t);
    if (ids) return { href: `#topics?id=${ids.join(',')}`, label: 'Открыть тему' };
  }
  // 8. Шпаргалка → «Формулы»
  if (/Шпаргалк/i.test(t)) return { href: '#cheatsheet', label: 'Формулы' };
  // 9. CSCA: → сайт CSCA
  if (/CSCA:/.test(t)) return { href: CSCA_SITE, external: true, label: 'Сайт CSCA' };
  // 10. Быт, уроки, зал — без перехода
  if (NO_LINK.test(t)) return null;
  // Запасное правило: учебный блок, где названа тема («Задачи на комплексные числа») → эта тема
  if (STUDY.has(block.type)) {
    const ids = topicsFor(t);
    if (ids) return { href: `#topics?id=${ids.join(',')}`, label: 'Открыть тему' };
  }
  return null;
}

// '#cards?exam=jan26&mode=train' → { name: 'cards', params: { exam: 'jan26', mode: 'train' } }
export function parseHash(hash) {
  const h = String(hash || '').replace(/^#/, '');
  const [name, query = ''] = h.split('?');
  const params = Object.fromEntries(new URLSearchParams(query));
  return { name: name.split('/')[0], params };
}
