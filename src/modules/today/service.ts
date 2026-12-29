import {
  deleteCompletionRow,
  getCompletionRow,
  insertCompletionRow,
  listCompletionRowsBetween,
  listCompletionRowsByDate,
  listCompletionRowsForTasksDueOnOrBefore,
} from '@/db/repositories/completions';
import { getHabitById, listHabits } from '../habits';
import { refreshReminderForItem } from '../notifications/service';
import { getTaskById, listTasksDueOnOrBefore } from '../tasks';
import { toLocalIsoDate } from '../tasks/validation';
import {
  buildCompletionId,
  buildHabitCompletionStates,
  buildTaskCompletionStates,
  buildTodayItems,
} from './build';
import type { TodayItem, TodayItemKind } from './types';

export function listTodayItems(date: Date = new Date()): TodayItem[] {
  const completedOn = toLocalIsoDate(date);
  const completionsById = new Map(
    [...listCompletionRowsByDate(completedOn), ...listCompletionRowsForTasksDueOnOrBefore(completedOn)].map(
      (row) => [row.id, row],
    ),
  );
  return buildTodayItems({
    habits: listHabits(),
    tasks: listTasksDueOnOrBefore(completedOn),
    completions: [...completionsById.values()],
    date,
  });
}

export function listCompletedHabitIds(date: Date = new Date()): Record<string, boolean> {
  const completedOn = toLocalIsoDate(date);
  return buildHabitCompletionStates(listCompletionRowsByDate(completedOn), completedOn);
}

export function listTaskCompletionStates(
  tasks: readonly { id: string; dueDate: string }[],
): Record<string, boolean> {
  if (tasks.length === 0) {
    return {};
  }
  const dueDates = tasks.map((task) => task.dueDate);
  const start = dueDates.reduce((min, date) => (date < min ? date : min));
  const end = dueDates.reduce((max, date) => (date > max ? date : max));
  return buildTaskCompletionStates(listCompletionRowsBetween(start, end), tasks);
}

/**
 * Date d'occurrence d'un élément : date du jour pour une habitude,
 * date d'échéance pour une tâche ponctuelle.
 */
function resolveOccurrenceDate(kind: TodayItemKind, id: string, date: Date): string {
  if (kind === 'habit') {
    if (!getHabitById(id)) {
      throw new Error('Habitude introuvable.');
    }
    return toLocalIsoDate(date);
  }
  const task = getTaskById(id);
  if (!task) {
    throw new Error('Tâche introuvable.');
  }
  return task.dueDate;
}

export function toggleTodayItemCompleted(
  kind: TodayItemKind,
  id: string,
  date: Date = new Date(),
): boolean {
  const completedOn = resolveOccurrenceDate(kind, id, date);
  const existing = getCompletionRow(kind, id, completedOn);
  if (existing) {
    deleteCompletionRow(kind, id, completedOn);
    // Décocher l'entrée reprogramme le rappel du jour s'il reste à venir.
    void refreshReminderForItem(kind, id, date).catch(() => undefined);
    return false;
  }
  insertCompletionRow({
    id: buildCompletionId(kind, id, completedOn),
    itemType: kind,
    itemId: id,
    completedOn,
    completedAt: Date.now(),
  });
  // Une entrée complétée ne doit plus notifier : le rappel du jour est retiré.
  void refreshReminderForItem(kind, id, date).catch(() => undefined);
  return true;
}
