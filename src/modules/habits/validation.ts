import {
  RECURRENCE_TYPES,
  SCHEDULE_TYPES,
  type HabitDraft,
  type HabitInput,
  type RecurrenceType,
  type ScheduleType,
} from './types';

// Les fonctions de validation et de description sont volontairement sans dépendance native
// pour rester testables hors appareil.

export const MAX_HABIT_NAME_LENGTH = 100;

export interface HabitFormErrors {
  name?: string;
  recurrenceType?: string;
  weekdays?: string;
  monthlyDay?: string;
  scheduleType?: string;
  fixedTime?: string;
  reminderTime?: string;
}

export interface HabitValidationResult {
  valid: boolean;
  errors: HabitFormErrors;
  value?: HabitInput;
}

export const FIXED_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Décode les jours de la semaine stockés en JSON (1 = lundi … 7 = dimanche). */
export function parseWeekdays(raw: string | null): number[] {
  if (!raw) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter((day): day is number => Number.isInteger(day) && day >= 1 && day <= 7);
  } catch {
    return [];
  }
}

function isRecurrenceType(value: unknown): value is RecurrenceType {
  return typeof value === 'string' && (RECURRENCE_TYPES as readonly string[]).includes(value);
}

function isScheduleType(value: unknown): value is ScheduleType {
  return typeof value === 'string' && (SCHEDULE_TYPES as readonly string[]).includes(value);
}

export function validateHabitInput(draft: HabitDraft): HabitValidationResult {
  const errors: HabitFormErrors = {};

  const name = typeof draft.name === 'string' ? draft.name.trim() : '';
  if (name.length === 0) {
    errors.name = "Le nom de l'habitude est obligatoire.";
  } else if (name.length > MAX_HABIT_NAME_LENGTH) {
    errors.name = `Le nom ne doit pas dépasser ${MAX_HABIT_NAME_LENGTH} caractères.`;
  }

  if (!isRecurrenceType(draft.recurrenceType)) {
    errors.recurrenceType = 'Choisissez une récurrence.';
  }

  let weekdays: number[] = [];
  if (draft.recurrenceType === 'weekly') {
    const raw = Array.isArray(draft.weekdays) ? draft.weekdays : [];
    weekdays = Array.from(
      new Set(raw.filter((day): day is number => Number.isInteger(day) && day >= 1 && day <= 7)),
    ).sort((a, b) => a - b);
    if (weekdays.length === 0) {
      errors.weekdays = 'Sélectionnez au moins un jour de la semaine.';
    }
  }

  let monthlyDay: number | null = null;
  if (draft.recurrenceType === 'monthly') {
    const rawDay =
      typeof draft.monthlyDay === 'string' ? Number(draft.monthlyDay.trim()) : draft.monthlyDay;
    if (
      rawDay === null ||
      typeof rawDay !== 'number' ||
      !Number.isInteger(rawDay) ||
      rawDay < 1 ||
      rawDay > 31
    ) {
      errors.monthlyDay = 'Choisissez un jour du mois entre 1 et 31.';
    } else {
      monthlyDay = rawDay;
    }
  }

  if (!isScheduleType(draft.scheduleType)) {
    errors.scheduleType = 'Choisissez un créneau.';
  }

  let fixedTime: string | null = null;
  if (draft.scheduleType === 'fixed_time') {
    const rawTime = typeof draft.fixedTime === 'string' ? draft.fixedTime.trim() : '';
    if (!FIXED_TIME_PATTERN.test(rawTime)) {
      errors.fixedTime = 'Saisissez une heure valide au format HH:MM.';
    } else {
      fixedTime = rawTime;
    }
  }

  const reminderEnabled = Boolean(draft.reminderEnabled);
  let reminderTime: string | null = null;
  if (reminderEnabled && draft.scheduleType === 'day') {
    // Une habitude à heure fixe rappelle à son heure fixe ; le créneau « sur la journée »
    // exige donc sa propre heure de rappel.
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
    value: {
      name,
      recurrenceType: draft.recurrenceType,
      weekdays,
      monthlyDay,
      scheduleType: draft.scheduleType,
      fixedTime,
      reminderEnabled,
      reminderTime,
    },
  };
}
