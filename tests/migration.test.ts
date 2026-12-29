import { Database } from 'bun:sqlite';
import { describe, expect, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('migration SQLite initiale', () => {
  test('crée les tables habits et app_settings et persiste une habitude', () => {
    const drizzleDir = join(import.meta.dir, '..', 'drizzle');
    const sqlFile = readdirSync(drizzleDir).find((file) => file.endsWith('.sql'));
    expect(sqlFile).toBeDefined();

    const migration = readFileSync(join(drizzleDir, sqlFile!), 'utf8');
    const database = new Database(':memory:');
    for (const statement of migration.split('--> statement-breakpoint')) {
      const trimmed = statement.trim();
      if (trimmed.length > 0) {
        database.exec(trimmed);
      }
    }

    const tables = database
      .query<{ name: string }, []>("SELECT name FROM sqlite_master WHERE type = 'table'")
      .all()
      .map((row) => row.name);
    expect(tables).toContain('habits');
    expect(tables).toContain('app_settings');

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
});
