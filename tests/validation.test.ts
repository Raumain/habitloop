import { describe, expect, test } from 'bun:test';

import { validateHabitInput } from '../src/modules/habits/validation';
import type { HabitDraft } from '../src/modules/habits/types';

const baseDraft: HabitDraft = {
  name: 'Boire de l’eau',
  recurrenceType: 'daily',
  weekdays: [],
  monthlyDay: null,
  scheduleType: 'day',
  fixedTime: null,
  reminderEnabled: false,
  reminderTime: null,
};

describe('validateHabitInput', () => {
  test('accepte une habitude quotidienne sur la journée', () => {
    const result = validateHabitInput(baseDraft);
    expect(result.valid).toBe(true);
    expect(result.value).toEqual({
      name: 'Boire de l’eau',
      recurrenceType: 'daily',
      weekdays: [],
      monthlyDay: null,
      scheduleType: 'day',
      fixedTime: null,
      reminderEnabled: false,
      reminderTime: null,
    });
  });

  test('nettoie le nom et accepte une heure fixe valide', () => {
    const result = validateHabitInput({
      ...baseDraft,
      name: '  Méditation  ',
      scheduleType: 'fixed_time',
      fixedTime: '07:30',
    });
    expect(result.valid).toBe(true);
    expect(result.value?.name).toBe('Méditation');
    expect(result.value?.fixedTime).toBe('07:30');
  });

  test('refuse un nom vide avec un message français', () => {
    const result = validateHabitInput({ ...baseDraft, name: '   ' });
    expect(result.valid).toBe(false);
    expect(result.errors.name).toBe("Le nom de l'habitude est obligatoire.");
  });

  test('refuse un nom de plus de 100 caractères', () => {
    const result = validateHabitInput({ ...baseDraft, name: 'a'.repeat(101) });
    expect(result.valid).toBe(false);
    expect(result.errors.name).toContain('100');
  });

  test('exige au moins un jour pour une récurrence hebdomadaire', () => {
    const result = validateHabitInput({
      ...baseDraft,
      recurrenceType: 'weekly',
      weekdays: [],
    });
    expect(result.valid).toBe(false);
    expect(result.errors.weekdays).toBe('Sélectionnez au moins un jour de la semaine.');
  });

  test('trie et déduplique les jours sélectionnés', () => {
    const result = validateHabitInput({
      ...baseDraft,
      recurrenceType: 'weekly',
      weekdays: [5, 1, 5, 3],
    });
    expect(result.valid).toBe(true);
    expect(result.value?.weekdays).toEqual([1, 3, 5]);
    expect(result.value?.monthlyDay).toBeNull();
  });

  test('refuse un jour mensuel hors bornes', () => {
    const zero = validateHabitInput({
      ...baseDraft,
      recurrenceType: 'monthly',
      monthlyDay: 0,
    });
    expect(zero.valid).toBe(false);
    expect(zero.errors.monthlyDay).toBe('Choisissez un jour du mois entre 1 et 31.');

    const tooHigh = validateHabitInput({
      ...baseDraft,
      recurrenceType: 'monthly',
      monthlyDay: '32',
    });
    expect(tooHigh.valid).toBe(false);
    expect(tooHigh.errors.monthlyDay).toBe('Choisissez un jour du mois entre 1 et 31.');
  });

  test('accepte le 31 pour une récurrence mensuelle', () => {
    const result = validateHabitInput({
      ...baseDraft,
      recurrenceType: 'monthly',
      monthlyDay: '31',
    });
    expect(result.valid).toBe(true);
    expect(result.value?.monthlyDay).toBe(31);
    expect(result.value?.weekdays).toEqual([]);
  });

  test("refuse une heure fixe invalide", () => {
    for (const fixedTime of ['25:00', '08:7', '', '8h00', null]) {
      const result = validateHabitInput({
        ...baseDraft,
        scheduleType: 'fixed_time',
        fixedTime,
      });
      expect(result.valid).toBe(false);
      expect(result.errors.fixedTime).toBe('Saisissez une heure valide au format HH:MM.');
    }
  });

  test('ignore le jour mensuel et l’heure fixe hors de leur créneau', () => {
    const result = validateHabitInput({
      ...baseDraft,
      monthlyDay: 15,
      fixedTime: '08:00',
    });
    expect(result.valid).toBe(true);
    expect(result.value?.monthlyDay).toBeNull();
    expect(result.value?.fixedTime).toBeNull();
  });

  test('accepte un rappel sur une habitude à heure fixe sans heure de rappel séparée', () => {
    const result = validateHabitInput({
      ...baseDraft,
      scheduleType: 'fixed_time',
      fixedTime: '07:30',
      reminderEnabled: true,
      reminderTime: '09:00',
    });
    expect(result.valid).toBe(true);
    expect(result.value?.reminderEnabled).toBe(true);
    expect(result.value?.reminderTime).toBeNull();
  });

  test('exige une heure de rappel valide pour une habitude sur la journée', () => {
    const valid = validateHabitInput({
      ...baseDraft,
      reminderEnabled: true,
      reminderTime: '09:15',
    });
    expect(valid.valid).toBe(true);
    expect(valid.value?.reminderTime).toBe('09:15');

    for (const reminderTime of ['', '25:00', '9h00', null]) {
      const invalid = validateHabitInput({
        ...baseDraft,
        reminderEnabled: true,
        reminderTime,
      });
      expect(invalid.valid).toBe(false);
      expect(invalid.errors.reminderTime).toBe(
        'Saisissez une heure de rappel valide au format HH:MM.',
      );
    }
  });

  test('ignore l’heure de rappel quand le rappel est désactivé', () => {
    const result = validateHabitInput({
      ...baseDraft,
      reminderEnabled: false,
      reminderTime: 'invalid',
    });
    expect(result.valid).toBe(true);
    expect(result.value?.reminderTime).toBeNull();
  });
});
