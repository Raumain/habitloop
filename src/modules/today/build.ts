import { SYSTEM_CATEGORY_NAME } from '../categories/types';
import { describeHabitSummary } from '../habits/describe';
import { isHabitDueOnDate } from '../habits/schedule';
import type { Criticality } from '../habits/types';
import { toLocalIsoDate } from '../tasks/validation';
import type {
  TodayCategorySource,
  TodayCompletionSource,
  TodayGroup,
  TodayHabitSource,
  TodayItem,
  TodayItemKind,
  TodayProgress,
  TodayTaskSource,
} from './types';

const CRITICALITY_RANK: Record<Criticality, number> = {
  urgent: 0,
  important: 1,
  normal: 2,
};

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

export interface BuildTodayItemsInput {
  habits: readonly TodayHabitSource[];
  tasks: readonly TodayTaskSource[];
  completions: readonly TodayCompletionSource[];
  date?: Date;
}

export function todayItemKey(kind: TodayItemKind, id: string): string {
  return `${kind}:${id}`;
}

export function buildCompletionId(
  kind: TodayItemKind,
  id: string,
  completedOn: string,
): string {
  return `${kind}:${id}:${completedOn}`;
}

export function formatLongFrenchDate(date: Date): string {
  const weekday = WEEKDAY_NAMES[date.getDay()];
  const month = MONTH_NAMES[date.getMonth()];
  const label = `${weekday} ${date.getDate()} ${month} ${date.getFullYear()}`;
  return `${label.charAt(0).toUpperCase()}${label.slice(1)}`;
}

function compareTodayItems(a: TodayItem, b: TodayItem): number {
  const rank = CRITICALITY_RANK[a.criticality] - CRITICALITY_RANK[b.criticality];
  if (rank !== 0) {
    return rank;
  }
  if (a.fixedTime && b.fixedTime && a.fixedTime !== b.fixedTime) {
    return a.fixedTime < b.fixedTime ? -1 : 1;
  }
  if (a.fixedTime && !b.fixedTime) {
    return -1;
  }
  if (!a.fixedTime && b.fixedTime) {
    return 1;
  }
  const byName = a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' });
  if (byName !== 0) {
    return byName;
  }
  return a.key.localeCompare(b.key);
}

export function sortTodayItems(items: readonly TodayItem[]): TodayItem[] {
  return [...items].sort(compareTodayItems);
}

export function buildTodayItems({
  habits,
  tasks,
  completions,
  date = new Date(),
}: BuildTodayItemsInput): TodayItem[] {
  const completedOn = toLocalIsoDate(date);
  // La complétion est rattachée à sa date d'occurrence : date du jour pour une
  // habitude, `dueDate` pour une tâche ponctuelle.
  const completionByKey = new Map<string, TodayCompletionSource>();
  for (const completion of completions) {
    completionByKey.set(
      buildCompletionId(completion.itemType, completion.itemId, completion.completedOn),
      completion,
    );
  }

  const habitItems: TodayItem[] = habits
    .filter((habit) => isHabitDueOnDate(habit, date))
    .map((habit) => {
      const key = todayItemKey('habit', habit.id);
      const completion = completionByKey.get(buildCompletionId('habit', habit.id, completedOn));
      return {
        key,
        kind: 'habit',
        id: habit.id,
        name: habit.name,
        criticality: habit.criticality,
        categoryId: habit.categoryId,
        scheduleLabel: describeHabitSummary(habit),
        fixedTime: habit.scheduleType === 'fixed_time' ? habit.fixedTime : null,
        completed: completion !== undefined,
        completedAt: completion?.completedAt ?? null,
        overdue: false,
      };
    });

  const taskItems: TodayItem[] = tasks
    .filter((task) => task.dueDate <= completedOn)
    .flatMap((task) => {
      const completion = completionByKey.get(
        buildCompletionId('task', task.id, task.dueDate),
      );
      const overdue = task.dueDate < completedOn;
      // Une tâche en retard déjà complétée pour son occurrence ne réapparaît
      // pas le jour suivant.
      if (overdue && completion !== undefined) {
        return [];
      }
      const key = todayItemKey('task', task.id);
      return [
        {
          key,
          kind: 'task' as const,
          id: task.id,
          name: task.name,
          criticality: task.criticality,
          categoryId: task.categoryId,
          scheduleLabel: null,
          fixedTime: null,
          completed: completion !== undefined,
          completedAt: completion?.completedAt ?? null,
          overdue,
        },
      ];
    });

  return sortTodayItems([...habitItems, ...taskItems]);
}

