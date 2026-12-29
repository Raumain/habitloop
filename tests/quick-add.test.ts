import { describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { SYSTEM_CATEGORY_NAME } from '../src/modules/categories/types';
import { createHabitFormDefaults } from '../src/modules/habits/defaults';
import { validateHabitInput } from '../src/modules/habits/validation';
import {
  QUICK_ADD_CANCEL_LABEL,
  QUICK_ADD_OPTIONS,
  QUICK_ADD_PROMPT,
  QUICK_ADD_TITLE,
  getQuickAddOption,
} from '../src/modules/quick-add/options';
import { createTaskFormDefaults } from '../src/modules/tasks/defaults';
import { formatFrenchDate, validateTaskInput } from '../src/modules/tasks/validation';

const now = new Date(2026, 11, 29, 10, 0, 0); // mardi 29 décembre 2026, heure locale

describe('ajout rapide', () => {
  test('propose exactement le choix Tâche ou Habitude', () => {
    expect(QUICK_ADD_OPTIONS.map((option) => option.label)).toEqual(['Tâche', 'Habitude']);
    expect(QUICK_ADD_OPTIONS).toHaveLength(2);
    expect(QUICK_ADD_TITLE).toBe('Ajouter');
    expect(QUICK_ADD_PROMPT).toBe('Que voulez-vous ajouter ?');
    expect(QUICK_ADD_CANCEL_LABEL).toBe('Annuler');
  });

  test('ouvre les formulaires complets existants de création', () => {
    expect(getQuickAddOption('task')).toMatchObject({
      label: 'Tâche',
      href: '/task/new',
      homeTab: 'task',
    });
    expect(getQuickAddOption('habit')).toMatchObject({
      label: 'Habitude',
      href: '/habit/new',
      homeTab: 'habit',
    });
    expect(existsSync(join(import.meta.dir, '../app/task/[id].tsx'))).toBe(true);
    expect(existsSync(join(import.meta.dir, '../app/habit/[id].tsx'))).toBe(true);
  });

  test('pré-remplit la tâche avec la date du jour et la catégorie Non catégorisé', () => {
    const defaults = createTaskFormDefaults(now);
    expect(defaults.dueDate).toBe('2026-12-29');
    expect(formatFrenchDate(defaults.dueDate)).toBe('29/12/2026');
    expect(defaults.criticality).toBe('normal');
    expect(defaults.categoryId).toBeNull();
    expect(defaults.reminderEnabled).toBe(false);
    expect(SYSTEM_CATEGORY_NAME).toBe('Non catégorisé');

    const result = validateTaskInput(
      { ...defaults, name: 'Acheter du pain' },
      { today: '2026-12-29' },
    );
    expect(result.valid).toBe(true);
    expect(result.value).toMatchObject({
      dueDate: '2026-12-29',
      criticality: 'normal',
      categoryId: null,
    });
  });

  test('pré-remplit l’habitude avec des valeurs par défaut pertinentes', () => {
    const defaults = createHabitFormDefaults();
    expect(defaults.recurrenceType).toBe('daily');
    expect(defaults.scheduleType).toBe('day');
    expect(defaults.weekdays).toEqual([]);
    expect(defaults.monthlyDay).toBe('');
    expect(defaults.reminderEnabled).toBe(false);

    const result = validateHabitInput({ ...defaults, name: 'Boire de l’eau' });
    expect(result.valid).toBe(true);
    expect(result.value).toMatchObject({
      recurrenceType: 'daily',
      scheduleType: 'day',
      fixedTime: null,
      reminderEnabled: false,
    });
  });
});
