import { listCompletionRows } from '@/db/repositories/completions';
import { listAllHabitRows } from '@/db/repositories/habits';
import { listAllTaskRows } from '@/db/repositories/tasks';
import { parseWeekdays } from '../habits/validation';
import { computeStreakSummary } from './compute';
import type { StreakSummary } from './types';

/**
 * Lit l'historique local (SQLite via les repositories) et calcule les séries.
 * Le calcul est entièrement local et hors ligne ; cocher ou décocher une
 * entrée met la série à jour au prochain affichage, sans action manuelle.
 */
export function getStreakSummary(today: Date = new Date()): StreakSummary {
  return computeStreakSummary({
    habits: listAllHabitRows().map((row) => ({
      id: row.id,
      name: row.name,
      recurrenceType: row.recurrenceType,
      weekdays: parseWeekdays(row.weekdays),
      monthlyDay: row.monthlyDay,
      createdAt: row.createdAt,
      deletedAt: row.deletedAt,
    })),
    tasks: listAllTaskRows().map((row) => ({
      id: row.id,
      name: row.name,
      dueDate: row.dueDate,
      createdAt: row.createdAt,
      deletedAt: row.deletedAt,
    })),
    completions: listCompletionRows().map((row) => ({
      itemType: row.itemType,
      itemId: row.itemId,
      completedOn: row.completedOn,
    })),
    today,
  });
}
