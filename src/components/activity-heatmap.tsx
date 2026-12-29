import * as Haptics from 'expo-haptics';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import {
  HEATMAP_MODES,
  HEATMAP_MODE_LABELS,
  type HeatmapDay,
  type HeatmapMode,
  type HeatmapSummary,
} from '@/modules/stats';
import { formatFrenchDate } from '@/modules/tasks/validation';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme/theme-provider';

const WEEKDAY_LABELS = ['Lun', '', 'Mer', '', 'Ven', '', 'Dim'] as const;
const LEGEND_LEVELS = [0, 1, 2, 3, 4] as const;
const CELL_GAP = 2;
const WEEKDAY_COLUMN_WIDTH = 26;
const MIN_CELL_SIZE = 8;
const MAX_CELL_SIZE = 16;
const MAX_GRID_WIDTH = 600;
const SCREEN_HORIZONTAL_PADDING = spacing.xl * 2;
const CARD_HORIZONTAL_PADDING = spacing.lg * 2;
const CARD_BORDER_WIDTH = 2;
const MONTH_LABEL_WIDTH = 46;
const MONTH_LABEL_RIGHT_MARGIN_WEEKS = 4;

const MODE_ACCESSIBILITY_LABELS: Record<HeatmapMode, string> = {
  all: 'Afficher les habitudes et les tâches complétées',
  habits: 'Afficher uniquement les habitudes complétées',
  tasks: 'Afficher uniquement les tâches complétées',
};

function pluralize(count: number, singular: string, plural: string): string {
  return `${count} ${count > 1 ? plural : singular}`;
}

interface ActivityHeatmapProps {
  summary: HeatmapSummary;
  mode: HeatmapMode;
  onModeChange: (mode: HeatmapMode) => void;
}

