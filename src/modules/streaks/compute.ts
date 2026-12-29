import { isHabitDueOnDate } from '../habits/schedule';
import { isValidIsoDate, parseIsoDate, toLocalIsoDate } from '../tasks/validation';
import type {
  GlobalStreakSummary,
  HabitStreakSummary,
  StreakCompletionSource,
  StreakHabitSource,
  StreakItemType,
  StreakSummary,
  StreakTaskSource,
} from './types';

// Garde-fou : l'historique d'une application personnelle ne remonte pas au-delà
// d'un siècle, ce qui borne les boucles jour par jour.
const MAX_HISTORY_DAYS = 36600;

export interface ComputeStreakSummaryInput {
  habits: readonly StreakHabitSource[];
  tasks: readonly StreakTaskSource[];
  completions: readonly StreakCompletionSource[];
  today?: Date;
}

interface PreparedHabit {
  source: StreakHabitSource;
  createdOn: string;
  deletedOn: string | null;
}

interface PreparedTask {
  source: StreakTaskSource;
  createdOn: string;
  deletedOn: string | null;
}

interface DayStats {
  due: number;
  completed: number;
  complete: boolean;
}

function addDaysIso(iso: string, days: number): string {
  const date = parseIsoDate(iso);
  if (!date) {
    return iso;
  }
  date.setDate(date.getDate() + days);
  return toLocalIsoDate(date);
}

function completionKey(itemType: StreakItemType, itemId: string, completedOn: string): string {
  return `${itemType}:${itemId}:${completedOn}`;
}

function localDay(timestamp: number): string {
  return toLocalIsoDate(new Date(timestamp));
}

function prepareHabit(source: StreakHabitSource): PreparedHabit {
  return {
    source,
    createdOn: localDay(source.createdAt),
    deletedOn: source.deletedAt === null ? null : localDay(source.deletedAt),
  };
}

function prepareTask(source: StreakTaskSource): PreparedTask {
  return {
    source,
    createdOn: localDay(source.createdAt),
    deletedOn: source.deletedAt === null ? null : localDay(source.deletedAt),
  };
}

/**
 * Une entrée n'est due que le jour de sa création et avant sa suppression
 * (exclue dès le jour de sa suppression).
 */
function isActiveOn(
  item: { createdOn: string; deletedOn: string | null },
  isoDate: string,
): boolean {
  if (isoDate < item.createdOn) {
    return false;
  }
  if (item.deletedOn !== null && isoDate >= item.deletedOn) {
    return false;
  }
  return true;
}

function isHabitDueIso(habit: PreparedHabit, isoDate: string): boolean {
  const date = parseIsoDate(isoDate);
  if (!date) {
    return false;
  }
  return isHabitDueOnDate(habit.source, date);
}

/**
 * Série par habitude : seuls les jours planifiés comptent.
 * - un jour planifié complété fait progresser la série ;
 * - un jour planifié manqué l'interrompt ;
 * - un jour non planifié est neutre ;
 * - le jour courant, encore en cours, ne casse pas la série tant qu'il n'est pas terminé.
 */
function computeHabitStreak(
  habit: PreparedHabit,
  completionSet: ReadonlySet<string>,
  todayIso: string,
): HabitStreakSummary {
  const activeUntil =
    habit.deletedOn !== null ? addDaysIso(habit.deletedOn, -1) : todayIso;
  const endDay = activeUntil < todayIso ? activeUntil : todayIso;
  const isDone = (isoDate: string) =>
    completionSet.has(completionKey('habit', habit.source.id, isoDate));

  let best = 0;
  let current = 0;

  if (habit.createdOn <= endDay) {
    let run = 0;
    let cursor = habit.createdOn;
    for (let guard = 0; guard < MAX_HISTORY_DAYS && cursor <= endDay; guard += 1) {
      if (isHabitDueIso(habit, cursor)) {
        if (isDone(cursor)) {
          run += 1;
          if (run > best) {
            best = run;
          }
        } else {
          run = 0;
        }
      }
      cursor = addDaysIso(cursor, 1);
    }

    const todayPending =
      habit.deletedOn === null && endDay === todayIso;
    cursor = endDay;
    for (let guard = 0; guard < MAX_HISTORY_DAYS && cursor >= habit.createdOn; guard += 1) {
      if (isHabitDueIso(habit, cursor)) {
        if (isDone(cursor)) {
          current += 1;
        } else if (todayPending && cursor === todayIso) {
          // Journée en cours : le manquement ne sera constaté qu'au passage au jour suivant.
        } else {
          break;
        }
      }
      cursor = addDaysIso(cursor, -1);
    }
  }

  return {
    habitId: habit.source.id,
    habitName: habit.source.name,
    current,
    best,
    deleted: habit.source.deletedAt !== null,
  };
}

