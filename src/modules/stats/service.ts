import { listAllHabitRows } from '@/db/repositories/habits';
import { listHeatmapCompletionRows } from '@/db/repositories/stats';
import { listAllTaskRows } from '@/db/repositories/tasks';
import { filterActiveCompletions } from '@/modules/completions';
import { computeHeatmap, DEFAULT_HEATMAP_WEEKS, heatmapWindow } from './compute';
import type { HeatmapMode, HeatmapSummary } from './types';

export interface HeatmapSummaryOptions {
  today?: Date;
  weeks?: number;
  mode?: HeatmapMode;
}

/**
 * Lit les complétions locales (SQLite via le repository) sur la fenêtre
 * affichée et calcule la heatmap. Aucune requête réseau : cocher ou décocher
 * une entrée met la heatmap à jour au prochain affichage.
 */
export function getHeatmapSummary(options: HeatmapSummaryOptions = {}): HeatmapSummary {
  const today = options.today ?? new Date();
  const weeks = options.weeks ?? DEFAULT_HEATMAP_WEEKS;
  const { startDate, endDate } = heatmapWindow(today, weeks);
  const rows = filterActiveCompletions(listHeatmapCompletionRows(startDate, endDate), {
    habits: listAllHabitRows(),
    tasks: listAllTaskRows(),
  });
  return computeHeatmap({
    completions: rows.map((row) => ({
      itemType: row.itemType,
      itemId: row.itemId,
      completedOn: row.completedOn,
    })),
    today,
    weeks,
    mode: options.mode ?? 'all',
  });
}
