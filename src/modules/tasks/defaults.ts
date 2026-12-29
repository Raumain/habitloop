import type { TaskCriticality } from './types';
import { todayIsoDate } from './validation';

export interface TaskFormDefaults {
  name: string;
  dueDate: string;
  criticality: TaskCriticality;
  categoryId: string | null;
  reminderEnabled: boolean;
  reminderTime: string;
}

/**
 * Valeurs proposées par défaut à la création d'une tâche : date du jour
 * (fuseau local), criticité normale et catégorie système « Non catégorisé »
 * représentée par `null`.
 */
export function createTaskFormDefaults(now: Date = new Date()): TaskFormDefaults {
  return {
    name: '',
    dueDate: todayIsoDate(now),
    criticality: 'normal',
    categoryId: null,
    reminderEnabled: false,
    reminderTime: '',
  };
}
