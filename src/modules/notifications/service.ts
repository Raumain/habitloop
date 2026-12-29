import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { getSetting, setSetting } from '@/db/repositories/settings';
import { listCompletionRowsBetween } from '@/db/repositories/completions';
import { getHabitRowById, listHabitRows } from '@/db/repositories/habits';
import { getTaskRowById, listTaskRows } from '@/db/repositories/tasks';
import type { HabitRow, TaskRow } from '@/db/schema';
import { parseWeekdays } from '@/modules/habits/validation';
import { toLocalIsoDate } from '@/modules/tasks/validation';
import {
  buildCompletionKeySet,
  isReminderIdentifier,
  planHabitReminders,
  planReminders,
  planTaskReminder,
  resolveDeliveryMode,
} from './plan';
import {
  REMINDER_CHANNEL_ID,
  REMINDER_HORIZON_DAYS,
  REMINDER_IDENTIFIER_PREFIX,
  type NotificationPermissionState,
  type PlannedReminder,
  type ReconcileResult,
  type ReminderDiagnostics,
  type ReminderHabitSource,
  type ReminderItemKind,
  type ReminderTaskSource,
} from './types';

// Seul module en contact avec le système de notifications Android.
// Tous les rappels sont locaux : aucun jeton ni service push n'est appelé,
// ce qui garantit un fonctionnement 100 % hors ligne.

const PERMISSION_REQUESTED_SETTING = 'notifications_permission_requested';

let handlerConfigured = false;

// Sérialise les opérations de rappel par entrée : une suppression puis une
// annulation rapprochées ne peuvent pas laisser un rappel annulé après
// sa replanification.
const itemReminderQueues = new Map<string, Promise<void>>();

function enqueueItemReminder(key: string, operation: () => Promise<void>): Promise<void> {
  const previous = itemReminderQueues.get(key) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(operation);
  itemReminderQueues.set(key, next);
  void next.then(
    () => {
      if (itemReminderQueues.get(key) === next) {
        itemReminderQueues.delete(key);
      }
    },
    () => {
      if (itemReminderQueues.get(key) === next) {
        itemReminderQueues.delete(key);
      }
    },
  );
  return next;
}

export function configureNotificationHandler(): void {
  if (handlerConfigured) {
    return;
  }
  handlerConfigured = true;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // Le handler n'est pas critique pour le reste de l'application.
  }
}

void configureNotificationHandler();

function rowToReminderHabit(row: HabitRow): ReminderHabitSource {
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
  };
}

function rowToReminderTask(row: TaskRow): ReminderTaskSource {
  return {
    id: row.id,
    name: row.name,
    dueDate: row.dueDate,
    reminderEnabled: row.reminderEnabled,
    reminderTime: row.reminderTime,
  };
}

function toPermissionState(
  status: Notifications.NotificationPermissionsStatus,
): NotificationPermissionState {
  return {
    granted: Boolean(status.granted),
    canAskAgain: Boolean(status.canAskAgain),
    status: String(status.status),
  };
}

const UNKNOWN_PERMISSION: NotificationPermissionState = {
  granted: false,
  canAskAgain: true,
  status: 'undetermined',
};

export async function getNotificationPermissionState(): Promise<NotificationPermissionState> {
  try {
    const status = await Notifications.getPermissionsAsync();
    return toPermissionState(status);
  } catch {
    return UNKNOWN_PERMISSION;
  }
}

async function ensureNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }
  try {
    await Notifications.setNotificationChannelAsync(REMINDER_CHANNEL_ID, {
      name: 'Rappels HabitLoop',
      // AndroidImportance.HIGH (6) : le rappel s'affiche en notification visible.
      importance: 6,
      sound: 'default',
      vibrationPattern: [0, 250, 250, 250],
    });
  } catch {
    // Le canal par défaut reste utilisé si la création échoue.
  }
}

/** Demande l'autorisation de notifications (Android 13+, dont Android 14+). */
export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) {
      await ensureNotificationChannel();
      return toPermissionState(current);
    }
    const requested = await Notifications.requestPermissionsAsync();
    const state = toPermissionState(requested);
    if (state.granted) {
      await ensureNotificationChannel();
    }
    return state;
  } catch {
    return UNKNOWN_PERMISSION;
  }
}

