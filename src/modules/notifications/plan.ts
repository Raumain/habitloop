import { FIXED_TIME_PATTERN } from '../habits/validation';
import { isHabitDueOnDate } from '../habits/schedule';
import { parseIsoDate, toLocalIsoDate } from '../tasks/validation';
import {
  REMINDER_HORIZON_DAYS,
  REMINDER_IDENTIFIER_PREFIX,
  type DeliveryMode,
  type PlannedReminder,
  type ReminderCompletionSource,
  type ReminderHabitSource,
  type ReminderItemKind,
  type ReminderTaskSource,
} from './types';

// Logique pure de planification des rappels : aucune dépendance native,
// testable hors appareil.

interface ParsedTime {
  hour: number;
  minute: number;
}

export function parseReminderTime(value: string | null | undefined): ParsedTime | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  if (!FIXED_TIME_PATTERN.test(trimmed)) {
    return null;
  }
  const [hour, minute] = trimmed.split(':').map((part) => Number(part));
  if (hour === undefined || minute === undefined) {
    return null;
  }
  return { hour, minute };
}

/** Heure effective d'un rappel d'habitude : l'heure fixe prime sur l'heure de rappel. */
export function resolveHabitReminderTime(habit: ReminderHabitSource): string | null {
  if (!habit.reminderEnabled) {
    return null;
  }
  if (habit.scheduleType === 'fixed_time') {
    return parseReminderTime(habit.fixedTime) ? habit.fixedTime?.trim() ?? null : null;
  }
  return parseReminderTime(habit.reminderTime) ? habit.reminderTime?.trim() ?? null : null;
}

export function resolveTaskReminderTime(task: ReminderTaskSource): string | null {
  if (!task.reminderEnabled) {
    return null;
  }
  return parseReminderTime(task.reminderTime) ? task.reminderTime?.trim() ?? null : null;
}

export function buildReminderIdentifier(
  kind: ReminderItemKind,
  itemId: string,
  isoDate: string,
): string {
  return `${REMINDER_IDENTIFIER_PREFIX}${kind}:${itemId}:${isoDate}`;
}

export interface ParsedReminderIdentifier {
  kind: ReminderItemKind;
  itemId: string;
  isoDate: string;
}

export function parseReminderIdentifier(identifier: string): ParsedReminderIdentifier | null {
  if (!identifier.startsWith(REMINDER_IDENTIFIER_PREFIX)) {
    return null;
  }
  const rest = identifier.slice(REMINDER_IDENTIFIER_PREFIX.length);
  const firstSeparator = rest.indexOf(':');
  const lastSeparator = rest.lastIndexOf(':');
  if (firstSeparator <= 0 || lastSeparator <= firstSeparator) {
    return null;
  }
  const kind = rest.slice(0, firstSeparator);
  if (kind !== 'habit' && kind !== 'task') {
    return null;
  }
  const itemId = rest.slice(firstSeparator + 1, lastSeparator);
  const isoDate = rest.slice(lastSeparator + 1);
  if (itemId.length === 0 || parseIsoDate(isoDate) === null) {
    return null;
  }
  return { kind, itemId, isoDate };
}

export function isReminderIdentifier(identifier: string): boolean {
  return identifier.startsWith(REMINDER_IDENTIFIER_PREFIX);
}

function completionKey(kind: ReminderItemKind, itemId: string, isoDate: string): string {
  return `${kind}:${itemId}:${isoDate}`;
}

export function buildCompletionKeySet(
  completions: readonly ReminderCompletionSource[],
): Set<string> {
  return new Set(
    completions.map((completion) =>
      completionKey(completion.itemType, completion.itemId, completion.completedOn),
    ),
  );
}

function reminderContent(
  kind: ReminderItemKind,
  itemName: string,
): { title: string; body: string } {
  return {
    title: itemName,
    body:
      kind === 'habit'
        ? 'C’est l’heure de votre habitude.'
        : 'C’est le moment de votre tâche.',
  };
}

function localTriggerDate(year: number, monthIndex: number, day: number, time: ParsedTime): Date {
  return new Date(year, monthIndex, day, time.hour, time.minute, 0, 0);
}

export interface PlanOccurrenceOptions {
  now: Date;
  horizonDays?: number;
  completedKeys?: ReadonlySet<string>;
}

