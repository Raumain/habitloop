import { describe, expect, test } from 'bun:test';

import {
  buildCalendarEntries,
  groupCalendarEntriesByDate,
  summarizeCalendarDay,
} from '../src/modules/calendar/build';
import {
  addDaysIso,
  buildMonthGrid,
  endOfMonthIso,
  endOfWeekIso,
  formatDayHeading,
  formatDayLabel,
  formatMonthLabel,
  formatWeekLabel,
  getCalendarRange,
  listDatesBetween,
  shiftPeriodIso,
  startOfMonthIso,
  startOfWeekIso,
} from '../src/modules/calendar/dates';
import type {
  CalendarCompletionSource,
  CalendarHabitSource,
  CalendarTaskSource,
} from '../src/modules/calendar/types';

// Mardi 29 décembre 2026
const TODAY = '2026-12-29';
const CREATED_AT = new Date(2026, 0, 1, 12, 0, 0).getTime();

const habits: CalendarHabitSource[] = [
  {
    id: 'h-daily',
    name: 'Boire de l’eau',
    recurrenceType: 'daily',
    weekdays: [],
    monthlyDay: null,
    scheduleType: 'day',
    fixedTime: null,
    criticality: 'normal',
    categoryId: null,
    createdAt: CREATED_AT,
  },
  {
    id: 'h-weekly',
    name: 'Sport',
    recurrenceType: 'weekly',
    weekdays: [2],
    monthlyDay: null,
    scheduleType: 'fixed_time',
    fixedTime: '07:30',
    criticality: 'urgent',
    categoryId: 'cat-sante',
    createdAt: CREATED_AT,
  },
  {
    id: 'h-monthly',
    name: 'Bilan',
    recurrenceType: 'monthly',
    weekdays: [],
    monthlyDay: 31,
    scheduleType: 'day',
    fixedTime: null,
    criticality: 'important',
    categoryId: null,
    createdAt: CREATED_AT,
  },
];

const tasks: CalendarTaskSource[] = [
  {
    id: 't-today',
    name: 'Dentiste',
    dueDate: '2026-12-29',
    criticality: 'urgent',
    categoryId: 'cat-sante',
  },
  {
    id: 't-thursday',
    name: 'Courses',
    dueDate: '2026-12-31',
    criticality: 'normal',
    categoryId: null,
  },
  {
    id: 't-far',
    name: 'Janvier',
    dueDate: '2027-01-15',
    criticality: 'normal',
    categoryId: null,
  },
];

const completions: CalendarCompletionSource[] = [
  { itemType: 'habit', itemId: 'h-daily', completedOn: '2026-12-28', completedAt: 100 },
  { itemType: 'task', itemId: 't-today', completedOn: '2026-12-29', completedAt: 200 },
  { itemType: 'habit', itemId: 'h-weekly', completedOn: '2026-12-29', completedAt: 300 },
];

describe('bornes de période', () => {
  test('la semaine ISO va du lundi au dimanche', () => {
    expect(startOfWeekIso(TODAY)).toBe('2026-12-28'); // lundi
    expect(endOfWeekIso(TODAY)).toBe('2027-01-03'); // dimanche
    expect(startOfWeekIso('2026-12-27')).toBe('2026-12-21'); // dimanche précédent
    expect(addDaysIso('2026-12-31', 1)).toBe('2027-01-01');
  });

  test('le mois borne le premier et le dernier jour', () => {
    expect(startOfMonthIso(TODAY)).toBe('2026-12-01');
    expect(endOfMonthIso(TODAY)).toBe('2026-12-31');
    expect(endOfMonthIso('2028-02-10')).toBe('2028-02-29');
    expect(endOfMonthIso('2026-02-10')).toBe('2026-02-28');
  });

  test('getCalendarRange renvoie la plage de chaque vue', () => {
    expect(getCalendarRange('day', TODAY)).toEqual({ start: TODAY, end: TODAY });
    expect(getCalendarRange('week', TODAY)).toEqual({
      start: '2026-12-28',
      end: '2027-01-03',
    });
    expect(getCalendarRange('month', TODAY)).toEqual({
      start: '2026-12-01',
      end: '2026-12-31',
    });
  });

  test('shiftPeriodIso avance et recule selon la vue', () => {
    expect(shiftPeriodIso(TODAY, 'day', 1)).toBe('2026-12-30');
    expect(shiftPeriodIso(TODAY, 'day', -1)).toBe('2026-12-28');
    expect(shiftPeriodIso(TODAY, 'week', 1)).toBe('2027-01-05');
    expect(shiftPeriodIso(TODAY, 'week', -1)).toBe('2026-12-22');
    expect(shiftPeriodIso(TODAY, 'month', 1)).toBe('2027-01-29');
    expect(shiftPeriodIso(TODAY, 'month', -1)).toBe('2026-11-29');
    // Le 31 janvier recule au dernier jour de février.
    expect(shiftPeriodIso('2026-01-31', 'month', 1)).toBe('2026-02-28');
    expect(shiftPeriodIso('2026-01-31', 'month', -1)).toBe('2025-12-31');
  });

  test('liste les dates incluses entre deux bornes', () => {
    const week = listDatesBetween('2026-12-28', '2027-01-03');
    expect(week).toHaveLength(7);
    expect(week[0]).toBe('2026-12-28');
    expect(week[6]).toBe('2027-01-03');
    expect(listDatesBetween('2026-12-30', '2026-12-29')).toEqual([]);
  });

  test('grille mensuelle commençant le lundi', () => {
    const grid = buildMonthGrid(TODAY);
    // Décembre 2026 commence un mardi : une case vide avant le 1er.
    expect(grid[0]).toBeNull();
    expect(grid[1]).toBe('2026-12-01');
    expect(grid).toContain('2026-12-31');
    expect(grid.length % 7).toBe(0);
    expect(grid.filter((cell) => cell !== null)).toHaveLength(31);
    // Février 2027 (28 jours, premier lundi) tient sur 4 semaines.
    expect(buildMonthGrid('2027-02-15')).toHaveLength(28);
  });
});

