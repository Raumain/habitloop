import { asc, desc } from 'drizzle-orm';

import { SYSTEM_CATEGORY_ID, SYSTEM_CATEGORY_NAME } from '@/modules/categories/types';
import { db } from '../client';
import {
  appSettings,
  categories,
  completions,
  habits,
  tasks,
  type AppSettingRow,
  type CategoryRow,
  type CompletionRow,
  type HabitRow,
  type NewCategoryRow,
  type TaskRow,
} from '../schema';

type Database = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export interface BackupRows {
  categories: CategoryRow[];
  habits: HabitRow[];
  tasks: TaskRow[];
  completions: CompletionRow[];
  settings: AppSettingRow[];
}

export interface BackupReplaceCounts {
  categories: number;
  habits: number;
  tasks: number;
  completions: number;
}

/**
 * Lit l'intégralité des tables de l'application, y compris les habitudes et
 * tâches supprimées logiquement, dans un ordre stable pour un export
 * déterministe et une restauration complète.
 */
export function readBackupRows(database: Database = db): BackupRows {
  return {
    categories: database
      .select()
      .from(categories)
      .orderBy(desc(categories.isSystem), asc(categories.name))
      .all(),
    habits: database
      .select()
      .from(habits)
      .orderBy(asc(habits.createdAt), asc(habits.name))
      .all(),
    tasks: database
      .select()
      .from(tasks)
      .orderBy(asc(tasks.dueDate), asc(tasks.createdAt), asc(tasks.name))
      .all(),
    completions: database
      .select()
      .from(completions)
      .orderBy(asc(completions.completedOn), asc(completions.itemId))
      .all(),
    settings: database
      .select()
      .from(appSettings)
      .orderBy(asc(appSettings.key))
      .all(),
  };
}

/**
 * Remplace toutes les données de l'application par celles d'une sauvegarde,
 * dans une transaction unique : en cas d'échec, la base reste inchangée.
 * La catégorie système est réinsérée si elle est absente du fichier.
 */
export function replaceBackupRows(
  rows: BackupRows,
  database: Database = db,
): BackupReplaceCounts {
  return database.transaction((tx) => {
    tx.delete(completions).run();
    tx.delete(tasks).run();
    tx.delete(habits).run();
    tx.delete(categories).run();
    tx.delete(appSettings).run();

    const now = Date.now();
    const categoriesToInsert: NewCategoryRow[] = rows.categories.map((row) => ({ ...row }));
    if (!categoriesToInsert.some((row) => row.id === SYSTEM_CATEGORY_ID)) {
      categoriesToInsert.push({
        id: SYSTEM_CATEGORY_ID,
        name: SYSTEM_CATEGORY_NAME,
        isSystem: true,
        createdAt: now,
        updatedAt: now,
      });
    }

    if (categoriesToInsert.length > 0) {
      tx.insert(categories).values(categoriesToInsert).run();
    }
    if (rows.habits.length > 0) {
      tx.insert(habits).values(rows.habits.map((row) => ({ ...row }))).run();
    }
    if (rows.tasks.length > 0) {
      tx.insert(tasks).values(rows.tasks.map((row) => ({ ...row }))).run();
    }
    if (rows.completions.length > 0) {
      tx.insert(completions).values(rows.completions.map((row) => ({ ...row }))).run();
    }
    if (rows.settings.length > 0) {
      tx.insert(appSettings).values(rows.settings.map((row) => ({ ...row }))).run();
    }

    return {
      categories: categoriesToInsert.length,
      habits: rows.habits.length,
      tasks: rows.tasks.length,
      completions: rows.completions.length,
    };
  });
}
