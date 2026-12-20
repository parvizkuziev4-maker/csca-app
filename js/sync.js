// ПРАВИЛО: не менять ключи и формат без миграции — у пользователей хранится прогресс.
//
// Синхронизация прогресса между устройствами через Supabase. Вход необязательный (почта + пароль).
// Без входа, без интернета или если библиотека с CDN не загрузилась — приложение работает как раньше.
// В облаке одна строка на пользователя: public.progress { user_id, data = { ключ: значение }, updated_at }.
// Синхронизируются только ключи прогресса (SYNC_KEYS). Онбординг, уведомления и тема — нет.
import { PROGRESS_KEYS, backupAll } from './safe-storage.js';
import { mergeAll, cloudView, stable, isObj, MARKS_KEY } from './sync-merge.js';
import * as store from './store.js';
import { emptyState } from './store.js';
import { QUIZ_DATA_VERSION } from './quiz.js';

// Публичные данные проекта (publishable-ключ можно держать в коде: доступ ограничен RLS)
const SUPABASE_URL = 'https://utwjhuskvbddzwtfuwuf.supabase.co';
const SUPABASE_KEY = 'sb_publishable_oOdsqXLlBmitK6i9l5vmJw_gpIHX5zC';
const LIB_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

// csca-progress-v1, csca-quiz-v1, csca-quiz-run, csca-done + csca-marks (время изменения отметок, «снято»)
export const SYNC_KEYS = [...PROGRESS_KEYS, MARKS_KEY];
const META_KEY = 'csca-sync-meta';            // служебное: чей прогресс на устройстве, когда менялся
const BEFORE_KEY = 'csca-backup-before-sync'; // копия перед каждым объединением
const AUTH_KEY = 'csca-auth';                 // сессия Supabase (persistSession)
const DEBOUNCE_MS = 3000;
const TABLE = 'progress';

// Для проверки на компьютере: на localhost можно направить запросы на тестовый сервер
function baseUrl() {
  try {
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return localStorage.getItem('csca-sync-dev-url') || SUPABASE_URL;
  } catch { /* ignore */ }
  return SUPABASE_URL;
}

let client = null;
let user = null;
let token = null;
let applying = false;   // сами пишем объединённые данные — это не «изменение пользователя»
let timer = null;
let busy = null;        // текущая синхронизация (Promise)
let onData = () => {};
const status = { state: 'off', error: '', email: '', at: 0 };
const statusListeners = new Set();

// ---------- служебные данные ----------
function readMeta() {
  try { const m = JSON.parse(localStorage.getItem(META_KEY)); if (isObj(m)) return m; } catch { /* ignore */ }
  return {};
}
function writeMeta(patch) {
  const m = { ...readMeta(), ...patch };
  try { localStorage.setItem(META_KEY, JSON.stringify(m)); } catch { /* ignore */ }
  return m;
}

function readLocal() {
  const out = {};
  for (const k of SYNC_KEYS) {
    try {
      const raw = localStorage.getItem(k);
      if (raw !== null) out[k] = JSON.parse(raw);
    } catch { /* повреждённый ключ не трогаем и не отправляем */ }
  }
  return out;
}

function writeLocal(data) {
  applying = true;
  try {
    for (const k of SYNC_KEYS) if (k in data) localStorage.setItem(k, JSON.stringify(data[k]));
  } finally { applying = false; }
  store.reload(); // экран «Прогресс»/«Теория» читают из памяти — подтягиваем новое
}

// Копия перед объединением: в csca-backup-before-sync (последняя) и в обычные csca-backup-<дата>
function backupBeforeSync(reason, local, cloud) {
  backupAll(reason); // сначала постоянная копия csca-backup-<дата> (хранятся последние 20)
  const data = {};
  for (const [k, v] of Object.entries(local)) data[k] = JSON.stringify(v);
  try {
    localStorage.setItem(BEFORE_KEY, JSON.stringify({ reason, at: new Date().toISOString(), user: user?.email || '', data, cloud }));
  } catch { /* нет места — объединение всё равно не удаляет данные */ }
}

