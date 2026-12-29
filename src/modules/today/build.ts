import { describeHabitSummary } from '../habits/describe';
import { isHabitDueOnDate } from '../habits/schedule';
import type { Criticality } from '../habits/types';
import { toLocalIsoDate } from '../tasks/validation';
import type {
  TodayCompletionSource,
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
  const completionByKey = new Map<string, TodayCompletionSource>();
  for (const completion of completions) {
    if (completion.completedOn === completedOn) {
      completionByKey.set(todayItemKey(completion.itemType, completion.itemId), completion);
    }
  }

  const habitItems: TodayItem[] = habits
    .filter((habit) => isHabitDueOnDate(habit, date))
    .map((habit) => {
      const key = todayItemKey('habit', habit.id);
      const completion = completionByKey.get(key);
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
      };
    });

  const taskItems: TodayItem[] = tasks
    .filter((task) => task.dueDate === completedOn)
    .map((task) => {
      const key = todayItemKey('task', task.id);
      const completion = completionByKey.get(key);
      return {
        key,
        kind: 'task',
        id: task.id,
        name: task.name,
        criticality: task.criticality,
        categoryId: task.categoryId,
        scheduleLabel: null,
        fixedTime: null,
        completed: completion !== undefined,
        completedAt: completion?.completedAt ?? null,
      };
    });

  return sortTodayItems([...habitItems, ...taskItems]);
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

export function summarizeToday(items: readonly TodayItem[]): TodayProgress {
  const total = items.length;
  const completed = items.filter((item) => item.completed).length;
  return { total, completed, remaining: total - completed };
}
