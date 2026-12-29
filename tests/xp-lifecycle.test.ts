import { Database } from 'bun:sqlite';
import { describe, expect, mock, test } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Base SQLite en mémoire compatible avec l'adaptateur drizzle/expo-sqlite,
// sans dépendre du module natif expo-sqlite (indisponible sous Bun).
const database = new Database(':memory:');
const drizzleDir = join(import.meta.dir, '..', 'drizzle');
for (const file of readdirSync(drizzleDir).filter((name) => name.endsWith('.sql')).sort()) {
  const migration = readFileSync(join(drizzleDir, file), 'utf8');
  for (const statement of migration.split('--> statement-breakpoint')) {
    const trimmed = statement.trim();
    if (trimmed.length > 0) {
      database.exec(trimmed);
    }
  }
}

const expoLikeClient = {
  prepareSync(sql: string) {
    const statement = database.prepare(sql);
    return {
      executeSync(params: unknown[] = []) {
        const info = statement.run(...(params as never[]));
        return { changes: info.changes, lastInsertRowId: Number(info.lastInsertRowid) };
      },
      executeForRawResultSync(params: unknown[] = []) {
        return { getAllSync: () => statement.values(...(params as never[])) };
      },
      getFirstSync(params: unknown[] = []) {
        return statement.values(...(params as never[]))[0];
      },
    };
  },
};

mock.module('expo-sqlite', () => ({
  openDatabaseSync: () => expoLikeClient,
  addDatabaseChangeListener: () => ({ remove() {} }),
}));

const habitsRepo = await import('../src/db/repositories/habits');
const tasksRepo = await import('../src/db/repositories/tasks');
const completionsRepo = await import('../src/db/repositories/completions');
const { getGamificationSummary } = await import('../src/modules/gamification/service');
const { getHeatmapSummary } = await import('../src/modules/stats/service');
const { getStreakSummary } = await import('../src/modules/streaks/service');

const NOW = new Date(2026, 11, 29, 10, 0, 0);
const CREATED_AT = new Date(2026, 11, 29, 9, 0, 0).getTime();
const TODAY_ISO = '2026-12-29';

function seedHabit(id: string) {
  habitsRepo.insertHabitRow({
    id,
    name: `Habitude ${id}`,
    recurrenceType: 'daily',
    weekdays: null,
    monthlyDay: null,
    scheduleType: 'day',
    fixedTime: null,
    criticality: 'normal',
    categoryId: null,
    reminderEnabled: false,
    reminderTime: null,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    deletedAt: null,
  });
}

function seedTask(id: string) {
  tasksRepo.insertTaskRow({
    id,
    name: `Tâche ${id}`,
    dueDate: TODAY_ISO,
    criticality: 'normal',
    categoryId: null,
    reminderEnabled: false,
    reminderTime: null,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    deletedAt: null,
  });
}

function seedCompletion(itemType: 'habit' | 'task', itemId: string) {
  completionsRepo.insertCompletionRow({
    id: `c-${itemType}-${itemId}`,
    itemType,
    itemId,
    completedOn: TODAY_ISO,
    completedAt: CREATED_AT,
  });
}

function todayHeatmapCount(): number {
  const summary = getHeatmapSummary({ today: NOW });
  return summary.days.find((day) => day.date === TODAY_ISO)?.count ?? -1;
}

describe('cycle de vie XP, heatmap et séries : suppression puis annulation', () => {
  test('réduit et restaure les calculs locaux avec la suppression logique', () => {
    seedHabit('h-1');
    seedTask('t-1');
    seedCompletion('habit', 'h-1');
    seedCompletion('task', 't-1');

    expect(getGamificationSummary()).toMatchObject({
      habitCompletions: 1,
      taskCompletions: 1,
      totalXp: 15,
      level: 1,
    });
    expect(todayHeatmapCount()).toBe(2);
    const beforeStreak = getStreakSummary(NOW);
    expect(beforeStreak.habits.find((entry) => entry.habitId === 'h-1')?.current).toBe(1);
    expect(beforeStreak.global.todayComplete).toBe(true);

    // Supprimer l'habitude complétée retire ses 10 XP et sa case de heatmap.
    expect(habitsRepo.softDeleteHabitRow('h-1', CREATED_AT + 100)?.deletedAt).toBe(
      CREATED_AT + 100,
    );
    expect(getGamificationSummary()).toMatchObject({
      habitCompletions: 0,
      taskCompletions: 1,
      totalXp: 5,
    });
    expect(todayHeatmapCount()).toBe(1);
    expect(
      getStreakSummary(NOW).habits.find((entry) => entry.habitId === 'h-1'),
    ).toMatchObject({ current: 0, best: 0, deleted: true });

    // Restaurer l'habitude rétablit son XP et sa heatmap.
    expect(habitsRepo.restoreHabitRow('h-1', CREATED_AT + 200)?.deletedAt).toBeNull();
    expect(getGamificationSummary()).toMatchObject({ totalXp: 15 });
    expect(todayHeatmapCount()).toBe(2);
    expect(
      getStreakSummary(NOW).habits.find((entry) => entry.habitId === 'h-1'),
    ).toMatchObject({ current: 1, best: 1, deleted: false });

    // Restaurer une habitude déjà active ne change rien.
    expect(habitsRepo.restoreHabitRow('h-1', CREATED_AT + 300)).toBeNull();

    // Supprimer la tâche complétée retire ses 5 XP, une tâche incomplète ne change rien.
    seedHabit('h-incomplete');
    expect(habitsRepo.softDeleteHabitRow('h-incomplete', CREATED_AT + 400)).not.toBeNull();
    expect(getGamificationSummary().totalXp).toBe(15);

    expect(tasksRepo.softDeleteTaskRow('t-1', CREATED_AT + 500)).not.toBeNull();
    expect(getGamificationSummary()).toMatchObject({ taskCompletions: 0, totalXp: 10 });
    expect(todayHeatmapCount()).toBe(1);

    expect(tasksRepo.restoreTaskRow('t-1', CREATED_AT + 600)?.deletedAt).toBeNull();
    expect(tasksRepo.restoreTaskRow('t-1', CREATED_AT + 700)).toBeNull();
    expect(getGamificationSummary()).toMatchObject({ taskCompletions: 1, totalXp: 15 });
    expect(todayHeatmapCount()).toBe(2);
  });
});
