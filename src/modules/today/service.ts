import {
  deleteCompletionRow,
  getCompletionRow,
  insertCompletionRow,
  listCompletionRowsByDate,
} from '@/db/repositories/completions';
import { getHabitById, listHabits } from '../habits';
import { getTaskById, listTasksByDueDate } from '../tasks';
import { toLocalIsoDate } from '../tasks/validation';
import { buildCompletionId, buildTodayItems } from './build';
import type { TodayItem, TodayItemKind } from './types';

export function listTodayItems(date: Date = new Date()): TodayItem[] {
  const completedOn = toLocalIsoDate(date);
  return buildTodayItems({
    habits: listHabits(),
    tasks: listTasksByDueDate(completedOn),
    completions: listCompletionRowsByDate(completedOn),
    date,
  });
}

function assertItemExists(kind: TodayItemKind, id: string): void {
  if (kind === 'habit') {
    if (!getHabitById(id)) {
      throw new Error('Habitude introuvable.');
    }
    return;
  }
  if (!getTaskById(id)) {
    throw new Error('Tâche introuvable.');
  }
}

export function toggleTodayItemCompleted(
  kind: TodayItemKind,
  id: string,
  date: Date = new Date(),
): boolean {
  assertItemExists(kind, id);
  const completedOn = toLocalIsoDate(date);
  const existing = getCompletionRow(kind, id, completedOn);
  if (existing) {
    deleteCompletionRow(kind, id, completedOn);
    return false;
  }
  insertCompletionRow({
    id: buildCompletionId(kind, id, completedOn),
    itemType: kind,
    itemId: id,
    completedOn,
    completedAt: Date.now(),
  });
  return true;
}
