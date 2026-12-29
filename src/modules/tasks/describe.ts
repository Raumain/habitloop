import {
  CRITICALITY_LABELS,
  type TaskCriticality,
} from './types';
import { formatFrenchDate, todayIsoDate } from './validation';

export function describeTaskDueDate(iso: string, today: string = todayIsoDate()): string {
  if (iso === today) {
    return 'Aujourd’hui';
  }
  const tomorrow = new Date(`${today}T12:00:00`);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowIso = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
  if (iso === tomorrowIso) {
    return 'Demain';
  }
  return formatFrenchDate(iso);
}

export function describeCriticality(criticality: TaskCriticality): string {
  return CRITICALITY_LABELS[criticality] ?? CRITICALITY_LABELS.normal;
}

export function describeTaskSummary(
  task: { dueDate: string; criticality: TaskCriticality },
  today: string = todayIsoDate(),
): string {
  return `Échéance : ${describeTaskDueDate(task.dueDate, today)} · ${describeCriticality(task.criticality)}`;
}
