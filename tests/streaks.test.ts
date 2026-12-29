import { describe, expect, test } from 'bun:test';

import { computeStreakSummary } from '../src/modules/streaks/compute';
import type {
  StreakCompletionSource,
  StreakHabitSource,
  StreakTaskSource,
} from '../src/modules/streaks/types';

// Mardi 29 décembre 2026 (heure locale de l'appareil).
const TODAY = new Date(2026, 11, 29, 10, 0, 0);

function at(year: number, month: number, day: number, hour = 12): number {
  return new Date(year, month - 1, day, hour, 0, 0, 0).getTime();
}

function habit(
  overrides: Partial<StreakHabitSource> & { id: string },
): StreakHabitSource {
  return {
    name: overrides.id,
    recurrenceType: 'daily',
    weekdays: [],
    monthlyDay: null,
    createdAt: at(2026, 12, 25),
    deletedAt: null,
    ...overrides,
  };
}

function task(overrides: Partial<StreakTaskSource> & { id: string }): StreakTaskSource {
  return {
    name: overrides.id,
    dueDate: '2026-12-29',
    createdAt: at(2026, 12, 29),
    deletedAt: null,
    ...overrides,
  };
}

function habitDone(id: string, ...dates: string[]): StreakCompletionSource[] {
  return dates.map((completedOn) => ({
    itemType: 'habit' as const,
    itemId: id,
    completedOn,
  }));
}

function taskDone(id: string, ...dates: string[]): StreakCompletionSource[] {
  return dates.map((completedOn) => ({
    itemType: 'task' as const,
    itemId: id,
    completedOn,
  }));
}

