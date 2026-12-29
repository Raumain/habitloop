import { Database } from 'bun:sqlite';
import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { computeTotalXp } from '../src/modules/gamification/xp';

function applyMigrations(database: Database): void {
  const drizzleDir = join(import.meta.dir, '..', 'drizzle');
  const migrations = readdirSync(drizzleDir)
    .filter((file) => file.endsWith('.sql'))
    .sort();
  expect(migrations.length).toBeGreaterThan(0);
  for (const file of migrations) {
    const migration = readFileSync(join(drizzleDir, file), 'utf8');
    for (const statement of migration.split('--> statement-breakpoint')) {
      const trimmed = statement.trim();
      if (trimmed.length > 0) {
        database.exec(trimmed);
      }
    }
  }
}

describe('migrations SQLite', () => {
  test('crée les tables, la catégorie système et persiste une habitude', () => {
    const database = new Database(':memory:');
    applyMigrations(database);

    const tables = database
      .query<{ name: string }, []>("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all()
      .map((row) => row.name);
    expect(tables).toContain('habits');
    expect(tables).toContain('app_settings');
    expect(tables).toContain('categories');
    expect(tables).toContain('tasks');

    const systemCategory = database
      .query<{ id: string; name: string; is_system: number }, []>(
        'SELECT id, name, is_system FROM categories WHERE is_system = 1',
      )
      .all();
    expect(systemCategory).toEqual([
      { id: 'system-uncategorized', name: 'Non catégorisé', is_system: 1 },
    ]);

    database
      .query(
        `INSERT INTO habits (id, name, recurrence_type, weekdays, monthly_day, schedule_type, fixed_time, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run('habit-1', 'Boire de l’eau', 'weekly', '[1,3,5]', null, 'fixed_time', '07:30', 1, 1);

    const row = database
      .query<
        { name: string; recurrence_type: string; weekdays: string; fixed_time: string; criticality: string },
        [string]
      >('SELECT name, recurrence_type, weekdays, fixed_time, criticality FROM habits WHERE id = ?')
      .get('habit-1');

    expect(row).toEqual({
      name: 'Boire de l’eau',
      recurrence_type: 'weekly',
      weekdays: '[1,3,5]',
      fixed_time: '07:30',
      criticality: 'normal',
    });
  });

  test('persiste une catégorie utilisateur, décatégorie les habitudes actives et refuse un doublon exact', () => {
    const database = new Database(':memory:');
    applyMigrations(database);

    database
      .query(
        `INSERT INTO categories (id, name, is_system, created_at, updated_at)
         VALUES (?, ?, 0, ?, ?)`,
      )
      .run('cat-1', 'Santé', 10, 10);

    const saved = database
      .query<{ id: string; name: string }, [string]>('SELECT id, name FROM categories WHERE id = ?')
      .get('cat-1');
    expect(saved).toEqual({ id: 'cat-1', name: 'Santé' });

    database
      .query(
        `INSERT INTO habits (id, name, recurrence_type, schedule_type, category_id, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run('habit-active', 'Boire de l’eau', 'daily', 'day', 'cat-1', 1, 1, null);
    database
      .query(
        `INSERT INTO habits (id, name, recurrence_type, schedule_type, category_id, created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run('habit-deleted', 'Ancienne habitude', 'daily', 'day', 'cat-1', 1, 1, 2);

    database
      .query('UPDATE habits SET category_id = NULL WHERE category_id = ? AND deleted_at IS NULL')
      .run('cat-1');
    database.query('DELETE FROM categories WHERE id = ?').run('cat-1');

    const habits = database
      .query<{ id: string; category_id: string | null }, []>(
        'SELECT id, category_id FROM habits ORDER BY id',
      )
      .all();
    expect(habits).toEqual([
      { id: 'habit-active', category_id: null },
      { id: 'habit-deleted', category_id: 'cat-1' },
    ]);
    expect(
      database.query<{ count: number }, []>('SELECT COUNT(*) AS count FROM categories').get(),
    ).toEqual({ count: 1 });

    expect(() =>
      database
        .query(
          `INSERT INTO categories (id, name, is_system, created_at, updated_at)
           VALUES (?, ?, 0, ?, ?)`,
        )
        .run('cat-2', 'Non catégorisé', 11, 11),
    ).toThrow();

    database.close();
  });

  test('persiste une tâche ponctuelle catégorisée et la décatégorise quand sa catégorie est supprimée', () => {
    const database = new Database(':memory:');
    applyMigrations(database);

    database
      .query(
        `INSERT INTO categories (id, name, is_system, created_at, updated_at)
         VALUES (?, ?, 0, ?, ?)`,
      )
      .run('cat-1', 'Santé', 10, 10);

    database
      .query(
        `INSERT INTO tasks (id, name, due_date, criticality, category_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run('task-1', 'Dentiste', '2026-12-30', 'urgent', 'cat-1', 1, 1);

    const saved = database
      .query<
        {
          name: string;
          due_date: string;
          criticality: string;
          category_id: string | null;
        },
        [string]
      >('SELECT name, due_date, criticality, category_id FROM tasks WHERE id = ?')
      .get('task-1');
    expect(saved).toEqual({
      name: 'Dentiste',
      due_date: '2026-12-30',
      criticality: 'urgent',
      category_id: 'cat-1',
    });

    database
      .query('UPDATE tasks SET category_id = NULL, updated_at = 2 WHERE category_id = ?')
      .run('cat-1');
    database.query('DELETE FROM categories WHERE id = ?').run('cat-1');

    const cleared = database
      .query<{ category_id: string | null; updated_at: number }, [string]>(
        'SELECT category_id, updated_at FROM tasks WHERE id = ?',
      )
      .get('task-1');
    expect(cleared).toEqual({ category_id: null, updated_at: 2 });

    database.close();
  });

  test('persiste une complétion unique par occurrence et par jour', () => {
    const database = new Database(':memory:');
    applyMigrations(database);

    const tables = database
      .query<{ name: string }, []>("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all()
      .map((row) => row.name);
    expect(tables).toContain('completions');

    const insert = database.query(
      `INSERT INTO completions (id, item_type, item_id, completed_on, completed_at)
       VALUES (?, ?, ?, ?, ?)`,
    );

    insert.run('habit:h1:2026-12-29', 'habit', 'h1', '2026-12-29', 100);
    const saved = database
      .query<
        { id: string; completed_on: string; completed_at: number },
        [string]
      >('SELECT id, completed_on, completed_at FROM completions WHERE item_id = ?')
      .get('h1');
    expect(saved).toEqual({
      id: 'habit:h1:2026-12-29',
      completed_on: '2026-12-29',
      completed_at: 100,
    });

    expect(() =>
      insert.run('habit:h1:2026-12-29-doublon', 'habit', 'h1', '2026-12-29', 200),
    ).toThrow();

    insert.run('habit:h1:2026-12-30', 'habit', 'h1', '2026-12-30', 300);
    insert.run('task:h1:2026-12-29', 'task', 'h1', '2026-12-29', 400);

    const count = database
      .query<{ count: number }, []>('SELECT COUNT(*) AS count FROM completions')
      .get();
    expect(count).toEqual({ count: 3 });

    database.close();
  });

  test('conserve la complétion d’une tâche supprimée pour l’XP cumulée', () => {
    const database = new Database(':memory:');
    applyMigrations(database);

    database
      .query(
        `INSERT INTO tasks (id, name, due_date, criticality, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run('task-done', 'Ranger', '2026-12-29', 'normal', 1, 1);
    database
      .query(
        `INSERT INTO completions (id, item_type, item_id, completed_on, completed_at)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run('task:task-done:2026-12-29', 'task', 'task-done', '2026-12-29', 100);

    // Suppression logique : la ligne est conservée (historique des séries) et
    // les complétions ne sont jamais supprimées (l'XP cumulée reste acquise).
    database
      .query('UPDATE tasks SET deleted_at = 2, updated_at = 2 WHERE id = ?')
      .run('task-done');

    const deletedTask = database
      .query<{ deleted_at: number | null }, [string]>(
        'SELECT deleted_at FROM tasks WHERE id = ?',
      )
      .get('task-done');
    expect(deletedTask).toEqual({ deleted_at: 2 });

    const completionRows = database
      .query<
        { item_type: 'habit' | 'task'; item_id: string; completed_on: string },
        []
      >('SELECT item_type, item_id, completed_on FROM completions')
      .all();
    expect(
      computeTotalXp(
        completionRows.map((row) => ({
          itemType: row.item_type,
          itemId: row.item_id,
          completedOn: row.completed_on,
        })),
      ),
    ).toBe(5);

    database.close();
  });

  test('persiste les champs de rappel des habitudes et des tâches', () => {
    const database = new Database(':memory:');
    applyMigrations(database);

    database
      .query(
        `INSERT INTO habits (id, name, recurrence_type, schedule_type, fixed_time, reminder_enabled, reminder_time, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run('habit-reminder', 'Boire de l’eau', 'daily', 'fixed_time', '07:30', 1, null, 1, 1);
    database
      .query(
        `INSERT INTO habits (id, name, recurrence_type, schedule_type, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run('habit-no-reminder', 'Lecture', 'daily', 'day', 1, 1);
    database
      .query(
        `INSERT INTO tasks (id, name, due_date, criticality, reminder_enabled, reminder_time, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run('task-reminder', 'Dentiste', '2026-12-30', 'urgent', 1, '18:00', 1, 1);

    expect(
      database
        .query<
          { reminder_enabled: number; reminder_time: string | null },
          [string]
        >('SELECT reminder_enabled, reminder_time FROM habits WHERE id = ?')
        .get('habit-reminder'),
    ).toEqual({ reminder_enabled: 1, reminder_time: null });
    expect(
      database
        .query<
          { reminder_enabled: number; reminder_time: string | null },
          [string]
        >('SELECT reminder_enabled, reminder_time FROM habits WHERE id = ?')
        .get('habit-no-reminder'),
    ).toEqual({ reminder_enabled: 0, reminder_time: null });
    expect(
      database
        .query<
          { reminder_enabled: number; reminder_time: string | null },
          [string]
        >('SELECT reminder_enabled, reminder_time FROM tasks WHERE id = ?')
        .get('task-reminder'),
    ).toEqual({ reminder_enabled: 1, reminder_time: '18:00' });

    database.close();
  });
});
