// Прогресс в localStorage. Одна запись, одна структура — легко экспортировать.
const KEY = 'csca-progress-v1';

export function emptyState() {
  return {
    version: 1,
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
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyState();
    return merge(JSON.parse(raw));
  } catch {
    return emptyState();
  }
}

function merge(obj) {
  const base = emptyState();
  if (!obj || typeof obj !== 'object') return base;
  return {
    ...base, ...obj,
    settings: { ...base.settings, ...(obj.settings || {}) },
    exams: Array.isArray(obj.exams) ? obj.exams : [],
  };
}

export function get() {
  return state;
}

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* память переполнена */ }
  listeners.forEach((fn) => fn(state));
}

export function update(fn) {
  fn(state);
  save();
}

export function onChange(fn) {
  listeners.add(fn);
}

export function reset() {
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