describe('série globale de journées complètes', () => {
  test('retourne zéro sans historique', () => {
    const summary = computeStreakSummary({ habits: [], tasks: [], completions: [], today: TODAY });
    expect(summary).toEqual({
      global: {
        current: 0,
        best: 0,
        todayDue: 0,
        todayCompleted: 0,
        todayComplete: false,
        hasHistory: false,
      },
      habits: [],
    });
  });

  test('progresse pour chaque journée complète consécutive', () => {
    const summary = computeStreakSummary({
      habits: [habit({ id: 'h-eau', name: 'Boire de l’eau', createdAt: at(2026, 12, 25) })],
      tasks: [],
      completions: habitDone(
        'h-eau',
        '2026-12-25',
        '2026-12-26',
        '2026-12-27',
        '2026-12-28',
        '2026-12-29',
      ),
      today: TODAY,
    });

    expect(summary.global).toEqual({
      current: 5,
      best: 5,
      todayDue: 1,
      todayCompleted: 1,
      todayComplete: true,
      hasHistory: true,
    });
    expect(summary.habits[0]).toEqual({
      habitId: 'h-eau',
      habitName: 'Boire de l’eau',
      current: 5,
      best: 5,
      deleted: false,
    });
  });

  test('s’interrompt sur une journée incomplète', () => {
    const summary = computeStreakSummary({
      habits: [habit({ id: 'h-eau', createdAt: at(2026, 12, 25) })],
      tasks: [],
      completions: habitDone('h-eau', '2026-12-25', '2026-12-26', '2026-12-28', '2026-12-29'),
      today: TODAY,
    });

    expect(summary.global.current).toBe(2);
    expect(summary.global.best).toBe(2);
    expect(summary.global.todayComplete).toBe(true);
    expect(summary.habits[0].current).toBe(2);
    expect(summary.habits[0].best).toBe(2);
  });

  test('la journée en cours incomplète ne casse pas encore la série', () => {
    const summary = computeStreakSummary({
      habits: [habit({ id: 'h-eau', createdAt: at(2026, 12, 25) })],
      tasks: [],
      completions: habitDone('h-eau', '2026-12-26', '2026-12-27', '2026-12-28'),
      today: TODAY,
    });

    expect(summary.global.current).toBe(3);
    expect(summary.global.best).toBe(3);
    expect(summary.global.todayComplete).toBe(false);
    expect(summary.global.todayDue).toBe(1);
    expect(summary.global.todayCompleted).toBe(0);
    expect(summary.habits[0].current).toBe(3);
  });

  test('hier manqué fait tomber la série à zéro même si aujourd’hui est en cours', () => {
    const summary = computeStreakSummary({
      habits: [habit({ id: 'h-eau', createdAt: at(2026, 12, 25) })],
      tasks: [],
      completions: habitDone('h-eau', '2026-12-25', '2026-12-26', '2026-12-27'),
      today: TODAY,
    });

    expect(summary.global.current).toBe(0);
    expect(summary.global.best).toBe(3);
  });

  test('une journée sans rien de dû compte comme complète et prolonge la série', () => {
    // Habitude hebdomadaire le mercredi, créée le lundi 21, faite le mercredi 23.
    // Les 21, 22, 24 et 25 n'ont rien de dû : journées complètes.
    const summary = computeStreakSummary({
      habits: [
        habit({
          id: 'h-sport',
          recurrenceType: 'weekly',
          weekdays: [3],
          createdAt: at(2026, 12, 21),
        }),
      ],
      tasks: [],
      completions: habitDone('h-sport', '2026-12-23'),
      today: new Date(2026, 11, 25, 10, 0, 0),
    });

    expect(summary.global.current).toBe(5);
    expect(summary.global.best).toBe(5);
    expect(summary.habits[0].current).toBe(1);
    expect(summary.habits[0].best).toBe(1);
  });

  test('une tâche à échéance ce jour-là doit être cochée pour compléter la journée', () => {
    const base = {
      habits: [habit({ id: 'h-eau', createdAt: at(2026, 12, 29) })],
      tasks: [task({ id: 't-dentiste', dueDate: '2026-12-29', createdAt: at(2026, 12, 29) })],
      today: TODAY,
    };

    const partial = computeStreakSummary({
      ...base,
      completions: habitDone('h-eau', '2026-12-29'),
    });
    expect(partial.global.todayDue).toBe(2);
    expect(partial.global.todayCompleted).toBe(1);
    expect(partial.global.todayComplete).toBe(false);
    expect(partial.global.current).toBe(0);
    expect(partial.global.best).toBe(0);

    const full = computeStreakSummary({
      ...base,
      completions: [...habitDone('h-eau', '2026-12-29'), ...taskDone('t-dentiste', '2026-12-29')],
    });
    expect(full.global.todayDue).toBe(2);
    expect(full.global.todayCompleted).toBe(2);
    expect(full.global.todayComplete).toBe(true);
    expect(full.global.current).toBe(1);
  });

  test('une tâche non faite à sa date d’échéance rend cette journée incomplète', () => {
    const summary = computeStreakSummary({
      habits: [],
      tasks: [task({ id: 't-dentiste', dueDate: '2026-12-28', createdAt: at(2026, 12, 27) })],
      completions: [],
      today: TODAY,
    });

    // 27 : rien de dû → complète ; 28 : tâche manquée ; 29 : rien de dû → complète.
    expect(summary.global.current).toBe(1);
    expect(summary.global.best).toBe(1);
    expect(summary.global.todayDue).toBe(0);
    expect(summary.global.todayComplete).toBe(true);
  });

  test('une tâche supprimée conserve son manquement passé dans l’historique', () => {
    const summary = computeStreakSummary({
      habits: [habit({ id: 'h-eau', createdAt: at(2026, 12, 25) })],
      tasks: [
        task({
          id: 't-manquee',
          dueDate: '2026-12-26',
          createdAt: at(2026, 12, 25),
          deletedAt: at(2026, 12, 29, 9),
        }),
      ],
      completions: habitDone(
        'h-eau',
        '2026-12-25',
        '2026-12-26',
        '2026-12-27',
        '2026-12-28',
        '2026-12-29',
      ),
      today: TODAY,
    });

    // Le 26 reste manqué malgré la suppression de la tâche le 29.
    expect(summary.global.current).toBe(3);
    expect(summary.global.best).toBe(3);
    expect(summary.global.todayDue).toBe(1);
    expect(summary.global.todayComplete).toBe(true);
  });

  test('une tâche supprimée avant son échéance n’est plus due', () => {
    const summary = computeStreakSummary({
      habits: [],
      tasks: [
        task({
          id: 't-abandonnee',
          dueDate: '2026-12-29',
          createdAt: at(2026, 12, 27),
          deletedAt: at(2026, 12, 28, 9),
        }),
      ],
      completions: [],
      today: TODAY,
    });

    // 27 : rien de dû ; 28 : tâche supprimée ce jour-là (plus due) ; 29 : plus due.
    expect(summary.global.current).toBe(3);
    expect(summary.global.todayDue).toBe(0);
    expect(summary.global.todayComplete).toBe(true);
  });

  test('une tâche supprimée ne compte plus dans la série, sa restauration la réactive', () => {
    const completions = taskDone('t-faite', '2026-12-28');

    const deleted = computeStreakSummary({
      habits: [],
      tasks: [
        task({
          id: 't-faite',
          dueDate: '2026-12-28',
          createdAt: at(2026, 12, 27),
          deletedAt: at(2026, 12, 29, 9),
        }),
      ],
      completions,
      today: TODAY,
    });
    // Le 27 est vide (complet), le 28 devient manqué sans sa complétion, le 29 est complet.
    expect(deleted.global.current).toBe(1);
    expect(deleted.global.best).toBe(1);

    const restored = computeStreakSummary({
      habits: [],
      tasks: [
        task({
          id: 't-faite',
          dueDate: '2026-12-28',
          createdAt: at(2026, 12, 27),
          deletedAt: null,
        }),
      ],
      completions,
      today: TODAY,
    });
    expect(restored.global.current).toBe(3);
    expect(restored.global.best).toBe(3);
  });
});