describe('libellés français', () => {
  test('formate jour, entête, semaine et mois', () => {
    expect(formatDayLabel(TODAY)).toBe('Mardi 29 décembre 2026');
    expect(formatDayHeading(TODAY)).toBe('Mardi 29 décembre');
    expect(formatWeekLabel('2026-12-28', '2027-01-03')).toBe('28 déc. 2026 – 3 janv. 2027');
    expect(formatMonthLabel(TODAY)).toBe('Décembre 2026');
  });
});

describe('buildCalendarEntries', () => {
  test('vue jour : habitudes dues et tâches à échéance, avec statut', () => {
    const entries = buildCalendarEntries({
      habits,
      tasks,
      completions,
      startDate: TODAY,
      endDate: TODAY,
      today: TODAY,
    });

    expect(entries.map((entry) => `${entry.kind}:${entry.id}`)).toEqual([
      'habit:h-weekly',
      'task:t-today',
      'habit:h-daily',
    ]);
    const byId = new Map(entries.map((entry) => [entry.id, entry]));
    expect(byId.get('h-weekly')).toMatchObject({
      status: 'completed',
      completedAt: 300,
      scheduleLabel: 'Chaque mardi · À 07:30',
      fixedTime: '07:30',
      date: TODAY,
    });
    expect(byId.get('t-today')).toMatchObject({ status: 'completed', completedAt: 200 });
    expect(byId.get('h-daily')).toMatchObject({ status: 'planned', completedAt: null });
    expect(byId.get('h-monthly')).toBeUndefined();
  });

  test('vue jour passée : une entrée non complétée est manquée', () => {
    const entries = buildCalendarEntries({
      habits,
      tasks,
      completions,
      startDate: '2026-12-28',
      endDate: '2026-12-28',
      today: TODAY,
    });
    // Lundi 28 : habitude quotidienne complétée, rien d'autre de dû.
    expect(entries.map((entry) => `${entry.id}:${entry.status}`)).toEqual([
      'h-daily:completed',
    ]);

    const previousDay = buildCalendarEntries({
      habits: [habits[0]!],
      tasks: [],
      completions: [],
      startDate: '2026-12-27',
      endDate: '2026-12-27',
      today: TODAY,
    });
    expect(previousDay.map((entry) => entry.status)).toEqual(['missed']);
  });

  test('vue semaine : couvre lundi à dimanche et le repli mensuel du 31', () => {
    const range = getCalendarRange('week', TODAY);
    const entries = buildCalendarEntries({
      habits,
      tasks,
      completions,
      startDate: range.start,
      endDate: range.end,
      today: TODAY,
    });

    const dates = new Set(entries.map((entry) => entry.date));
    expect(dates.has('2026-12-28')).toBe(true);
    expect(dates.has('2027-01-03')).toBe(true);

    const monthly = entries.filter((entry) => entry.id === 'h-monthly');
    // Le 31 décembre 2026 tombe dans la semaine et existe bien.
    expect(monthly.map((entry) => entry.date)).toEqual(['2026-12-31']);
    expect(monthly[0]?.status).toBe('planned');

    const weekly = entries.filter((entry) => entry.id === 'h-weekly');
    // Sport chaque mardi : mardi 29 décembre uniquement dans cette semaine.
    expect(weekly.map((entry) => entry.date)).toEqual([TODAY]);

    const courses = entries.filter((entry) => entry.id === 't-thursday');
    expect(courses.map((entry) => entry.date)).toEqual(['2026-12-31']);
  });

  test('vue mois : le 31 d’un mois court tombe le dernier jour', () => {
    const entries = buildCalendarEntries({
      habits: [habits[2]!],
      tasks: [],
      completions: [],
      startDate: '2026-02-01',
      endDate: '2026-02-28',
      today: '2026-03-10',
    });
    expect(entries.map((entry) => entry.date)).toEqual(['2026-02-28']);
    expect(entries[0]?.status).toBe('missed');
  });

  test('une habitude n’apparaît pas avant son jour de création', () => {
    const createdAt = new Date(2026, 11, 29, 9, 0, 0).getTime();
    const createdToday: CalendarHabitSource = {
      ...habits[0]!,
      id: 'h-created-today',
      name: 'Méditation',
      createdAt,
    };
    const entries = buildCalendarEntries({
      habits: [createdToday],
      tasks: [],
      completions: [],
      startDate: '2026-12-27',
      endDate: '2026-12-30',
      today: TODAY,
    });
    expect(entries.map((entry) => `${entry.date}:${entry.status}`)).toEqual([
      '2026-12-29:planned',
      '2026-12-30:planned',
    ]);
  });

  test('une tâche passée non complétée est manquée, une tâche future reste prévue', () => {
    const entries = buildCalendarEntries({
      habits: [],
      tasks: [
        { id: 't-past', name: 'Ancienne tâche', dueDate: '2026-12-27', criticality: 'normal', categoryId: null },
        { id: 't-future', name: 'Tâche future', dueDate: '2026-12-30', criticality: 'normal', categoryId: null },
      ],
      completions: [],
      startDate: '2026-12-27',
      endDate: '2026-12-30',
      today: TODAY,
    });
    expect(entries.map((entry) => `${entry.id}:${entry.status}`)).toEqual([
      't-past:missed',
      't-future:planned',
    ]);
  });

  test('vue mois : périodes passées, présentes et futures', () => {
    const range = getCalendarRange('month', TODAY);
    const entries = buildCalendarEntries({
      habits,
      tasks,
      completions,
      startDate: range.start,
      endDate: range.end,
      today: TODAY,
    });

    expect(entries.some((entry) => entry.id === 't-far')).toBe(false);

    const daily = entries.filter((entry) => entry.id === 'h-daily');
    expect(daily).toHaveLength(31);
    expect(daily[0]).toMatchObject({ date: '2026-12-01', status: 'missed' });
    expect(daily.find((entry) => entry.date === '2026-12-28')?.status).toBe('completed');
    expect(daily.find((entry) => entry.date === TODAY)?.status).toBe('planned');
    expect(daily.find((entry) => entry.date === '2026-12-30')?.status).toBe('planned');

    const grouped = groupCalendarEntriesByDate(entries);
    expect(grouped[TODAY]?.map((entry) => entry.key)).toEqual([
      `${TODAY}:habit:h-weekly`,
      `${TODAY}:task:t-today`,
      `${TODAY}:habit:h-daily`,
    ]);
    expect(summarizeCalendarDay(grouped[TODAY] ?? [])).toEqual({
      total: 3,
      completed: 2,
      missed: 0,
      planned: 1,
    });
  });
});

describe('résumé par jour', () => {
  test('compte les statuts', () => {
    const entries = buildCalendarEntries({
      habits: [habits[0]!],
      tasks: [tasks[2]!],
      completions: [],
      startDate: '2026-12-28',
      endDate: '2026-12-30',
      today: TODAY,
    });
    const byDate = groupCalendarEntriesByDate(entries);
    expect(summarizeCalendarDay(byDate['2026-12-28'] ?? [])).toEqual({
      total: 1,
      completed: 0,
      missed: 1,
      planned: 0,
    });
    expect(summarizeCalendarDay(byDate['2026-12-29'] ?? [])).toEqual({
      total: 1,
      completed: 0,
      missed: 0,
      planned: 1,
    });
    expect(summarizeCalendarDay([])).toEqual({
      total: 0,
      completed: 0,
      missed: 0,
      planned: 0,
    });
  });
});
