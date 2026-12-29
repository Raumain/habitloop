import { daysInMonth, isoWeekday } from '../habits/schedule';
import { parseIsoDate, toLocalIsoDate } from '../tasks/validation';
import type { CalendarRange, CalendarView } from './types';

const WEEKDAY_NAMES = [
  'dimanche',
  'lundi',
  'mardi',
  'mercredi',
  'jeudi',
  'vendredi',
  'samedi',
] as const;

const MONTH_NAMES = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
] as const;

export const SHORT_MONTH_NAMES = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
] as const;

export const CALENDAR_WEEKDAY_HEADERS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'] as const;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function isoDate(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad(monthIndex + 1)}-${pad(day)}`;
}

export function addDaysIso(iso: string, days: number): string {
  const date = parseIsoDate(iso);
  if (!date) {
    return iso;
  }
  date.setDate(date.getDate() + days);
  return toLocalIsoDate(date);
}

/** Lundi de la semaine ISO contenant la date. */
export function startOfWeekIso(iso: string): string {
  const date = parseIsoDate(iso);
  if (!date) {
    return iso;
  }
  return addDaysIso(iso, -(isoWeekday(date) - 1));
}

/** Dimanche de la semaine ISO contenant la date. */
export function endOfWeekIso(iso: string): string {
  return addDaysIso(startOfWeekIso(iso), 6);
}

export function startOfMonthIso(iso: string): string {
  const date = parseIsoDate(iso);
  if (!date) {
    return iso;
  }
  return isoDate(date.getFullYear(), date.getMonth(), 1);
}

export function endOfMonthIso(iso: string): string {
  const date = parseIsoDate(iso);
  if (!date) {
    return iso;
  }
  const year = date.getFullYear();
  const month = date.getMonth();
  return isoDate(year, month, daysInMonth(year, month));
}

export function listDatesBetween(start: string, end: string): string[] {
  if (!parseIsoDate(start) || !parseIsoDate(end) || start > end) {
    return [];
  }
  const dates: string[] = [];
  let current = start;
  // Garde-fou : une plage de calendrier ne dépasse jamais quelques mois.
  for (let guard = 0; guard < 400 && current <= end; guard += 1) {
    dates.push(current);
    current = addDaysIso(current, 1);
  }
  return dates;
}

export function getCalendarRange(view: CalendarView, iso: string): CalendarRange {
  if (view === 'day') {
    return { start: iso, end: iso };
  }
  if (view === 'week') {
    return { start: startOfWeekIso(iso), end: endOfWeekIso(iso) };
  }
  return { start: startOfMonthIso(iso), end: endOfMonthIso(iso) };
}

export function shiftPeriodIso(iso: string, view: CalendarView, delta: number): string {
  if (view === 'day') {
    return addDaysIso(iso, delta);
  }
  if (view === 'week') {
    return addDaysIso(iso, delta * 7);
  }
  const date = parseIsoDate(iso);
  if (!date) {
    return iso;
  }
  const targetMonth = date.getMonth() + delta;
  const year = date.getFullYear() + Math.floor(targetMonth / 12);
  const monthIndex = ((targetMonth % 12) + 12) % 12;
  const day = Math.min(date.getDate(), daysInMonth(year, monthIndex));
  return isoDate(year, monthIndex, day);
}

/** Grille mensuelle commençant le lundi ; les cases hors mois sont `null`. */
export function buildMonthGrid(iso: string): (string | null)[] {
  const first = parseIsoDate(startOfMonthIso(iso));
  if (!first) {
    return [];
  }
  const year = first.getFullYear();
  const monthIndex = first.getMonth();
  const leading = isoWeekday(first) - 1;
  const cells: (string | null)[] = Array.from({ length: leading }, () => null);
  const count = daysInMonth(year, monthIndex);
  for (let day = 1; day <= count; day += 1) {
    cells.push(isoDate(year, monthIndex, day));
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}

function capitalize(value: string): string {
  return value.length === 0 ? value : `${value.charAt(0).toUpperCase()}${value.slice(1)}`;
}

function parseOrFallback(iso: string): Date {
  return parseIsoDate(iso) ?? new Date(1970, 0, 1, 12, 0, 0);
}

/** « Mardi 29 décembre 2026 » */
export function formatDayLabel(iso: string): string {
  const date = parseOrFallback(iso);
  return capitalize(
    `${WEEKDAY_NAMES[date.getDay()]} ${date.getDate()} ${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`,
  );
}

/** « Lundi 28 décembre » (entête de jour sans l'année). */
export function formatDayHeading(iso: string): string {
  const date = parseOrFallback(iso);
  return capitalize(
    `${WEEKDAY_NAMES[date.getDay()]} ${date.getDate()} ${MONTH_NAMES[date.getMonth()]}`,
  );
}

/** « 28 déc. 2026 – 3 janv. 2027 » */
export function formatWeekLabel(startIso: string, endIso: string): string {
  const start = parseOrFallback(startIso);
  const end = parseOrFallback(endIso);
  const startLabel = `${start.getDate()} ${SHORT_MONTH_NAMES[start.getMonth()]} ${start.getFullYear()}`;
  const endLabel = `${end.getDate()} ${SHORT_MONTH_NAMES[end.getMonth()]} ${end.getFullYear()}`;
  return `${startLabel} – ${endLabel}`;
}

/** « Décembre 2026 » */
export function formatMonthLabel(iso: string): string {
  const date = parseOrFallback(iso);
  return capitalize(`${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`);
}
