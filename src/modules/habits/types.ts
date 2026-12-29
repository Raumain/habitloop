export const RECURRENCE_TYPES = ['daily', 'weekly', 'monthly'] as const;
export type RecurrenceType = (typeof RECURRENCE_TYPES)[number];

export const SCHEDULE_TYPES = ['fixed_time', 'day'] as const;
export type ScheduleType = (typeof SCHEDULE_TYPES)[number];

export const CRITICALITIES = ['normal', 'important', 'urgent'] as const;
export type Criticality = (typeof CRITICALITIES)[number];

export interface WeekdayOption {
  value: number;
  shortLabel: string;
  label: string;
  name: string;
}

export const WEEKDAYS: readonly WeekdayOption[] = [
  { value: 1, shortLabel: 'L', label: 'Lundi', name: 'lundi' },
  { value: 2, shortLabel: 'M', label: 'Mardi', name: 'mardi' },
  { value: 3, shortLabel: 'M', label: 'Mercredi', name: 'mercredi' },
  { value: 4, shortLabel: 'J', label: 'Jeudi', name: 'jeudi' },
  { value: 5, shortLabel: 'V', label: 'Vendredi', name: 'vendredi' },
  { value: 6, shortLabel: 'S', label: 'Samedi', name: 'samedi' },
  { value: 7, shortLabel: 'D', label: 'Dimanche', name: 'dimanche' },
] as const;

export interface HabitInput {
  name: string;
  recurrenceType: RecurrenceType;
  weekdays: number[];
  monthlyDay: number | null;
  scheduleType: ScheduleType;
  fixedTime: string | null;
  reminderEnabled: boolean;
  reminderTime: string | null;
}

export interface HabitDraft {
  name: string;
  recurrenceType: RecurrenceType;
  weekdays: number[];
  monthlyDay: number | string | null;
  scheduleType: ScheduleType;
  fixedTime: string | null;
  reminderEnabled?: boolean;
  reminderTime?: string | null;
}

export interface Habit extends HabitInput {
  id: string;
  criticality: Criticality;
  categoryId: string | null;
  createdAt: number;
  updatedAt: number;
}
