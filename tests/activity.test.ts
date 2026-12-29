import { describe, expect, test } from 'bun:test';

import { filterActiveCompletions } from '../src/modules/completions/active';
import { computeGamificationSummary } from '../src/modules/gamification/xp';
import { computeHeatmap } from '../src/modules/stats/compute';
import type { XpCompletionSource } from '../src/modules/gamification/types';

const TODAY = new Date(2026, 11, 29, 10, 0, 0);

function habitItem(id: string, deletedAt: number | null = null) {
  return { id, deletedAt };
}

function taskItem(id: string, deletedAt: number | null = null) {
  return { id, deletedAt };
}

function habitCompletion(id: string, completedOn = '2026-12-29'): XpCompletionSource {
  return { itemType: 'habit', itemId: id, completedOn, completedAt: 100 };
}

function taskCompletion(id: string, completedOn = '2026-12-29'): XpCompletionSource {
  return { itemType: 'task', itemId: id, completedOn, completedAt: 200 };
}

describe('filtrage des complétions actives', () => {
  test('exclut les complétions des entrées supprimées et des entrées inconnues', () => {
    const completions = [
      habitCompletion('h-active'),
      habitCompletion('h-deleted'),
      taskCompletion('t-active'),
      taskCompletion('t-deleted'),
      habitCompletion('h-inconnue'),
    ];
    const active = filterActiveCompletions(completions, {
      habits: [habitItem('h-active'), habitItem('h-deleted', 500)],
      tasks: [taskItem('t-active'), taskItem('t-deleted', 600)],
    });

    expect(active.map((completion) => `${completion.itemType}:${completion.itemId}`)).toEqual([
      'habit:h-active',
      'task:t-active',
    ]);
  });

  test('annuler la suppression réactive toutes les complétions de l’entrée', () => {
    const completions = [habitCompletion('h-1', '2026-12-28'), habitCompletion('h-1')];
    const items = { habits: [habitItem('h-1', 500)], tasks: [] };

    expect(filterActiveCompletions(completions, items)).toHaveLength(0);

    items.habits[0].deletedAt = null;
    expect(filterActiveCompletions(completions, items)).toHaveLength(2);
  });
});

describe('recalcul de l’XP après suppression et annulation', () => {
  test('supprimer une habitude complétée retire son XP et peut faire redescendre de niveau', () => {
    const habitCompletions = Array.from({ length: 10 }, (_, index) =>
      habitCompletion(`h-${index}`),
    );
    const items = {
      habits: habitCompletions.map((completion) => habitItem(completion.itemId)),
      tasks: [],
    };

    const before = computeGamificationSummary(filterActiveCompletions(habitCompletions, items));
    expect(before.totalXp).toBe(10 * 10);
    expect(before.level).toBe(2);

    // Suppression d'une habitude déjà complétée : 90 XP restants → niveau 1.
    items.habits[0].deletedAt = 1_000;
    const afterDelete = computeGamificationSummary(
      filterActiveCompletions(habitCompletions, items),
    );
    expect(afterDelete.habitCompletions).toBe(9);
    expect(afterDelete.totalXp).toBe(90);
    expect(afterDelete.level).toBe(1);

    // Annulation de la suppression : l'élément et son XP reviennent.
    items.habits[0].deletedAt = null;
    const afterUndo = computeGamificationSummary(filterActiveCompletions(habitCompletions, items));
    expect(afterUndo).toEqual(before);
  });

  test('supprimer une tâche complétée retire 5 XP, une tâche incomplète n’a aucun impact', () => {
    const completions = [
      habitCompletion('h-1', '2026-12-28'),
      habitCompletion('h-1', '2026-12-29'),
      taskCompletion('t-completee'),
    ];
    const items = {
      habits: [habitItem('h-1')],
      tasks: [taskItem('t-completee'), taskItem('t-incomplete')],
    };

    expect(computeGamificationSummary(filterActiveCompletions(completions, items)).totalXp).toBe(25);

    // Supprimer la tâche incomplète ne change rien à l'XP.
    items.tasks[1].deletedAt = 1_000;
    expect(computeGamificationSummary(filterActiveCompletions(completions, items)).totalXp).toBe(25);

    // Supprimer la tâche complétée retire ses 5 XP.
    items.tasks[0].deletedAt = 1_000;
    const withoutTask = computeGamificationSummary(filterActiveCompletions(completions, items));
    expect(withoutTask.taskCompletions).toBe(0);
    expect(withoutTask.totalXp).toBe(20);

    // Annuler la suppression restaure ses 5 XP.
    items.tasks[0].deletedAt = null;
    expect(computeGamificationSummary(filterActiveCompletions(completions, items)).totalXp).toBe(25);
  });
});

describe('recalcul de la heatmap après suppression et annulation', () => {
  test('les complétions supprimées sortent de la heatmap puis y reviennent après annulation', () => {
    const completions = [habitCompletion('h-1'), taskCompletion('t-1')];
    const items = {
      habits: [habitItem('h-1')],
      tasks: [taskItem('t-1')],
    };

    const dayCount = () => {
      const summary = computeHeatmap({
        completions: filterActiveCompletions(completions, items),
        today: TODAY,
      });
      return summary.days.find((day) => day.date === '2026-12-29')?.count ?? -1;
    };

    expect(dayCount()).toBe(2);

    items.habits[0].deletedAt = 1_000;
    expect(dayCount()).toBe(1);

    items.habits[0].deletedAt = null;
    expect(dayCount()).toBe(2);
  });
});
