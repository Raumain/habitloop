import type { Criticality, HabitInput, ScheduleType } from '../habits/types';

export const TODAY_ITEM_KINDS = ['habit', 'task'] as const;
export type TodayItemKind = (typeof TODAY_ITEM_KINDS)[number];

export interface TodayItem {
  key: string;
  kind: TodayItemKind;
  id: string;
  name: string;
  criticality: Criticality;
  categoryId: string | null;
  scheduleLabel: string | null;
  fixedTime: string | null;
  completed: boolean;
  completedAt: number | null;
  overdue: boolean;
}

export interface TodayCategorySource {
  id: string;
  name: string;
  isSystem: boolean;
}

export interface TodayGroup {
  categoryId: string | null;
  categoryName: string;
  isSystem: boolean;
  active: TodayItem[];
  completed: TodayItem[];
}

export interface TodayHabitSource {
  id: string;
  name: string;
  recurrenceType: HabitInput['recurrenceType'];
  weekdays: number[];
  monthlyDay: number | null;
  scheduleType: ScheduleType;
  fixedTime: string | null;
  criticality: Criticality;
  categoryId: string | null;
}

export interface TodayTaskSource {
  id: string;
  name: string;
  dueDate: string;
  criticality: Criticality;
  categoryId: string | null;
}

export interface TodayCompletionSource {
  itemType: TodayItemKind;
  itemId: string;
  completedOn: string;
  completedAt: number;
}

export interface TodayProgress {
  total: number;
  completed: number;
  remaining: number;
}
