// Экран «План»: план по дням до экзамена 23 января (дизайн и данные из plan.html).
// Отметки дней — в localStorage 'csca-done', как в plan.html. В дни с темами вместо отметки — тест на 30 вопросов.
import { esc } from '../ui.js';
import { D, W, CORE, MIX, EXAM_DATE, VIDEOS } from '../plan-data.js';
import { dushanbeNow, dayNumber } from '../time.js';
import { swapContent, onSwipe, revealIfHidden } from '../fx.js';
import { doneDays, setDayDone, loadQuiz, quizState, topicStatus, STATUS_RU, pctOf, grade } from '../quiz.js';

const LET = 'ABCD';
const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const WD = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
const parse = (s) => { const [a, b, c] = s.split('-').map(Number); return new Date(Date.UTC(a, b - 1, c)); };
const nice = (s) => { const x = parse(s); return `${WD[x.getUTCDay()]} ${x.getUTCDate()} ${MON[x.getUTCMonth()]}`; };

// Состояние экрана между переключениями вкладок
let cur = null;

export default function plan(el) {
  const todayS = dushanbeNow().date;
  let ti = D.findIndex((x) => x.d === todayS);
  const isToday = ti >= 0;
  if (ti < 0) ti = todayS < D[0].d ? 0 : D.length - 1;
  if (cur === null) cur = ti;
  const left = Math.max(0, dayNumber(EXAM_DATE) - dayNumber(todayS));
  let data = null; // quiz.json — для тестов по темам (грузится в фоне)

  let animateIn = true; // квадратики дней появляются по очереди только при открытии экрана
  function render() {
    const done = doneDays();
    const nDone = D.filter((x) => done[x.d]).length;
    el.innerHTML = `
      <div class="plan${animateIn ? ' pl-anim' : ''}">
      <header class="pl-top">
        <h2 class="pl-h1">CSCA: 90+ баллов к 23 января</h2>
        <div class="pl-facts">
          <div class="y"><b>${left}</b><span>дней до экзамена</span></div>
          <div><b>44 из 48</b><span>правильных нужно для 90</span></div>
          <div><b>${nDone}</b><span>дней сделано из ${D.length}</span></div>
          <div><b>2 часа</b><span>в день после школы</span></div>
        </div>
        <p class="pl-reg">Регистрация на январский экзамен: с 30 декабря по 5 января (по уведомлению университета USTB). Проверь на <a href="https://www.csca.cn" target="_blank" rel="noopener">csca.cn</a> и запишись в первый же день.</p>
        <div class="pl-strip">${[1, 2, 3, 4, 5].map((w) => `<div class="pl-wk"><span>${w < 5 ? 'Неделя ' + w : 'Финал'}</span><div class="pl-sq">${
          D.map((x, i) => x.w !== w ? '' : `<button data-i="${i}" style="--d:${i}" class="${done[x.d] ? 'done ' : ''}${i === ti ? 'today ' : ''}${i === cur ? 'cur ' : ''}${x.ex ? 'ex' : ''}" aria-label="${esc(nice(x.d) + ': ' + x.t)}">${parse(x.d).getUTCDate()}</button>`).join('')
        }</div></div>`).join('')}</div>
      </header>

      <section class="pl-today" id="pl-card-wrap">
        <p class="pl-lbl">${label()}</p>
        <div class="pl-day swap-host" id="pl-card"><div class="swap-pane">${card(done)}</div></div>
        <div class="pl-nav">
          <button data-nav="prev" ${cur === 0 ? 'disabled' : ''}>← Предыдущий</button>
          <button data-nav="next" ${cur === D.length - 1 ? 'disabled' : ''}>Следующий →</button>
          <button data-nav="home">К сегодняшнему</button>
        </div>
      </section>

      <section class="pl-band pl-how">
        <h3 class="pl-h2">Как заниматься 2 часа</h3>
        <div class="pl-bar">
          <div style="width:25%;background:#0b4f63"><b>30 мин</b>Теория и формулы на карточку</div>
          <div style="width:8.3%;background:#b8860b"><b>10</b>Задачка дня</div>
          <div style="width:50%;background:#2f7f95"><b>60 мин</b>Практика: Ноя26, Апр26, Янв26</div>
          <div style="width:16.7%;background:#4a5a63"><b>20</b>Разбор со мной</div>
        </div>
        <div class="pl-rules">
          <p>Застрял на 3 минуты: ставь пометку и иди дальше. Пометки присылай мне пачкой.</p>
          <p>В будни решай только 3 экзамена из списка. Дек25, Мар26, Июн26 оставь на выходные.</p>
          <p>10 января проверка: если на полном экзамене меньше 34 из 48 → нужен запас времени или экзамен в марте.</p>
        </div>
      </section>

      <section class="pl-all">
        <h3 class="pl-h2">Весь план по дням</h3>
        <p class="pl-sub">Нажми на день, чтобы открыть его наверху.</p>
        ${[1, 2, 3, 4, 5].map((w) => `<div class="pl-wkh"><h3>${esc(W[w].split(' · ')[0])}</h3><span>${esc(W[w].split(' · ')[1])}</span></div>
          <div class="pl-grid">${D.map((x, i) => x.w !== w ? '' : `<button class="pl-mini ${done[x.d] ? 'done ' : ''}${i === ti ? 'today ' : ''}${x.ex ? 'ex' : ''}" data-i="${i}"><small>${esc(nice(x.d))}</small><b>${esc(x.t)}</b><i>${esc(x.ru)}</i></button>`).join('')}</div>`).join('')}
      </section>

      <section class="pl-band pl-mix">
        <h3 class="pl-h2">Тригонометрия — самая большая тема</h3>
        <p class="pl-sub">Сколько вопросов на каждую тему в среднем на одном экзамене (по 6 настоящим экзаменам из книги).</p>
        ${(() => { const mx = Math.max(...MIX.map((m) => m[1])); return MIX.map((m, i) => `<div class="pl-row"><span>${esc(m[0])}</span><div class="t${i === 0 ? ' big' : ''}" style="width:${(m[1] / mx * 100).toFixed(1)}%"></div><b>${String(m[1]).replace('.', ',')}</b></div>`).join(''); })()}
      </section>
      </div>`;
    animateIn = false;
    onSwipe(el.querySelector('#pl-card'), (dir) => go(cur + dir, dir));
  }

  const label = () => (cur === ti ? (isToday ? 'Сегодня · ' : 'Ближайший день · ') + esc(nice(D[cur].d)) : esc(nice(D[cur].d)));

  // Смена дня: обновляются только карточка дня, подпись и подсветка выбранного квадратика.
  // Верх экрана (отсчёт, полоса квадратиков) не перерисовывается.
  function go(i, dir) {
    if (i < 0 || i >= D.length) return;
    if (i === cur) return;
    cur = i;
    el.querySelectorAll('.pl-sq button').forEach((b) => b.classList.toggle('cur', +b.dataset.i === cur));
    el.querySelector('.pl-lbl').innerHTML = label();
    el.querySelector('[data-nav="prev"]').disabled = cur === 0;
    el.querySelector('[data-nav="next"]').disabled = cur === D.length - 1;
    const wrap = el.querySelector('#pl-card');
    swapContent(wrap, card(doneDays()), dir);
    if (dir) revealIfHidden(el.querySelector('#pl-card-wrap'));
  }

  function card(done) {
    const x = D[cur];
    let h = `<h2>${esc(x.t)}</h2><p class="pl-ru">${esc(x.ru)}</p><div class="pl-cols"><div class="pl-box"><h3>${x.ex ? 'Что делать' : 'Учить'}</h3><ul>${x.L.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></div>`;
    if (x.q) {
      h += `<div class="pl-box"><h3>Задачка дня</h3><span class="pl-src">${esc(x.q[0])}</span><p class="pl-q">${esc(x.q[1])}</p><div class="pl-opts">${x.q[2].map((o, j) => `<button data-j="${j}">(${LET[j]}) ${esc(o)}</button>`).join('')}</div><div class="pl-fb" id="pl-fb"></div></div>`;
      const ks = Object.keys(x.p);
      h += `<div class="pl-box pl-prac"><h3>Практика</h3><p class="core">${CORE.map((k) => `${esc(k)}: ${esc(x.p[k])}`).join('<br>')}</p><p class="rest">Выходные: ${ks.filter((k) => !CORE.includes(k)).map((k) => `${esc(k)} ${esc(x.p[k])}`).join('; ')}</p></div>`;
    }
    const vids = VIDEOS[x.d];
    if (vids) h += `<div class="pl-box pl-vid"><h3>Видео (English)</h3>${vids.map((v) => `<a href="${esc(v[1])}" target="_blank" rel="noopener">▶ ${esc(v[0])}</a>`).join('')}</div>`;
    h += '</div>';
    const topics = data?.days[x.d];
    if (topics) {
      // День с темами: отметка ставится сама, когда тест сдан на 90%; при 80–89% («Почти») её можно поставить вручную
      const s = quizState();
      const lastDay = [...s.tests].reverse().find((t) => t.day === x.d);
      h += `<div class="pl-topics">${topics.map((tid) => {
        const t = data.topicById.get(tid);
        const st = topicStatus(tid, s);
        return `<span class="st-chip ${st.status}">${esc(t?.title_en || tid)}: ${st.best ? `${pctOf(st.best.score, st.best.total)}% · ` : ''}${STATUS_RU[st.status]}</span>`;
      }).join('')}</div>`;
      if (done[x.d]) h += `<div class="pl-doneb on" role="status">Сделано ✓${lastDay ? ` · тест ${lastDay.score} / ${lastDay.total}` : ''}</div>`;
      else if (lastDay && grade(lastDay.score, lastDay.total) === 'almost') {
        h += `<p class="pl-last">Последний тест: <b>${lastDay.score} / ${lastDay.total}</b> — почти! Перереши ошибки во вкладке «Ошибки». День можно отметить сделанным.</p>
          <button class="pl-doneb" data-tog>Отметить: сделано</button>`;
      } else if (lastDay) h += `<p class="pl-last">Последний тест: <b>${lastDay.score} / ${lastDay.total}</b> — нужно 27 из 30. День остаётся открытым.</p>`;
      h += `<a class="pl-testb" href="#quiz?day=${x.d}">${done[x.d] ? 'Пройти тест ещё раз' : lastDay ? 'Пройти тест ещё раз (30 вопросов)' : 'Тему прошёл — начать тест (30 вопросов)'}</a>`;
    } else if (!data && !x.ex) {
      h += '<p class="pl-last muted">Загрузка теста…</p>';
    } else {
      h += `<button class="pl-doneb${done[x.d] ? ' on' : ''}" data-tog>${done[x.d] ? 'Сделано ✓' : 'Отметить: сделано'}</button>`;
    }
    return h;
  }

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.i !== undefined) {
      const i = +b.dataset.i;
      go(i, Math.sign(i - cur));
      return;
    }
    if (b.dataset.j !== undefined) {
      const x = D[cur], j = +b.dataset.j, ok = j === x.q[3];
      b.classList.add(ok ? 'ok' : 'bad');
      if (ok) b.parentNode.querySelectorAll('button').forEach((c) => { c.disabled = true; });
      b.closest('.pl-box').querySelector('.pl-fb').textContent = ok ? 'Верно!' : 'Не то. Подумай ещё раз.';
      return;
    }
    if (b.hasAttribute('data-tog')) { const k = D[cur].d; setDayDone(k, !doneDays()[k]); render(); return; }
    const nav = b.dataset.nav;
    if (nav === 'prev') go(cur - 1, -1);
    if (nav === 'next') go(cur + 1, 1);
    if (nav === 'home') go(ti, Math.sign(ti - cur));
  });

  render();
  let alive = true;
  const refreshCard = () => { if (alive) swapContent(el.querySelector('#pl-card'), card(doneDays()), 0); };
  loadQuiz().then((d) => { data = d; refreshCard(); }).catch(() => { data = { days: {}, topicById: new Map() }; refreshCard(); });
  return () => { alive = false; };
}
