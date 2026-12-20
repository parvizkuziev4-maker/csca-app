// ПРАВИЛО: не менять ключи и формат без миграции — у пользователей хранится прогресс.
// Ключ csca-progress-v1 никогда не переименовывать и не удалять.
// Новое поле или другой формат → поднять DATA_VERSION и дописать шаг в MIGRATIONS.
//
// Прогресс в localStorage. Одна запись, одна структура — легко экспортировать.
import { readJSON, writeJSON, backup, backupKey, isPlainObject } from './safe-storage.js';

const KEY = 'csca-progress-v1';
export const DATA_VERSION = 1;
// Шаг миграции: из версии N в N+1. Данные переносятся, а не стираются.
const MIGRATIONS = {
  // 0 → 1: очень старые записи без номера версии; формат тот же
  0: (o) => { o.version = 1; return o; },
};

export function emptyState() {
  return {
    version: DATA_VERSION,
    done: {},          // { 'YYYY-MM-DD#index': true } — сделанные блоки
    subtopics: {},     // { 'topicId|subIndex': 'ok' | 'repeat' }
    cards: {},         // { cardId: { streak, correct, wrong, lastAnswer } }
    mistakes: {},      // { cardId: true } — стопка ошибок
    exams: [],         // [{ examId, examName, at, score, total, wrongIds }]
    settings: {
      lessonsEnd: '17:00',
      notify: false,
      theme: 'auto',   // auto | light | dark
    },
  };
}

let state = load();
const listeners = new Set();

function load() {
  const obj = readJSON(KEY, null, isPlainObject); // не читается → копия в csca-backup-<дата>
  if (!obj) return emptyState();
  return merge(obj, true);
}

// Миграции и проверка полей. Если что-то не того типа — сначала копия в csca-backup-<дата>, потом исправление.
function merge(obj, persist = false) {
  const base = emptyState();
  if (!isPlainObject(obj)) return base;
  let changed = false;
  let ver = Number.isInteger(obj.version) ? obj.version : 0;
  if (ver < DATA_VERSION) {
    backup(`csca-progress-v1: перед миграцией с версии ${ver}`, { [KEY]: JSON.stringify(obj) });
    while (ver < DATA_VERSION) { obj = MIGRATIONS[ver](obj) || obj; ver++; }
    obj.version = DATA_VERSION;
    changed = true;
  }
  const bad = ['done', 'subtopics', 'cards', 'mistakes', 'settings'].filter((k) => k in obj && !isPlainObject(obj[k]));
  if ('exams' in obj && !Array.isArray(obj.exams)) bad.push('exams');
  if (bad.length) {
    backup(`csca-progress-v1: неожиданный тип полей ${bad.join(', ')}`, { [KEY]: JSON.stringify(obj) });
    for (const k of bad) delete obj[k];
    changed = true;
  }
  const out = {
    ...base, ...obj,
    settings: { ...base.settings, ...(obj.settings || {}) },
    exams: Array.isArray(obj.exams) ? obj.exams : [],
  };
  if (persist && changed) writeJSON(KEY, out);
  return out;
}

export function get() {
  return state;
}

export function save() {
  writeJSON(KEY, state); // при ошибке (память переполнена) приложение работает дальше
  listeners.forEach((fn) => fn(state));
}

export function update(fn) {
  fn(state);
  save();
}

// Перечитать из localStorage (после синхронизации с другим устройством). Формат не меняется.
export function reload() {
  state = load();
  listeners.forEach((fn) => fn(state));
}

export function onChange(fn) {
  listeners.add(fn);
}

export function reset() {
  backupKey(KEY, 'сброс прогресса');
  const keepSettings = state.settings;
  state = emptyState();
  state.settings = keepSettings;
  save();
}

export function exportJson() {
  return JSON.stringify({ app: 'csca-prep', exportedAt: new Date().toISOString(), ...state }, null, 2);
}

export function importJson(text) {
  const obj = JSON.parse(text);
  if (!obj || typeof obj !== 'object' || !('cards' in obj || 'done' in obj)) {
    throw new Error('Это не файл прогресса CSCA');
  }
  delete obj.app;
  delete obj.exportedAt;
  backupKey(KEY, 'перед импортом прогресса');
  state = merge(obj);
  save();
}

// ---- Карточки ----

// Ответ в режиме тренировки: ошибка → в стопку; 3 верных подряд → из стопки.
export function recordAnswer(cardId, correct) {
  update((s) => {
    const c = s.cards[cardId] || (s.cards[cardId] = { streak: 0, correct: 0, wrong: 0 });
    if (correct) {
      c.correct++;
      c.streak++;
      if (s.mistakes[cardId] && c.streak >= 3) delete s.mistakes[cardId];
    } else {
      c.wrong++;
      c.streak = 0;
      s.mistakes[cardId] = true;
    }
    c.last = Date.now();
  });
}
