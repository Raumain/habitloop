import { and, asc, eq, gte, isNull, lte } from 'drizzle-orm';

import { db } from '../client';
import { completions, tasks, type CompletionRow, type NewCompletionRow } from '../schema';

type Database = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export function listCompletionRows(database: Database = db): CompletionRow[] {
  return database
    .select()
    .from(completions)
    .orderBy(asc(completions.completedOn), asc(completions.itemId))
    .all();
}

export function listCompletionRowsByDate(
  completedOn: string,
  database: Database = db,
): CompletionRow[] {
  return database
    .select()
    .from(completions)
    .where(eq(completions.completedOn, completedOn))
    .orderBy(asc(completions.completedAt), asc(completions.itemId))
    .all();
}

export function listCompletionRowsForTasksDueOnOrBefore(
  dueDate: string,
  database: Database = db,
): CompletionRow[] {
  return database
    .select({
      id: completions.id,
      itemType: completions.itemType,
      itemId: completions.itemId,
      completedOn: completions.completedOn,
      completedAt: completions.completedAt,
    })
    .from(completions)
    .innerJoin(tasks, eq(tasks.id, completions.itemId))
    .where(
      and(
        eq(completions.itemType, 'task'),
        lte(tasks.dueDate, dueDate),
        isNull(tasks.deletedAt),
      ),
    )
    .orderBy(asc(completions.completedOn), asc(completions.itemId))
    .all();
}

export function listCompletionRowsBetween(
  startDate: string,
  endDate: string,
  database: Database = db,
): CompletionRow[] {
  return database
    .select()
    .from(completions)
    .where(and(gte(completions.completedOn, startDate), lte(completions.completedOn, endDate)))
    .orderBy(asc(completions.completedOn), asc(completions.itemId))
    .all();
}

export function getCompletionRow(
  itemType: CompletionRow['itemType'],
  itemId: string,
  completedOn: string,
  database: Database = db,
): CompletionRow | null {
  const row = database
    .select()
    .from(completions)
    .where(
      and(
        eq(completions.itemType, itemType),
        eq(completions.itemId, itemId),
        eq(completions.completedOn, completedOn),
      ),
    )
    .get();
  return row ?? null;
}

export function insertCompletionRow(
  values: NewCompletionRow,
  database: Database = db,
): CompletionRow {
  const existing = getCompletionRow(
    values.itemType,
    values.itemId,
    values.completedOn,
    database,
  );
  if (existing) {
    return existing;
  }
  return database.insert(completions).values(values).returning().get();
}

export function deleteCompletionRow(
  itemType: CompletionRow['itemType'],
  itemId: string,
  completedOn: string,
  database: Database = db,
): CompletionRow | null {
  const row = database
    .delete(completions)
    .where(
      and(
        eq(completions.itemType, itemType),
        eq(completions.itemId, itemId),
        eq(completions.completedOn, completedOn),
      ),
    )
    .returning()
    .get();
  return row ?? null;
}

