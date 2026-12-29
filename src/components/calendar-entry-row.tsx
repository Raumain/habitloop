import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  CALENDAR_STATUS_LABELS,
  type CalendarEntry,
  type CalendarEntryStatus,
} from '@/modules/calendar/types';
import { CRITICALITY_LABELS } from '@/modules/tasks/types';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';
import { useTheme } from '@/theme/theme-provider';

interface CalendarEntryRowProps {
  entry: CalendarEntry;
  categoryName: string | null;
  onPress: () => void;
}

export function calendarStatusColor(
  status: CalendarEntryStatus,
  colors: ThemeColors,
): string {
  if (status === 'completed') {
    return colors.primary;
  }
  if (status === 'missed') {
    return colors.danger;
  }
  return colors.textMuted;
}

function statusPalette(
  status: CalendarEntryStatus,
  colors: ThemeColors,
): { text: string; background: string } {
  if (status === 'completed') {
    return { text: colors.primary, background: colors.primarySoft };
  }
  if (status === 'missed') {
    return { text: colors.danger, background: colors.dangerSoft };
  }
  return { text: colors.textMuted, background: colors.surfaceMuted };
}

export function CalendarEntryRow({ entry, categoryName, onPress }: CalendarEntryRowProps) {
  const { colors } = useTheme();
  const statusLabel = CALENDAR_STATUS_LABELS[entry.status];
  const palette = statusPalette(entry.status, colors);
  const statusColor = calendarStatusColor(entry.status, colors);
  const metaParts = [
    entry.kind === 'habit' ? 'Habitude' : 'Tâche',
    entry.scheduleLabel,
    categoryName,
  ].filter((part): part is string => typeof part === 'string' && part.length > 0);
  const meta = metaParts.join(' · ');
  const showCriticality = entry.criticality !== 'normal';
  const criticalityColor =
    entry.criticality === 'urgent' ? colors.danger : colors.accent;
  const criticalityBackground =
    entry.criticality === 'urgent' ? colors.dangerSoft : colors.surfaceMuted;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${entry.name}, ${statusLabel.toLowerCase()}, ${metaParts.join(', ')}`}
      accessibilityHint="Ouvre l’élément pour le modifier"
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: entry.status === 'missed' ? colors.danger : colors.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <View
        style={[
          styles.statusDot,
          {
            borderColor: statusColor,
            backgroundColor: entry.status === 'completed' ? statusColor : colors.surface,
          },
        ]}
      >
        {entry.status === 'completed' ? (
          <Text style={[styles.statusGlyph, { color: colors.onPrimary }]}>✓</Text>
        ) : null}
        {entry.status === 'missed' ? (
          <Text style={[styles.statusGlyph, { color: statusColor }]}>!</Text>
        ) : null}
      </View>

      <View style={styles.content}>
        <View style={styles.nameRow}>
          <Text
            numberOfLines={2}
            style={[
              styles.name,
              {
                color: entry.status === 'completed' ? colors.textMuted : colors.text,
                textDecorationLine: entry.status === 'completed' ? 'line-through' : 'none',
              },
            ]}
          >
            {entry.name}
          </Text>
          <View style={[styles.badge, { backgroundColor: palette.background }]}>
            <Text style={[styles.badgeLabel, { color: palette.text }]}>{statusLabel}</Text>
          </View>
          {showCriticality ? (
            <View style={[styles.badge, { backgroundColor: criticalityBackground }]}>
              <Text style={[styles.badgeLabel, { color: criticalityColor }]}>
                {CRITICALITY_LABELS[entry.criticality]}
              </Text>
            </View>
          ) : null}
        </View>
        {meta.length > 0 ? (
          <Text numberOfLines={2} style={[styles.meta, { color: colors.textMuted }]}>
            {meta}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.md,
  },
  statusDot: {
    width: 26,
    height: 26,
    borderRadius: radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusGlyph: {
    fontSize: typography.tiny,
    fontWeight: '800',
    lineHeight: 15,
  },
  content: {
    flex: 1,
    gap: spacing.xs,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  name: {
    flexGrow: 1,
    flexShrink: 1,
    fontSize: typography.small,
    fontWeight: '700',
  },
  badge: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  badgeLabel: {
    fontSize: typography.tiny - 1,
    fontWeight: '700',
  },
  meta: {
    fontSize: typography.tiny,
  },
});
