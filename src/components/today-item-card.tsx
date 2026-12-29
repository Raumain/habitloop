import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CRITICALITY_LABELS } from '@/modules/tasks/types';
import type { TodayItem } from '@/modules/today/types';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';
import { useTheme } from '@/theme/theme-provider';

interface TodayItemCardProps {
  item: TodayItem;
  categoryName: string | null;
  busy?: boolean;
  onToggle: () => void;
  onPress: () => void;
}

function badgeColors(
  criticality: TodayItem['criticality'],
  colors: ThemeColors,
): { text: string; background: string } {
  if (criticality === 'urgent') {
    return { text: colors.danger, background: colors.dangerSoft };
  }
  if (criticality === 'important') {
    return { text: colors.accent, background: colors.surfaceMuted };
  }
  return { text: colors.textMuted, background: colors.surfaceMuted };
}

export function TodayItemCard({
  item,
  categoryName,
  busy = false,
  onToggle,
  onPress,
}: TodayItemCardProps) {
  const { colors } = useTheme();
  const urgent = item.criticality === 'urgent';
  const badge = badgeColors(item.criticality, colors);
  const metaParts = [
    item.kind === 'habit' ? 'Habitude' : 'Tâche',
    item.scheduleLabel,
    item.overdue ? 'En retard' : null,
    categoryName,
  ].filter((part): part is string => typeof part === 'string' && part.length > 0);
  const toggleLabel = item.completed
    ? `Retirer la marque de ${item.name}`
    : `Marquer ${item.name} comme fait`;

  const handleToggle = () => {
    void Haptics.selectionAsync();
    onToggle();
  };

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: urgent && !item.completed ? colors.dangerSoft : colors.surface,
          borderColor: urgent ? colors.danger : colors.border,
          borderWidth: urgent ? 2 : 1,
        },
      ]}
    >
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={toggleLabel}
        accessibilityState={{ checked: item.completed, disabled: busy }}
        disabled={busy}
        hitSlop={8}
        onPress={handleToggle}
        style={({ pressed }) => [
          styles.checkbox,
          {
            borderColor: item.completed ? colors.primary : colors.border,
            backgroundColor: item.completed ? colors.primary : colors.surface,
            opacity: busy ? 0.5 : pressed ? 0.75 : 1,
            transform: [{ scale: pressed ? 0.94 : 1 }],
          },
        ]}
      >
        {item.completed ? (
          <Text style={[styles.checkmark, { color: colors.onPrimary }]}>✓</Text>
        ) : null}
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Modifier ${item.name}, ${CRITICALITY_LABELS[item.criticality]}${
          item.overdue ? ', en retard' : ''
        }`}
        onPress={onPress}
        style={({ pressed }) => [styles.content, { opacity: pressed ? 0.75 : 1 }]}
      >
        <View style={styles.nameRow}>
          <Text
            numberOfLines={2}
            style={[
              styles.name,
              {
                color: item.completed ? colors.textMuted : colors.text,
                textDecorationLine: item.completed ? 'line-through' : 'none',
              },
            ]}
          >
            {item.name}
          </Text>
          <View style={[styles.badge, { backgroundColor: badge.background }]}>
            <Text style={[styles.badgeLabel, { color: badge.text }]}>
              {CRITICALITY_LABELS[item.criticality]}
            </Text>
          </View>
        </View>
        <Text numberOfLines={2} style={[styles.meta, { color: colors.textMuted }]}>
          {metaParts.join(' · ')}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  checkbox: {
    width: 30,
    height: 30,
    borderRadius: radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkmark: {
    fontSize: 17,
    lineHeight: 20,
    fontWeight: '800',
  },
  content: {
    flex: 1,
    gap: spacing.xs,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  name: {
    flex: 1,
    fontSize: typography.body,
    fontWeight: '700',
  },
  badge: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  badgeLabel: {
    fontSize: typography.tiny,
    fontWeight: '700',
  },
  meta: {
    fontSize: typography.small,
  },
});
