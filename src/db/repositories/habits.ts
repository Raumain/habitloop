import { and, asc, eq, isNotNull, isNull } from 'drizzle-orm';

import { db } from '../client';
import { habits, type HabitRow, type NewHabitRow } from '../schema';

type Database = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export function listHabitRows(database: Database = db): HabitRow[] {
  return database
    .select()
    .from(habits)
    .where(isNull(habits.deletedAt))
    .orderBy(asc(habits.createdAt), asc(habits.name))
    .all();
}

/**
 * Liste toutes les habitudes, y compris celles supprimées logiquement, afin de
 * préserver leur historique dans les statistiques (séries, export).
 */
export function listAllHabitRows(database: Database = db): HabitRow[] {
  return database
    .select()
    .from(habits)
    .orderBy(asc(habits.createdAt), asc(habits.name))
    .all();
}

export function getHabitRowById(id: string, database: Database = db): HabitRow | null {
  const row = database
    .select()
    .from(habits)
    .where(and(eq(habits.id, id), isNull(habits.deletedAt)))
    .get();
  return row ?? null;
}

export function insertHabitRow(values: NewHabitRow, database: Database = db): HabitRow {
  return database.insert(habits).values(values).returning().get();
}

export function updateHabitRow(
  id: string,
  values: Partial<Omit<NewHabitRow, 'id' | 'createdAt'>>,
  database: Database = db,
): HabitRow | null {
  const row = database
    .update(habits)
    .set(values)
    .where(and(eq(habits.id, id), isNull(habits.deletedAt)))
    .returning()
    .get();
  return row ?? null;
}

export function clearHabitCategory(
  categoryId: string,
  updatedAt: number,
  database: Database = db,
): void {
  database
    .update(habits)
    .set({ categoryId: null, updatedAt })
    .where(and(eq(habits.categoryId, categoryId), isNull(habits.deletedAt)))
    .run();
}

export function softDeleteHabitRow(id: string, deletedAt: number, database: Database = db): HabitRow | null {
  const row = database
    .update(habits)
    .set({ deletedAt, updatedAt: deletedAt })
    .where(and(eq(habits.id, id), isNull(habits.deletedAt)))
    .returning()
    .get();
  return row ?? null;
}

/**
 * Annule une suppression logique : l'habitude redevient active et ses
 * complétions reprennent immédiatement part à l'XP, la heatmap, les
 * statistiques et les séries.
 */
export function restoreHabitRow(
  id: string,
  restoredAt: number,
  database: Database = db,
): HabitRow | null {
  const row = database
    .update(habits)
    .set({ deletedAt: null, updatedAt: restoredAt })
    .where(and(eq(habits.id, id), isNotNull(habits.deletedAt)))
    .returning()
    .get();
  return row ?? null;
}
