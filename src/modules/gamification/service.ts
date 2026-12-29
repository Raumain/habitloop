import { listCompletionRows } from '@/db/repositories/completions';
import { listAllHabitRows } from '@/db/repositories/habits';
import { listAllTaskRows } from '@/db/repositories/tasks';
import { filterActiveCompletions } from '@/modules/completions';
import type { GamificationSummary } from './types';
import { computeGamificationSummary } from './xp';

/**
 * Calcule le niveau et l'XP cumulée à partir des complétions locales des
 * entrées actives. L'XP est dérivée de l'historique (une seule fois par
 * occurrence et par jour), le calcul est donc entièrement hors ligne et
 * cohérent après coche/décoche, suppression ou restauration d'une entrée.
 */
export function getGamificationSummary(): GamificationSummary {
  const completions = filterActiveCompletions(listCompletionRows(), {
    habits: listAllHabitRows(),
    tasks: listAllTaskRows(),
  });
  return computeGamificationSummary(completions);
}
