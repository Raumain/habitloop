import { listCompletionRows } from '@/db/repositories/completions';
import type { GamificationSummary } from './types';
import { computeGamificationSummary } from './xp';

/**
 * Calcule le niveau et l'XP cumulée à partir des complétions locales.
 * L'XP est dérivée de l'historique (une seule fois par occurrence et par jour),
 * le calcul est donc entièrement hors ligne et cohérent après coche/décoche.
 */
export function getGamificationSummary(): GamificationSummary {
  return computeGamificationSummary(listCompletionRows());
}
