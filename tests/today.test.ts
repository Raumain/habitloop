import { describe, expect, test } from 'bun:test';

import {
  buildCompletionId,
  buildTodayItems,
  countIncomplete,
  filterTodayItems,
  formatLongFrenchDate,
  groupTodayItems,
  summarizeToday,
  toggleCompletionInList,
  todayItemKey,
} from '../src/modules/today/build';
import type {
  TodayCategorySource,
  TodayCompletionSource,
  TodayHabitSource,
  TodayItem,
  TodayItemKind,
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
    id: 't-late',
    name: 'Retard',
    dueDate: '2026-12-28',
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
  test('filtre les habitudes dues et les tâches échues aujourd’hui ou en retard', () => {
    const items = buildTodayItems({ habits, tasks, completions, date: today });
    expect(items.map((item) => item.key)).toEqual([
      'habit:h-weekly',
      'task:t-urgent',
      'habit:h-monthly',
      'habit:h-daily',
      'task:t-normal',
      'task:t-late',
    ]);
  });

  test('marque les tâches en retard et exclut les tâches futures', () => {
    const items = buildTodayItems({ habits, tasks, completions, date: today });
    const byKey = new Map(items.map((item) => [item.key, item]));
    expect(byKey.get('task:t-late')).toMatchObject({ overdue: true });
    expect(byKey.get('task:t-normal')).toMatchObject({ overdue: false });
    expect(byKey.get('task:t-urgent')).toMatchObject({ overdue: false });
    expect(byKey.get('habit:h-weekly')).toMatchObject({ overdue: false });
    expect(byKey.has('task:t-other')).toBe(false);
  });

  test('trie urgent > important > normal, puis heure fixe puis nom', () => {
    const items = buildTodayItems({ habits, tasks, completions, date: today });
    expect(items.map((item) => item.criticality)).toEqual([
      'urgent',
      'urgent',
      'important',
      'normal',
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
    expect(summarizeToday(items)).toEqual({ total: 6, completed: 1, remaining: 5 });
  });

  test('une tâche due le 28 complétée le 28 n’apparaît pas le 29', () => {
    const items = buildTodayItems({
      habits,
      tasks,
      completions: [
        { itemType: 'task', itemId: 't-late', completedOn: '2026-12-28', completedAt: 100 },
      ],
      date: today,
    });
    expect(items.some((item) => item.key === 'task:t-late')).toBe(false);
    expect(items.map((item) => item.key)).not.toContain('task:t-late');
    expect(countIncomplete(filterTodayItems(items, 'task'))).toBe(2);
  });

  test('une tâche due le 29 complétée le 29 reste présente et n’est pas comptée', () => {
    const items = buildTodayItems({
      habits,
      tasks,
      completions: [
        { itemType: 'task', itemId: 't-normal', completedOn: '2026-12-29', completedAt: 200 },
      ],
      date: today,
    });
    const byKey = new Map(items.map((item) => [item.key, item]));
    expect(byKey.get('task:t-normal')).toMatchObject({
      completed: true,
      completedAt: 200,
      overdue: false,
    });
    expect(countIncomplete(filterTodayItems(items, 'task'))).toBe(2);
  });

  test('une tâche due le 28 non complétée apparaît le 29 en retard', () => {
    const items = buildTodayItems({
      habits,
      tasks,
      completions: [
        { itemType: 'task', itemId: 't-late', completedOn: '2026-12-27', completedAt: 10 },
      ],
      date: today,
    });
    const late = items.find((item) => item.key === 'task:t-late');
    expect(late).toMatchObject({
      completed: false,
      completedAt: null,
      overdue: true,
    });
  });

  test('une complétion d’habitude d’hier n’affecte pas aujourd’hui', () => {
    const items = buildTodayItems({
      habits,
      tasks,
      completions: [
        { itemType: 'habit', itemId: 'h-daily', completedOn: '2026-12-28', completedAt: 456 },
      ],
      date: today,
    });
    const daily = items.find((item) => item.key === 'habit:h-daily');
    expect(daily).toMatchObject({ completed: false, completedAt: null });
    expect(summarizeToday(items)).toEqual({ total: 6, completed: 0, remaining: 6 });
  });
});

describe('filterTodayItems et countIncomplete', () => {
  test('filtre les entrées par type', () => {
    const items = buildTodayItems({ habits, tasks, completions, date: today });
    const taskItems = filterTodayItems(items, 'task');
    const habitItems = filterTodayItems(items, 'habit');
    expect(taskItems.map((item) => item.key)).toEqual([
      'task:t-urgent',
      'task:t-normal',
      'task:t-late',
    ]);
    expect(habitItems.map((item) => item.key)).toEqual([
      'habit:h-weekly',
      'habit:h-monthly',
      'habit:h-daily',
    ]);
    expect(taskItems.every((item) => item.kind === 'task')).toBe(true);
    expect(habitItems.every((item) => item.kind === 'habit')).toBe(true);
  });

  test('compte uniquement les entrées incomplètes', () => {
    const items = buildTodayItems({ habits, tasks, completions, date: today });
    expect(countIncomplete(items)).toBe(5);
    expect(countIncomplete(filterTodayItems(items, 'task'))).toBe(2);
    expect(countIncomplete(filterTodayItems(items, 'habit'))).toBe(3);
  });
});

function makeItem(partial: Partial<TodayItem> & { key: string }): TodayItem {
  const [kindPart, idPart] = partial.key.split(':');
  const kind: TodayItemKind = kindPart === 'habit' ? 'habit' : 'task';
  return {
    key: partial.key,
    kind,
    id: idPart ?? partial.key,
    name: partial.name ?? partial.key,
    criticality: partial.criticality ?? 'normal',
    categoryId: partial.categoryId ?? null,
    scheduleLabel: null,
    fixedTime: null,
    completed: partial.completed ?? false,
    completedAt: partial.completedAt ?? null,
    overdue: partial.overdue ?? false,
  };
}

const groupCategories: TodayCategorySource[] = [
  { id: 'cat-sante', name: 'Santé', isSystem: false },
  { id: 'cat-maison', name: 'Maison', isSystem: false },
  { id: 'cat-ecole', name: 'École', isSystem: false },
  { id: 'system-uncategorized', name: 'Non catégorisé', isSystem: true },
];

describe('groupTodayItems', () => {
  test('regroupe par catégorie, masque les vides et place Non catégorisé en dernier', () => {
    const items = [
      makeItem({ key: 'habit:sante', categoryId: 'cat-sante' }),
      makeItem({ key: 'task:ecole', categoryId: 'cat-ecole' }),
      makeItem({ key: 'task:nulle', categoryId: null }),
      makeItem({ key: 'task:inconnue', categoryId: 'cat-disparue' }),
      makeItem({ key: 'task:systeme', categoryId: 'system-uncategorized' }),
    ];

    const groups = groupTodayItems(items, groupCategories);
    expect(groups.map((group) => group.categoryName)).toEqual([
      'École',
      'Santé',
      'Non catégorisé',
    ]);
    expect(groups[0]).toMatchObject({ categoryId: 'cat-ecole', isSystem: false });
    expect(groups[1]).toMatchObject({ categoryId: 'cat-sante', isSystem: false });
    const uncategorized = groups[2];
    expect(uncategorized).toMatchObject({
      categoryId: null,
      categoryName: 'Non catégorisé',
      isSystem: true,
    });
    expect(uncategorized?.active.map((item) => item.key)).toEqual([
      'task:inconnue',
      'task:nulle',
      'task:systeme',
    ]);
    expect(groups.some((group) => group.categoryName === 'Maison')).toBe(false);
  });

  test('sépare actifs et terminés puis trie chaque section par criticité', () => {
    const items = [
      makeItem({ key: 'task:normal-actif', categoryId: 'cat-sante', criticality: 'normal' }),
      makeItem({ key: 'task:urgent-actif', categoryId: 'cat-sante', criticality: 'urgent' }),
      makeItem({
        key: 'task:important-actif',
        categoryId: 'cat-sante',
        criticality: 'important',
      }),
      makeItem({
        key: 'task:normal-termine',
        categoryId: 'cat-sante',
        criticality: 'normal',
        completed: true,
        completedAt: 10,
      }),
      makeItem({
        key: 'task:urgent-termine',
        categoryId: 'cat-sante',
        criticality: 'urgent',
        completed: true,
        completedAt: 20,
      }),
    ];

    const groups = groupTodayItems(items, groupCategories);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.active.map((item) => item.key)).toEqual([
      'task:urgent-actif',
      'task:important-actif',
      'task:normal-actif',
    ]);
    expect(groups[0]?.completed.map((item) => item.key)).toEqual([
      'task:urgent-termine',
      'task:normal-termine',
    ]);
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

  test('fait baisser le badge après complétion d’une tâche en retard', () => {
    const items = buildTodayItems({ habits, tasks, completions, date: today });
    const taskItems = filterTodayItems(items, 'task');
    expect(countIncomplete(taskItems)).toBe(2);
    const toggled = toggleCompletionInList(taskItems, 'task', 't-late', true, 999);
    expect(toggled.find((item) => item.key === 'task:t-late')).toMatchObject({
      completed: true,
      completedAt: 999,
      overdue: true,
    });
    expect(countIncomplete(toggled)).toBe(1);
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
