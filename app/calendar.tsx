import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import {
  CalendarEntryRow,
  calendarStatusColor,
} from '@/components/calendar-entry-row';
import { ThemeToggle } from '@/components/theme-toggle';
import {
  CALENDAR_STATUS_LABELS,
  CALENDAR_VIEWS,
  CALENDAR_VIEW_LABELS,
  CALENDAR_WEEKDAY_HEADERS,
  buildMonthGrid,
  formatDayHeading,
  formatDayLabel,
  formatMonthLabel,
  formatWeekLabel,
  getCalendarRange,
  groupCalendarEntriesByDate,
  listCalendarEntries,
  listDatesBetween,
  shiftPeriodIso,
  summarizeCalendarDay,
  type CalendarEntry,
  type CalendarView,
} from '@/modules/calendar';
import {
  SYSTEM_CATEGORY_NAME,
  isSystemCategory,
  listCategories,
  type Category,
} from '@/modules/categories';
import { toLocalIsoDate } from '@/modules/tasks';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme/theme-provider';

function monthCellLabel(iso: string, entries: readonly CalendarEntry[]): string {
  const dateLabel = formatDayLabel(iso);
  if (entries.length === 0) {
    return `${dateLabel}, aucune entrée`;
  }
  const summary = summarizeCalendarDay(entries);
  const parts = [`${summary.total} élément${summary.total > 1 ? 's' : ''}`];
  if (summary.completed > 0) {
    parts.push(`${summary.completed} fait${summary.completed > 1 ? 's' : ''}`);
  }
  if (summary.missed > 0) {
    parts.push(`${summary.missed} manqué${summary.missed > 1 ? 's' : ''}`);
  }
  if (summary.planned > 0) {
    parts.push(`${summary.planned} ${summary.planned > 1 ? 'prévus' : 'prévu'}`);
  }
  return `${dateLabel}, ${parts.join(', ')}`;
}

