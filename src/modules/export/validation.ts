import {
  EXPORT_APP_ID,
  EXPORT_FORMAT_VERSION,
  type ExportCategory,
  type ExportCompletion,
  type ExportCriticality,
  type ExportHabit,
  type ExportItemType,
  type ExportRecurrenceType,
  type ExportScheduleType,
  type ExportSetting,
  type ExportSnapshot,
  type ExportTask,
  type ExportValidationResult,
} from './types';

export const INVALID_JSON_ERROR = 'Le fichier choisi ne contient pas un JSON valide.';
export const NOT_HABITLOOP_ERROR = 'Ce fichier n’est pas un export HabitLoop.';
export const UNSUPPORTED_VERSION_ERROR =
  'Ce fichier provient d’une version d’export non prise en charge.';
export const INCOMPLETE_EXPORT_ERROR =
  'Le fichier d’export est incomplet : certaines données sont manquantes.';

const RECURRENCE_TYPES: readonly ExportRecurrenceType[] = ['daily', 'weekly', 'monthly'];
const SCHEDULE_TYPES: readonly ExportScheduleType[] = ['fixed_time', 'day'];
const CRITICALITIES: readonly ExportCriticality[] = ['normal', 'important', 'urgent'];
const ITEM_TYPES: readonly ExportItemType[] = ['habit', 'task'];

type UnknownRecord = Record<string, unknown>;
type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function isNullableNumber(value: unknown): value is number | null {
  return value === null || (typeof value === 'number' && Number.isFinite(value));
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isOneOf<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value);
}

function invalid<T>(section: string, index: number, field: string): ParseResult<T> {
  return {
    ok: false,
    error: `Le fichier d’export contient des données invalides (${section}[${index}].${field}).`,
  };
}

function parseCategory(value: unknown, index: number): ParseResult<ExportCategory> {
  if (!isRecord(value)) {
    return invalid('catégories', index, 'entrée');
  }
  if (!isNonEmptyString(value.id)) {
    return invalid('catégories', index, 'id');
  }
  if (!isNonEmptyString(value.name)) {
    return invalid('catégories', index, 'name');
  }
  if (typeof value.isSystem !== 'boolean') {
    return invalid('catégories', index, 'isSystem');
  }
  if (!isFiniteNumber(value.createdAt)) {
    return invalid('catégories', index, 'createdAt');
  }
  if (!isFiniteNumber(value.updatedAt)) {
    return invalid('catégories', index, 'updatedAt');
  }
  return {
    ok: true,
    value: {
      id: value.id,
      name: value.name,
      isSystem: value.isSystem,
      createdAt: value.createdAt,
      updatedAt: value.updatedAt,
    },
  };
}

function parseHabit(value: unknown, index: number): ParseResult<ExportHabit> {
  if (!isRecord(value)) {
    return invalid('habitudes', index, 'entrée');
  }
  if (!isNonEmptyString(value.id)) {
    return invalid('habitudes', index, 'id');
  }
  if (!isNonEmptyString(value.name)) {
    return invalid('habitudes', index, 'name');
  }
  if (!isOneOf(value.recurrenceType, RECURRENCE_TYPES)) {
    return invalid('habitudes', index, 'recurrenceType');
  }
  if (!isNullableString(value.weekdays)) {
    return invalid('habitudes', index, 'weekdays');
  }
  if (!isNullableNumber(value.monthlyDay)) {
    return invalid('habitudes', index, 'monthlyDay');
  }
  if (!isOneOf(value.scheduleType, SCHEDULE_TYPES)) {
    return invalid('habitudes', index, 'scheduleType');
  }
  if (!isNullableString(value.fixedTime)) {
    return invalid('habitudes', index, 'fixedTime');
  }
  if (!isOneOf(value.criticality, CRITICALITIES)) {
    return invalid('habitudes', index, 'criticality');
  }
  if (!isNullableString(value.categoryId)) {
    return invalid('habitudes', index, 'categoryId');
  }
  if (typeof value.reminderEnabled !== 'boolean') {
    return invalid('habitudes', index, 'reminderEnabled');
  }
  if (!isNullableString(value.reminderTime)) {
    return invalid('habitudes', index, 'reminderTime');
  }
  if (!isFiniteNumber(value.createdAt)) {
    return invalid('habitudes', index, 'createdAt');
  }
  if (!isFiniteNumber(value.updatedAt)) {
    return invalid('habitudes', index, 'updatedAt');
  }
  if (!isNullableNumber(value.deletedAt)) {
    return invalid('habitudes', index, 'deletedAt');
  }
  return {
    ok: true,
    value: {
      id: value.id,
      name: value.name,
      recurrenceType: value.recurrenceType,
      weekdays: value.weekdays,
      monthlyDay: value.monthlyDay,
      scheduleType: value.scheduleType,
      fixedTime: value.fixedTime,
      criticality: value.criticality,
      categoryId: value.categoryId,
      reminderEnabled: value.reminderEnabled,
      reminderTime: value.reminderTime,
      createdAt: value.createdAt,
      updatedAt: value.updatedAt,
      deletedAt: value.deletedAt,
    },
  };
}

