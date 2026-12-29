import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SwipeToDelete } from '@/components/swipe-to-delete';
import {
  describeCriticality,
  describeTaskDueDate,
  type Task,
  type TaskCriticality,
} from '@/modules/tasks';
import {
  ITEM_CARD_HINT,
  buildItemCardAccessibilityActions,
  buildItemToggleLabel,
  resolveItemCardAction,
} from '@/modules/today';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';
import { useTheme } from '@/theme/theme-provider';

interface TaskCardProps {
  task: Task;
  categoryName: string;
  completed: boolean;
  busy?: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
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

export function TaskCard({
  task,
  categoryName,
  completed,
  busy = false,
  onToggle,
  onEdit,
  onDelete,
}: TaskCardProps) {
  const { colors } = useTheme();
  const criticality = criticalityColors(task.criticality, colors);
  const summary = `Échéance : ${describeTaskDueDate(task.dueDate)} · ${categoryName}`;
  const accessibilityLabel = `${buildItemToggleLabel(task.name, completed)}, ${describeCriticality(
    task.criticality,
  )}, ${summary}`;

  const handleToggle = () => {
    if (busy) {
      return;
    }
    void Haptics.selectionAsync();
    onToggle();
  };

  const handleEdit = () => {
    if (busy) {
      return;
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onEdit();
  };

  return (
    <SwipeToDelete kind="task" itemName={task.name} disabled={busy} onDelete={onDelete}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={ITEM_CARD_HINT}
        accessibilityState={{ checked: completed, disabled: busy }}
        accessibilityActions={buildItemCardAccessibilityActions(completed)}
        onAccessibilityAction={(event) => {
          const action = resolveItemCardAction(event.nativeEvent.actionName);
          if (action === 'toggle') {
            handleToggle();
          } else if (action === 'edit') {
            handleEdit();
          }
        }}
        disabled={busy}
        delayLongPress={450}
        onPress={handleToggle}
        onLongPress={handleEdit}
        style={({ pressed }) => [
          styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: task.criticality === 'urgent' ? colors.danger : colors.border,
            opacity: busy ? 0.5 : pressed ? 0.85 : 1,
            transform: [{ scale: pressed ? 0.98 : 1 }],
          },
        ]}
      >
        <View
          style={[
            styles.statusDot,
            {
              borderColor: completed ? colors.primary : colors.border,
              backgroundColor: completed ? colors.primary : colors.surface,
            },
          ]}
        >
          {completed ? (
            <Text style={[styles.checkmark, { color: colors.onPrimary }]}>✓</Text>
          ) : null}
        </View>
        <View style={styles.content}>
          <Text
            numberOfLines={2}
            style={[
              styles.name,
              {
                color: completed ? colors.textMuted : colors.text,
                textDecorationLine: completed ? 'line-through' : 'none',
              },
            ]}
          >
            {task.name}
          </Text>
          <Text numberOfLines={1} style={[styles.summary, { color: colors.textMuted }]}>
            {summary}
          </Text>
        </View>
        <View style={[styles.badge, { backgroundColor: criticality.background }]}>
          <Text style={[styles.badgeLabel, { color: criticality.text }]}>
            {describeCriticality(task.criticality)}
          </Text>
        </View>
      </Pressable>
    </SwipeToDelete>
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
  statusDot: {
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
});
