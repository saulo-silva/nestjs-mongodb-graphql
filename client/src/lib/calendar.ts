// Dias são textos "AAAA-MM-DD": comparam com < e > e não mudam com fuso ou horário de verão.
export type Day = string;

const toDate = (day: Day) => new Date(`${day}T00:00:00Z`);
const toDay = (date: Date): Day => date.toISOString().slice(0, 10);
const pad = (n: number) => String(n).padStart(2, '0');

export function localDay(date = new Date()): Day {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export const localTime = (date: Date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;

export function addDays(day: Day, amount: number): Day {
  const date = toDate(day);
  date.setUTCDate(date.getUTCDate() + amount);
  return toDay(date);
}

// 31 de janeiro + 1 mês vira o último dia de fevereiro, e não um dia de março.
export function addMonths(day: Day, amount: number): Day {
  const date = toDate(day);
  const wanted = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + amount);
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(wanted, last));
  return toDay(date);
}

export const monthOf = (day: Day): Day => `${day.slice(0, 8)}01`;

export const weekday = (day: Day) => toDate(day).getUTCDay();

export const daysBetween = (start: Day, end: Day) => Math.round((+toDate(end) - +toDate(start)) / 86_400_000);

export function daysOfMonth(month: Day): Day[] {
  return Array.from({ length: daysBetween(month, addMonths(month, 1)) }, (_, index) => addDays(month, index));
}

const format = (day: Day, options: Intl.DateTimeFormatOptions) =>
  toDate(day).toLocaleDateString('pt-BR', { ...options, timeZone: 'UTC' });

export const monthName = (day: Day) => format(day, { month: 'long' });
export const monthShort = (day: Day) => format(day, { month: 'short' }).replace('.', '');
export const longDay = (day: Day) => format(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const shortDay = (day: Day) => `${Number(day.slice(8))} ${monthShort(day)} ${day.slice(0, 4)}`;

export const isTime = (value: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

// Aceita "8", "830", "0830" e "8:30".
export function normalizeTime(value: string) {
  const digits = value.replace(/\D/g, '');
  if (!digits) return '';
  const [hours, minutes] = value.includes(':')
    ? value.split(':')
    : digits.length <= 2
      ? [digits, '']
      : [digits.slice(0, -2), digits.slice(-2)];
  return `${hours.padStart(2, '0')}:${minutes.padEnd(2, '0')}`;
}
