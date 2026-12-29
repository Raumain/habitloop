import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  describeCriticality,
  describeTaskDueDate,
  type Task,
  type TaskCriticality,
} from '@/modules/tasks';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';
import { useTheme } from '@/theme/theme-provider';

interface TaskCardProps {
  task: Task;
  categoryName: string;
  onPress: () => void;
}

function criticalityColors(
  criticality: TaskCriticality,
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

export function TaskCard({ task, categoryName, onPress }: TaskCardProps) {
  const { colors } = useTheme();
  const criticality = criticalityColors(task.criticality, colors);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Modifier ${task.name}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: task.criticality === 'urgent' ? colors.danger : colors.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <View style={styles.content}>
        <Text numberOfLines={2} style={[styles.name, { color: colors.text }]}>
          {task.name}
        </Text>
        <Text numberOfLines={1} style={[styles.summary, { color: colors.textMuted }]}>
          Échéance : {describeTaskDueDate(task.dueDate)} · {categoryName}
        </Text>
      </View>
      <View style={[styles.badge, { backgroundColor: criticality.background }]}>
        <Text style={[styles.badgeLabel, { color: criticality.text }]}>
          {describeCriticality(task.criticality)}
        </Text>
      </View>
      <Text style={[styles.chevron, { color: colors.textMuted }]}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  content: {
    flex: 1,
    gap: spacing.xs,
  },
  name: {
    fontSize: typography.body,
    fontWeight: '700',
  },
  summary: {
    fontSize: typography.small,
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
  chevron: {
    fontSize: 26,
    fontWeight: '400',
  },
});
