// Экран «Настройки»: аккаунт (синхронизация), конец доп. уроков (сдвиг расписания), уведомления, тема, сброс, экспорт/импорт.
import * as store from '../store.js';
import { DEFAULT_LESSONS_END } from '../schedule.js';
import { toast, applyTheme } from '../ui.js';
import { APP_VERSION } from '../version.js';
import { plural } from '../time.js';
import * as sync from '../sync.js';

export default function settings(el, ctx) {
  function render() {
    const s = store.get().settings;
    const notifSupported = 'Notification' in window;
    const perm = notifSupported ? Notification.permission : 'unsupported';
    el.innerHTML = `
      <section class="card" id="account">${accountHtml()}</section>

      <section class="card">
        <h2>Дополнительные уроки</h2>
        <label class="field">
          <span>Уроки заканчиваются в</span>
          <input type="time" id="lessons-end" value="${s.lessonsEnd}" step="300">
        </label>
        <p class="muted small">По умолчанию ${DEFAULT_LESSONS_END}. Меняется конец второго блока уроков (после Асра);
          все блоки после него сдвигаются на ту же разницу. Время подъёма не меняется.</p>
        ${s.lessonsEnd !== DEFAULT_LESSONS_END ? `<button class="btn wide" data-act="lessons-reset">Вернуть ${DEFAULT_LESSONS_END}</button>` : ''}
      </section>

      <section class="card">
        <h2>Уведомления</h2>
        <label class="switch">
          <input type="checkbox" id="notify" ${s.notify && perm === 'granted' ? 'checked' : ''} ${notifSupported ? '' : 'disabled'}>
          <span>Сообщать о начале каждого блока</span>
        </label>
        <p class="muted small">
          ${!notifSupported ? 'Этот браузер не поддерживает уведомления. На iPhone они работают, только если приложение установлено на экран «Домой» (iOS 16.4+).'
            : perm === 'denied' ? 'Уведомления запрещены в настройках браузера. Разрешите их для этого сайта и включите снова.'
            : 'Уведомления приходят, пока приложение открыто или свёрнуто (без сервера браузер не может будить закрытое приложение).'}
        </p>
        ${s.notify && perm === 'granted' ? '<button class="btn wide" data-act="test-notify">Проверить уведомление</button>' : ''}
      </section>

      <section class="card">
        <h2>Тема</h2>
        <div class="seg">
          ${[['auto', 'Как в системе'], ['light', 'Светлая'], ['dark', 'Тёмная']].map(([v, l]) =>
            `<button class="${s.theme === v ? 'on' : ''}" data-theme="${v}">${l}</button>`).join('')}
        </div>
      </section>

      <section class="card">
        <h2>Прогресс</h2>
        <p class="muted small">Копия прогресса текстом или файлом, восстановление и сброс — в разделе «Прогресс».</p>
        <a class="btn wide" href="#progress">Открыть «Прогресс» ›</a>
      </section>

      <section class="card">
        <h2>Обновление</h2>
        <p class="muted small">Версия: <b>${APP_VERSION}</b>. Расписание: <b>${scheduleInfo(ctx)}</b>. Если на телефоне видно старое расписание — нажмите кнопку.
          Приложение заново скачает все файлы. Прогресс и отметки не удаляются.</p>
        <button class="btn wide" data-act="update">🔄 Обновить приложение</button>
      </section>`;
  }

  el.addEventListener('change', async (e) => {
    if (e.target.id === 'lessons-end' && e.target.value) {
      store.update((s) => { s.settings.lessonsEnd = e.target.value; });
      toast(`Уроки до ${e.target.value}: расписание сдвинуто`);
      render();
    }
    if (e.target.id === 'notify') {
      if (e.target.checked) {
        const p = await Notification.requestPermission();
        store.update((s) => { s.settings.notify = p === 'granted'; });
        toast(p === 'granted' ? 'Уведомления включены' : 'Браузер не разрешил уведомления');
      } else {
        store.update((s) => { s.settings.notify = false; });
      }
      render();
    }
    if (e.target.id === 'import' && e.target.files[0]) {
      try {
        store.importJson(await e.target.files[0].text());
        toast('Прогресс загружен');
        location.reload();
      } catch (err) {
        toast('Ошибка: ' + err.message);
      }
    }
  });

  // ---- Аккаунт ----
  let accountMsg = '';
  let forgot = false;
  let pending = false;
  function accountHtml() {
    const st = sync.getStatus();
    const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const msg = accountMsg ? `<p class="acc-msg small">${esc(accountMsg)}</p>` : '';
    if (st.signedIn) {
      const time = st.at ? new Date(st.at).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '';
      const line = st.state === 'ok'
        ? `<span class="acc-dot ok"></span>Синхронизировано · ${time} · ${esc(st.email)}`
        : st.state === 'syncing'
          ? `<span class="acc-dot"></span>Синхронизирую… · ${esc(st.email)}`
          : `<span class="acc-dot off"></span>Не синхронизировано${st.error ? ` (${esc(st.error)})` : ''} · ${esc(st.email)}`;
      return `
        <h2>Аккаунт</h2>
        <p class="acc-status">${line}</p>
        <p class="muted small">Прогресс сохраняется в облаке и появляется на всех устройствах, где вы вошли в этот аккаунт.</p>
        ${msg}
        <div class="acc-btns">
          <button class="btn" data-act="sync-now" ${pending ? 'disabled' : ''}>Синхронизировать</button>
          <button class="btn ghost" data-act="sign-out" ${pending ? 'disabled' : ''}>Выйти</button>
        </div>`;
    }
    return `
      <h2>Аккаунт</h2>
      <p class="acc-status"><span class="acc-dot off"></span>Не синхронизировано</p>
      <p class="muted small">Вход необязательный. Войдите, чтобы прогресс был одинаковым на телефоне и компьютере.
        Без входа всё хранится только на этом устройстве, как раньше.</p>
      <form class="acc-form" autocomplete="on" novalidate>
        <label class="field"><span>Почта</span>
          <input type="email" id="acc-email" autocomplete="username" inputmode="email" required aria-describedby="acc-email-hint"></label>
        <p class="muted small acc-hint" id="acc-email-hint">Можно придумать любую почту, даже несуществующую. Она нужна только как логин. Запиши её и пароль, чтобы войти на другом устройстве.</p>
        <label class="field"><span>Пароль</span>
          <input type="password" id="acc-pass" autocomplete="current-password" minlength="6" required placeholder="не меньше 6 символов"></label>
        ${msg}
        <div class="acc-btns">
          <button class="btn primary" type="submit" data-act="sign-in" ${pending ? 'disabled' : ''}>Войти</button>
          <button class="btn" type="button" data-act="sign-up" ${pending ? 'disabled' : ''}>Регистрация</button>
        </div>
        <button class="linkbtn small" type="button" data-act="forgot">Забыл пароль</button>
        ${forgot ? '<p class="acc-note small">Напиши Панчо, он сбросит пароль.</p>' : ''}
      </form>`;
  }
  function renderAccount() {
    const box = el.querySelector('#account');
    if (!box) return;
    const email = box.querySelector('#acc-email')?.value;
    box.innerHTML = accountHtml();
    const inp = box.querySelector('#acc-email');
    if (inp && email) inp.value = email;
  }
  const offStatus = sync.onStatus(() => renderAccount());
  async function accountAction(act) {
    const email = el.querySelector('#acc-email')?.value || '';
    const pass = el.querySelector('#acc-pass')?.value || '';
    pending = true; accountMsg = ''; forgot = false;
    renderAccount();
    try {
      if (act === 'sign-in') { await sync.signIn(email, pass); toast('Вы вошли. Прогресс синхронизирован'); }
      if (act === 'sign-up') { await sync.signUp(email, pass); toast('Аккаунт создан. Прогресс в облаке'); }
      if (act === 'sign-out') { await sync.signOut(); toast('Вы вышли. Прогресс остался на этом устройстве'); }
      if (act === 'sync-now') await sync.syncNow();
    } catch (err) {
      accountMsg = err.message;
    }
    pending = false;
    renderAccount();
  }
  el.addEventListener('submit', (e) => { e.preventDefault(); accountAction('sign-in'); });

  el.addEventListener('click', (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if (t.dataset.act === 'forgot') { forgot = true; renderAccount(); return; }
    if (['sign-up', 'sign-out', 'sync-now'].includes(t.dataset.act)) { accountAction(t.dataset.act); return; }
    if (t.dataset.theme) {
      store.update((s) => { s.settings.theme = t.dataset.theme; });
      applyTheme();
      render();
    }
    switch (t.dataset.act) {
      case 'lessons-reset':
        store.update((s) => { s.settings.lessonsEnd = DEFAULT_LESSONS_END; });
        render();
        break;
      case 'test-notify':
        navigator.serviceWorker?.ready
          .then((reg) => reg.showNotification('CSCA: проверка', { body: 'Уведомления работают', icon: 'icons/icon-192.png' }))
          .catch(() => new Notification('CSCA: проверка', { body: 'Уведомления работают' }));
        break;
      case 'export': {
        const blob = new Blob([store.exportJson()], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `csca-progress-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        break;
      }
      case 'update':
        toast('Обновляю…');
        (async () => {
          try {
            for (const r of (await navigator.serviceWorker?.getRegistrations()) || []) await r.unregister();
            for (const k of (await caches?.keys()) || []) await caches.delete(k);
          } catch { /* ignore */ }
          location.reload();
        })();
        break;
      case 'reset':
        if (confirm('Удалить весь прогресс: отметки блоков, темы, карточки, стопку ошибок и результаты экзаменов?')) {
          store.reset();
          toast('Прогресс сброшен');
          render();
        }
        break;
    }
  });

  render();
  return () => offStatus();
}

// Короткая «подпись» расписания, чтобы на телефоне было видно, какое загружено
function scheduleInfo(ctx) {
  const days = ctx?.schedule?.days || [];
  const blocks = days.reduce((n, d) => n + d.blocks.length, 0);
  const d2 = days[1];
  return `${blocks} ${plural(blocks, 'блок', 'блока', 'блоков')}${d2 ? `, подъём ${d2.date.slice(8, 10)}.${d2.date.slice(5, 7)} в ${d2.blocks[0].start}` : ''}`;
}