async function getExactAlarmGranted(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return false;
  }
  try {
    if (typeof Notifications.getExactAlarmPermissionsAsync !== 'function') {
      return false;
    }
    const result = await Notifications.getExactAlarmPermissionsAsync();
    return Boolean(result.granted);
  } catch {
    return false;
  }
}

/** Ouvre les réglages système « Alarmes et rappels » quand l'utilisateur le demande. */
export async function requestExactAlarmPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return false;
  }
  try {
    if (typeof Notifications.requestExactAlarmPermissionsAsync !== 'function') {
      return false;
    }
    const result = await Notifications.requestExactAlarmPermissionsAsync();
    return Boolean(result.granted);
  } catch {
    return false;
  }
}

function horizonEndIso(now: Date): string {
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + REMINDER_HORIZON_DAYS, 12);
  return toLocalIsoDate(end);
}

function loadCompletions(now: Date) {
  return listCompletionRowsBetween(toLocalIsoDate(now), horizonEndIso(now));
}

async function schedulePlannedReminder(reminder: PlannedReminder): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    identifier: reminder.identifier,
    content: {
      title: reminder.title,
      body: reminder.body,
      data: {
        kind: reminder.kind,
        itemId: reminder.itemId,
        isoDate: reminder.isoDate,
        triggerAt: reminder.triggerAt,
      },
      sound: 'default',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: reminder.triggerAt,
      channelId: REMINDER_CHANNEL_ID,
      // Avec l'autorisation d'alarme exacte, l'alarme part à l'heure prévue ;
      // sans elle, Android bascule automatiquement sur une alarme inexacte.
      delivery: 'bestEffort',
    },
  });
}

async function listExistingReminders(): Promise<Notifications.NotificationRequest[]> {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    return scheduled.filter((request) => isReminderIdentifier(request.identifier));
  } catch {
    return [];
  }
}

async function cancelIdentifiers(identifiers: readonly string[]): Promise<number> {
  let cancelled = 0;
  for (const identifier of identifiers) {
    try {
      await Notifications.cancelScheduledNotificationAsync(identifier);
      cancelled += 1;
    } catch {
      // Un rappel déjà livré ou supprimé par le système n'a plus à être annulé.
    }
  }
  return cancelled;
}

function existingTriggerAt(request: Notifications.NotificationRequest): number | null {
  const data = request.content.data;
  if (!data || typeof data !== 'object') {
    return null;
  }
  const value = (data as Record<string, unknown>).triggerAt;
  return typeof value === 'number' ? value : null;
}

function needsSchedule(
  request: Notifications.NotificationRequest | undefined,
  reminder: PlannedReminder,
): boolean {
  if (!request) {
    return true;
  }
  if (existingTriggerAt(request) !== reminder.triggerAt) {
    return true;
  }
  return request.content.title !== reminder.title || request.content.body !== reminder.body;
}

/**
 * Réconciliation idempotente : annule les rappels obsolètes, planifie les manquants.
 * Sans autorisation de notifications, aucun rappel n'est conservé.
 */
export async function reconcileReminders(now: Date = new Date()): Promise<ReconcileResult> {
  const exactAlarmGranted = await getExactAlarmGranted();
  const deliveryMode = resolveDeliveryMode(exactAlarmGranted);
  const permission = await getNotificationPermissionState();

  if (!permission.granted) {
    const existing = await listExistingReminders();
    const cancelled = await cancelIdentifiers(existing.map((request) => request.identifier));
    return {
      permissionGranted: false,
      scheduled: 0,
      cancelled,
      exactAlarmGranted,
      deliveryMode,
    };
  }

  await ensureNotificationChannel();

  const planned = planReminders({
    habits: listHabitRows().map(rowToReminderHabit),
    tasks: listTaskRows().map(rowToReminderTask),
    completions: loadCompletions(now),
    now,
  });

  const existing = await listExistingReminders();
  const existingById = new Map(existing.map((request) => [request.identifier, request]));
  const plannedIds = new Set(planned.map((reminder) => reminder.identifier));

  const staleIdentifiers = existing
    .filter((request) => !plannedIds.has(request.identifier))
    .map((request) => request.identifier);
  let cancelled = await cancelIdentifiers(staleIdentifiers);

  let scheduled = 0;
  for (const reminder of planned) {
    const current = existingById.get(reminder.identifier);
    if (!needsSchedule(current, reminder)) {
      continue;
    }
    if (current) {
      cancelled += await cancelIdentifiers([current.identifier]);
    }
    try {
      await schedulePlannedReminder(reminder);
      scheduled += 1;
    } catch {
      // Un échec de planification ponctuel sera rattrapé à la prochaine réconciliation.
    }
  }

  return {
    permissionGranted: true,
    scheduled,
    cancelled,
    exactAlarmGranted,
    deliveryMode,
  };
}