export default function CalendarScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [view, setView] = useState<CalendarView>('day');
  const [selectedDate, setSelectedDate] = useState(() => toLocalIsoDate(new Date()));
  const [todayIso, setTodayIso] = useState(() => toLocalIsoDate(new Date()));
  const [entries, setEntries] = useState<CalendarEntry[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const range = useMemo(() => getCalendarRange(view, selectedDate), [view, selectedDate]);

  const reload = useCallback(() => {
    const nowIso = toLocalIsoDate(new Date());
    setTodayIso(nowIso);
    try {
      const currentRange = getCalendarRange(view, selectedDate);
      setEntries(
        listCalendarEntries({
          startDate: currentRange.start,
          endDate: currentRange.end,
          today: nowIso,
        }),
      );
      setCategories(listCategories());
      setLoadError(null);
      setLoaded(true);
    } catch {
      setLoadError('Impossible de charger le calendrier.');
    }
  }, [view, selectedDate]);

  useFocusEffect(
    useCallback(() => {
      reload();
      // Recalcule la date du jour et les entrées au retour au premier plan
      // (passage de minuit, reprise de l'application sans changement d'écran).
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') {
          reload();
        }
      });
      return () => subscription.remove();
    }, [reload]),
  );

  const entriesByDate = useMemo(() => groupCalendarEntriesByDate(entries), [entries]);
  const dayEntries = entriesByDate[selectedDate] ?? [];

  const weekDates = useMemo(
    () => listDatesBetween(range.start, range.end),
    [range.start, range.end],
  );

  const monthWeeks = useMemo(() => {
    const cells = buildMonthGrid(selectedDate);
    const weeks: (string | null)[][] = [];
    for (let index = 0; index < cells.length; index += 7) {
      weeks.push(cells.slice(index, index + 7));
    }
    return weeks;
  }, [selectedDate]);

  const periodLabel =
    view === 'day'
      ? formatDayLabel(selectedDate)
      : view === 'week'
        ? formatWeekLabel(range.start, range.end)
        : formatMonthLabel(selectedDate);

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const categoryName = (categoryId: string | null): string | null => {
    if (!categoryId) {
      return null;
    }
    const match = categories.find(
      (category) => category.id === categoryId && !isSystemCategory(category),
    );
    return match?.name ?? SYSTEM_CATEGORY_NAME;
  };

  const openEntry = (entry: CalendarEntry) => {
    if (entry.kind === 'habit') {
      router.push({ pathname: '/habit/[id]', params: { id: entry.id } });
    } else {
      router.push({ pathname: '/task/[id]', params: { id: entry.id } });
    }
  };

  const renderEntry = (entry: CalendarEntry) => (
    <CalendarEntryRow
      key={entry.key}
      entry={entry}
      categoryName={categoryName(entry.categoryId)}
      onPress={() => openEntry(entry)}
    />
  );

  const shiftPeriod = (delta: number) => {
    setSelectedDate((current) => {
      if (view === 'month') {
        // Ancrage sur le 1er du mois pour une navigation mensuelle symétrique
        // (le 31 janvier → février → retour en janvier reste en janvier).
        return shiftPeriodIso(`${current.slice(0, 8)}01`, view, delta);
      }
      return shiftPeriodIso(current, view, delta);
    });
  };

  const goToToday = () => {
    const nowIso = toLocalIsoDate(new Date());
    setTodayIso(nowIso);
    setSelectedDate(nowIso);
    reload();
  };

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: colors.background }]}
      edges={['top', 'bottom']}
    >
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Retour à Aujourd’hui"
            hitSlop={8}
            onPress={goBack}
            style={({ pressed }) => [
              styles.iconButton,
              {
                backgroundColor: colors.surfaceMuted,
                borderColor: colors.border,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <Text style={[styles.backIcon, { color: colors.text }]}>‹</Text>
          </Pressable>
          <View style={styles.headerText}>
            <Text numberOfLines={1} style={[styles.title, { color: colors.text }]}>
              Calendrier
            </Text>
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>
              Habitudes et tâches de la période
            </Text>
          </View>
          <ThemeToggle />
        </View>

        <View style={[styles.segment, { backgroundColor: colors.surfaceMuted }]}>
          {CALENDAR_VIEWS.map((option) => {
            const active = option === view;
            return (
              <Pressable
                key={option}
                accessibilityRole="tab"
                accessibilityLabel={`Vue ${CALENDAR_VIEW_LABELS[option].toLowerCase()}`}
                accessibilityState={{ selected: active }}
                onPress={() => setView(option)}
                style={({ pressed }) => [
                  styles.segmentButton,
                  {
                    backgroundColor: active ? colors.primary : 'transparent',
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.segmentLabel,
                    { color: active ? colors.onPrimary : colors.textMuted },
                  ]}
                >
                  {CALENDAR_VIEW_LABELS[option]}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.periodRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Période précédente"
            hitSlop={8}
            onPress={() => shiftPeriod(-1)}
            style={({ pressed }) => [
              styles.arrowButton,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <Text style={[styles.arrowLabel, { color: colors.text }]}>‹</Text>
          </Pressable>
          <Text
            numberOfLines={2}
            style={[styles.periodLabel, { color: colors.text }]}
          >
            {periodLabel}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Période suivante"
            hitSlop={8}
            onPress={() => shiftPeriod(1)}
            style={({ pressed }) => [
              styles.arrowButton,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <Text style={[styles.arrowLabel, { color: colors.text }]}>›</Text>
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Revenir à aujourd’hui"
          hitSlop={8}
          onPress={goToToday}
          style={({ pressed }) => [
            styles.todayButton,
            {
              backgroundColor: colors.surface,
              borderColor: selectedDate === todayIso ? colors.primary : colors.border,
              opacity: pressed ? 0.75 : 1,
            },
          ]}
        >
          <Text style={[styles.todayLabel, { color: colors.primary }]}>Aujourd’hui</Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {loadError ? (
          <View style={[styles.messageCard, { backgroundColor: colors.dangerSoft }]}>
            <Text style={[styles.messageText, { color: colors.danger }]}>{loadError}</Text>
            <Button
              title="Réessayer"
              variant="secondary"
              onPress={reload}
              style={styles.retryButton}
            />
          </View>
        ) : null}

        {!loadError && loaded && view === 'day' ? (
          <View style={styles.section}>
            {dayEntries.length === 0 ? (
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                Rien de prévu ce jour.
              </Text>
            ) : (
              dayEntries.map(renderEntry)
            )}
          </View>
        ) : null}

        {!loadError && loaded && view === 'week' ? (
          <View style={styles.section}>
            {weekDates.map((dateIso) => {
              const dateEntries = entriesByDate[dateIso] ?? [];
              const isToday = dateIso === todayIso;
              return (
                <View
                  key={dateIso}
                  style={[
                    styles.dayCard,
                    {
                      backgroundColor: colors.surface,
                      borderColor: isToday ? colors.primary : colors.border,
                      borderWidth: isToday ? 2 : 1,
                    },
                  ]}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Voir le ${formatDayLabel(dateIso)}`}
                    onPress={() => {
                      setSelectedDate(dateIso);
                      setView('day');
                    }}
                    style={({ pressed }) => [
                      styles.dayCardHeader,
                      { opacity: pressed ? 0.7 : 1 },
                    ]}
                  >
                    <Text style={[styles.dayCardTitle, { color: colors.text }]}>
                      {formatDayHeading(dateIso)}
                    </Text>
                    {isToday ? (
                      <View style={[styles.todayBadge, { backgroundColor: colors.primarySoft }]}>
                        <Text style={[styles.todayBadgeLabel, { color: colors.primary }]}>
                          Aujourd’hui
                        </Text>
                      </View>
                    ) : null}
                    <Text style={[styles.chevron, { color: colors.textMuted }]}>›</Text>
                  </Pressable>
                  {dateEntries.length === 0 ? (
                    <Text style={[styles.dayCardEmpty, { color: colors.textMuted }]}>
                      Rien de prévu
                    </Text>
                  ) : (
                    <View style={styles.dayCardEntries}>{dateEntries.map(renderEntry)}</View>
                  )}
                </View>
              );
            })}
          </View>
        ) : null}

        {!loadError && loaded && view === 'month' ? (
          <View style={styles.section}>
            <View
              style={[
                styles.monthCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.weekdayRow}>
                {CALENDAR_WEEKDAY_HEADERS.map((label) => (
                  <Text
                    key={label}
                    style={[styles.weekdayLabel, { color: colors.textMuted }]}
                  >
                    {label}
                  </Text>
                ))}
              </View>
              {monthWeeks.map((week, weekIndex) => (
                <View key={`week-${weekIndex}`} style={styles.weekRow}>
                  {week.map((cell, cellIndex) => {
                    if (!cell) {
                      return (
                        <View
                          key={`empty-${weekIndex}-${cellIndex}`}
                          style={styles.monthCell}
                        />
                      );
                    }
                    const cellEntries = entriesByDate[cell] ?? [];
                    const selected = cell === selectedDate;
                    const isToday = cell === todayIso;
                    const dayNumber = Number(cell.slice(8, 10));
                    return (
                      <Pressable
                        key={cell}
                        accessibilityRole="button"
                        accessibilityLabel={monthCellLabel(cell, cellEntries)}
                        accessibilityState={{ selected }}
                        onPress={() => setSelectedDate(cell)}
                        style={({ pressed }) => [
                          styles.monthCell,
                          styles.monthCellButton,
                          {
                            backgroundColor: selected
                              ? colors.primarySoft
                              : isToday
                                ? colors.surfaceMuted
                                : 'transparent',
                            borderColor: selected ? colors.primary : 'transparent',
                            opacity: pressed ? 0.7 : 1,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.dayNumber,
                            {
                              color: isToday ? colors.primary : colors.text,
                              fontWeight: isToday || selected ? '800' : '600',
                            },
                          ]}
                        >
                          {dayNumber}
                        </Text>
                        <View style={styles.dotsRow}>
                          {cellEntries.slice(0, 3).map((entry) => (
                            <View
                              key={entry.key}
                              style={[
                                styles.dot,
                                { backgroundColor: calendarStatusColor(entry.status, colors) },
                              ]}
                            />
                          ))}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </View>

            <View style={styles.legendRow}>
              {(['completed', 'missed', 'planned'] as const).map((status) => (
                <View key={status} style={styles.legendItem}>
                  <View
                    style={[
                      styles.legendDot,
                      { backgroundColor: calendarStatusColor(status, colors) },
                    ]}
                  />
                  <Text style={[styles.legendLabel, { color: colors.textMuted }]}>
                    {CALENDAR_STATUS_LABELS[status]}
                  </Text>
                </View>
              ))}
            </View>

            <View style={styles.selectedDayHeader}>
              <Text style={[styles.selectedDayTitle, { color: colors.text }]}>
                {formatDayLabel(selectedDate)}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Voir le ${formatDayLabel(selectedDate)}`}
                hitSlop={8}
                onPress={() => setView('day')}
                style={({ pressed }) => [
                  styles.seeDayButton,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    opacity: pressed ? 0.7 : 1,
                  },
                ]}
              >
                <Text style={[styles.seeDayLabel, { color: colors.primary }]}>
                  Voir le jour
                </Text>
              </Pressable>
            </View>

            {dayEntries.length === 0 ? (
              <Text style={[styles.emptyText, { color: colors.textMuted }]}>
                Aucune entrée ce jour.
              </Text>
            ) : (
              dayEntries.map(renderEntry)
            )}
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backIcon: {
    fontSize: 26,
    lineHeight: 28,
    fontWeight: '500',
    marginTop: -2,
  },
  headerText: {
    flex: 1,
    gap: spacing.xs,
  },
  title: {
    fontSize: typography.heading,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: typography.tiny,
  },
  segment: {
    flexDirection: 'row',
    borderRadius: radius.pill,
    padding: spacing.xs,
    gap: spacing.xs,
  },
  segmentButton: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentLabel: {
    fontSize: typography.small,
    fontWeight: '700',
  },
  periodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  arrowButton: {
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  arrowLabel: {
    fontSize: 24,
    lineHeight: 26,
    fontWeight: '500',
    marginTop: -2,
  },
  periodLabel: {
    flex: 1,
    fontSize: typography.small,
    fontWeight: '700',
    textAlign: 'center',
  },
  todayButton: {
    alignSelf: 'center',
    minHeight: 44,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayLabel: {
    fontSize: typography.small,
    fontWeight: '700',
  },
  content: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xxl,
  },
  section: {
    gap: spacing.md,
  },
  messageCard: {
    padding: spacing.lg,
    borderRadius: radius.lg,
    gap: spacing.md,
  },
  messageText: {
    fontSize: typography.body,
    fontWeight: '600',
  },
  retryButton: {
    alignSelf: 'flex-start',
  },
  emptyText: {
    fontSize: typography.body,
    textAlign: 'center',
    paddingVertical: spacing.xl,
  },
  dayCard: {
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.md,
  },
  dayCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  dayCardTitle: {
    flex: 1,
    fontSize: typography.small,
    fontWeight: '700',
  },
  todayBadge: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  todayBadgeLabel: {
    fontSize: typography.tiny - 1,
    fontWeight: '700',
  },
  chevron: {
    fontSize: 20,
    lineHeight: 22,
    fontWeight: '600',
  },
  dayCardEntries: {
    gap: spacing.sm,
  },
  dayCardEmpty: {
    fontSize: typography.tiny,
  },
  monthCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.sm,
  },
  weekdayRow: {
    flexDirection: 'row',
    paddingBottom: spacing.xs,
  },
  weekdayLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: typography.tiny,
    fontWeight: '700',
  },
  weekRow: {
    flexDirection: 'row',
  },
  monthCell: {
    flex: 1,
    minHeight: 52,
    margin: 2,
    borderRadius: radius.md,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  monthCellButton: {
    paddingVertical: spacing.xs,
  },
  dayNumber: {
    fontSize: typography.small,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    minHeight: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: radius.pill,
  },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.lg,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: radius.pill,
  },
  legendLabel: {
    fontSize: typography.tiny,
    fontWeight: '600',
  },
  selectedDayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  selectedDayTitle: {
    flex: 1,
    fontSize: typography.body,
    fontWeight: '700',
  },
  seeDayButton: {
    minHeight: 44,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seeDayLabel: {
    fontSize: typography.tiny,
    fontWeight: '700',
  },
});
