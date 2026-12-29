import { describe, expect, test } from 'bun:test';

import { buildExportDocument, buildExportFileName } from '../src/modules/export/serialize';
import type { ExportSnapshot } from '../src/modules/export/types';
import { parseExportDocument } from '../src/modules/export/validation';
import type { GamificationSummary } from '../src/modules/gamification/types';
import type { StreakSummary } from '../src/modules/streaks/types';

const CREATED_AT = new Date(2026, 0, 1, 12, 0, 0).getTime();
const EXPORTED_AT = new Date(2026, 11, 29, 9, 30, 5);

const gamification: GamificationSummary = {
  totalXp: 25,
  level: 1,
  currentLevelThreshold: 0,
  nextLevelThreshold: 100,
  xpIntoLevel: 25,
  xpForNextLevel: 100,
  xpRemainingForNextLevel: 75,
  progress: 0.25,
  habitCompletions: 2,
  taskCompletions: 1,
};

const streaks: StreakSummary = {
  global: {
    current: 2,
    best: 3,
    todayDue: 1,
    todayCompleted: 1,
    todayComplete: true,
    hasHistory: true,
  },
  habits: [
    {
      habitId: 'h-1',
      habitName: 'Boire de l’eau',
      current: 2,
      best: 3,
      deleted: false,
    },
  ],
};

const snapshot: ExportSnapshot = {
  categories: [
    {
      id: 'system-uncategorized',
      name: 'Non catégorisé',
      isSystem: true,
      createdAt: CREATED_AT,
      updatedAt: CREATED_AT,
    },
    {
      id: 'cat-sport',
      name: 'Sport',
      isSystem: false,
      createdAt: CREATED_AT + 1,
      updatedAt: CREATED_AT + 1,
    },
  ],
  habits: [
    {
      id: 'h-1',
      name: 'Boire de l’eau',
      recurrenceType: 'daily',
      weekdays: null,
      monthlyDay: null,
      scheduleType: 'day',
      fixedTime: null,
      criticality: 'normal',
      categoryId: null,
      reminderEnabled: true,
      reminderTime: '09:00',
      createdAt: CREATED_AT,
      updatedAt: CREATED_AT,
      deletedAt: null,
    },
    {
      id: 'h-2',
      name: 'Ancienne habitude',
      recurrenceType: 'weekly',
      weekdays: '[1,3]',
      monthlyDay: null,
      scheduleType: 'fixed_time',
      fixedTime: '18:00',
      criticality: 'important',
      categoryId: 'cat-sport',
      reminderEnabled: false,
      reminderTime: null,
      createdAt: CREATED_AT + 2,
      updatedAt: CREATED_AT + 3,
      deletedAt: CREATED_AT + 4,
    },
  ],
  tasks: [
    {
      id: 't-1',
      name: 'Acheter du pain',
      dueDate: '2026-12-29',
      criticality: 'urgent',
      categoryId: null,
      reminderEnabled: false,
      reminderTime: null,
      createdAt: CREATED_AT,
      updatedAt: CREATED_AT,
      deletedAt: null,
    },
    {
      id: 't-2',
      name: 'Ancienne tâche',
      dueDate: '2026-12-20',
      criticality: 'normal',
      categoryId: 'cat-sport',
      reminderEnabled: false,
      reminderTime: null,
      createdAt: CREATED_AT,
      updatedAt: CREATED_AT + 5,
      deletedAt: CREATED_AT + 5,
    },
  ],
  completions: [
    {
      id: 'c-1',
      itemType: 'habit',
      itemId: 'h-1',
      completedOn: '2026-12-28',
      completedAt: CREATED_AT + 10,
    },
    {
      id: 'c-2',
      itemType: 'task',
      itemId: 't-1',
      completedOn: '2026-12-29',
      completedAt: CREATED_AT + 11,
    },
  ],
  settings: [{ key: 'notifications_permission_requested', value: 'true' }],
};

describe('buildExportFileName', () => {
  test('produit un nom horodaté local au format attendu', () => {
    expect(buildExportFileName(new Date(2026, 11, 29, 9, 30, 5))).toBe(
      'habitloop-export-20261229-093005.json',
    );
  });
});

describe('buildExportDocument', () => {
  test('construit un document complet et versionné', () => {
    const document = buildExportDocument({
      snapshot,
      gamification,
      streaks,
      exportedAt: EXPORTED_AT,
    });

    expect(document.app).toBe('habitloop');
    expect(document.formatVersion).toBe(1);
    expect(document.exportedAt).toBe(EXPORTED_AT.toISOString());
    expect(document.data.categories).toHaveLength(2);
    expect(document.data.habits).toHaveLength(2);
    expect(document.data.tasks).toHaveLength(2);
    expect(document.data.completions).toHaveLength(2);
    expect(document.data.settings).toEqual(snapshot.settings);
    expect(document.data.gamification.totalXp).toBe(25);
    expect(document.data.gamification.level).toBe(1);
    expect(document.data.streaks).toEqual(streaks);

    // Les entrées supprimées logiquement sont conservées.
    const deletedHabit = document.data.habits.find((habit) => habit.id === 'h-2');
    const deletedTask = document.data.tasks.find((task) => task.id === 't-2');
    expect(deletedHabit?.deletedAt).toBe(CREATED_AT + 4);
    expect(deletedTask?.deletedAt).toBe(CREATED_AT + 5);
  });

  test('classe les tableaux de façon déterministe sans muter la source', () => {
    const reversed: ExportSnapshot = {
      ...snapshot,
      categories: [...snapshot.categories].reverse(),
      completions: [...snapshot.completions].reverse(),
      settings: [...snapshot.settings],
    };

    const document = buildExportDocument({
      snapshot: reversed,
      gamification,
      streaks,
      exportedAt: EXPORTED_AT,
    });

    expect(document.data.categories.map((row) => row.id)).toEqual([
      'system-uncategorized',
      'cat-sport',
    ]);
    expect(document.data.completions.map((row) => row.id)).toEqual(['c-1', 'c-2']);
    expect(reversed.categories[0]?.id).toBe('cat-sport');
  });
});

