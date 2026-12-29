import type { RecurrenceType, ScheduleType } from '../habits/types';

export const REMINDER_ITEM_KINDS = ['habit', 'task'] as const;
export type ReminderItemKind = (typeof REMINDER_ITEM_KINDS)[number];

export const REMINDER_HORIZON_DAYS = 14;
export const REMINDER_CHANNEL_ID = 'habit-reminders';
export const REMINDER_IDENTIFIER_PREFIX = 'habitloop-reminder:';
export const DEFAULT_REMINDER_TIME = '09:00';

export type DeliveryMode = 'exact' | 'inexact';

export interface ReminderHabitSource {
  id: string;
  name: string;
  recurrenceType: RecurrenceType;
  weekdays: number[];
  monthlyDay: number | null;
  scheduleType: ScheduleType;
  fixedTime: string | null;
  reminderEnabled: boolean;
  reminderTime: string | null;
}

export interface ReminderTaskSource {
  id: string;
  name: string;
  dueDate: string;
  reminderEnabled: boolean;
  reminderTime: string | null;
}

export interface ReminderCompletionSource {
  itemType: ReminderItemKind;
  itemId: string;
  completedOn: string;
}

export interface PlannedReminder {
  identifier: string;
  kind: ReminderItemKind;
  itemId: string;
  itemName: string;
  isoDate: string;
  triggerAt: number;
  title: string;
  body: string;
}

export interface NotificationPermissionState {
  granted: boolean;
  canAskAgain: boolean;
  status: string;
}

export interface ReminderDiagnostics {
  permission: NotificationPermissionState;
  exactAlarmGranted: boolean;
  deliveryMode: DeliveryMode;
  scheduledCount: number;
}

export interface ReconcileResult {
  permissionGranted: boolean;
  scheduled: number;
  cancelled: number;
  exactAlarmGranted: boolean;
  deliveryMode: DeliveryMode;
}
