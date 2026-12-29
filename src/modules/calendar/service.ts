import { listCompletionRowsBetween } from '@/db/repositories/completions';
import { listHabits } from '../habits';
import { listTasksBetween } from '../tasks';
import { toLocalIsoDate } from '../tasks/validation';
import { buildCalendarEntries } from './build';
import type { CalendarEntry } from './types';

export interface ListCalendarEntriesOptions {
  startDate: string;
  endDate: string;
  today?: string;
}

export function listCalendarEntries({
  startDate,
  endDate,
  today,
}: ListCalendarEntriesOptions): CalendarEntry[] {
  return buildCalendarEntries({
    habits: listHabits(),
    tasks: listTasksBetween(startDate, endDate),
    completions: listCompletionRowsBetween(startDate, endDate),
    startDate,
    endDate,
    today: today ?? toLocalIsoDate(new Date()),
  });
}