// ---------- статус ----------
function setStatus(patch) {
  Object.assign(status, patch);
  statusListeners.forEach((fn) => { try { fn(getStatus()); } catch { /* ignore */ } });
}
export function getStatus() { return { ...status, signedIn: !!user }; }
export function onStatus(fn) { statusListeners.add(fn); return () => statusListeners.delete(fn); }

// ---------- библиотека ----------
let libPromise = null;
function loadClient() {
  if (client) return Promise.resolve(client);
  if (!libPromise) {
    libPromise = import(LIB_URL).then(({ createClient }) => {
      client = createClient(baseUrl(), SUPABASE_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: AUTH_KEY },
      });
      client.auth.onAuthStateChange((_ev, session) => {
        token = session?.access_token || null;
        user = session?.user || null;
        setStatus({ email: user?.email || '' });
      });
      return client;
    }).catch((e) => { libPromise = null; throw e; });
  }
  return libPromise;
}

const hasSavedSession = () => { try { return !!localStorage.getItem(AUTH_KEY); } catch { return false; } };

// ---------- облако ----------
// Каждый запрос — не дольше 12 секунд (иначе при плохой связи библиотека повторяет его долго и статус «висит»)
const TIMEOUT_MS = 12000;
function limited(q) {
  try { return q.abortSignal(AbortSignal.timeout(TIMEOUT_MS)); } catch { return q; }
}

async function fetchCloud() {
  const { data, error } = await limited(client.from(TABLE).select('data, updated_at').eq('user_id', user.id)).maybeSingle();
  if (error) throw error;
  return { data: isObj(data?.data) ? data.data : {}, at: data?.updated_at ? Date.parse(data.updated_at) || 0 : 0, exists: !!data };
}

