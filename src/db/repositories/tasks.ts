import { and, asc, eq, gte, isNotNull, isNull, lte } from 'drizzle-orm';

import { db } from '../client';
import { tasks, type NewTaskRow, type TaskRow } from '../schema';

type Database = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export function listTaskRows(database: Database = db): TaskRow[] {
  return database
    .select()
    .from(tasks)
    .where(isNull(tasks.deletedAt))
    .orderBy(asc(tasks.dueDate), asc(tasks.createdAt), asc(tasks.name))
    .all();
}

/**
 * Liste toutes les tâches, y compris celles supprimées logiquement, afin de
 * préserver leur historique dans les statistiques (séries, export).
 */
export function listAllTaskRows(database: Database = db): TaskRow[] {
  return database
    .select()
    .from(tasks)
    .orderBy(asc(tasks.dueDate), asc(tasks.createdAt), asc(tasks.name))
    .all();
}

export function listTaskRowsDueOnOrBefore(
  dueDate: string,
  database: Database = db,
): TaskRow[] {
  return database
    .select()
    .from(tasks)
    .where(and(lte(tasks.dueDate, dueDate), isNull(tasks.deletedAt)))
    .orderBy(asc(tasks.dueDate), asc(tasks.createdAt), asc(tasks.name))
    .all();
}

export function listTaskRowsBetween(
  startDate: string,
  endDate: string,
  database: Database = db,
): TaskRow[] {
  return database
    .select()
    .from(tasks)
    .where(
      and(
        gte(tasks.dueDate, startDate),
        lte(tasks.dueDate, endDate),
        isNull(tasks.deletedAt),
      ),
    )
    .orderBy(asc(tasks.dueDate), asc(tasks.createdAt), asc(tasks.name))
    .all();
}

export function getTaskRowById(id: string, database: Database = db): TaskRow | null {
  const row = database
    .select()
    .from(tasks)
    .where(and(eq(tasks.id, id), isNull(tasks.deletedAt)))
    .get();
  return row ?? null;
}

export function insertTaskRow(values: NewTaskRow, database: Database = db): TaskRow {
  return database.insert(tasks).values(values).returning().get();
}

export function updateTaskRow(
  id: string,
  values: Partial<Omit<NewTaskRow, 'id' | 'createdAt'>>,
  database: Database = db,
): TaskRow | null {
  const row = database
    .update(tasks)
    .set(values)
    .where(and(eq(tasks.id, id), isNull(tasks.deletedAt)))
    .returning()
    .get();
  return row ?? null;
}

export function softDeleteTaskRow(
  id: string,
  deletedAt: number,
  database: Database = db,
): TaskRow | null {
  const row = database
    .update(tasks)
    .set({ deletedAt, updatedAt: deletedAt })
    .where(and(eq(tasks.id, id), isNull(tasks.deletedAt)))
    .returning()
    .get();
  return row ?? null;
}

/**
 * Annule une suppression logique : la tâche redevient active et ses
 * complétions reprennent immédiatement part à l'XP, la heatmap, les
 * statistiques et les séries.
 */
export function restoreTaskRow(
  id: string,
  restoredAt: number,
  database: Database = db,
): TaskRow | null {
  const row = database
    .update(tasks)
    .set({ deletedAt: null, updatedAt: restoredAt })
    .where(and(eq(tasks.id, id), isNotNull(tasks.deletedAt)))
    .returning()
    .get();
  return row ?? null;
}

export function clearTaskCategory(
  categoryId: string,
  updatedAt: number,
  database: Database = db,
): void {
  database
    .update(tasks)
    .set({ categoryId: null, updatedAt })
    .where(and(eq(tasks.categoryId, categoryId), isNull(tasks.deletedAt)))
    .run();
}
