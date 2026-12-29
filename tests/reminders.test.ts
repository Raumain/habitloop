import { describe, expect, test } from 'bun:test';

import {
  buildReminderIdentifier,
  describeDeliveryMode,
  isReminderIdentifier,
  parseReminderIdentifier,
  planHabitReminders,
  planReminders,
  planTaskReminder,
  resolveDeliveryMode,
  resolveHabitReminderTime,
  resolveTaskReminderTime,
} from '../src/modules/notifications/plan';
import type {
  ReminderCompletionSource,
  ReminderHabitSource,
  ReminderTaskSource,
} from '../src/modules/notifications/types';

// Mardi 29 décembre 2026, 10:00 heure locale.
const now = new Date(2026, 11, 29, 10, 0, 0, 0);

const fixedHabit: ReminderHabitSource = {
  id: 'h-sport',
  name: 'Sport',
  recurrenceType: 'daily',
  weekdays: [],
  monthlyDay: null,
  scheduleType: 'fixed_time',
  fixedTime: '07:30',
  reminderEnabled: true,
  reminderTime: null,
};

const dayHabit: ReminderHabitSource = {
  id: 'h-day',
  name: 'Lecture',
  recurrenceType: 'daily',
  weekdays: [],
  monthlyDay: null,
  scheduleType: 'day',
  fixedTime: null,
  reminderEnabled: true,
  reminderTime: '18:00',
};

const weeklyHabit: ReminderHabitSource = {
  id: 'h-weekly',
  name: 'Ménage',
  recurrenceType: 'weekly',
  weekdays: [2],
  monthlyDay: null,
  scheduleType: 'fixed_time',
  fixedTime: '09:00',
  reminderEnabled: true,
  reminderTime: null,
};

const monthlyHabit: ReminderHabitSource = {
  id: 'h-monthly',
  name: 'Bilan',
  recurrenceType: 'monthly',
  weekdays: [],
  monthlyDay: 31,
  scheduleType: 'fixed_time',
  fixedTime: '08:00',
  reminderEnabled: true,
  reminderTime: null,
};

const task: ReminderTaskSource = {
  id: 't-dentiste',
  name: 'Dentiste',
  dueDate: '2026-12-30',
  reminderEnabled: true,
  reminderTime: '14:00',
};

describe('heures de rappel effectives', () => {
  test('une habitude à heure fixe rappelle à son heure fixe', () => {
    expect(resolveHabitReminderTime(fixedHabit)).toBe('07:30');
    expect(resolveHabitReminderTime({ ...fixedHabit, reminderEnabled: false })).toBeNull();
  });

  test('une habitude sur la journée utilise son heure de rappel configurée', () => {
    expect(resolveHabitReminderTime(dayHabit)).toBe('18:00');
    expect(resolveHabitReminderTime({ ...dayHabit, reminderTime: null })).toBeNull();
  });

  test('une tâche utilise son heure de rappel quand elle est activée', () => {
    expect(resolveTaskReminderTime(task)).toBe('14:00');
    expect(resolveTaskReminderTime({ ...task, reminderEnabled: false })).toBeNull();
    expect(resolveTaskReminderTime({ ...task, reminderTime: '25:00' })).toBeNull();
  });
});

describe('identifiants de rappel', () => {
  test('compose et analyse un identifiant déterministe', () => {
    const identifier = buildReminderIdentifier('habit', 'h-1', '2026-12-30');
    expect(identifier).toBe('habitloop-reminder:habit:h-1:2026-12-30');
    expect(isReminderIdentifier(identifier)).toBe(true);
    expect(parseReminderIdentifier(identifier)).toEqual({
      kind: 'habit',
      itemId: 'h-1',
      isoDate: '2026-12-30',
    });
    expect(parseReminderIdentifier('autre:chose')).toBeNull();
    expect(parseReminderIdentifier('habitloop-reminder:task:t-1:pas-une-date')).toBeNull();
  });
});