async function upload(data) {
  const body = cloudView(data);
  const { data: row, error } = await limited(client.from(TABLE)
    .upsert({ user_id: user.id, data: body, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
    .select('updated_at')).single();
  if (error) throw error;
  writeMeta({ cloudAt: Date.parse(row?.updated_at) || Date.now(), pushed: stable(body), pending: false });
}

// Пустой прогресс (для входа в другой аккаунт на этом устройстве). Настройки устройства сохраняются.
function emptyData(local) {
  const settings = isObj(local['csca-progress-v1']?.settings) ? local['csca-progress-v1'].settings : emptyState().settings;
  return {
    'csca-progress-v1': { ...emptyState(), settings },
    'csca-quiz-v1': { v: QUIZ_DATA_VERSION, results: {}, tests: [], mist: {}, notTopic: {} },
    'csca-quiz-run': null,
    'csca-done': {},
    [MARKS_KEY]: {},
  };
}

// Подтянуть облако → объединить → записать и локально, и в облако
async function pullNow() {
  const meta = readMeta();
  const cloud = await fetchCloud();
  const local = readLocal();
  let merged;
  let reason;
  if (meta.owner && meta.owner !== user.id) {
    // На устройстве прогресс другого аккаунта: копия в бэкап, показываем только прогресс этого аккаунта
    reason = 'перед входом в другой аккаунт';
    const base = emptyData(local);
    merged = mergeAll(base, cloud.data, false);
    merged['csca-progress-v1'] = { ...merged['csca-progress-v1'], settings: base['csca-progress-v1'].settings };
  } else {
    reason = 'перед синхронизацией с облаком';
    const localNewer = (Number(meta.localAt) || 0) > cloud.at;
    merged = mergeAll(local, cloud.data, localNewer);
  }
  const localChanged = stable(merged) !== stable(local);
  if (localChanged) {
    backupBeforeSync(reason, local, cloud.data);
    writeLocal(merged);
  }
  writeMeta({ owner: user.id, cloudAt: cloud.at, localAt: Math.max(Number(meta.localAt) || 0, cloud.at) });
  if (!cloud.exists || stable(cloudView(merged)) !== stable(cloud.data)) await upload(merged);
  else writeMeta({ pushed: stable(cloudView(merged)), pending: false });
  setStatus({ state: 'ok', error: '', at: Date.now() });
  if (localChanged) onData();
}

// Отправить изменения. Если в облаке появилось новое с другого устройства — сначала объединяем.
async function pushNow() {
  const meta = readMeta();
  const body = cloudView(readLocal());
  if (stable(body) === meta.pushed && !meta.pending) return;
  const { data, error } = await limited(client.from(TABLE).select('updated_at').eq('user_id', user.id)).maybeSingle();
  if (error) throw error;
  const cloudAt = data?.updated_at ? Date.parse(data.updated_at) || 0 : 0;
  if (!data || cloudAt > (Number(meta.cloudAt) || 0)) return pullNow();
  await upload(readLocal());
  setStatus({ state: 'ok', error: '', at: Date.now() });
}

// Одна операция за раз; ошибка сети → «не синхронизировано», изменения ждут сети
function run(fn) {
  if (!user) return Promise.resolve();
  const next = (busy || Promise.resolve()).catch(() => {}).then(async () => {
    try {
      if (navigator.onLine === false) throw new Error('offline');
      await fn();
    } catch (e) {
      writeMeta({ pending: true });
      setStatus({ state: 'error', error: navigator.onLine === false ? 'нет интернета' : errorText(e).replace(/^./, (c) => c.toLowerCase()) });
    }
  });
  busy = next;
  return next;
}

export const syncNow = () => run(pullNow);
const pushSoon = () => run(pushNow);

// При закрытии/сворачивании: запрос, который браузер доставит, даже если страница уже закрывается
function flushOnLeave() {
  if (!user || !token) return;
  clearTimeout(timer);
  const meta = readMeta();
  const body = cloudView(readLocal());
  const sig = stable(body);
  if (sig === meta.pushed && !meta.pending) return;
  const json = JSON.stringify({ user_id: user.id, data: body, updated_at: new Date().toISOString() });
  if (json.length > 60000) { pushSoon(); return; } // keepalive ограничен 64 КБ
  try {
    fetch(`${baseUrl()}/rest/v1/${TABLE}?on_conflict=user_id`, {
      method: 'POST',
      keepalive: true,
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: json,
    }).then((r) => {
      if (r.ok) writeMeta({ pushed: sig, pending: false, cloudAt: Date.parse(JSON.parse(json).updated_at) });
      else writeMeta({ pending: true });
    }).catch(() => writeMeta({ pending: true }));
  } catch { writeMeta({ pending: true }); }
}

// ---------- изменения прогресса ----------
// Любая запись в ключ прогресса (отметка дня, тест, карточка) → отметка времени и отправка через 3 секунды
// Время каждой отметки дня, блока и подтемы: при отметке { on: true, at }, при снятии { on: false, at }.
// Сами ключи прогресса не меняются — время лежит рядом, в csca-marks.
function parse(raw) { try { return JSON.parse(raw); } catch { return null; } }
function changedMarks(key, beforeRaw, afterRaw) {
  const b = parse(beforeRaw), a = parse(afterRaw);
  const out = {};
  const at = Date.now();
  const flags = (x, y, prefix) => {
    const xo = isObj(x) ? x : {}, yo = isObj(y) ? y : {};
    for (const k of new Set([...Object.keys(xo), ...Object.keys(yo)])) {
      if (!!xo[k] !== !!yo[k]) out[`${prefix}|${k}`] = { on: !!yo[k], at };
    }
  };
  if (key === 'csca-done') flags(b, a, 'day');
  if (key === 'csca-progress-v1') {
    flags(b?.done, a?.done, 'blk');
    const xs = isObj(b?.subtopics) ? b.subtopics : {}, ys = isObj(a?.subtopics) ? a.subtopics : {};
    for (const k of new Set([...Object.keys(xs), ...Object.keys(ys)])) {
      if (stable(xs[k]) !== stable(ys[k])) out[`sub|${k}`] = { on: !!ys[k], at };
    }
  }
  return out;
}

function watchStorage() {
  const proto = Storage.prototype;
  const orig = proto.setItem;
  proto.setItem = function (key, value) {
    const before = this === localStorage && SYNC_KEYS.includes(key) ? this.getItem(key) : undefined;
    orig.call(this, key, value);
    if (before === undefined || applying || before === String(value)) return;
    if (key === 'csca-done' || key === 'csca-progress-v1') {
      try {
        const marks = changedMarks(key, before, String(value));
        if (Object.keys(marks).length) {
          const cur = parse(this.getItem(MARKS_KEY));
          orig.call(this, MARKS_KEY, JSON.stringify({ ...(isObj(cur) ? cur : {}), ...marks }));
        }
      } catch { /* время отметки не записалось — сама отметка уже сохранена */ }
    }
    writeMeta({ localAt: Date.now() });
    if (!user) return;
    clearTimeout(timer);
    timer = setTimeout(pushSoon, DEBOUNCE_MS);
  };
}

// ---------- вход ----------
function errorText(e) {
  const m = String(e?.message || e || '');
  if (/already registered|already exists/i.test(m)) return 'Эта почта уже зарегистрирована — нажми «Войти»';
  if (/invalid login|invalid_credentials|invalid grant/i.test(m)) return 'Неверная почта или пароль';
  if (/valid email|email address.*invalid|unable to validate email/i.test(m)) return 'Проверь адрес почты';
  if (/password/i.test(m) && /6|short|weak/i.test(m)) return 'Пароль — не меньше 6 символов';
  if (/rate limit|too many/i.test(m)) return 'Слишком много попыток, подожди минуту';
  if (/fetch|network|load failed|failed to|abort|timeout|timed out/i.test(m)) return 'Нет связи с сервером';
  return m || 'Не получилось';
}

function check(email, password) {
  if (!/^\S+@\S+\.\S+$/.test(String(email || '').trim())) throw new Error('Проверь адрес почты');
  if (String(password || '').length < 6) throw new Error('Пароль — не меньше 6 символов');
}

async function withClient() {
  try { return await loadClient(); } catch { throw new Error('Нет связи с сервером. Проверь интернет и попробуй ещё раз'); }
}

export async function signUp(email, password) {
  check(email, password);
  const c = await withClient();
  const { data, error } = await c.auth.signUp({ email: email.trim(), password });
  if (error) throw new Error(errorText(error));
  if (!data.session) throw new Error('Аккаунт создан, но вход не выполнен. Нажми «Войти»');
  await afterSignIn(data.session);
}

export async function signIn(email, password) {
  check(email, password);
  const c = await withClient();
  const { data, error } = await c.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw new Error(errorText(error));
  await afterSignIn(data.session);
}

async function afterSignIn(session) {
  user = session.user;
  token = session.access_token;
  setStatus({ email: user.email, state: 'syncing', error: '' });
  await syncNow();
}

export async function signOut() {
  if (!client) return;
  clearTimeout(timer);
  try { await run(pushNow); } catch { /* ignore */ }
  await client.auth.signOut({ scope: 'local' }).catch(() => {});
  user = null;
  token = null;
  setStatus({ state: 'off', error: '', email: '', at: 0 }); // локальный прогресс остаётся на устройстве
}

// ---------- запуск ----------
let lastPull = 0;
async function resume() {
  if (!hasSavedSession()) return;
  try {
    const c = await loadClient();
    const { data } = await c.auth.getSession();
    if (!data.session) { setStatus({ state: 'off' }); return; }
    user = data.session.user;
    token = data.session.access_token;
    setStatus({ email: user.email, state: 'syncing' });
    lastPull = Date.now();
    await syncNow();
  } catch {
    setStatus({ state: 'error', error: navigator.onLine === false ? 'нет интернета' : 'нет связи с сервером' });
  }
}

// rerender — перерисовать текущий экран после того, как пришли данные с другого устройства
export function initSync({ rerender } = {}) {
  if (rerender) onData = rerender;
  watchStorage();
  resume();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { flushOnLeave(); return; }
    if (!user) { if (!client && hasSavedSession()) resume(); return; }
    if (Date.now() - lastPull < 3000) return;
    lastPull = Date.now();
    syncNow();
  });
  window.addEventListener('pagehide', flushOnLeave);
  window.addEventListener('online', () => {
    if (!client && hasSavedSession()) { resume(); return; }
    if (user) pushSoon();
  });
}
