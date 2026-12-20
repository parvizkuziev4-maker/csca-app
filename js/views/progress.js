// Экран «Прогресс» (во вкладке «Ещё»): копия прогресса текстом или файлом, восстановление, сброс.
// На iPhone скачивание файла из приложения с экрана «Домой» часто не работает — поэтому есть копирование текстом.
import { esc, toast } from '../ui.js';
import { exportAll, parseBackup, describe, importAll, resetAll } from '../backup.js';
import { listBackups } from '../safe-storage.js';

export default function progress(el) {
  function render() {
    const text = exportAll();
    let now = 'пустой прогресс';
    try { now = describe(parseBackup(text)); } catch { /* на устройстве ещё нет ни одного ключа прогресса */ }
    el.innerHTML = `
      <section class="card">
        <h2>Сейчас на этом телефоне</h2>
        <p>${esc(now)}</p>
        <p class="muted small">Прогресс хранится только на этом устройстве и сохраняется сам после каждого действия.
          Чтобы не потерять его, иногда копируй прогресс и отправляй себе в Telegram.</p>
      </section>

      <section class="card">
        <h2>Копировать прогресс как текст</h2>
        <p class="muted small">Нажми «Копировать», открой Telegram → «Избранное» и вставь сообщение.</p>
        <button class="btn primary wide" data-act="copy">📋 Копировать</button>
        <textarea id="pg-out" class="pg-text" readonly rows="3" aria-label="Прогресс текстом">${esc(text)}</textarea>
      </section>

      <section class="card">
        <h2>Вставить прогресс из текста</h2>
        <p class="muted small">Скопируй сообщение с прогрессом из Telegram, вставь сюда и нажми «Восстановить».</p>
        <textarea id="pg-in" class="pg-text" rows="4" placeholder="Вставь сюда текст прогресса"></textarea>
        <button class="btn wide" data-act="restore">⬆ Восстановить</button>
      </section>

      <section class="card">
        <h2>Файлом</h2>
        <div class="btn-col">
          <button class="btn wide" data-act="export">⬇ Сохранить файл прогресса</button>
          <label class="btn wide file-btn">⬆ Загрузить из файла<input type="file" id="pg-file" accept="application/json,.json,.txt" hidden></label>
        </div>
        <p class="muted small">Подходят и старые файлы из «Настроек».</p>
      </section>

      <section class="card">
        <h2>Сбросить прогресс</h2>
        <p class="muted small">Удалит отметки дней, результаты тестов, тетрадь ошибок и карточки. Перед сбросом приложение
          сохранит копию внутри телефона (${listBackups().length} ${listBackups().length === 1 ? 'копия' : 'копий'} сейчас).</p>
        <button class="btn danger wide" data-act="reset">Сбросить прогресс</button>
      </section>`;
  }

  async function copy() {
    const ta = el.querySelector('#pg-out');
    const text = ta.value;
    try {
      await navigator.clipboard.writeText(text);
      toast('Скопировано. Вставь в Telegram');
    } catch {
      // Запасной способ: выделить текст в поле
      ta.focus(); ta.select(); ta.setSelectionRange(0, text.length);
      let ok = false;
      try { ok = document.execCommand('copy'); } catch { /* ignore */ }
      toast(ok ? 'Скопировано. Вставь в Telegram' : 'Текст выделен — нажми «Скопировать»');
    }
  }

  function restore(text) {
    let parsed;
    try { parsed = parseBackup(text); } catch (e) { toast(e.message); return; }
    const when = parsed.exportedAt ? ` от ${new Date(parsed.exportedAt).toLocaleString('ru-RU')}` : '';
    if (!confirm(`Восстановить прогресс${when}?\n\nВ копии: ${describe(parsed)}.\n\nТекущий прогресс заменится (его копия сохранится в телефоне).`)) return;
    try {
      importAll(parsed);
      toast('Прогресс восстановлен');
      setTimeout(() => location.reload(), 600);
    } catch {
      toast('Не удалось записать: нет места в памяти');
    }
  }

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    switch (b.dataset.act) {
      case 'copy': copy(); break;
      case 'restore': restore(el.querySelector('#pg-in').value); break;
      case 'export': {
        const blob = new Blob([exportAll()], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `csca-progress-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        break;
      }
      case 'reset':
        if (!confirm('Сбросить весь прогресс: отметки дней, тесты, тетрадь ошибок, карточки?\n\nКопия сохранится в телефоне, но вернуть её можно будет только вручную.')) return;
        if (!confirm('Точно сбросить? Лучше сначала нажми «Копировать» и отправь прогресс себе в Telegram.')) return;
        resetAll();
        toast('Прогресс сброшен');
        setTimeout(() => location.reload(), 600);
        break;
    }
  });
  el.addEventListener('change', async (e) => {
    if (e.target.id === 'pg-file' && e.target.files[0]) restore(await e.target.files[0].text());
  });

  render();
}
