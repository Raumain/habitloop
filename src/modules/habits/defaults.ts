import type { RecurrenceType, ScheduleType } from './types';

export interface HabitFormDefaults {
  name: string;
  recurrenceType: RecurrenceType;
  weekdays: number[];
  monthlyDay: string;
  scheduleType: ScheduleType;
  fixedTime: string;
  reminderEnabled: boolean;
  reminderTime: string;
}

/**
 * Valeurs proposées par défaut à la création d'une habitude : quotidienne,
 * sur la journée, sans rappel. Aucun champ supplémentaire n'est imposé.
 */
export function createHabitFormDefaults(): HabitFormDefaults {
  return {
    name: '',
    recurrenceType: 'daily',
    weekdays: [],
    monthlyDay: '',
    scheduleType: 'day',
    fixedTime: '',
    reminderEnabled: false,
    reminderTime: '',
  };
}
