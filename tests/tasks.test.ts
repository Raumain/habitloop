import { describe, expect, test } from 'bun:test';

import { SYSTEM_CATEGORY_ID, SYSTEM_CATEGORY_NAME } from '../src/modules/categories/types';
import { describeCriticality, describeTaskDueDate } from '../src/modules/tasks/describe';
import type { TaskDraft } from '../src/modules/tasks/types';
import {
  formatDateInput,
  formatFrenchDate,
  frenchDateToIso,
  isValidIsoDate,
  parseIsoDate,
  todayIsoDate,
  toLocalIsoDate,
  validateTaskInput,
} from '../src/modules/tasks/validation';

const baseDraft: TaskDraft = {
  name: 'Prendre rendez-vous',
  dueDate: '2026-12-30',
  criticality: 'normal',
  categoryId: null,
  reminderEnabled: false,
  reminderTime: null,
};

const options = {
  today: '2026-12-29',
  existingCategoryIds: [SYSTEM_CATEGORY_ID, 'cat-sante', 'cat-travail'],
};

describe('validateTaskInput', () => {
  test('accepte une tâche valide sans catégorie', () => {
    const result = validateTaskInput(baseDraft, options);
    expect(result.valid).toBe(true);
    expect(result.value).toEqual({
      name: 'Prendre rendez-vous',
      dueDate: '2026-12-30',
      criticality: 'normal',
      categoryId: null,
      reminderEnabled: false,
      reminderTime: null,
    });
  });

  test('nettoie le nom et accepte une catégorie existante', () => {
    const result = validateTaskInput(
      { ...baseDraft, name: '  Dentiste  ', categoryId: 'cat-sante', criticality: 'urgent' },
      options,
    );
    expect(result.valid).toBe(true);
    expect(result.value?.name).toBe('Dentiste');
    expect(result.value?.categoryId).toBe('cat-sante');
    expect(result.value?.criticality).toBe('urgent');
  });

  test('refuse un nom vide', () => {
    const result = validateTaskInput({ ...baseDraft, name: '   ' }, options);
    expect(result.valid).toBe(false);
    expect(result.errors.name).toBe('Le nom de la tâche est obligatoire.');
  });

  test('refuse un nom de plus de 100 caractères', () => {
    const result = validateTaskInput({ ...baseDraft, name: 'a'.repeat(101) }, options);
    expect(result.valid).toBe(false);
    expect(result.errors.name).toContain('100');
  });

  test('exige une date d’échéance', () => {
    const result = validateTaskInput({ ...baseDraft, dueDate: '' }, options);
    expect(result.valid).toBe(false);
    expect(result.errors.dueDate).toBe('Choisissez une date d’échéance.');
  });

  test('refuse une date invalide', () => {
    for (const dueDate of ['2026-02-30', '2026-13-01', '30/12/2026', '2026-12-3']) {
      const result = validateTaskInput({ ...baseDraft, dueDate }, options);
      expect(result.valid).toBe(false);
      expect(result.errors.dueDate).toBe('Saisissez une date valide au format JJ/MM/AAAA.');
    }
  });

  test('accepte aujourd’hui et une date future', () => {
    expect(validateTaskInput({ ...baseDraft, dueDate: '2026-12-29' }, options).valid).toBe(true);
    expect(validateTaskInput({ ...baseDraft, dueDate: '2027-01-15' }, options).valid).toBe(true);
  });

  test('refuse une date passée pour une nouvelle tâche', () => {
    const result = validateTaskInput({ ...baseDraft, dueDate: '2026-12-28' }, options);
    expect(result.valid).toBe(false);
    expect(result.errors.dueDate).toBe('La date d’échéance ne peut pas être dans le passé.');
  });

  test('conserve la date passée d’une tâche existante non modifiée', () => {
    const result = validateTaskInput(
      { ...baseDraft, dueDate: '2026-12-20' },
      { ...options, currentDueDate: '2026-12-20' },
    );
    expect(result.valid).toBe(true);
    expect(result.value?.dueDate).toBe('2026-12-20');
  });

  test('refuse de déplacer une tâche en retard vers une autre date passée', () => {
    const result = validateTaskInput(
      { ...baseDraft, dueDate: '2026-12-21' },
      { ...options, currentDueDate: '2026-12-20' },
    );
    expect(result.valid).toBe(false);
    expect(result.errors.dueDate).toBe('La date d’échéance ne peut pas être dans le passé.');
  });

  test('refuse une catégorie inexistante', () => {
    const result = validateTaskInput(
      { ...baseDraft, categoryId: 'cat-inconnue' },
      options,
    );
    expect(result.valid).toBe(false);
    expect(result.errors.categoryId).toBe('La catégorie choisie n’existe pas.');
  });

  test('stocke la catégorie système comme une absence de catégorie', () => {
    const result = validateTaskInput(
      { ...baseDraft, categoryId: SYSTEM_CATEGORY_ID },
      options,
    );
    expect(result.valid).toBe(true);
    expect(result.value?.categoryId).toBeNull();
  });

  test('refuse une criticité inconnue', () => {
    const result = validateTaskInput(
      { ...baseDraft, criticality: 'critique' as TaskDraft['criticality'] },
      options,
    );
    expect(result.valid).toBe(false);
    expect(result.errors.criticality).toBe('Choisissez un niveau de criticité.');
  });

  test('valide l’heure de rappel d’une tâche', () => {
    const valid = validateTaskInput(
      { ...baseDraft, reminderEnabled: true, reminderTime: '18:45' },
      options,
    );
    expect(valid.valid).toBe(true);
    expect(valid.value?.reminderEnabled).toBe(true);
    expect(valid.value?.reminderTime).toBe('18:45');

    const invalid = validateTaskInput(
      { ...baseDraft, reminderEnabled: true, reminderTime: '99:99' },
      options,
    );
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.reminderTime).toBe(
      'Saisissez une heure de rappel valide au format HH:MM.',
    );
  });

  test('ignore l’heure de rappel quand le rappel est désactivé', () => {
    const result = validateTaskInput(
      { ...baseDraft, reminderEnabled: false, reminderTime: '18:45' },
      options,
    );
    expect(result.valid).toBe(true);
    expect(result.value?.reminderTime).toBeNull();
  });
});

