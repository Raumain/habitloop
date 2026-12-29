import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import {
  readBackupRows,
  replaceBackupRows,
  type BackupReplaceCounts,
} from '@/db/repositories/backup';
import { filterActiveCompletions } from '@/modules/completions';
import { computeGamificationSummary } from '@/modules/gamification';
import { reconcileReminders } from '@/modules/notifications';
import { getStreakSummary } from '@/modules/streaks';
import { buildExportDocument, buildExportFileName } from './serialize';
import { parseExportDocument } from './validation';
import type { ExportDocument, ExportSnapshot } from './types';

export const EXPORT_CANCELED_MESSAGE =
  'Export annulé. Aucun fichier n’a été enregistré.';
export const EXPORT_SAVE_ERROR_MESSAGE =
  'L’enregistrement du fichier a échoué : stockage plein ou accès refusé. Vérifiez l’espace disponible puis réessayez.';
export const SHARE_SUCCESS_MESSAGE = 'Export partagé.';
export const SHARE_CANCELED_MESSAGE = 'Partage annulé. Aucun fichier n’a été partagé.';
export const SHARE_UNAVAILABLE_MESSAGE =
  'Le partage n’est pas disponible sur cet appareil.';
export const SHARE_ERROR_MESSAGE = 'Le partage de l’export a échoué. Réessayez.';
export const RESTORE_CANCELED_MESSAGE =
  'Restauration annulée. Aucune donnée n’a été modifiée.';
export const RESTORE_SUCCESS_MESSAGE =
  'Restauration terminée : vos données ont été remplacées par celles du fichier.';
export const RESTORE_READ_ERROR_MESSAGE =
  'Impossible de lire le fichier choisi. Vérifiez qu’il est accessible puis réessayez.';
export const RESTORE_WRITE_ERROR_MESSAGE =
  'La restauration a échoué : les données n’ont pas pu être enregistrées.';

export type ExportOutcome =
  | { status: 'saved'; fileName: string }
  | { status: 'canceled' }
  | { status: 'error'; message: string };

export type ShareOutcome =
  | { status: 'shared' }
  | { status: 'canceled' }
  | { status: 'error'; message: string };

export type RestoreOutcome =
  | { status: 'restored'; counts: BackupReplaceCounts }
  | { status: 'canceled' }
  | { status: 'error'; message: string };

/** Lit toutes les tables locales (y compris les entrées supprimées). */
export function buildSnapshotFromDatabase(): ExportSnapshot {
  const rows = readBackupRows();
  return {
    categories: rows.categories,
    habits: rows.habits,
    tasks: rows.tasks,
    completions: rows.completions,
    settings: rows.settings,
  };
}

/** Construit le document d'export complet (données + XP/niveau + séries). */
export function exportPayload(): ExportDocument {
  const snapshot = buildSnapshotFromDatabase();
  const activeCompletions = filterActiveCompletions(snapshot.completions, {
    habits: snapshot.habits,
    tasks: snapshot.tasks,
  });
  return buildExportDocument({
    snapshot,
    gamification: computeGamificationSummary(activeCompletions),
    streaks: getStreakSummary(),
  });
}

/**
 * Exporte les données dans un dossier choisi par l'utilisateur via le
 * sélecteur de dossiers système (SAF sur Android). Aucun accès réseau.
 */
export async function exportDataToDirectory(): Promise<ExportOutcome> {
  let directory: Directory;
  try {
    directory = await Directory.pickDirectoryAsync();
  } catch {
    // Le sélecteur système rejette sa promesse lorsque l'utilisateur annule.
    return { status: 'canceled' };
  }

  try {
    const fileName = buildExportFileName();
    const document = exportPayload();
    const file = directory.createFile(fileName, 'application/json');
    await file.write(JSON.stringify(document, null, 2));
    return { status: 'saved', fileName };
  } catch {
    return { status: 'error', message: EXPORT_SAVE_ERROR_MESSAGE };
  }
}

/** Écrit l'export dans le cache local puis ouvre la feuille de partage système. */
export async function shareExport(): Promise<ShareOutcome> {
  try {
    const available = await Sharing.isAvailableAsync();
    if (!available) {
      return { status: 'error', message: SHARE_UNAVAILABLE_MESSAGE };
    }
    const document = exportPayload();
    const file = new File(Paths.cache, buildExportFileName());
    if (!file.exists) {
      file.create({ overwrite: true });
    }
    await file.write(JSON.stringify(document, null, 2));
    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      dialogTitle: 'Partager l’export HabitLoop',
    });
    return { status: 'shared' };
  } catch {
    return { status: 'error', message: SHARE_ERROR_MESSAGE };
  }
}

/**
 * Laisse l'utilisateur choisir un fichier JSON, le valide puis remplace
 * toutes les données locales dans une transaction. Les rappels sont ensuite
 * planifiés à nouveau (au mieux).
 */
export async function restoreFromFilePicker(): Promise<RestoreOutcome> {
  let pickedFile: File | null = null;
  try {
    const picked = await File.pickFileAsync({ mimeTypes: '*/*' });
    if (!picked.canceled) {
      pickedFile = picked.result;
    }
  } catch {
    return { status: 'canceled' };
  }
  if (!pickedFile) {
    return { status: 'canceled' };
  }

  let raw: string;
  try {
    raw = await pickedFile.text();
  } catch {
    return { status: 'error', message: RESTORE_READ_ERROR_MESSAGE };
  }

  const parsed = parseExportDocument(raw);
  if (!parsed.ok) {
    return { status: 'error', message: parsed.error };
  }

  let counts: BackupReplaceCounts;
  try {
    counts = replaceBackupRows(parsed.snapshot);
  } catch {
    return { status: 'error', message: RESTORE_WRITE_ERROR_MESSAGE };
  }

  try {
    await reconcileReminders();
  } catch {
    // Les rappels seront replanifiés au prochain passage dans les réglages.
  }

  return { status: 'restored', counts };
}