describe('série par habitude', () => {
  test('ne compte que les jours planifiés et ignore les jours non planifiés', () => {
    // Habitude lundi/mercredi/vendredi créée le lundi 21 ; manquée le vendredi 25.
    const summary = computeStreakSummary({
      habits: [
        habit({
          id: 'h-sport',
          recurrenceType: 'weekly',
          weekdays: [1, 3, 5],
          createdAt: at(2026, 12, 21),
        }),
      ],
      tasks: [],
      completions: habitDone('h-sport', '2026-12-21', '2026-12-23', '2026-12-28'),
      today: TODAY,
    });

    expect(summary.habits[0]).toEqual({
      habitId: 'h-sport',
      habitName: 'h-sport',
      current: 1,
      best: 2,
      deleted: false,
    });
    // Côté global, le 25 manqué coupe la série après 21-24, puis 26-29 repartent.
    expect(summary.global.current).toBe(4);
    expect(summary.global.best).toBe(4);
  });

  test('un jour non planifié aujourd’hui est neutre et la série reste intacte', () => {
    const summary = computeStreakSummary({
      habits: [
        habit({
          id: 'h-lundi',
          recurrenceType: 'weekly',
          weekdays: [1],
          createdAt: at(2026, 12, 21),
        }),
      ],
      tasks: [],
      completions: habitDone('h-lundi', '2026-12-21', '2026-12-28'),
      today: TODAY,
    });

    expect(summary.habits[0].current).toBe(2);
    expect(summary.habits[0].best).toBe(2);
    expect(summary.global.current).toBe(9);
  });

  test('aujourd’hui planifié mais pas encore fait ne casse pas la série', () => {
    // Habitude hebdomadaire le mardi, faite le mardi 22, pas encore faite le 29.
    const summary = computeStreakSummary({
      habits: [
        habit({
          id: 'h-mardi',
          recurrenceType: 'weekly',
          weekdays: [2],
          createdAt: at(2026, 12, 22),
        }),
      ],
      tasks: [],
      completions: habitDone('h-mardi', '2026-12-22'),
      today: TODAY,
    });

    expect(summary.habits[0].current).toBe(1);
    expect(summary.habits[0].best).toBe(1);
    expect(summary.global.todayComplete).toBe(false);
    expect(summary.global.current).toBe(7);
  });

  test('une récurrence mensuelle avec repli sur le dernier jour du mois compte ses jours dus', () => {
    // Jour 31 : dû le 31 janvier puis le 28 février 2027.
    const summary = computeStreakSummary({
      habits: [
        habit({
          id: 'h-bilan',
          recurrenceType: 'monthly',
          monthlyDay: 31,
          createdAt: at(2027, 1, 1),
        }),
      ],
      tasks: [],
      completions: habitDone('h-bilan', '2027-01-31', '2027-02-28'),
      today: new Date(2027, 2, 1, 10, 0, 0),
    });

    expect(summary.habits[0].current).toBe(2);
    expect(summary.habits[0].best).toBe(2);
  });

  test('une habitude supprimée ne compte plus dans les séries, sa restauration les réactive', () => {
    const completions = habitDone(
      'h-supprimee',
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
      '2026-12-28',
    );

    const deleted = computeStreakSummary({
      habits: [
        habit({
          id: 'h-supprimee',
          name: 'Lecture',
          createdAt: at(2026, 12, 25),
          deletedAt: at(2026, 12, 29, 9),
        }),
      ],
      tasks: [],
      completions,
      today: TODAY,
    });

    expect(deleted.habits[0]).toEqual({
      habitId: 'h-supprimee',
      habitName: 'Lecture',
      current: 0,
      best: 0,
      deleted: true,
    });
    // Les jours 25-28 restent dus donc manqués ; le 29 (jour de suppression) est complet.
    expect(deleted.global.current).toBe(1);
    expect(deleted.global.best).toBe(1);
    expect(deleted.global.todayDue).toBe(0);
    expect(deleted.global.todayComplete).toBe(true);

    const restored = computeStreakSummary({
      habits: [
        habit({
          id: 'h-supprimee',
          name: 'Lecture',
          createdAt: at(2026, 12, 25),
          deletedAt: null,
        }),
      ],
      tasks: [],
      completions,
      today: TODAY,
    });

    expect(restored.habits[0]).toEqual({
      habitId: 'h-supprimee',
      habitName: 'Lecture',
      current: 4,
      best: 4,
      deleted: false,
    });
    expect(restored.global.current).toBe(4);
    expect(restored.global.best).toBe(4);
  });

  test('un manquement avant suppression reste compté dans la série', () => {
    const summary = computeStreakSummary({
      habits: [
        habit({
          id: 'h-supprimee',
          createdAt: at(2026, 12, 25),
          deletedAt: at(2026, 12, 29, 9),
        }),
      ],
      tasks: [],
      completions: habitDone('h-supprimee', '2026-12-25', '2026-12-27', '2026-12-28'),
      today: TODAY,
    });

    // Toutes les complétions de l'habitude supprimée sont ignorées : 25-28 manqués, 29 complet.
    expect(summary.habits[0].current).toBe(0);
    expect(summary.habits[0].best).toBe(0);
    expect(summary.global.current).toBe(1);
    expect(summary.global.best).toBe(1);
  });

  test('trie les habitudes actives avant les habitudes supprimées', () => {
    const summary = computeStreakSummary({
      habits: [
        habit({ id: 'h-supprimee', createdAt: at(2026, 12, 25), deletedAt: at(2026, 12, 26) }),
        habit({ id: 'h-active', createdAt: at(2026, 12, 27) }),
      ],
      tasks: [],
      completions: habitDone('h-active', '2026-12-27', '2026-12-28', '2026-12-29'),
      today: TODAY,
    });

    expect(summary.habits.map((entry) => entry.habitId)).toEqual(['h-active', 'h-supprimee']);
    expect(summary.habits[0].current).toBe(3);
    expect(summary.habits[1].current).toBe(0);
  });
});