/**
 * Calcule la série globale de journées complètes et la série de chaque habitude
 * à partir de l'historique local (habitudes, tâches et complétions).
 *
 * Règles (spec HabitLoop) :
 * - une journée est complète lorsque toutes les habitudes planifiées ce jour-là
 *   et toutes les tâches à échéance ce jour-là sont cochées ;
 * - une journée sans rien de dû compte comme complète et prolonge la série globale ;
 * - une journée incomplète constate un manquement au passage au jour suivant :
 *   la journée en cours ne casse donc pas encore la série ;
 * - les complétions d'une entrée supprimée logiquement ne comptent plus dans
 *   les séries (l'entrée reste due jusqu'à la veille de sa suppression, ses
 *   jours non complétés sont donc manqués) ; sa restauration les réactive.
 */
export function computeStreakSummary({
  habits,
  tasks,
  completions,
  today = new Date(),
}: ComputeStreakSummaryInput): StreakSummary {
  const todayIso = toLocalIsoDate(today);
  const preparedHabits = [...habits]
    .map(prepareHabit)
    .sort(
      (a, b) =>
        Number(a.source.deletedAt !== null) - Number(b.source.deletedAt !== null),
    );

  const deletedHabits = new Set(
    habits.filter((habit) => habit.deletedAt !== null).map((habit) => habit.id),
  );
  const deletedTasks = new Set(
    tasks.filter((task) => task.deletedAt !== null).map((task) => task.id),
  );
  const activeCompletions = completions.filter((completion) =>
    completion.itemType === 'habit'
      ? !deletedHabits.has(completion.itemId)
      : !deletedTasks.has(completion.itemId),
  );

  const completionSet = new Set<string>();
  for (const completion of activeCompletions) {
    completionSet.add(
      completionKey(completion.itemType, completion.itemId, completion.completedOn),
    );
  }

  const preparedTasks = tasks.map(prepareTask);
  const tasksByDueDate = new Map<string, PreparedTask[]>();
  for (const task of preparedTasks) {
    const bucket = tasksByDueDate.get(task.source.dueDate);
    if (bucket) {
      bucket.push(task);
    } else {
      tasksByDueDate.set(task.source.dueDate, [task]);
    }
  }

  const historyDates: string[] = [];
  for (const habit of preparedHabits) {
    historyDates.push(habit.createdOn);
  }
  for (const task of preparedTasks) {
    historyDates.push(task.createdOn);
    historyDates.push(task.source.dueDate);
  }
  for (const completion of activeCompletions) {
    historyDates.push(completion.completedOn);
  }
  const validHistoryDates = historyDates
    .filter((isoDate) => isValidIsoDate(isoDate) && isoDate <= todayIso)
    .sort();
  const historyStart: string | null = validHistoryDates[0] ?? null;

  const habitSummaries = preparedHabits.map((habit) =>
    computeHabitStreak(habit, completionSet, todayIso),
  );

  if (historyStart === null) {
    return {
      global: {
        current: 0,
        best: 0,
        todayDue: 0,
        todayCompleted: 0,
        todayComplete: false,
        hasHistory: false,
      },
      habits: habitSummaries,
    };
  }

  const evaluateDay = (isoDate: string): DayStats => {
    let due = 0;
    let completed = 0;
    for (const habit of preparedHabits) {
      if (!isActiveOn(habit, isoDate) || !isHabitDueIso(habit, isoDate)) {
        continue;
      }
      due += 1;
      if (completionSet.has(completionKey('habit', habit.source.id, isoDate))) {
        completed += 1;
      }
    }
    for (const task of tasksByDueDate.get(isoDate) ?? []) {
      if (!isActiveOn(task, isoDate)) {
        continue;
      }
      due += 1;
      if (completionSet.has(completionKey('task', task.source.id, isoDate))) {
        completed += 1;
      }
    }
    return { due, completed, complete: completed === due };
  };

  const days: { iso: string; stats: DayStats }[] = [];
  let cursor = historyStart;
  for (let guard = 0; guard < MAX_HISTORY_DAYS && cursor <= todayIso; guard += 1) {
    days.push({ iso: cursor, stats: evaluateDay(cursor) });
    cursor = addDaysIso(cursor, 1);
  }

  let best = 0;
  let run = 0;
  for (const day of days) {
    if (day.stats.complete) {
      run += 1;
      if (run > best) {
        best = run;
      }
    } else {
      run = 0;
    }
  }

  const lastIndex = days.length - 1;
  const todayStats = days[lastIndex].stats;
  let current = 0;
  let index = lastIndex;
  if (!todayStats.complete) {
    // La journée en cours n'est pas encore manquée : on repart de la veille.
    index -= 1;
  }
  while (index >= 0 && days[index].stats.complete) {
    current += 1;
    index -= 1;
  }

  const global: GlobalStreakSummary = {
    current,
    best,
    todayDue: todayStats.due,
    todayCompleted: todayStats.completed,
    todayComplete: todayStats.complete,
    hasHistory: true,
  };

  return { global, habits: habitSummaries };
}
