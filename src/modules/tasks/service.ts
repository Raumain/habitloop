import * as Crypto from 'expo-crypto';

import type { TaskRow } from '@/db/schema';
import { listCategoryRows } from '@/db/repositories/categories';
import {
  getTaskRowById,
  insertTaskRow,
  listTaskRows,
  listTaskRowsBetween,
  listTaskRowsDueOnOrBefore,
  restoreTaskRow,
  softDeleteTaskRow,
  updateTaskRow,
} from '@/db/repositories/tasks';
import { refreshReminderForItem, removeReminderForItem } from '../notifications/service';
import {
  validateTaskInput,
  type TaskFormErrors,
} from './validation';
import type { Task, TaskCriticality, TaskDraft, TaskInput } from './types';

export class TaskValidationError extends Error {
  readonly errors: TaskFormErrors;

  constructor(errors: TaskFormErrors) {
    super('Les informations de la tâche sont invalides.');
    this.name = 'TaskValidationError';
    this.errors = errors;
  }
}

function rowToTask(row: TaskRow): Task {
  return {
    id: row.id,
    name: row.name,
    dueDate: row.dueDate,
    criticality: row.criticality as TaskCriticality,
    categoryId: row.categoryId,
    reminderEnabled: row.reminderEnabled,
    reminderTime: row.reminderTime,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function existingCategoryIds(): string[] {
  return listCategoryRows().map((row) => row.id);
}

function validated(draft: TaskDraft, currentDueDate: string | null = null): TaskInput {
  const result = validateTaskInput(draft, {
    existingCategoryIds: existingCategoryIds(),
    currentDueDate,
  });
  if (!result.valid || !result.value) {
    throw new TaskValidationError(result.errors);
  }
  return result.value;
}

function toRowValues(input: TaskInput) {
  return {
    name: input.name,
    dueDate: input.dueDate,
    criticality: input.criticality,
    categoryId: input.categoryId,
    reminderEnabled: input.reminderEnabled,
    reminderTime: input.reminderTime,
  };
}

export function listTasks(): Task[] {
  return listTaskRows().map(rowToTask);
}

export function listTasksDueOnOrBefore(dueDate: string): Task[] {
  return listTaskRowsDueOnOrBefore(dueDate).map(rowToTask);
}

export function listTasksBetween(startDate: string, endDate: string): Task[] {
  return listTaskRowsBetween(startDate, endDate).map(rowToTask);
}

export function getTaskById(id: string): Task | null {
  const row = getTaskRowById(id);
  return row ? rowToTask(row) : null;
}

export function createTask(draft: TaskDraft): Task {
  const input = validated(draft);
  const now = Date.now();
  const row = insertTaskRow({
    id: Crypto.randomUUID(),
    ...toRowValues(input),
    createdAt: now,
    updatedAt: now,
  });
  const task = rowToTask(row);
  void refreshReminderForItem('task', task.id).catch(() => undefined);
  return task;
}

export function updateTask(id: string, draft: TaskDraft): Task {
  const existing = getTaskRowById(id);
  if (!existing) {
    throw new Error('Tâche introuvable.');
  }
  const input = validated(draft, existing.dueDate);
  const row = updateTaskRow(id, {
    ...toRowValues(input),
    updatedAt: Date.now(),
  });
  if (!row) {
    throw new Error('Tâche introuvable.');
  }
  void refreshReminderForItem('task', id).catch(() => undefined);
  return rowToTask(row);
}

export function deleteTask(id: string): void {
  const existing = getTaskRowById(id);
  if (!existing) {
    throw new Error('Tâche introuvable.');
  }
  // Suppression logique : la tâche disparaît des listes mais son historique
  // (date d'échéance et complétions) reste en base pour l'export. Ses
  // complétions sont exclues du calcul actif de l'XP, de la heatmap, des
  // statistiques et des séries tant qu'elle reste supprimée.
  const deleted = softDeleteTaskRow(id, Date.now());
  if (!deleted) {
    throw new Error('Tâche introuvable.');
  }
  void removeReminderForItem('task', id).catch(() => undefined);
}

/**
 * Annule la suppression d'une tâche : elle réapparaît et l'XP, la heatmap,
 * les statistiques et les séries sont recalculées avec ses complétions.
 */
export function restoreTask(id: string): Task {
  const row = restoreTaskRow(id, Date.now());
  if (!row) {
    throw new Error('Tâche introuvable.');
  }
  const task = rowToTask(row);
  void refreshReminderForItem('task', task.id).catch(() => undefined);
  return task;
}
