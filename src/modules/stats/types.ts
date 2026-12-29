export const HEATMAP_MODES = ['all', 'habits', 'tasks'] as const;
export type HeatmapMode = (typeof HEATMAP_MODES)[number];

export const HEATMAP_MODE_LABELS: Record<HeatmapMode, string> = {
  all: 'Tous',
  habits: 'Habitudes',
  tasks: 'Tâches',
};

/** Intensité de couleur d'une case : 0 = aucune complétion, 4 = maximum de la période. */
export type HeatmapColorLevel = 0 | 1 | 2 | 3 | 4;

export interface HeatmapCompletionSource {
  itemType: 'habit' | 'task';
  itemId: string;
  completedOn: string;
}

export interface HeatmapDay {
  /** Date locale AAAA-MM-JJ. */
  date: string;
  /** Nombre d'habitudes complétées ce jour-là (avant filtre de mode). */
  habitCount: number;
  /** Nombre de tâches complétées ce jour-là (avant filtre de mode). */
  taskCount: number;
  /** Nombre de complétions retenues selon le mode courant. */
  count: number;
  level: HeatmapColorLevel;
  isToday: boolean;
  /** Jour situé après aujourd'hui (fin de la semaine en cours). */
  isFuture: boolean;
}

export interface HeatmapWeek {
  /** Lundi de la semaine (date locale AAAA-MM-JJ). */
  startDate: string;
  /** Libellé court du mois lorsqu'il change par rapport à la semaine précédente. */
  monthLabel: string | null;
  /** Sept jours, du lundi au dimanche. */
  days: HeatmapDay[];
}

export interface HeatmapSummary {
  mode: HeatmapMode;
  weeks: HeatmapWeek[];
  /** Tous les jours affichés, dans l'ordre chronologique (semaines aplaties). */
  days: HeatmapDay[];
  startDate: string;
  endDate: string;
  weekCount: number;
  /** Total des complétions retenues sur la période (hors jours futurs). */
  totalCompletions: number;
  /** Nombre de jours comportant au moins une complétion retenue. */
  activeDays: number;
  /** Plus grand nombre de complétions retenues sur un jour de la période. */
  maxCount: number;
}
