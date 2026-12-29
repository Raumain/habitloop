import * as Crypto from 'expo-crypto';

import type { HabitRow } from '@/db/schema';
import {
  getHabitRowById,
  insertHabitRow,
  listHabitRows,
  restoreHabitRow,
  softDeleteHabitRow,
  updateHabitRow,
} from '@/db/repositories/habits';
import { refreshReminderForItem, removeReminderForItem } from '../notifications/service';
import type { Criticality, Habit, HabitDraft, HabitInput } from './types';
import { parseWeekdays, validateHabitInput, type HabitFormErrors } from './validation';

export class HabitValidationError extends Error {
  readonly errors: HabitFormErrors;

  constructor(errors: HabitFormErrors) {
    super('Les informations de l’habitude sont invalides.');
    this.name = 'HabitValidationError';
    this.errors = errors;
  }
}

function rowToHabit(row: HabitRow): Habit {
  return {
    id: row.id,
    name: row.name,
    recurrenceType: row.recurrenceType,
    weekdays: parseWeekdays(row.weekdays),
    monthlyDay: row.monthlyDay,
    scheduleType: row.scheduleType,
    fixedTime: row.fixedTime,
    reminderEnabled: row.reminderEnabled,
    reminderTime: row.reminderTime,
    criticality: row.criticality as Criticality,
    categoryId: row.categoryId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function validated(draft: HabitDraft): HabitInput {
  const result = validateHabitInput(draft);
  if (!result.valid || !result.value) {
    throw new HabitValidationError(result.errors);
  }
  return result.value;
}

function toRowValues(input: HabitInput) {
  return {
    name: input.name,
    recurrenceType: input.recurrenceType,
    weekdays: input.recurrenceType === 'weekly' ? JSON.stringify(input.weekdays) : null,
    monthlyDay: input.recurrenceType === 'monthly' ? input.monthlyDay : null,
    scheduleType: input.scheduleType,
    fixedTime: input.scheduleType === 'fixed_time' ? input.fixedTime : null,
    reminderEnabled: input.reminderEnabled,
    reminderTime: input.scheduleType === 'day' ? input.reminderTime : null,
  };
}

export function listHabits(): Habit[] {
  return listHabitRows().map(rowToHabit);
}

export function getHabitById(id: string): Habit | null {
  const row = getHabitRowById(id);
  return row ? rowToHabit(row) : null;
}

export function createHabit(draft: HabitDraft): Habit {
  const input = validated(draft);
  const now = Date.now();
  const row = insertHabitRow({
    id: Crypto.randomUUID(),
    ...toRowValues(input),
    criticality: 'normal',
    categoryId: null,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  });
  const habit = rowToHabit(row);
  void refreshReminderForItem('habit', habit.id).catch(() => undefined);
  return habit;
}

export function updateHabit(id: string, draft: HabitDraft): Habit {
  const input = validated(draft);
  const row = updateHabitRow(id, {
    ...toRowValues(input),
    updatedAt: Date.now(),
  });
  if (!row) {
    throw new Error('Habitude introuvable.');
  }
  void refreshReminderForItem('habit', id).catch(() => undefined);
  return rowToHabit(row);
}

export function deleteHabit(id: string): void {
  // Suppression logique : l'habitude disparaît des listes mais ses complétions
  // restent en base (historique/export). Elles sont exclues du calcul actif de
  // l'XP, de la heatmap, des statistiques et des séries tant que l'habitude
  // reste supprimée.
  const row = softDeleteHabitRow(id, Date.now());
  if (!row) {
    throw new Error('Habitude introuvable.');
  }
  void removeReminderForItem('habit', id).catch(() => undefined);
}

/**
 * Annule la suppression d'une habitude : elle réapparaît et l'XP, la heatmap,
 * les statistiques et les séries sont recalculées avec ses complétions.
 */
export function restoreHabit(id: string): Habit {
  const row = restoreHabitRow(id, Date.now());
  if (!row) {
    throw new Error('Habitude introuvable.');
  }
  const habit = rowToHabit(row);
  void refreshReminderForItem('habit', habit.id).catch(() => undefined);
  return habit;
}
