import { describe, expect, test } from 'bun:test';

import {
  describeHabitSummary,
  describeRecurrence,
  describeSchedule,
} from '../src/modules/habits/describe';
import { isHabitDueOnDate, isoWeekday } from '../src/modules/habits/schedule';

function localDate(year: number, month: number, day: number): Date {
  return new Date(year, month - 1, day, 12, 0, 0);
}

describe('isHabitDueOnDate', () => {
  test('une habitude quotidienne est due tous les jours', () => {
    const habit = { recurrenceType: 'daily' as const, weekdays: [], monthlyDay: null };
    expect(isHabitDueOnDate(habit, localDate(2026, 12, 29))).toBe(true);
  });

  test('une habitude hebdomadaire suit les jours sélectionnés', () => {
    const habit = { recurrenceType: 'weekly' as const, weekdays: [1, 3], monthlyDay: null };
    expect(isHabitDueOnDate(habit, localDate(2026, 12, 28))).toBe(true); // lundi
    expect(isHabitDueOnDate(habit, localDate(2026, 12, 29))).toBe(false); // mardi
    expect(isHabitDueOnDate(habit, localDate(2026, 12, 30))).toBe(true); // mercredi
  });

  test('une habitude mensuelle est due le jour choisi', () => {
    const habit = { recurrenceType: 'monthly' as const, weekdays: [], monthlyDay: 15 };
    expect(isHabitDueOnDate(habit, localDate(2026, 12, 15))).toBe(true);
    expect(isHabitDueOnDate(habit, localDate(2026, 12, 16))).toBe(false);
  });

  test('le 31 tombe le dernier jour des mois plus courts', () => {
    const habit = { recurrenceType: 'monthly' as const, weekdays: [], monthlyDay: 31 };
    expect(isHabitDueOnDate(habit, localDate(2026, 2, 28))).toBe(true);
    expect(isHabitDueOnDate(habit, localDate(2026, 4, 30))).toBe(true);
    expect(isHabitDueOnDate(habit, localDate(2026, 12, 31))).toBe(true);
    expect(isHabitDueOnDate(habit, localDate(2026, 4, 29))).toBe(false);
  });

  test('le 31 tombe le 29 février d’une année bissextile', () => {
    const habit = { recurrenceType: 'monthly' as const, weekdays: [], monthlyDay: 31 };
    expect(isHabitDueOnDate(habit, localDate(2028, 2, 29))).toBe(true);
    expect(isHabitDueOnDate(habit, localDate(2028, 2, 28))).toBe(false);
  });

  test('isoWeekday mappe dimanche sur 7', () => {
    expect(isoWeekday(localDate(2026, 12, 27))).toBe(7); // dimanche
    expect(isoWeekday(localDate(2026, 12, 28))).toBe(1); // lundi
  });
});

describe('descriptions françaises', () => {
  test('décrit les récurrences', () => {
    expect(
      describeRecurrence({ recurrenceType: 'daily', weekdays: [], monthlyDay: null }),
    ).toBe('Quotidienne');
    expect(
      describeRecurrence({ recurrenceType: 'weekly', weekdays: [1], monthlyDay: null }),
    ).toBe('Chaque lundi');
    expect(
      describeRecurrence({ recurrenceType: 'weekly', weekdays: [1, 3, 5], monthlyDay: null }),
    ).toBe('Chaque lundi, mercredi et vendredi');
    expect(
      describeRecurrence({
        recurrenceType: 'weekly',
        weekdays: [1, 2, 3, 4, 5, 6, 7],
        monthlyDay: null,
      }),
    ).toBe('Tous les jours');
    expect(
      describeRecurrence({ recurrenceType: 'monthly', weekdays: [], monthlyDay: 1 }),
    ).toBe('Le 1er de chaque mois');
    expect(
      describeRecurrence({ recurrenceType: 'monthly', weekdays: [], monthlyDay: 31 }),
    ).toBe('Le 31 de chaque mois');
  });

  test('décrit les créneaux', () => {
    expect(describeSchedule({ scheduleType: 'fixed_time', fixedTime: '07:15' })).toBe('À 07:15');
    expect(describeSchedule({ scheduleType: 'day', fixedTime: null })).toBe('Sur la journée');
  });

  test('compose le résumé', () => {
    expect(
      describeHabitSummary({
        recurrenceType: 'weekly',
        weekdays: [2, 4],
        monthlyDay: null,
        scheduleType: 'fixed_time',
        fixedTime: '18:00',
      }),
    ).toBe('Chaque mardi et jeudi · À 18:00');
  });
});
