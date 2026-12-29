import { SYSTEM_CATEGORY_ID } from '../categories/types';
import { FIXED_TIME_PATTERN } from '../habits/validation';
import {
  TASK_CRITICALITIES,
  type TaskCriticality,
  type TaskDraft,
  type TaskInput,
} from './types';

// Validation et manipulation de dates volontairement sans dépendance native
// pour rester testables hors appareil.

export const MAX_TASK_NAME_LENGTH = 100;

export interface TaskFormErrors {
  name?: string;
  dueDate?: string;
  criticality?: string;
  categoryId?: string;
  reminderTime?: string;
}

export interface TaskValidationResult {
  valid: boolean;
  errors: TaskFormErrors;
  value?: TaskInput;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** Convertit une date locale en AAAA-MM-JJ (fuseau horaire de l'appareil). */
export function toLocalIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayIsoDate(now: Date = new Date()): string {
  return toLocalIsoDate(now);
}

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export function parseIsoDate(value: string): Date | null {
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const date = new Date(year, month - 1, day, 12, 0, 0, 0);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }
  return date;
}

export function isValidIsoDate(value: string): boolean {
  return parseIsoDate(value) !== null;
}

/** Formate une date ISO AAAA-MM-JJ en JJ/MM/AAAA. */
export function formatFrenchDate(iso: string): string {
  const date = parseIsoDate(iso);
  if (!date) {
    return iso;
  }
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

/** Masque de saisie JJ/MM/AAAA pour le champ date. */
export function formatDateInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 2) {
    return digits;
  }
  if (digits.length <= 4) {
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  }
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

/** Convertit une saisie JJ/MM/AAAA en date ISO AAAA-MM-JJ, ou null si invalide. */
export function frenchDateToIso(input: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(input.trim());
  if (!match) {
    return null;
  }
  const iso = `${match[3]}-${match[2]}-${match[1]}`;
  return isValidIsoDate(iso) ? iso : null;
}

export interface ValidateTaskOptions {
  today?: string;
  currentDueDate?: string | null;
  existingCategoryIds?: readonly string[];
}

function isCriticality(value: unknown): value is TaskCriticality {
  return typeof value === 'string' && (TASK_CRITICALITIES as readonly string[]).includes(value);
}

export function validateTaskInput(
  draft: TaskDraft,
  options: ValidateTaskOptions = {},
): TaskValidationResult {
  const errors: TaskFormErrors = {};

  const name = typeof draft.name === 'string' ? draft.name.trim() : '';
  if (name.length === 0) {
    errors.name = 'Le nom de la tâche est obligatoire.';
  } else if (name.length > MAX_TASK_NAME_LENGTH) {
    errors.name = `Le nom ne doit pas dépasser ${MAX_TASK_NAME_LENGTH} caractères.`;
  }

  const today = options.today ?? todayIsoDate();
  const rawDueDate = typeof draft.dueDate === 'string' ? draft.dueDate.trim() : '';
  let dueDate = '';
  if (rawDueDate.length === 0) {
    errors.dueDate = 'Choisissez une date d’échéance.';
  } else if (!isValidIsoDate(rawDueDate)) {
    errors.dueDate = 'Saisissez une date valide au format JJ/MM/AAAA.';
  } else if (rawDueDate < today && rawDueDate !== options.currentDueDate) {
    errors.dueDate = 'La date d’échéance ne peut pas être dans le passé.';
  } else {
    dueDate = rawDueDate;
  }

  const criticality: TaskCriticality = isCriticality(draft.criticality)
    ? draft.criticality
    : 'normal';
  if (!isCriticality(draft.criticality)) {
    errors.criticality = 'Choisissez un niveau de criticité.';
  }

  let categoryId: string | null = null;
  const rawCategory = draft.categoryId;
  if (rawCategory !== null && rawCategory !== undefined && rawCategory !== '') {
    if (typeof rawCategory !== 'string') {
      errors.categoryId = 'Choisissez une catégorie.';
    } else if (rawCategory === SYSTEM_CATEGORY_ID) {
      // Convention de données : la catégorie système est stockée comme une absence de catégorie.
      categoryId = null;
    } else if (
      options.existingCategoryIds &&
      !options.existingCategoryIds.includes(rawCategory)
    ) {
      errors.categoryId = 'La catégorie choisie n’existe pas.';
    } else {
      categoryId = rawCategory;
    }
  }

  const reminderEnabled = Boolean(draft.reminderEnabled);
  let reminderTime: string | null = null;
  if (reminderEnabled) {
    const rawReminderTime =
      typeof draft.reminderTime === 'string' ? draft.reminderTime.trim() : '';
    if (!FIXED_TIME_PATTERN.test(rawReminderTime)) {
      errors.reminderTime = 'Saisissez une heure de rappel valide au format HH:MM.';
    } else {
      reminderTime = rawReminderTime;
    }
  }

  const valid = Object.keys(errors).length === 0;
  if (!valid) {
    return { valid, errors };
  }

  return {
    valid,
    errors,
    value: { name, dueDate, criticality, categoryId, reminderEnabled, reminderTime },
  };
}
