import type { HabitInput } from '../habits/types';

export type StreakItemType = 'habit' | 'task';

export interface StreakHabitSource {
  id: string;
  name: string;
  recurrenceType: HabitInput['recurrenceType'];
  weekdays: number[];
  monthlyDay: number | null;
  createdAt: number;
  deletedAt: number | null;
}

export interface StreakTaskSource {
  id: string;
  name: string;
  dueDate: string;
  createdAt: number;
  deletedAt: number | null;
}

export interface StreakCompletionSource {
  itemType: StreakItemType;
  itemId: string;
  completedOn: string;
}

export interface GlobalStreakSummary {
  /** Nombre de jours consécutifs complets (journée en cours non terminée non comptée comme manquement). */
  current: number;
  /** Plus longue série de journées complètes enregistrée. */
  best: number;
  /** Nombre d'habitudes et tâches dues aujourd'hui. */
  todayDue: number;
  /** Nombre d'entrées dues aujourd'hui déjà complétées. */
  todayCompleted: number;
  /** Vrai si toutes les entrées dues aujourd'hui sont complétées (ou s'il n'y en a aucune). */
  todayComplete: boolean;
  /** Faux tant qu'aucune habitude, tâche ou complétion n'existe dans l'historique local. */
  hasHistory: boolean;
}

export interface HabitStreakSummary {
  habitId: string;
  habitName: string;
  /** Jours planifiés consécutifs complétés, sans manquement (jours non planifiés neutres). */
  current: number;
  best: number;
  deleted: boolean;
}

export interface StreakSummary {
  global: GlobalStreakSummary;
  habits: HabitStreakSummary[];
}
