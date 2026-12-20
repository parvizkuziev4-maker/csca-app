// ПРАВИЛО: не менять ключи и формат без миграции — у пользователей хранится прогресс.
// Ключи прогресса: csca-progress-v1, csca-quiz-v1, csca-quiz-run, csca-done. Их никогда не переименовывать и не удалять.
//
// Безопасное чтение/запись localStorage. Если сохранённое значение не читается или имеет неожиданный вид,
// оно сначала копируется в csca-backup-<дата>, и только потом приложение берёт пустое/исправленное значение.

export const PROGRESS_KEYS = ['csca-progress-v1', 'csca-quiz-v1', 'csca-quiz-run', 'csca-done'];
const BACKUP_PREFIX = 'csca-backup-';
const MAX_BACKUPS = 20;

function stamp() {
  // csca-backup-2026-12-20_13-40-05 (время устройства)
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
}

// Сохраняет копию данных в новый ключ csca-backup-<дата>. Возвращает имя ключа (или null).
export function backup(reason, data) {
  try {
    // Такая же копия уже есть — не плодим новые (иначе повреждённый ключ при каждом чтении вытеснил бы старые копии)
    const body = JSON.stringify(data);
    for (const k of listBackups()) {
      try { if (JSON.stringify(JSON.parse(localStorage.getItem(k)).data) === body) return k; } catch { /* ignore */ }
    }
    let key = BACKUP_PREFIX + stamp();
    for (let i = 2; localStorage.getItem(key) !== null; i++) key = `${BACKUP_PREFIX}${stamp()}-${i}`;
    localStorage.setItem(key, JSON.stringify({ reason, at: new Date().toISOString(), data }));
    pruneBackups();
    return key;
  } catch {
    return null; // нет места — старые данные всё равно не трогаем до записи
  }
}

// Резервная копия ключа целиком, как он лежит сейчас (строкой)
export function backupKey(key, reason) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return null;
    return backup(reason, { [key]: raw });
  } catch { return null; }
}

// Копия всех 4 ключей прогресса (перед восстановлением и сбросом)
export function backupAll(reason) {
  const data = {};
  try { for (const k of PROGRESS_KEYS) { const v = localStorage.getItem(k); if (v !== null) data[k] = v; } } catch { /* ignore */ }
  return Object.keys(data).length ? backup(reason, data) : null;
}

export function listBackups() {
  const out = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(BACKUP_PREFIX)) out.push(k);
    }
  } catch { /* ignore */ }
  return out.sort();
}

// Храним последние MAX_BACKUPS копий (самые старые удаляются; ключи прогресса не трогаются)
function pruneBackups() {
  const list = listBackups();
  for (const k of list.slice(0, Math.max(0, list.length - MAX_BACKUPS))) {
    try { localStorage.removeItem(k); } catch { /* ignore */ }
  }
}

// Чтение JSON. isValid(value) — подходит ли значение. Если нет — копия в бэкап и fallback.
export function readJSON(key, fallback, isValid = (v) => v && typeof v === 'object') {
  let raw = null;
  try { raw = localStorage.getItem(key); } catch { return fallback; }
  if (raw === null) return fallback;
  let value;
  try { value = JSON.parse(raw); } catch {
    backupKey(key, 'не читается (повреждённый JSON)');
    return fallback;
  }
  if (value === null) return fallback;
  if (!isValid(value)) {
    backupKey(key, 'неожиданный формат');
    return fallback;
  }
  return value;
}

export function writeJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

export const isPlainObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
