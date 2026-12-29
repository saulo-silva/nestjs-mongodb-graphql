import { localDay, shortDay } from './calendar';
import type { Lesson, Student } from './types';

export const fullName = (s: Student) => `${s.firstName} ${s.lastName}`;

export const initials = (s: Student) => `${s.firstName[0] ?? ''}${s.lastName[0] ?? ''}`.toUpperCase();

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const matches = (text: string, query: string) =>
  text.toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR'));

const time = (value: string) => new Date(value).toLocaleTimeString('pt-BR', { timeStyle: 'short' });

// Num dia só, mostra o dia da semana; num período longo, as duas datas.
export function period(start: string, end: string) {
  const [from, to] = [localDay(new Date(start)), localDay(new Date(end))];
  const hours = `${time(start)} – ${time(end)}`;
  if (from === to) return `${new Date(start).toLocaleDateString('pt-BR', { weekday: 'long' })}, ${hours}`;
  const first = from.slice(0, 4) === to.slice(0, 4) ? shortDay(from).slice(0, -5) : shortDay(from);
  return `${first} – ${shortDay(to)}, ${hours}`;
}

export const isPast = (lesson: Lesson) => Date.parse(lesson.endDate) < Date.now();
