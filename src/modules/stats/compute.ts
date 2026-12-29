import { SHORT_MONTH_NAMES, addDaysIso, startOfWeekIso } from '../calendar/dates';
import { isValidIsoDate, parseIsoDate, toLocalIsoDate } from '../tasks/validation';
import {
  HEATMAP_MODES,
  type HeatmapColorLevel,
  type HeatmapCompletionSource,
  type HeatmapDay,
  type HeatmapMode,
  type HeatmapSummary,
  type HeatmapWeek,
} from './types';

/** Période affichée par défaut : 20 semaines (environ cinq mois). */
export const DEFAULT_HEATMAP_WEEKS = 20;

// Un libellé de mois occupe environ quatre colonnes : on espace les libellés
// datant de moins de quatre semaines pour éviter tout chevauchement.
const MONTH_LABEL_MIN_GAP_WEEKS = 4;

export interface HeatmapWindow {
  /** Lundi de la première semaine affichée. */
  startDate: string;
  /** Date du jour (dernière date comptée). */
  endDate: string;
}

export interface ComputeHeatmapInput {
  completions: readonly HeatmapCompletionSource[];
  today?: Date;
  weeks?: number;
  mode?: HeatmapMode;
}

function normalizeWeeks(weeks: number): number {
  if (!Number.isFinite(weeks)) {
    return DEFAULT_HEATMAP_WEEKS;
  }
  return Math.max(1, Math.floor(weeks));
}

function isHeatmapMode(value: unknown): value is HeatmapMode {
  return typeof value === 'string' && (HEATMAP_MODES as readonly string[]).includes(value);
}

/**
 * Fenêtre de la heatmap : du lundi de la première semaine affichée
 * jusqu'au jour courant, dans le fuseau horaire local de l'appareil.
 */
export function heatmapWindow(
  today: Date = new Date(),
  weeks: number = DEFAULT_HEATMAP_WEEKS,
): HeatmapWindow {
  const safeWeeks = normalizeWeeks(weeks);
  const endDate = toLocalIsoDate(today);
  const startDate = addDaysIso(startOfWeekIso(endDate), -(safeWeeks - 1) * 7);
  return { startDate, endDate };
}

/**
 * Intensité relative au maximum de la période, répartie sur quatre niveaux.
 * Un jour sans complétion reste vide (niveau 0) ; un jour actif est toujours
 * visible (au moins niveau 1).
 */
export function levelForCount(count: number, maxCount: number): HeatmapColorLevel {
  if (!Number.isFinite(count) || count <= 0) {
    return 0;
  }
  if (!Number.isFinite(maxCount) || maxCount <= 1) {
    return 1;
  }
  const scaled = Math.ceil((count / maxCount) * 4);
  return Math.min(4, Math.max(1, scaled)) as HeatmapColorLevel;
}

function monthLabelForWeek(weekStart: string, previousWeekStart: string | null): string | null {
  const date = parseIsoDate(weekStart);
  if (!date) {
    return null;
  }
  if (previousWeekStart !== null) {
    const previous = parseIsoDate(previousWeekStart);
    if (
      previous &&
      previous.getMonth() === date.getMonth() &&
      previous.getFullYear() === date.getFullYear()
    ) {
      return null;
    }
  }
  return SHORT_MONTH_NAMES[date.getMonth()];
}

/**
 * Libellés de mois affichés au-dessus des colonnes : un libellé au premier
 * changement de mois, puis uniquement s'il reste au moins quatre semaines
 * d'écart avec le libellé suivant (les mois récents sont prioritaires).
 */
function computeMonthLabels(weekStarts: readonly string[]): (string | null)[] {
  const candidates = weekStarts.map((weekStart, index) =>
    monthLabelForWeek(weekStart, index > 0 ? weekStarts[index - 1] : null),
  );
  const labels: (string | null)[] = weekStarts.map(() => null);
  let nextKeptIndex = Number.POSITIVE_INFINITY;
  for (let index = weekStarts.length - 1; index >= 0; index -= 1) {
    const candidate = candidates[index];
    if (candidate !== null && nextKeptIndex - index >= MONTH_LABEL_MIN_GAP_WEEKS) {
      labels[index] = candidate;
      nextKeptIndex = index;
    }
  }
  return labels;
}

