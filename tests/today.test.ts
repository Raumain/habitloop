import { describe, expect, test } from 'bun:test';

import {
  buildCompletionId,
  buildTodayItems,
  formatLongFrenchDate,
  summarizeToday,
  toggleCompletionInList,
  todayItemKey,
} from '../src/modules/today/build';
import type {
  TodayCompletionSource,
  TodayHabitSource,
  TodayTaskSource,
} from '../src/modules/today/types';

const today = new Date(2026, 11, 29, 10, 0, 0); // mardi 29 décembre 2026

const habits: TodayHabitSource[] = [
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
  },
  {
    id: 'h-not-due',
    name: 'Cours',
    recurrenceType: 'weekly',
    weekdays: [1],
    monthlyDay: null,
    scheduleType: 'day',
    fixedTime: null,
    criticality: 'urgent',
    categoryId: null,
  },
  {
    id: 'h-monthly',
    name: 'Bilan',
    recurrenceType: 'monthly',
    weekdays: [],
    monthlyDay: 29,
    scheduleType: 'day',
    fixedTime: null,
    criticality: 'important',
    categoryId: null,
  },
];

const tasks: TodayTaskSource[] = [
  {
    id: 't-urgent',
    name: 'Dentiste',
    dueDate: '2026-12-29',
    criticality: 'urgent',
    categoryId: 'cat-sante',
  },
  {
    id: 't-normal',
    name: 'Courses',
    dueDate: '2026-12-29',
    criticality: 'normal',
    categoryId: null,
  },
  {
    id: 't-other',
    name: 'Demain',
    dueDate: '2026-12-30',
    criticality: 'urgent',
    categoryId: null,
  },
];

const completions: TodayCompletionSource[] = [
  { itemType: 'task', itemId: 't-urgent', completedOn: '2026-12-29', completedAt: 123 },
  { itemType: 'habit', itemId: 'h-daily', completedOn: '2026-12-28', completedAt: 456 },
];

describe('buildTodayItems', () => {
  test('filtre les habitudes dues et les tâches échues aujourd’hui', () => {
    const items = buildTodayItems({ habits, tasks, completions, date: today });
    expect(items.map((item) => item.key)).toEqual([
      'habit:h-weekly',
      'task:t-urgent',
      'habit:h-monthly',
      'habit:h-daily',
      'task:t-normal',
    ]);
  });

  test('trie urgent > important > normal, puis heure fixe puis nom', () => {
    const items = buildTodayItems({ habits, tasks, completions, date: today });
    expect(items.map((item) => item.criticality)).toEqual([
      'urgent',
      'urgent',
      'important',
      'normal',
      'normal',
    ]);
    expect(items[0]?.id).toBe('h-weekly');
    expect(items[1]?.id).toBe('t-urgent');
  });

  test('applique l’état de complétion du jour courant uniquement', () => {
    const items = buildTodayItems({ habits, tasks, completions, date: today });
    const byKey = new Map(items.map((item) => [item.key, item]));
    expect(byKey.get('task:t-urgent')).toMatchObject({
      completed: true,
      completedAt: 123,
    });
    expect(byKey.get('habit:h-daily')).toMatchObject({
      completed: false,
      completedAt: null,
    });
    expect(byKey.get('habit:h-weekly')).toMatchObject({
      kind: 'habit',
      scheduleLabel: 'Chaque mardi · À 07:30',
      fixedTime: '07:30',
      categoryId: 'cat-sante',
    });
    expect(byKey.get('task:t-normal')).toMatchObject({
      kind: 'task',
      scheduleLabel: null,
      fixedTime: null,
    });
  });

  test('résume l’avancement du jour', () => {
    const items = buildTodayItems({ habits, tasks, completions, date: today });
    expect(summarizeToday(items)).toEqual({ total: 5, completed: 1, remaining: 4 });
  });
});

describe('toggleCompletionInList', () => {
  test('met à jour l’entrée ciblée sans réordonner la liste', () => {
    const items = buildTodayItems({ habits, tasks, completions, date: today });

    const checked = toggleCompletionInList(items, 'habit', 'h-daily', true, 999);
    expect(checked.map((item) => item.key)).toEqual(items.map((item) => item.key));
    expect(checked.find((item) => item.key === todayItemKey('habit', 'h-daily'))).toMatchObject({
      completed: true,
      completedAt: 999,
    });

    const unchecked = toggleCompletionInList(checked, 'task', 't-urgent', false);
    expect(
      unchecked.find((item) => item.key === todayItemKey('task', 't-urgent')),
    ).toMatchObject({
      completed: false,
      completedAt: null,
    });
  });
});

describe('clés et date française', () => {
  test('compose les clés d’entrée et de complétion', () => {
    expect(todayItemKey('habit', 'h1')).toBe('habit:h1');
    expect(buildCompletionId('task', 't1', '2026-12-29')).toBe('task:t1:2026-12-29');
  });

  test('formate la date longue en français', () => {
    expect(formatLongFrenchDate(today)).toBe('Mardi 29 décembre 2026');
    expect(formatLongFrenchDate(new Date(2027, 0, 1, 12, 0, 0))).toBe(
      'Vendredi 1 janvier 2027',
    );
  });
});