function parseTask(value: unknown, index: number): ParseResult<ExportTask> {
  if (!isRecord(value)) {
    return invalid('tâches', index, 'entrée');
  }
  if (!isNonEmptyString(value.id)) {
    return invalid('tâches', index, 'id');
  }
  if (!isNonEmptyString(value.name)) {
    return invalid('tâches', index, 'name');
  }
  if (!isNonEmptyString(value.dueDate)) {
    return invalid('tâches', index, 'dueDate');
  }
  if (!isOneOf(value.criticality, CRITICALITIES)) {
    return invalid('tâches', index, 'criticality');
  }
  if (!isNullableString(value.categoryId)) {
    return invalid('tâches', index, 'categoryId');
  }
  if (typeof value.reminderEnabled !== 'boolean') {
    return invalid('tâches', index, 'reminderEnabled');
  }
  if (!isNullableString(value.reminderTime)) {
    return invalid('tâches', index, 'reminderTime');
  }
  if (!isFiniteNumber(value.createdAt)) {
    return invalid('tâches', index, 'createdAt');
  }
  if (!isFiniteNumber(value.updatedAt)) {
    return invalid('tâches', index, 'updatedAt');
  }
  if (!isNullableNumber(value.deletedAt)) {
    return invalid('tâches', index, 'deletedAt');
  }
  return {
    ok: true,
    value: {
      id: value.id,
      name: value.name,
      dueDate: value.dueDate,
      criticality: value.criticality,
      categoryId: value.categoryId,
      reminderEnabled: value.reminderEnabled,
      reminderTime: value.reminderTime,
      createdAt: value.createdAt,
      updatedAt: value.updatedAt,
      deletedAt: value.deletedAt,
    },
  };
}

function parseCompletion(value: unknown, index: number): ParseResult<ExportCompletion> {
  if (!isRecord(value)) {
    return invalid('complétions', index, 'entrée');
  }
  if (!isNonEmptyString(value.id)) {
    return invalid('complétions', index, 'id');
  }
  if (!isOneOf(value.itemType, ITEM_TYPES)) {
    return invalid('complétions', index, 'itemType');
  }
  if (!isNonEmptyString(value.itemId)) {
    return invalid('complétions', index, 'itemId');
  }
  if (!isNonEmptyString(value.completedOn)) {
    return invalid('complétions', index, 'completedOn');
  }
  if (!isFiniteNumber(value.completedAt)) {
    return invalid('complétions', index, 'completedAt');
  }
  return {
    ok: true,
    value: {
      id: value.id,
      itemType: value.itemType,
      itemId: value.itemId,
      completedOn: value.completedOn,
      completedAt: value.completedAt,
    },
  };
}

function parseSetting(value: unknown, index: number): ParseResult<ExportSetting> {
  if (!isRecord(value)) {
    return invalid('réglages', index, 'entrée');
  }
  if (!isNonEmptyString(value.key)) {
    return invalid('réglages', index, 'key');
  }
  if (typeof value.value !== 'string') {
    return invalid('réglages', index, 'value');
  }
  return { ok: true, value: { key: value.key, value: value.value } };
}

function parseCollection<T>(
  values: unknown[],
  parser: (value: unknown, index: number) => ParseResult<T>,
): ParseResult<T[]> {
  const result: T[] = [];
  for (let index = 0; index < values.length; index += 1) {
    const parsed = parser(values[index], index);
    if (!parsed.ok) {
      return parsed;
    }
    result.push(parsed.value);
  }
  return { ok: true, value: result };
}

function fail(error: string): ExportValidationResult {
  return { ok: false, error };
}

/**
 * Valide et normalise un document d'export HabitLoop brut (chaîne JSON).
 * Les champs `gamification` et `streaks` sont ignorés à l'import : ils sont
 * recalculés depuis les complétions après restauration.
 */
export function parseExportDocument(raw: string): ExportValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return fail(INVALID_JSON_ERROR);
  }

  if (!isRecord(parsed) || parsed.app !== EXPORT_APP_ID) {
    return fail(NOT_HABITLOOP_ERROR);
  }

  const version = parsed.formatVersion;
  if (
    typeof version !== 'number' ||
    !Number.isInteger(version) ||
    version < 1 ||
    version > EXPORT_FORMAT_VERSION
  ) {
    return fail(UNSUPPORTED_VERSION_ERROR);
  }

  const data = parsed.data;
  if (!isRecord(data)) {
    return fail(INCOMPLETE_EXPORT_ERROR);
  }
  if (
    !Array.isArray(data.categories) ||
    !Array.isArray(data.habits) ||
    !Array.isArray(data.tasks) ||
    !Array.isArray(data.completions)
  ) {
    return fail(INCOMPLETE_EXPORT_ERROR);
  }
  if (data.settings !== undefined && !Array.isArray(data.settings)) {
    return fail('Le fichier d’export contient des données invalides (réglages).');
  }

  const categories = parseCollection(data.categories, parseCategory);
  if (!categories.ok) {
    return fail(categories.error);
  }
  const habits = parseCollection(data.habits, parseHabit);
  if (!habits.ok) {
    return fail(habits.error);
  }
  const tasks = parseCollection(data.tasks, parseTask);
  if (!tasks.ok) {
    return fail(tasks.error);
  }
  const completions = parseCollection(data.completions, parseCompletion);
  if (!completions.ok) {
    return fail(completions.error);
  }
  const settingsInput = Array.isArray(data.settings) ? data.settings : [];
  const settings = parseCollection(settingsInput, parseSetting);
  if (!settings.ok) {
    return fail(settings.error);
  }

  const snapshot: ExportSnapshot = {
    categories: categories.value,
    habits: habits.value,
    tasks: tasks.value,
    completions: completions.value,
    settings: settings.value,
  };
  return { ok: true, snapshot };
}
