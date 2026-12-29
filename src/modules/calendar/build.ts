import { describeHabitSummary } from '../habits/describe';
import { isHabitDueOnDate } from '../habits/schedule';
import type { Criticality } from '../habits/types';
import { parseIsoDate, toLocalIsoDate } from '../tasks/validation';
import { buildCompletionId } from '../today/build';
import { listDatesBetween } from './dates';
import type {
  CalendarCompletionSource,
  CalendarDaySummary,
  CalendarEntry,
  CalendarEntryStatus,
  CalendarHabitSource,
  CalendarTaskSource,
} from './types';

const CRITICALITY_RANK: Record<Criticality, number> = {
  urgent: 0,
  important: 1,
  normal: 2,
};

export interface BuildCalendarEntriesInput {
  habits: readonly CalendarHabitSource[];
  tasks: readonly CalendarTaskSource[];
  completions: readonly CalendarCompletionSource[];
  startDate: string;
  endDate: string;
  today: string;
}

function statusFor(
  hasCompletion: boolean,
  isoDate: string,
  today: string,
): CalendarEntryStatus {
  if (hasCompletion) {
    return 'completed';
  }
  return isoDate < today ? 'missed' : 'planned';
}

function compareCalendarEntries(a: CalendarEntry, b: CalendarEntry): number {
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

/**
 * Compose les entrées du calendrier sur une plage de dates locales :
 * habitudes planifiées chaque jour où elles sont dues, tâches à leur date d'échéance.
 */
export function buildCalendarEntries({
  habits,
  tasks,
  completions,
  startDate,
  endDate,
  today,
}: BuildCalendarEntriesInput): CalendarEntry[] {
  const completionByKey = new Map<string, CalendarCompletionSource>();
  for (const completion of completions) {
    completionByKey.set(
      buildCompletionId(completion.itemType, completion.itemId, completion.completedOn),
      completion,
    );
  }

  const tasksByDate = new Map<string, CalendarTaskSource[]>();
  for (const task of tasks) {
    const bucket = tasksByDate.get(task.dueDate);
    if (bucket) {
      bucket.push(task);
    } else {
      tasksByDate.set(task.dueDate, [task]);
    }
  }

  const entries: CalendarEntry[] = [];
  for (const isoDate of listDatesBetween(startDate, endDate)) {
    const date = parseIsoDate(isoDate);
    if (!date) {
      continue;
    }

    const dayEntries: CalendarEntry[] = [];

    for (const habit of habits) {
      // Une habitude n'existe pas avant son jour de création (jour local).
      const createdOn = toLocalIsoDate(new Date(habit.createdAt));
      if (isoDate < createdOn) {
        continue;
      }
      if (!isHabitDueOnDate(habit, date)) {
        continue;
      }
      const completion = completionByKey.get(buildCompletionId('habit', habit.id, isoDate));
      dayEntries.push({
        key: `${isoDate}:habit:${habit.id}`,
        date: isoDate,
        kind: 'habit',
        id: habit.id,
        name: habit.name,
        criticality: habit.criticality,
        categoryId: habit.categoryId,
        scheduleLabel: describeHabitSummary(habit),
        fixedTime: habit.scheduleType === 'fixed_time' ? habit.fixedTime : null,
        status: statusFor(completion !== undefined, isoDate, today),
        completedAt: completion?.completedAt ?? null,
      });
    }

    for (const task of tasksByDate.get(isoDate) ?? []) {
      const completion = completionByKey.get(buildCompletionId('task', task.id, isoDate));
      dayEntries.push({
        key: `${isoDate}:task:${task.id}`,
        date: isoDate,
        kind: 'task',
        id: task.id,
        name: task.name,
        criticality: task.criticality,
        categoryId: task.categoryId,
        scheduleLabel: null,
        fixedTime: null,
        status: statusFor(completion !== undefined, isoDate, today),
        completedAt: completion?.completedAt ?? null,
      });
    }

    dayEntries.sort(compareCalendarEntries);
    entries.push(...dayEntries);
  }

  return entries;
}

export function groupCalendarEntriesByDate(
  entries: readonly CalendarEntry[],
): Record<string, CalendarEntry[]> {
  const grouped: Record<string, CalendarEntry[]> = {};
  for (const entry of entries) {
    const bucket = grouped[entry.date];
    if (bucket) {
      bucket.push(entry);
    } else {
      grouped[entry.date] = [entry];
    }
  }
  return grouped;
}

export function summarizeCalendarDay(entries: readonly CalendarEntry[]): CalendarDaySummary {
  const summary: CalendarDaySummary = { total: entries.length, completed: 0, missed: 0, planned: 0 };
  for (const entry of entries) {
    summary[entry.status] += 1;
  }
  return summary;
}
