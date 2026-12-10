// Всё время в приложении считается по Душанбе (UTC+5, без перехода на летнее время),
// независимо от часового пояса компьютера или телефона.
export const TZ = 'Asia/Dushanbe';
export const TZ_OFFSET_MIN = 5 * 60;

const partsFmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

// Возвращает { date: 'YYYY-MM-DD', minutes: минуты от полуночи (дробные), sec } по Душанбе.
export function dushanbeNow(ms = Date.now()) {
  const p = {};
  for (const { type, value } of partsFmt.formatToParts(new Date(ms))) p[type] = value;
  const date = `${p.year}-${p.month}-${p.day}`;
  const minutes = Number(p.hour) * 60 + Number(p.minute) + Number(p.second) / 60;
  return { date, minutes, ms };
}

// 'HH:MM' → минуты от полуночи
export function hmToMin(hm) {
  const [h, m] = String(hm).trim().split(':').map(Number);
  return h * 60 + (m || 0);
}

export function minToHm(min) {
  min = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
}

// Дата 'YYYY-MM-DD' → номер дня (для арифметики дат без часовых поясов)
export function dayNumber(date) {
  const [y, m, d] = date.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

export function addDays(date, n) {
  const d = new Date((dayNumber(date) + n) * 86400000);
  return d.toISOString().slice(0, 10);
}

// Время по Душанбе (дата + минуты) → абсолютное время в мс
export function dushanbeToMs(date, minutes) {
  return (dayNumber(date) * 1440 + minutes - TZ_OFFSET_MIN) * 60000;
}

// Разбирает exam_start. Если в строке нет часового пояса — считаем, что это время Душанбе.
export function parseExamStart(str) {
  const s = String(str).trim();
  if (/([zZ]|[+-]\d{2}:?\d{2})$/.test(s)) return Date.parse(s);
  const m = s.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{1,2}:\d{2})/);
  if (m) return dushanbeToMs(m[1], hmToMin(m[2]));
  return Date.parse(s);
}

const RU_MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля',
  'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const RU_WEEKDAYS = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];

export function formatDateRu(date, withWeekday = true) {
  const [y, m, d] = date.split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${d} ${RU_MONTHS[m - 1]}${withWeekday ? ', ' + RU_WEEKDAYS[wd] : ''}`;
}

// Склонение: plural(5, 'день', 'дня', 'дней')
export function plural(n, one, few, many) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}