describe('parseExportDocument', () => {
  test('accepte un document produit par buildExportDocument (aller-retour)', () => {
    const document = buildExportDocument({
      snapshot,
      gamification,
      streaks,
      exportedAt: EXPORTED_AT,
    });
    const parsed = parseExportDocument(JSON.stringify(document));

    expect(parsed.ok).toBe(true);
    if (!parsed.ok) {
      return;
    }
    const { categories, habits, tasks, completions, settings } = document.data;
    expect(parsed.snapshot).toEqual({ categories, habits, tasks, completions, settings });
    expect(parsed.snapshot.habits.map((row) => row.id)).toEqual(['h-1', 'h-2']);
    expect(parsed.snapshot.tasks.map((row) => row.id)).toEqual(['t-2', 't-1']);
    expect(parsed.snapshot.habits.find((row) => row.id === 'h-2')?.deletedAt).toBe(
      CREATED_AT + 4,
    );
    expect(parsed.snapshot.tasks.find((row) => row.id === 't-2')?.deletedAt).toBe(
      CREATED_AT + 5,
    );
  });

  test('tolère l’absence de settings et ignore les champs inconnus', () => {
    const document = buildExportDocument({
      snapshot,
      gamification,
      streaks,
      exportedAt: EXPORTED_AT,
    });
    const raw = JSON.stringify({
      ...document,
      data: {
        categories: document.data.categories.map((row) => ({ ...row, extra: 'ignoré' })),
        habits: document.data.habits,
        tasks: document.data.tasks,
        completions: document.data.completions,
      },
    });

    const parsed = parseExportDocument(raw);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) {
      return;
    }
    expect(parsed.snapshot.settings).toEqual([]);
    expect(
      (parsed.snapshot.categories[0] as unknown as Record<string, unknown>).extra,
    ).toBeUndefined();
  });

  test('rejette un JSON invalide avec un message français', () => {
    const parsed = parseExportDocument('{ not json');
    expect(parsed.ok).toBe(false);
    if (parsed.ok) {
      return;
    }
    expect(parsed.error).toContain('JSON valide');
  });

  test('rejette un fichier qui n’est pas un export HabitLoop', () => {
    const parsed = parseExportDocument(JSON.stringify({ app: 'autre', formatVersion: 1 }));
    expect(parsed.ok).toBe(false);
    if (parsed.ok) {
      return;
    }
    expect(parsed.error).toContain('export HabitLoop');
  });

  test('rejette une version d’export non prise en charge', () => {
    const document = buildExportDocument({
      snapshot,
      gamification,
      streaks,
      exportedAt: EXPORTED_AT,
    });
    const parsed = parseExportDocument(
      JSON.stringify({ ...document, formatVersion: 2 }),
    );
    expect(parsed.ok).toBe(false);
    if (parsed.ok) {
      return;
    }
    expect(parsed.error).toContain('version d’export');
  });

  test('rejette un export sans données', () => {
    const parsed = parseExportDocument(
      JSON.stringify({ app: 'habitloop', formatVersion: 1 }),
    );
    expect(parsed.ok).toBe(false);
    if (parsed.ok) {
      return;
    }
    expect(parsed.error).toContain('incomplet');
  });

  test('rejette une habitude avec une récurrence invalide', () => {
    const raw = JSON.stringify({
      app: 'habitloop',
      formatVersion: 1,
      exportedAt: EXPORTED_AT.toISOString(),
      data: {
        categories: [],
        habits: [{ ...snapshot.habits[0], recurrenceType: 'yearly' }],
        tasks: [],
        completions: [],
      },
    });
    const parsed = parseExportDocument(raw);
    expect(parsed.ok).toBe(false);
    if (parsed.ok) {
      return;
    }
    expect(parsed.error).toContain('données invalides');
    expect(parsed.error).toContain('recurrenceType');
  });

  test('rejette une complétion avec un type d’entrée invalide', () => {
    const raw = JSON.stringify({
      app: 'habitloop',
      formatVersion: 1,
      exportedAt: EXPORTED_AT.toISOString(),
      data: {
        categories: [],
        habits: [],
        tasks: [],
        completions: [{ ...snapshot.completions[0], itemType: 'note' }],
      },
    });
    const parsed = parseExportDocument(raw);
    expect(parsed.ok).toBe(false);
    if (parsed.ok) {
      return;
    }
    expect(parsed.error).toContain('données invalides');
    expect(parsed.error).toContain('itemType');
  });

  test('rejette une catégorie sans nom', () => {
    const raw = JSON.stringify({
      app: 'habitloop',
      formatVersion: 1,
      exportedAt: EXPORTED_AT.toISOString(),
      data: {
        categories: [{ ...snapshot.categories[0], name: '' }],
        habits: [],
        tasks: [],
        completions: [],
      },
    });
    const parsed = parseExportDocument(raw);
    expect(parsed.ok).toBe(false);
    if (parsed.ok) {
      return;
    }
    expect(parsed.error).toContain('données invalides');
    expect(parsed.error).toContain('name');
  });
});
