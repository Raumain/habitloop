import { WEEKDAYS, type HabitInput } from './types';

function weekdayName(value: number): string {
  return WEEKDAYS.find((day) => day.value === value)?.name ?? '';
}

export function describeRecurrence(
  habit: Pick<HabitInput, 'recurrenceType' | 'weekdays' | 'monthlyDay'>,
): string {
  if (habit.recurrenceType === 'daily') {
    return 'Quotidienne';
  }

  if (habit.recurrenceType === 'weekly') {
    const days = Array.from(new Set(habit.weekdays))
      .filter((day) => day >= 1 && day <= 7)
      .sort((a, b) => a - b);
    if (days.length === 7) {
      return 'Tous les jours';
    }
    const names = days.map(weekdayName);
    if (names.length === 0) {
      return 'Jours choisis';
    }
    const formatted =
      names.length === 1
        ? names[0]
        : `${names.slice(0, -1).join(', ')} et ${names[names.length - 1]}`;
    return `Chaque ${formatted}`;
  }

  if (habit.monthlyDay === null) {
    return 'Mensuelle';
  }
  const suffix = habit.monthlyDay === 1 ? '1er' : `${habit.monthlyDay}`;
  return `Le ${suffix} de chaque mois`;
}

export function describeSchedule(
  habit: Pick<HabitInput, 'scheduleType' | 'fixedTime'>,
): string {
  if (habit.scheduleType === 'fixed_time' && habit.fixedTime) {
    return `À ${habit.fixedTime}`;
  }
  return 'Sur la journée';
}

export function describeHabitSummary(
  habit: Pick<HabitInput, 'recurrenceType' | 'weekdays' | 'monthlyDay' | 'scheduleType' | 'fixedTime'>,
): string {
  return `${describeRecurrence(habit)} · ${describeSchedule(habit)}`;
}