/** Replanifie les rappels d'une seule entrée (création, modification, complétion). */
async function refreshReminderForItemNow(
  kind: ReminderItemKind,
  itemId: string,
  now: Date = new Date(),
): Promise<void> {
  const itemPrefix = `${REMINDER_IDENTIFIER_PREFIX}${kind}:${itemId}:`;
  const existing = (await listExistingReminders()).filter((request) =>
    request.identifier.startsWith(itemPrefix),
  );
  await cancelIdentifiers(existing.map((request) => request.identifier));

  const permission = await getNotificationPermissionState();
  if (!permission.granted) {
    return;
  }
  await ensureNotificationChannel();
  const completedKeys = buildCompletionKeySet(loadCompletions(now));
  const options = { now, horizonDays: REMINDER_HORIZON_DAYS, completedKeys };

  let planned: PlannedReminder[] = [];
  if (kind === 'habit') {
    const row = getHabitRowById(itemId);
    if (row) {
      planned = planHabitReminders(rowToReminderHabit(row), options);
    }
  } else {
    const row = getTaskRowById(itemId);
    if (row) {
      planned = planTaskReminder(rowToReminderTask(row), options);
    }
  }

  for (const reminder of planned) {
    try {
      await schedulePlannedReminder(reminder);
    } catch {
      // Nouvelle tentative à la prochaine réconciliation.
    }
  }
}

export function refreshReminderForItem(
  kind: ReminderItemKind,
  itemId: string,
  now: Date = new Date(),
): Promise<void> {
  return enqueueItemReminder(`${kind}:${itemId}`, () =>
    refreshReminderForItemNow(kind, itemId, now),
  );
}

/** Annule tous les rappels planifiés d'une entrée supprimée ou désactivée. */
async function removeReminderForItemNow(
  kind: ReminderItemKind,
  itemId: string,
): Promise<void> {
  const itemPrefix = `${REMINDER_IDENTIFIER_PREFIX}${kind}:${itemId}:`;
  const existing = (await listExistingReminders()).filter((request) =>
    request.identifier.startsWith(itemPrefix),
  );
  await cancelIdentifiers(existing.map((request) => request.identifier));
}

export function removeReminderForItem(
  kind: ReminderItemKind,
  itemId: string,
): Promise<void> {
  return enqueueItemReminder(`${kind}:${itemId}`, () => removeReminderForItemNow(kind, itemId));
}

/**
 * À appeler au lancement après les migrations : demande l'autorisation une première fois
 * sur Android 14+, puis planifie les rappels si elle est accordée.
 */
export async function bootstrapReminders(now: Date = new Date()): Promise<ReconcileResult> {
  configureNotificationHandler();
  let permission = await getNotificationPermissionState();
  if (!permission.granted && permission.canAskAgain) {
    let alreadyRequested = false;
    try {
      alreadyRequested = getSetting(PERMISSION_REQUESTED_SETTING) !== null;
    } catch {
      alreadyRequested = false;
    }
    if (!alreadyRequested) {
      try {
        setSetting(PERMISSION_REQUESTED_SETTING, '1');
      } catch {
        // Le drapeau est un confort : la réconciliation reste idempotente.
      }
      permission = await requestNotificationPermission();
    }
  }
  return reconcileReminders(now);
}

export async function getReminderDiagnostics(): Promise<ReminderDiagnostics> {
  const permission = await getNotificationPermissionState();
  const exactAlarmGranted = await getExactAlarmGranted();
  const scheduled = await listExistingReminders();
  return {
    permission,
    exactAlarmGranted,
    deliveryMode: resolveDeliveryMode(exactAlarmGranted),
    scheduledCount: scheduled.length,
  };
}

