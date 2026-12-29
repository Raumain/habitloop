import type { GamificationSummary } from '@/modules/gamification';
import type { StreakSummary } from '@/modules/streaks';

export const EXPORT_APP_ID = 'habitloop';
export const EXPORT_FORMAT_VERSION = 1;

export type ExportRecurrenceType = 'daily' | 'weekly' | 'monthly';
export type ExportScheduleType = 'fixed_time' | 'day';
export type ExportCriticality = 'normal' | 'important' | 'urgent';
export type ExportItemType = 'habit' | 'task';

export interface ExportCategory {
  id: string;
  name: string;
  isSystem: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface ExportHabit {
  id: string;
  name: string;
  recurrenceType: ExportRecurrenceType;
  weekdays: string | null;
  monthlyDay: number | null;
  scheduleType: ExportScheduleType;
  fixedTime: string | null;
  criticality: ExportCriticality;
  categoryId: string | null;
  reminderEnabled: boolean;
  reminderTime: string | null;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export interface ExportTask {
  id: string;
  name: string;
  dueDate: string;
  criticality: ExportCriticality;
  categoryId: string | null;
  reminderEnabled: boolean;
  reminderTime: string | null;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export interface ExportCompletion {
  id: string;
  itemType: ExportItemType;
  itemId: string;
  completedOn: string;
  completedAt: number;
}

export interface ExportSetting {
  key: string;
  value: string;
}

export interface ExportSnapshot {
  categories: ExportCategory[];
  habits: ExportHabit[];
  tasks: ExportTask[];
  completions: ExportCompletion[];
  settings: ExportSetting[];
}

export interface ExportDocument {
  app: typeof EXPORT_APP_ID;
  formatVersion: typeof EXPORT_FORMAT_VERSION;
  exportedAt: string;
  data: ExportSnapshot & {
    gamification: GamificationSummary;
    streaks: StreakSummary;
  };
}

export type ExportValidationResult =
  | { ok: true; snapshot: ExportSnapshot }
  | { ok: false; error: string };