describe('dates locales', () => {
  test('toLocalIsoDate utilise le fuseau local', () => {
    expect(toLocalIsoDate(new Date(2026, 11, 29, 23, 59))).toBe('2026-12-29');
    expect(toLocalIsoDate(new Date(2026, 0, 2, 0, 1))).toBe('2026-01-02');
  });

  test('todayIsoDate formate la date fournie', () => {
    expect(todayIsoDate(new Date(2027, 4, 7, 10, 0))).toBe('2027-05-07');
  });

  test('isValidIsoDate rejette les dates inexistantes', () => {
    expect(isValidIsoDate('2028-02-29')).toBe(true);
    expect(isValidIsoDate('2027-02-29')).toBe(false);
    expect(isValidIsoDate('2026-04-31')).toBe(false);
    expect(parseIsoDate('2026-04-31')).toBeNull();
  });

  test('formatFrenchDate convertit en JJ/MM/AAAA', () => {
    expect(formatFrenchDate('2026-12-29')).toBe('29/12/2026');
    expect(formatFrenchDate('2027-01-02')).toBe('02/01/2027');
  });

  test('formatDateInput masque la saisie en JJ/MM/AAAA', () => {
    expect(formatDateInput('2')).toBe('2');
    expect(formatDateInput('29')).toBe('29');
    expect(formatDateInput('2912')).toBe('29/12');
    expect(formatDateInput('29122')).toBe('29/12/2');
    expect(formatDateInput('29/12/2026')).toBe('29/12/2026');
    expect(formatDateInput('29-12-2026-99')).toBe('29/12/2026');
  });

  test('frenchDateToIso convertit une saisie valide', () => {
    expect(frenchDateToIso('29/12/2026')).toBe('2026-12-29');
    expect(frenchDateToIso('31/02/2026')).toBeNull();
    expect(frenchDateToIso('2026-12-29')).toBeNull();
    expect(frenchDateToIso('1/2/2026')).toBeNull();
  });
});

describe('descriptions françaises des tâches', () => {
  test('décrit l’échéance par rapport à aujourd’hui', () => {
    expect(describeTaskDueDate('2026-12-29', '2026-12-29')).toBe('Aujourd’hui');
    expect(describeTaskDueDate('2026-12-30', '2026-12-29')).toBe('Demain');
    expect(describeTaskDueDate('2027-01-05', '2026-12-29')).toBe('05/01/2027');
    expect(describeTaskDueDate('2026-12-31', '2026-12-29')).toBe('31/12/2026');
  });

  test('décrit la criticité', () => {
    expect(describeCriticality('normal')).toBe('Normal');
    expect(describeCriticality('important')).toBe('Important');
    expect(describeCriticality('urgent')).toBe('Urgent');
  });

  test('le nom de la catégorie système reste canonique', () => {
    expect(SYSTEM_CATEGORY_NAME).toBe('Non catégorisé');
  });
});