export function ActivityHeatmap({ summary, mode, onModeChange }: ActivityHeatmapProps) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const [selectedDate, setSelectedDate] = useState<string>(summary.endDate);

  const cellSize = useMemo(() => {
    const available =
      Math.min(width, MAX_GRID_WIDTH) -
      SCREEN_HORIZONTAL_PADDING -
      CARD_HORIZONTAL_PADDING -
      CARD_BORDER_WIDTH;
    const weekCount = summary.weeks.length;
    if (weekCount === 0) {
      return MIN_CELL_SIZE;
    }
    // La ligne compte la colonne des jours plus une colonne par semaine,
    // soit `weekCount` gouttières au total.
    const raw = Math.floor(
      (available - WEEKDAY_COLUMN_WIDTH - weekCount * CELL_GAP) / weekCount,
    );
    return Math.max(MIN_CELL_SIZE, Math.min(MAX_CELL_SIZE, raw));
  }, [summary.weeks.length, width]);

  const selectedDay: HeatmapDay | null =
    summary.days.find((day) => day.date === selectedDate) ?? null;

  const handleSelectDay = (day: HeatmapDay) => {
    if (day.isFuture) {
      return;
    }
    void Haptics.selectionAsync();
    setSelectedDate(day.date);
  };

  const handleSelectMode = (nextMode: HeatmapMode) => {
    if (nextMode === mode) {
      return;
    }
    void Haptics.selectionAsync();
    onModeChange(nextMode);
  };

  const periodLabel =
    summary.weekCount > 1 ? `${summary.weekCount} dernières semaines` : 'dernière semaine';

  const selectedLabel = selectedDay
    ? selectedDay.date === summary.endDate
      ? 'Aujourd’hui'
      : formatFrenchDate(selectedDay.date)
    : '';
  const selectedBreakdown = selectedDay
    ? mode === 'all'
      ? `${pluralize(selectedDay.count, 'complétion', 'complétions')} (${pluralize(
          selectedDay.habitCount,
          'habitude',
          'habitudes',
        )}, ${pluralize(selectedDay.taskCount, 'tâche', 'tâches')})`
      : `${pluralize(selectedDay.count, 'complétion', 'complétions')} · ${
          mode === 'habits'
            ? pluralize(selectedDay.habitCount, 'habitude', 'habitudes')
            : pluralize(selectedDay.taskCount, 'tâche', 'tâches')
        }`
    : '';
  const periodSummary =
    summary.activeDays > 0
      ? `${pluralize(summary.activeDays, 'jour actif', 'jours actifs')} sur la période.`
      : 'Aucune complétion sur la période.';

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.header}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Heatmap d’activité</Text>
        <Text style={[styles.subtitle, { color: colors.textMuted }]}>
          {periodLabel} · {pluralize(summary.totalCompletions, 'complétion', 'complétions')}
        </Text>
      </View>

      <View style={[styles.segment, { backgroundColor: colors.surfaceMuted }]}>
        {HEATMAP_MODES.map((option) => {
          const active = option === mode;
          return (
            <Pressable
              key={option}
              accessibilityRole="tab"
              accessibilityLabel={MODE_ACCESSIBILITY_LABELS[option]}
              accessibilityState={{ selected: active }}
              onPress={() => handleSelectMode(option)}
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
                {HEATMAP_MODE_LABELS[option]}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.gridBlock}>
        <View style={styles.monthRow}>
          <View style={styles.weekdaySpacer} />
          {summary.weeks.map((week, index) => {
            const remainingColumns = summary.weeks.length - 1 - index;
            const alignRight = remainingColumns < MONTH_LABEL_RIGHT_MARGIN_WEEKS;
            return (
              <View
                key={`month-${week.startDate}`}
                style={[styles.monthCell, { width: cellSize }]}
              >
                {week.monthLabel ? (
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.monthLabel,
                      {
                        left: alignRight ? cellSize - MONTH_LABEL_WIDTH : 0,
                        color: colors.textMuted,
                      },
                    ]}
                  >
                    {week.monthLabel}
                  </Text>
                ) : null}
              </View>
            );
          })}
        </View>

        <View style={styles.gridRow}>
          <View style={styles.weekdayColumn}>
            {WEEKDAY_LABELS.map((label, index) => (
              <View key={`weekday-${index}`} style={[styles.weekdayCell, { height: cellSize }]}>
                {label ? (
                  <Text
                    numberOfLines={1}
                    style={[styles.weekdayLabel, { color: colors.textMuted }]}
                  >
                    {label}
                  </Text>
                ) : null}
              </View>
            ))}
          </View>

          {summary.weeks.map((week) => (
            <View key={week.startDate} style={styles.weekColumn}>
              {week.days.map((day) => {
                if (day.isFuture) {
                  return (
                    <View
                      key={day.date}
                      style={[styles.dayCell, { width: cellSize, height: cellSize }]}
                    />
                  );
                }
                const selected = day.date === selectedDay?.date;
                return (
                  <Pressable
                    key={day.date}
                    accessibilityRole="button"
                    accessibilityLabel={`${formatFrenchDate(day.date)} : ${pluralize(
                      day.count,
                      'complétion',
                      'complétions',
                    )}`}
                    accessibilityHint="Affiche le détail de ce jour"
                    accessibilityState={{ selected }}
                    hitSlop={3}
                    onPress={() => handleSelectDay(day)}
                    style={({ pressed }) => [
                      styles.dayCell,
                      {
                        width: cellSize,
                        height: cellSize,
                        backgroundColor: colors.heatmap[day.level],
                        borderWidth: selected || day.isToday ? 1.5 : 0,
                        borderColor: selected
                          ? colors.text
                          : day.isToday
                            ? colors.primary
                            : colors.border,
                        opacity: pressed ? 0.75 : 1,
                      },
                    ]}
                  />
                );
              })}
            </View>
          ))}
        </View>
      </View>

      <View style={[styles.selectedCard, { backgroundColor: colors.surfaceMuted }]}>
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.selectedText, { color: colors.text }]}
        >
          {selectedLabel
            ? `${selectedLabel} — ${selectedBreakdown}`
            : 'Sélectionnez un jour pour voir le détail.'}
        </Text>
      </View>

      <View style={styles.legendRow}>
        <Text style={[styles.legendLabel, { color: colors.textMuted }]}>Moins</Text>
        {LEGEND_LEVELS.map((level) => (
          <View
            key={`legend-${level}`}
            style={[
              styles.legendCell,
              { backgroundColor: colors.heatmap[level], borderColor: colors.border },
            ]}
          />
        ))}
        <Text style={[styles.legendLabel, { color: colors.textMuted }]}>Plus</Text>
      </View>

      <Text style={[styles.footnote, { color: colors.textMuted }]}>
        {periodSummary} Chaque case correspond à un jour ; l’intensité reflète le nombre de
        complétions enregistrées ce jour-là, calculé localement sur l’appareil.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.md,
  },
  header: {
    gap: spacing.xs,
  },
  sectionTitle: {
    fontSize: typography.body,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: typography.tiny,
    fontWeight: '600',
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
  gridBlock: {
    gap: spacing.xs,
  },
  monthRow: {
    flexDirection: 'row',
    gap: CELL_GAP,
    height: 14,
  },
  weekdaySpacer: {
    width: WEEKDAY_COLUMN_WIDTH,
  },
  monthCell: {
    height: 14,
    position: 'relative',
  },
  monthLabel: {
    position: 'absolute',
    left: 0,
    width: MONTH_LABEL_WIDTH,
    fontSize: 10,
    fontWeight: '600',
  },
  gridRow: {
    flexDirection: 'row',
    gap: CELL_GAP,
  },
  weekdayColumn: {
    width: WEEKDAY_COLUMN_WIDTH,
    gap: CELL_GAP,
  },
  weekdayCell: {
    justifyContent: 'center',
  },
  weekdayLabel: {
    fontSize: 10,
    fontWeight: '600',
  },
  weekColumn: {
    gap: CELL_GAP,
  },
  dayCell: {
    borderRadius: 3,
  },
  selectedCard: {
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  selectedText: {
    fontSize: typography.tiny,
    fontWeight: '700',
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.xs,
  },
  legendLabel: {
    fontSize: typography.tiny,
    fontWeight: '600',
  },
  legendCell: {
    width: 12,
    height: 12,
    borderRadius: 3,
    borderWidth: 1,
  },
  footnote: {
    fontSize: typography.tiny,
    lineHeight: 18,
  },
});