export function planHabitReminders(
  habit: ReminderHabitSource,
  options: PlanOccurrenceOptions,
): PlannedReminder[] {
  const time = parseReminderTime(resolveHabitReminderTime(habit));
  if (!time) {
    return [];
  }
  const { now, completedKeys } = options;
  const horizonDays = options.horizonDays ?? REMINDER_HORIZON_DAYS;
  const isMonthly = habit.recurrenceType === 'monthly';
  // Une échéance mensuelle peut tomber au-delà de l'horizon (ex. jour 31 consulté le 1er) :
  // on garantit toujours la prochaine occurrence due, sans multiplier les alarmes.
  const searchDays = isMonthly ? Math.max(horizonDays, 32) : horizonDays;
  const planned: PlannedReminder[] = [];
  const { title, body } = reminderContent('habit', habit.name);

  for (let offset = 0; offset < searchDays; offset += 1) {
    const withinHorizon = offset < horizonDays;
    if (!withinHorizon && (!isMonthly || planned.length > 0)) {
      break;
    }
    // Midi pour éviter les bascules d'heure d'été lors de l'incrément de jours.
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 12, 0, 0, 0);
    if (!isHabitDueOnDate(habit, day)) {
      continue;
    }
    const isoDate = toLocalIsoDate(day);
    if (completedKeys?.has(completionKey('habit', habit.id, isoDate))) {
      continue;
    }
    const trigger = localTriggerDate(day.getFullYear(), day.getMonth(), day.getDate(), time);
    if (trigger.getTime() <= now.getTime()) {
      continue;
    }
    planned.push({
      identifier: buildReminderIdentifier('habit', habit.id, isoDate),
      kind: 'habit',
      itemId: habit.id,
      itemName: habit.name,
      isoDate,
      triggerAt: trigger.getTime(),
      title,
      body,
    });
    if (!withinHorizon) {
      break;
    }
  }

  return planned;
}

export function planTaskReminder(
  task: ReminderTaskSource,
  options: PlanOccurrenceOptions,
): PlannedReminder[] {
  const time = parseReminderTime(resolveTaskReminderTime(task));
  if (!time) {
    return [];
  }
  const dueDate = parseIsoDate(task.dueDate);
  if (!dueDate) {
    return [];
  }
  const isoDate = toLocalIsoDate(dueDate);
  if (options.completedKeys?.has(completionKey('task', task.id, isoDate))) {
    return [];
  }
  const trigger = localTriggerDate(
    dueDate.getFullYear(),
    dueDate.getMonth(),
    dueDate.getDate(),
    time,
  );
  if (trigger.getTime() <= options.now.getTime()) {
    return [];
  }
  const { title, body } = reminderContent('task', task.name);
  return [
    {
      identifier: buildReminderIdentifier('task', task.id, isoDate),
      kind: 'task',
      itemId: task.id,
      itemName: task.name,
      isoDate,
      triggerAt: trigger.getTime(),
      title,
      body,
    },
  ];
}

export interface PlanRemindersInput {
  habits: readonly ReminderHabitSource[];
  tasks: readonly ReminderTaskSource[];
  completions?: readonly ReminderCompletionSource[];
  now: Date;
  horizonDays?: number;
}

export function planReminders({
  habits,
  tasks,
  completions = [],
  now,
  horizonDays = REMINDER_HORIZON_DAYS,
}: PlanRemindersInput): PlannedReminder[] {
  const completedKeys = buildCompletionKeySet(completions);
  const options: PlanOccurrenceOptions = { now, horizonDays, completedKeys };
  const planned = [
    ...habits.flatMap((habit) => planHabitReminders(habit, options)),
    ...tasks.flatMap((task) => planTaskReminder(task, options)),
  ];
  return planned.sort((a, b) => {
    if (a.triggerAt !== b.triggerAt) {
      return a.triggerAt - b.triggerAt;
    }
    return a.identifier.localeCompare(b.identifier);
  });
}

/** Sans permission d'alarme exacte, Android programme le rappel de façon inexacte. */
export function resolveDeliveryMode(exactAlarmGranted: boolean): DeliveryMode {
  return exactAlarmGranted ? 'exact' : 'inexact';
}

export function describeDeliveryMode(mode: DeliveryMode): string {
  return mode === 'exact'
    ? 'Alarmes exactes disponibles : les rappels partent à l’heure prévue.'
    : 'Alarmes exactes indisponibles : les rappels sont programmés de façon inexacte (au plus tard 30 minutes après l’heure prévue).';
}
