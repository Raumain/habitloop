import { asc, desc, eq } from 'drizzle-orm';

import { db } from '../client';
import { categories, type CategoryRow, type NewCategoryRow } from '../schema';

type Database = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export function listCategoryRows(database: Database = db): CategoryRow[] {
  return database
    .select()
    .from(categories)
    .orderBy(desc(categories.isSystem), asc(categories.name))
    .all();
}

export function getCategoryRowById(id: string, database: Database = db): CategoryRow | null {
  const row = database.select().from(categories).where(eq(categories.id, id)).get();
  return row ?? null;
}

export function insertCategoryRow(values: NewCategoryRow, database: Database = db): CategoryRow {
  return database.insert(categories).values(values).returning().get();
}

export function updateCategoryRow(
  id: string,
  values: Partial<Omit<NewCategoryRow, 'id' | 'createdAt' | 'isSystem'>>,
  database: Database = db,
): CategoryRow | null {
  const row = database
    .update(categories)
    .set(values)
    .where(eq(categories.id, id))
    .returning()
    .get();
  return row ?? null;
}

export function deleteCategoryRow(id: string, database: Database = db): CategoryRow | null {
  const row = database
    .delete(categories)
    .where(eq(categories.id, id))
    .returning()
    .get();
  return row ?? null;
}
