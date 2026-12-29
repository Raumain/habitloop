import { listCompletionRowsBetween } from './completions';
import type { CompletionRow } from '../schema';

/**
 * Complétions locales d'une plage de dates pour la heatmap.
 * Lecture SQLite uniquement : la heatmap fonctionne hors ligne.
 */
export function listHeatmapCompletionRows(startDate: string, endDate: string): CompletionRow[] {
  return listCompletionRowsBetween(startDate, endDate);
}
