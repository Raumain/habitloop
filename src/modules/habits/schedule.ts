import type { HabitInput } from './types';

export type HabitRecurrence = Pick<HabitInput, 'recurrenceType' | 'weekdays' | 'monthlyDay'>;

export function daysInMonth(year: number, monthIndex: number): number {
  return new Date(year, monthIndex + 1, 0).getDate();
}

export function isoWeekday(date: Date): number {
  const day = date.getDay();
  return day === 0 ? 7 : day;
}

export function isHabitDueOnDate(
  habit: HabitRecurrence,
  date: Date = new Date(),
): boolean {
  if (habit.recurrenceType === 'daily') {
    return true;
  }

  if (habit.recurrenceType === 'weekly') {
    return habit.weekdays.includes(isoWeekday(date));
  }

  if (habit.monthlyDay === null) {
    return false;
  }

  const dayOfMonth = date.getDate();
  if (habit.monthlyDay === dayOfMonth) {
    return true;
  }

  const lastDay = daysInMonth(date.getFullYear(), date.getMonth());
  return habit.monthlyDay > lastDay && dayOfMonth === lastDay;
}