describe('planHabitReminders', () => {
  test('programme une habitude quotidienne à heure fixe, sans le créneau passé du jour', () => {
    const planned = planHabitReminders(fixedHabit, { now, horizonDays: 3 });
    // Aujourd'hui 07:30 est passé : on commence demain.
    expect(planned.map((reminder) => reminder.isoDate)).toEqual([
      '2026-12-30',
      '2026-12-31',
    ]);
    const first = planned[0];
    expect(first?.triggerAt).toBe(new Date(2026, 11, 30, 7, 30, 0, 0).getTime());
    expect(first?.identifier).toBe('habitloop-reminder:habit:h-sport:2026-12-30');
    expect(first?.title).toBe('Sport');
    expect(first?.body).toBe('C’est l’heure de votre habitude.');
  });

  test('programme une habitude sur la journée à son heure de rappel, aujourd’hui inclus si à venir', () => {
    const planned = planHabitReminders(dayHabit, { now, horizonDays: 2 });
    expect(planned.map((reminder) => reminder.isoDate)).toEqual(['2026-12-29', '2026-12-30']);
    expect(planned[0]?.triggerAt).toBe(new Date(2026, 11, 29, 18, 0, 0, 0).getTime());
  });

  test('respecte les jours choisis d’une récurrence hebdomadaire', () => {
    // Le 29/12/2026 est un mardi : l'heure de 09:00 est passée, puis mardi suivant le 5 janvier.
    const planned = planHabitReminders(weeklyHabit, { now, horizonDays: 8 });
    expect(planned.map((reminder) => reminder.isoDate)).toEqual(['2027-01-05']);
  });

  test('applique le repli sur le dernier jour du mois pour une récurrence mensuelle', () => {
    const planned = planHabitReminders(monthlyHabit, { now, horizonDays: 65 });
    expect(planned.map((reminder) => reminder.isoDate)).toEqual([
      '2026-12-31',
      '2027-01-31',
      '2027-02-28',
    ]);
  });

  test('garantit la prochaine occurrence mensuelle même au-delà de l’horizon', () => {
    const firstOfMonth = new Date(2026, 11, 1, 10, 0, 0, 0);
    const planned = planHabitReminders(monthlyHabit, { now: firstOfMonth, horizonDays: 14 });
    expect(planned.map((reminder) => reminder.isoDate)).toEqual(['2026-12-31']);

    const lateDecember = new Date(2026, 11, 20, 10, 0, 0, 0);
    const nextMonth = planHabitReminders(
      { ...monthlyHabit, monthlyDay: 5 },
      { now: lateDecember, horizonDays: 14 },
    );
    expect(nextMonth.map((reminder) => reminder.isoDate)).toEqual(['2027-01-05']);
  });

  test('ne programme qu’une seule occurrence hors horizon pour une habitude mensuelle', () => {
    const firstOfMonth = new Date(2026, 11, 1, 10, 0, 0, 0);
    const planned = planHabitReminders(
      { ...monthlyHabit, monthlyDay: 1 },
      { now: firstOfMonth, horizonDays: 14 },
    );
    // 1er décembre (aujourd'hui, heure passée) puis 1er janvier uniquement.
    expect(planned.map((reminder) => reminder.isoDate)).toEqual(['2027-01-01']);
  });

  test('ne programme rien si le rappel est désactivé ou mal configuré', () => {
    expect(planHabitReminders({ ...fixedHabit, reminderEnabled: false }, { now })).toEqual([]);
    expect(planHabitReminders({ ...dayHabit, reminderTime: null }, { now })).toEqual([]);
    expect(planHabitReminders({ ...fixedHabit, fixedTime: '99:99' }, { now })).toEqual([]);
  });

  test('omet les jours déjà complétés', () => {
    const planned = planHabitReminders(fixedHabit, {
      now,
      horizonDays: 3,
      completedKeys: new Set(['habit:h-sport:2026-12-30']),
    });
    expect(planned.map((reminder) => reminder.isoDate)).toEqual(['2026-12-31']);
  });

  test('ignore un rappel déjà passé au moment de la planification', () => {
    const lateNow = new Date(2026, 11, 29, 23, 0, 0, 0);
    const planned = planHabitReminders(dayHabit, { now: lateNow, horizonDays: 2 });
    expect(planned.map((reminder) => reminder.isoDate)).toEqual(['2026-12-30']);
  });
});

describe('planTaskReminder', () => {
  test('programme un rappel unique le jour de l’échéance', () => {
    const planned = planTaskReminder(task, { now });
    expect(planned).toHaveLength(1);
    expect(planned[0]).toMatchObject({
      identifier: 'habitloop-reminder:task:t-dentiste:2026-12-30',
      kind: 'task',
      isoDate: '2026-12-30',
      triggerAt: new Date(2026, 11, 30, 14, 0, 0, 0).getTime(),
      title: 'Dentiste',
      body: 'C’est le moment de votre tâche.',
    });
  });

  test('ne programme rien si la tâche est déjà complétée, passée ou sans rappel', () => {
    expect(
      planTaskReminder(task, {
        now,
        completedKeys: new Set(['task:t-dentiste:2026-12-30']),
      }),
    ).toEqual([]);
    expect(planTaskReminder({ ...task, dueDate: '2026-12-28' }, { now })).toEqual([]);
    expect(planTaskReminder({ ...task, reminderEnabled: false }, { now })).toEqual([]);
    expect(planTaskReminder({ ...task, reminderTime: null }, { now })).toEqual([]);
  });

  test('ne programme pas une tâche due aujourd’hui dont l’heure est passée', () => {
    const lateNow = new Date(2026, 11, 29, 15, 0, 0, 0);
    const planned = planTaskReminder({ ...task, dueDate: '2026-12-29' }, { now: lateNow });
    expect(planned).toEqual([]);
  });
});

describe('planReminders', () => {
  test('agrège habitudes et tâches triées par échéance et exclut les complétées', () => {
    const completions: ReminderCompletionSource[] = [
      { itemType: 'task', itemId: 't-dentiste', completedOn: '2026-12-30' },
    ];
    const planned = planReminders({
      habits: [fixedHabit, dayHabit],
      tasks: [task],
      completions,
      now,
      horizonDays: 2,
    });
    expect(planned.map((reminder) => reminder.identifier)).toEqual([
      'habitloop-reminder:habit:h-day:2026-12-29',
      'habitloop-reminder:habit:h-sport:2026-12-30',
      'habitloop-reminder:habit:h-day:2026-12-30',
    ]);
  });
});

describe('mode de livraison des alarmes', () => {
  test('bascule en inexact quand l’alarme exacte n’est pas disponible', () => {
    expect(resolveDeliveryMode(true)).toBe('exact');
    expect(resolveDeliveryMode(false)).toBe('inexact');
    expect(describeDeliveryMode('exact')).toContain('Alarmes exactes disponibles');
    expect(describeDeliveryMode('inexact')).toContain('inexact');
  });
});
