import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_HEATMAP_WEEKS,
  computeHeatmap,
  heatmapWindow,
  levelForCount,
} from '../src/modules/stats/compute';
import type { HeatmapCompletionSource, HeatmapSummary } from '../src/modules/stats/types';

// Mardi 29 décembre 2026 (heure locale de l'appareil).
const TODAY = new Date(2026, 11, 29, 10, 0, 0);

function habitDone(id: string, ...dates: string[]): HeatmapCompletionSource[] {
  return dates.map((completedOn) => ({
    itemType: 'habit' as const,
    itemId: id,
    completedOn,
  }));
}

function taskDone(id: string, ...dates: string[]): HeatmapCompletionSource[] {
  return dates.map((completedOn) => ({
    itemType: 'task' as const,
    itemId: id,
    completedOn,
  }));
}

function findDay(summary: HeatmapSummary, date: string) {
  return summary.days.find((day) => day.date === date) ?? null;
}

describe('fenêtre et grille de la heatmap', () => {
  test('la fenêtre par défaut couvre 20 semaines et se termine aujourd’hui', () => {
    expect(DEFAULT_HEATMAP_WEEKS).toBe(20);
    expect(heatmapWindow(TODAY)).toEqual({
      startDate: '2026-08-17',
      endDate: '2026-12-29',
    });
    expect(heatmapWindow(TODAY, 2)).toEqual({
      startDate: '2026-12-21',
      endDate: '2026-12-29',
    });
    expect(heatmapWindow(TODAY, 1)).toEqual({
      startDate: '2026-12-28',
      endDate: '2026-12-29',
    });
  });

  test('retourne des semaines du lundi au dimanche sans activité', () => {
    const summary = computeHeatmap({ completions: [], today: TODAY });

    expect(summary.mode).toBe('all');
    expect(summary.weekCount).toBe(DEFAULT_HEATMAP_WEEKS);
    expect(summary.weeks).toHaveLength(DEFAULT_HEATMAP_WEEKS);
    expect(summary.days).toHaveLength(DEFAULT_HEATMAP_WEEKS * 7);
    expect(summary.weeks.every((week) => week.days.length === 7)).toBe(true);
    expect(summary.startDate).toBe('2026-08-17');
    expect(summary.endDate).toBe('2026-12-29');
    expect(summary.totalCompletions).toBe(0);
    expect(summary.activeDays).toBe(0);
    expect(summary.maxCount).toBe(0);

    for (const week of summary.weeks) {
      expect(week.startDate).toBe(week.days[0].date);
      for (const day of week.days) {
        expect(day.count).toBe(0);
        expect(day.level).toBe(0);
        expect(day.habitCount).toBe(0);
        expect(day.taskCount).toBe(0);
      }
    }
  });

  test('aligne les semaines sur le lundi et marque aujourd’hui et les jours futurs', () => {
    const summary = computeHeatmap({ completions: [], today: TODAY });
    const lastWeek = summary.weeks[summary.weeks.length - 1];

    // Le 28 décembre 2026 est un lundi.
    expect(lastWeek.startDate).toBe('2026-12-28');
    expect(lastWeek.days.map((day) => day.date)).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
    expect(lastWeek.days.filter((day) => day.isToday).map((day) => day.date)).toEqual([
      '2026-12-29',
    ]);
    expect(lastWeek.days.filter((day) => day.isFuture).map((day) => day.date)).toEqual([
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
    expect(summary.days.filter((day) => day.isToday)).toHaveLength(1);
  });

  test('libelle les mois sans chevauchement, en priorisant les plus récents', () => {
    const short = computeHeatmap({ completions: [], today: TODAY, weeks: 6 });

    // Semaines : 23 nov., 30 nov., 7 déc., 14 déc., 21 déc., 28 déc.
    // Les 23 nov. sont trop proches des 7 déc. : seul « déc. » est affiché.
    expect(short.weeks.map((week) => week.startDate)).toEqual([
      '2026-11-23',
      '2026-11-30',
      '2026-12-07',
      '2026-12-14',
      '2026-12-21',
      '2026-12-28',
    ]);
    expect(short.weeks.map((week) => week.monthLabel)).toEqual([
      null,
      null,
      'déc.',
      null,
      null,
      null,
    ]);

    // Sur 20 semaines (17 août → 29 décembre), les libellés sont espacés d'au moins 4 semaines.
    const long = computeHeatmap({ completions: [], today: TODAY });
    const labeled = long.weeks
      .map((week, index) => ({ index, label: week.monthLabel }))
      .filter((entry): entry is { index: number; label: string } => entry.label !== null);
    expect(labeled.map((entry) => entry.label)).toEqual(['sept.', 'oct.', 'nov.', 'déc.']);
    for (let index = 1; index < labeled.length; index += 1) {
      expect(labeled[index].index - labeled[index - 1].index).toBeGreaterThanOrEqual(4);
    }
  });
});

describe('comptage des complétions par jour', () => {
  const completions: HeatmapCompletionSource[] = [
    ...habitDone('h-eau', '2026-12-29'),
    ...habitDone('h-lecture', '2026-12-29'),
    ...taskDone('t-dentiste', '2026-12-29'),
    ...habitDone('h-eau', '2026-12-28'),
    ...taskDone('t-rendez-vous', '2026-12-20'),
  ];

  test('chaque jour reflète les complétions enregistrées ce jour-là', () => {
    const summary = computeHeatmap({ completions, today: TODAY });

    expect(summary.totalCompletions).toBe(5);
    expect(summary.activeDays).toBe(3);
    expect(summary.maxCount).toBe(3);

    expect(findDay(summary, '2026-12-29')).toMatchObject({
      habitCount: 2,
      taskCount: 1,
      count: 3,
      level: 4,
      isToday: true,
      isFuture: false,
    });
    expect(findDay(summary, '2026-12-28')).toMatchObject({
      habitCount: 1,
      taskCount: 0,
      count: 1,
      level: 2,
    });
    expect(findDay(summary, '2026-12-20')).toMatchObject({
      habitCount: 0,
      taskCount: 1,
      count: 1,
      level: 2,
    });
    expect(findDay(summary, '2026-12-27')).toMatchObject({ count: 0, level: 0 });
  });

  test('bascule sur les habitudes seules', () => {
    const summary = computeHeatmap({ completions, today: TODAY, mode: 'habits' });

    expect(summary.mode).toBe('habits');
    expect(summary.totalCompletions).toBe(3);
    expect(summary.activeDays).toBe(2);
    expect(summary.maxCount).toBe(2);

    // Les compteurs bruts par type restent disponibles pour le détail.
    expect(findDay(summary, '2026-12-29')).toMatchObject({
      habitCount: 2,
      taskCount: 1,
      count: 2,
      level: 4,
    });
    expect(findDay(summary, '2026-12-28')).toMatchObject({ count: 1, level: 2 });
    expect(findDay(summary, '2026-12-20')).toMatchObject({ count: 0, level: 0 });
  });

  test('bascule sur les tâches seules', () => {
    const summary = computeHeatmap({ completions, today: TODAY, mode: 'tasks' });

    expect(summary.mode).toBe('tasks');
    expect(summary.totalCompletions).toBe(2);
    expect(summary.activeDays).toBe(2);
    expect(summary.maxCount).toBe(1);

    expect(findDay(summary, '2026-12-29')).toMatchObject({
      habitCount: 2,
      taskCount: 1,
      count: 1,
      level: 1,
    });
    expect(findDay(summary, '2026-12-28')).toMatchObject({ count: 0, level: 0 });
    expect(findDay(summary, '2026-12-20')).toMatchObject({ count: 1, level: 1 });
  });

  test('dédoublonne une même occurrence complétée deux fois le même jour', () => {
    const summary = computeHeatmap({
      completions: [
        ...habitDone('h-eau', '2026-12-29'),
        ...habitDone('h-eau', '2026-12-29'),
        ...taskDone('h-eau', '2026-12-29'),
      ],
      today: TODAY,
    });

    expect(findDay(summary, '2026-12-29')).toMatchObject({
      habitCount: 1,
      taskCount: 1,
      count: 2,
    });
    expect(summary.totalCompletions).toBe(2);
  });

  test('conserve l’historique des habitudes supprimées', () => {
    // La suppression d'une habitude conserve ses lignes de complétion :
    // elles continuent d'alimenter la heatmap comme les autres.
    const summary = computeHeatmap({
      completions: habitDone('h-supprimee', '2026-12-15', '2026-12-29'),
      today: TODAY,
    });

    expect(findDay(summary, '2026-12-15')).toMatchObject({ count: 1 });
    expect(findDay(summary, '2026-12-29')).toMatchObject({ count: 1 });
    expect(summary.totalCompletions).toBe(2);
    expect(summary.activeDays).toBe(2);
  });

  test('ignore les dates hors période, futures ou invalides', () => {
    const summary = computeHeatmap({
      completions: [
        ...habitDone('h-eau', '2026-08-16'), // veille du début de période
        ...habitDone('h-eau', '2026-12-29'), // aujourd'hui
        ...habitDone('h-eau', '2026-12-30'), // futur
        ...habitDone('h-eau', '2026-02-30'), // date inexistante
        ...habitDone('h-eau', 'pas-une-date'),
      ],
      today: TODAY,
    });

    expect(summary.totalCompletions).toBe(1);
    expect(summary.activeDays).toBe(1);
    expect(findDay(summary, '2026-12-29')).toMatchObject({ count: 1 });
    expect(findDay(summary, '2026-12-30')).toMatchObject({
      count: 0,
      level: 0,
      isFuture: true,
    });
    expect(findDay(summary, '2026-08-16')).toBeNull();
  });

  test('inclut la complétion du premier jour de la période', () => {
    const summary = computeHeatmap({
      completions: habitDone('h-eau', '2026-08-17'),
      today: TODAY,
    });

    expect(summary.startDate).toBe('2026-08-17');
    // Une seule complétion sur la période reste au niveau 1 (intensité minimale active).
    expect(findDay(summary, '2026-08-17')).toMatchObject({ count: 1, level: 1 });
    expect(summary.totalCompletions).toBe(1);
    expect(summary.activeDays).toBe(1);
  });
});

describe('intensité relative des cases', () => {
  test('convertit un nombre en niveau 0 à 4', () => {
    expect(levelForCount(0, 4)).toBe(0);
    expect(levelForCount(1, 4)).toBe(1);
    expect(levelForCount(2, 4)).toBe(2);
    expect(levelForCount(3, 4)).toBe(3);
    expect(levelForCount(4, 4)).toBe(4);
    expect(levelForCount(5, 4)).toBe(4);
    expect(levelForCount(1, 1)).toBe(1);
    expect(levelForCount(0, 0)).toBe(0);
  });

  test('le jour le plus actif de la période atteint le niveau 4', () => {
    const summary = computeHeatmap({
      completions: [
        ...habitDone('h1', '2026-12-29'),
        ...habitDone('h2', '2026-12-29'),
        ...habitDone('h3', '2026-12-29'),
        ...habitDone('h4', '2026-12-29'),
        ...habitDone('h5', '2026-12-28'),
      ],
      today: TODAY,
    });

    expect(findDay(summary, '2026-12-29')?.level).toBe(4);
    expect(findDay(summary, '2026-12-28')?.level).toBe(1);
  });
});