interface RawDayCounts {
  date: string;
  habits: number;
  tasks: number;
  count: number;
  isToday: boolean;
  isFuture: boolean;
}

/**
 * Construit une heatmap façon GitHub : une colonne par semaine (lundi en haut,
 * dimanche en bas) et une case par jour dont l'intensité reflète le nombre de
 * complétions enregistrées ce jour-là. Calcul purement local, sans réseau.
 * Les complétions sont dédoublonnées par occurrence et par jour.
 */
export function computeHeatmap({
  completions,
  today = new Date(),
  weeks = DEFAULT_HEATMAP_WEEKS,
  mode = 'all',
}: ComputeHeatmapInput): HeatmapSummary {
  const safeWeeks = normalizeWeeks(weeks);
  const normalizedMode: HeatmapMode = isHeatmapMode(mode) ? mode : 'all';
  const { startDate, endDate } = heatmapWindow(today, safeWeeks);

  const habitCounts = new Map<string, number>();
  const taskCounts = new Map<string, number>();
  const seen = new Set<string>();

  for (const completion of completions) {
    if (completion.itemType !== 'habit' && completion.itemType !== 'task') {
      continue;
    }
    const date = completion.completedOn;
    if (!isValidIsoDate(date) || date < startDate || date > endDate) {
      continue;
    }
    const key = `${completion.itemType}:${completion.itemId}:${date}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    const bucket = completion.itemType === 'habit' ? habitCounts : taskCounts;
    bucket.set(date, (bucket.get(date) ?? 0) + 1);
  }

  const countForMode = (habits: number, tasks: number): number => {
    if (normalizedMode === 'habits') {
      return habits;
    }
    if (normalizedMode === 'tasks') {
      return tasks;
    }
    return habits + tasks;
  };

  const weekStarts: string[] = [];
  for (let index = 0; index < safeWeeks; index += 1) {
    weekStarts.push(addDaysIso(startDate, index * 7));
  }

  const rawDays: RawDayCounts[] = [];
  for (const weekStart of weekStarts) {
    for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
      const date = addDaysIso(weekStart, dayIndex);
      const isFuture = date > endDate;
      const habits = isFuture ? 0 : (habitCounts.get(date) ?? 0);
      const tasks = isFuture ? 0 : (taskCounts.get(date) ?? 0);
      rawDays.push({
        date,
        habits,
        tasks,
        count: countForMode(habits, tasks),
        isToday: date === endDate,
        isFuture,
      });
    }
  }

  const maxCount = rawDays.reduce((max, day) => (day.count > max ? day.count : max), 0);
  const monthLabels = computeMonthLabels(weekStarts);

  const weeksOut: HeatmapWeek[] = [];
  const allDays: HeatmapDay[] = [];
  let totalCompletions = 0;
  let activeDays = 0;

  weekStarts.forEach((weekStart, weekIndex) => {
    const days: HeatmapDay[] = [];
    for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
      const raw = rawDays[weekIndex * 7 + dayIndex];
      const day: HeatmapDay = {
        date: raw.date,
        habitCount: raw.habits,
        taskCount: raw.tasks,
        count: raw.count,
        level: levelForCount(raw.count, maxCount),
        isToday: raw.isToday,
        isFuture: raw.isFuture,
      };
      days.push(day);
      allDays.push(day);
      if (!raw.isFuture) {
        totalCompletions += raw.count;
        if (raw.count > 0) {
          activeDays += 1;
        }
      }
    }
    weeksOut.push({
      startDate: weekStart,
      monthLabel: monthLabels[weekIndex],
      days,
    });
  });

  return {
    mode: normalizedMode,
    weeks: weeksOut,
    days: allDays,
    startDate,
    endDate,
    weekCount: safeWeeks,
    totalCompletions,
    activeDays,
    maxCount,
  };
}
