import { and, asc, eq, gte, lte } from 'drizzle-orm';

import { db } from '../client';
import { tasks, type NewTaskRow, type TaskRow } from '../schema';

type Database = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export function listTaskRows(database: Database = db): TaskRow[] {
  return database
    .select()
    .from(tasks)
    .orderBy(asc(tasks.dueDate), asc(tasks.createdAt), asc(tasks.name))
    .all();
}

export function listTaskRowsByDueDate(dueDate: string, database: Database = db): TaskRow[] {
  return database
    .select()
    .from(tasks)
    .where(eq(tasks.dueDate, dueDate))
    .orderBy(asc(tasks.createdAt), asc(tasks.name))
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
    .where(and(gte(tasks.dueDate, startDate), lte(tasks.dueDate, endDate)))
    .orderBy(asc(tasks.dueDate), asc(tasks.createdAt), asc(tasks.name))
    .all();
}

export function getTaskRowById(id: string, database: Database = db): TaskRow | null {
  const row = database.select().from(tasks).where(eq(tasks.id, id)).get();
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
    .where(eq(tasks.id, id))
    .returning()
    .get();
  return row ?? null;
}

export function deleteTaskRow(id: string, database: Database = db): TaskRow | null {
  const row = database.delete(tasks).where(eq(tasks.id, id)).returning().get();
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
    .where(eq(tasks.categoryId, categoryId))
    .run();
}
