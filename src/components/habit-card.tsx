import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SwipeToDelete } from '@/components/swipe-to-delete';
import { describeHabitSummary, type Habit } from '@/modules/habits';
import {
  ITEM_CARD_HINT,
  buildItemCardAccessibilityActions,
  buildItemToggleLabel,
  resolveItemCardAction,
} from '@/modules/today';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme/theme-provider';

interface HabitCardProps {
  habit: Habit;
  completed: boolean;
  busy?: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export function HabitCard({
  habit,
  completed,
  busy = false,
  onToggle,
  onEdit,
  onDelete,
}: HabitCardProps) {
  const { colors } = useTheme();
  const summary = describeHabitSummary(habit);
  const accessibilityLabel = `${buildItemToggleLabel(habit.name, completed)}, ${summary}`;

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
    <SwipeToDelete kind="habit" itemName={habit.name} disabled={busy} onDelete={onDelete}>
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
            borderColor: colors.border,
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
            {habit.name}
          </Text>
          <Text numberOfLines={2} style={[styles.summary, { color: colors.textMuted }]}>
            {summary}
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
    gap: spacing.md,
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
});
