import type { GamificationSummary } from '@/modules/gamification';
import type { StreakSummary } from '@/modules/streaks';
import {
  EXPORT_APP_ID,
  EXPORT_FORMAT_VERSION,
  type ExportCategory,
  type ExportCompletion,
  type ExportDocument,
  type ExportHabit,
  type ExportSetting,
  type ExportSnapshot,
  type ExportTask,
} from './types';

function pad2(value: number): string {
  return value < 10 ? `0${value}` : String(value);
}

/** Nom de fichier local : `habitloop-export-AAAAMMJJ-HHMMSS.json`. */
export function buildExportFileName(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  const hours = pad2(date.getHours());
  const minutes = pad2(date.getMinutes());
  const seconds = pad2(date.getSeconds());
  return `habitloop-export-${year}${month}${day}-${hours}${minutes}${seconds}.json`;
}

function compareStrings(a: string, b: string): number {
  if (a < b) {
    return -1;
  }
  if (a > b) {
    return 1;
  }
  return 0;
}

function compareNumbers(a: number, b: number): number {
  return a - b;
}

function compareCategories(a: ExportCategory, b: ExportCategory): number {
  if (a.isSystem !== b.isSystem) {
    return a.isSystem ? -1 : 1;
  }
  return compareStrings(a.name, b.name) || compareStrings(a.id, b.id);
}

function compareHabits(a: ExportHabit, b: ExportHabit): number {
  return (
    compareNumbers(a.createdAt, b.createdAt) ||
    compareStrings(a.name, b.name) ||
    compareStrings(a.id, b.id)
  );
}

function compareTasks(a: ExportTask, b: ExportTask): number {
  return (
    compareStrings(a.dueDate, b.dueDate) ||
    compareNumbers(a.createdAt, b.createdAt) ||
    compareStrings(a.name, b.name) ||
    compareStrings(a.id, b.id)
  );
}

function compareCompletions(a: ExportCompletion, b: ExportCompletion): number {
  return (
    compareStrings(a.completedOn, b.completedOn) ||
    compareStrings(a.itemId, b.itemId) ||
    compareStrings(a.itemType, b.itemType) ||
    compareStrings(a.id, b.id)
  );
}

function compareSettings(a: ExportSetting, b: ExportSetting): number {
  return compareStrings(a.key, b.key);
}

export interface BuildExportDocumentInput {
  snapshot: ExportSnapshot;
  gamification: GamificationSummary;
  streaks: StreakSummary;
  exportedAt?: Date;
}

/**
 * Construit le document JSON d'export à partir d'un instantané des données.
 * Les tableaux sont clonés et ordonnés de façon déterministe pour des
 * fichiers comparables d'un export à l'autre.
 */
export function buildExportDocument(input: BuildExportDocumentInput): ExportDocument {
  const exportedAt = input.exportedAt ?? new Date();
  return {
    app: EXPORT_APP_ID,
    formatVersion: EXPORT_FORMAT_VERSION,
    exportedAt: exportedAt.toISOString(),
    data: {
      categories: input.snapshot.categories
        .map((row) => ({ ...row }))
        .sort(compareCategories),
      habits: input.snapshot.habits.map((row) => ({ ...row })).sort(compareHabits),
      tasks: input.snapshot.tasks.map((row) => ({ ...row })).sort(compareTasks),
      completions: input.snapshot.completions
        .map((row) => ({ ...row }))
        .sort(compareCompletions),
      settings: input.snapshot.settings.map((row) => ({ ...row })).sort(compareSettings),
      gamification: { ...input.gamification },
      streaks: input.streaks,
    },
  };
}
