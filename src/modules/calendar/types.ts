import type { Criticality, HabitInput, ScheduleType } from '../habits/types';
import type { TodayItemKind } from '../today/types';

export const CALENDAR_VIEWS = ['day', 'week', 'month'] as const;
export type CalendarView = (typeof CALENDAR_VIEWS)[number];

export const CALENDAR_ENTRY_STATUSES = ['planned', 'completed', 'missed'] as const;
export type CalendarEntryStatus = (typeof CALENDAR_ENTRY_STATUSES)[number];

export const CALENDAR_VIEW_LABELS: Record<CalendarView, string> = {
  day: 'Jour',
  week: 'Semaine',
  month: 'Mois',
};

export const CALENDAR_STATUS_LABELS: Record<CalendarEntryStatus, string> = {
  planned: 'Prévu',
  completed: 'Fait',
  missed: 'Manqué',
};

export interface CalendarEntry {
  key: string;
  date: string;
  kind: TodayItemKind;
  id: string;
  name: string;
  criticality: Criticality;
  categoryId: string | null;
  scheduleLabel: string | null;
  fixedTime: string | null;
  status: CalendarEntryStatus;
  completedAt: number | null;
}

export interface CalendarHabitSource {
  id: string;
  name: string;
  recurrenceType: HabitInput['recurrenceType'];
  weekdays: number[];
  monthlyDay: number | null;
  scheduleType: ScheduleType;
  fixedTime: string | null;
  criticality: Criticality;
  categoryId: string | null;
  createdAt: number;
}

export interface CalendarTaskSource {
  id: string;
  name: string;
  dueDate: string;
  criticality: Criticality;
  categoryId: string | null;
}

export interface CalendarCompletionSource {
  itemType: TodayItemKind;
  itemId: string;
  completedOn: string;
  completedAt: number;
}

export interface CalendarDaySummary {
  total: number;
  completed: number;
  missed: number;
  planned: number;
}

export interface CalendarRange {
  start: string;
  end: string;
}