export function filterTodayItems(
  items: readonly TodayItem[],
  kind: TodayItemKind,
): TodayItem[] {
  return items.filter((item) => item.kind === kind);
}

export function countIncomplete(items: readonly TodayItem[]): number {
  return items.filter((item) => !item.completed).length;
}

function compareCategoryNames(a: TodayCategorySource, b: TodayCategorySource): number {
  const byName = a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' });
  if (byName !== 0) {
    return byName;
  }
  return a.id.localeCompare(b.id);
}

export function groupTodayItems(
  items: readonly TodayItem[],
  categories: readonly TodayCategorySource[],
): TodayGroup[] {
  const userCategories = categories
    .filter((category) => !category.isSystem)
    .sort(compareCategoryNames);
  const userCategoryById = new Map(userCategories.map((category) => [category.id, category]));

  const groupsByCategoryId = new Map<string | null, TodayItem[]>();
  const uncategorized: TodayItem[] = [];

  for (const item of items) {
    const category = item.categoryId ? userCategoryById.get(item.categoryId) : undefined;
    if (!category) {
      uncategorized.push(item);
      continue;
    }
    const existing = groupsByCategoryId.get(category.id);
    if (existing) {
      existing.push(item);
    } else {
      groupsByCategoryId.set(category.id, [item]);
    }
  }

  const toGroup = (
    categoryId: string | null,
    categoryName: string,
    isSystem: boolean,
    groupItems: readonly TodayItem[],
  ): TodayGroup => ({
    categoryId,
    categoryName,
    isSystem,
    active: sortTodayItems(groupItems.filter((item) => !item.completed)),
    completed: sortTodayItems(groupItems.filter((item) => item.completed)),
  });

  const groups: TodayGroup[] = [];
  for (const category of userCategories) {
    const groupItems = groupsByCategoryId.get(category.id);
    if (groupItems && groupItems.length > 0) {
      groups.push(toGroup(category.id, category.name, false, groupItems));
    }
  }
  if (uncategorized.length > 0) {
    groups.push(toGroup(null, SYSTEM_CATEGORY_NAME, true, uncategorized));
  }
  return groups;
}

export function toggleCompletionInList(
  items: readonly TodayItem[],
  kind: TodayItemKind,
  id: string,
  completed: boolean,
  completedAt: number | null = completed ? Date.now() : null,
): TodayItem[] {
  const key = todayItemKey(kind, id);
  return items.map((item) =>
    item.key === key
      ? {
          ...item,
          completed,
          completedAt: completed ? completedAt : null,
        }
      : item,
  );
}

export interface CompletionStateRow {
  itemType: string;
  itemId: string;
  completedOn: string;
}

export function buildHabitCompletionStates(
  completions: readonly CompletionStateRow[],
  completedOn: string,
): Record<string, boolean> {
  const states: Record<string, boolean> = {};
  for (const completion of completions) {
    if (completion.itemType === 'habit' && completion.completedOn === completedOn) {
      states[completion.itemId] = true;
    }
  }
  return states;
}

export function buildTaskCompletionStates(
  completions: readonly CompletionStateRow[],
  tasks: readonly { id: string; dueDate: string }[],
): Record<string, boolean> {
  const completedKeys = new Set<string>();
  for (const completion of completions) {
    if (completion.itemType === 'task') {
      completedKeys.add(`${completion.itemId}:${completion.completedOn}`);
    }
  }
  const states: Record<string, boolean> = {};
  for (const task of tasks) {
    states[task.id] = completedKeys.has(`${task.id}:${task.dueDate}`);
  }
  return states;
}

export function summarizeToday(items: readonly TodayItem[]): TodayProgress {
  const total = items.length;
  const completed = items.filter((item) => item.completed).length;
  return { total, completed, remaining: total - completed };
}
