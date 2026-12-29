import type { Student } from './types';

export const fullName = (s: Student) => `${s.firstName} ${s.lastName}`;

export const initials = (s: Student) => `${s.firstName[0]}${s.lastName[0]}`.toUpperCase();

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const matches = (text: string, query: string) =>
  text.toLocaleLowerCase('pt-BR').includes(query.trim().toLocaleLowerCase('pt-BR'));

const time = (value: string) => new Date(value).toLocaleTimeString('pt-BR', { timeStyle: 'short' });

export const timeRange = (start: string, end: string) =>
  `${new Date(start).toLocaleDateString('pt-BR', { weekday: 'long' })}, ${time(start)} – ${time(end)}`;
