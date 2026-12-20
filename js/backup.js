// ПРАВИЛО: не менять ключи и формат без миграции — у пользователей хранится прогресс.
//
// Перенос прогресса: все 4 ключа одной строкой (файл или текст для Telegram) и восстановление из неё.
// Перед восстановлением текущие данные копируются в csca-backup-<дата>.
import { PROGRESS_KEYS, backupAll, isPlainObject } from './safe-storage.js';
import { emptyState } from './store.js';
import { QUIZ_DATA_VERSION } from './quiz.js';

export const BACKUP_FORMAT = 2; // 1 — старый экспорт из «Настроек» (только csca-progress-v1)

export function exportAll() {
  const keys = {};
  for (const k of PROGRESS_KEYS) {
    try {
      const raw = localStorage.getItem(k);
      if (raw !== null) keys[k] = JSON.parse(raw);
    } catch { /* повреждённый ключ не экспортируем */ }
  }
  return JSON.stringify({ app: 'csca-prep', format: BACKUP_FORMAT, exportedAt: new Date().toISOString(), keys });
}

// Разбор текста: Telegram может добавить что-то до/после — берём от первой «{» до последней «}»
export function parseBackup(text) {
  const t = String(text || '');
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('В тексте нет данных прогресса');
  let obj;
  try { obj = JSON.parse(t.slice(a, b + 1)); } catch { throw new Error('Текст повреждён — скопируй его целиком ещё раз'); }
  if (!isPlainObject(obj)) throw new Error('Это не прогресс CSCA');
  // Новый формат: { app, format: 2, keys: { 'csca-done': {...}, ... } }
  if (isPlainObject(obj.keys)) {
    const keys = {};
    for (const k of PROGRESS_KEYS) if (k in obj.keys) keys[k] = obj.keys[k];
    if (!Object.keys(keys).length) throw new Error('В копии нет данных прогресса');
    return { keys, exportedAt: obj.exportedAt || null };
  }
  // Старый формат (экспорт из «Настроек»): сам объект csca-progress-v1
  if (obj.app === 'csca-prep' || 'cards' in obj || 'done' in obj) {
    const { app, exportedAt, ...rest } = obj;
    return { keys: { 'csca-progress-v1': rest }, exportedAt: exportedAt || null };
  }
  throw new Error('Это не прогресс CSCA');
}

// Короткое описание копии для подтверждения
export function describe({ keys }) {
  const parts = [];
  const done = keys['csca-done'];
  if (isPlainObject(done)) parts.push(`дней сделано: ${Object.keys(done).length}`);
  const q = keys['csca-quiz-v1'];
  if (isPlainObject(q)) {
    if (Array.isArray(q.tests)) parts.push(`тестов: ${q.tests.length}`);
    if (isPlainObject(q.mist)) parts.push(`в тетради ошибок: ${Object.keys(q.mist).length}`);
  }
  const p = keys['csca-progress-v1'];
  if (isPlainObject(p) && isPlainObject(p.cards)) parts.push(`карточек решено: ${Object.keys(p.cards).length}`);
  return parts.join(', ') || 'пустой прогресс';
}

// Восстановление: копия текущих данных → запись ключей из копии. Ключей, которых нет в копии, не трогаем.
export function importAll(parsed) {
  const saved = backupAll('перед восстановлением прогресса');
  for (const [k, v] of Object.entries(parsed.keys)) localStorage.setItem(k, JSON.stringify(v));
  return saved;
}

// Сброс: копия → пустые значения во всех ключах (сами ключи остаются)
export function resetAll() {
  const saved = backupAll('перед сбросом прогресса');
  let settings = {};
  try { settings = JSON.parse(localStorage.getItem('csca-progress-v1'))?.settings || {}; } catch { /* ignore */ }
  localStorage.setItem('csca-progress-v1', JSON.stringify({ ...emptyState(), settings: { ...emptyState().settings, ...settings } }));
  localStorage.setItem('csca-quiz-v1', JSON.stringify({ v: QUIZ_DATA_VERSION, results: {}, tests: [], mist: {}, notTopic: {} }));
  localStorage.setItem('csca-quiz-run', 'null');
  localStorage.setItem('csca-done', '{}');
  return saved;
}
