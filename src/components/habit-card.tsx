import { Pressable, StyleSheet, Text, View } from 'react-native';

import { describeHabitSummary, type Habit } from '@/modules/habits';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme/theme-provider';

interface HabitCardProps {
  habit: Habit;
  onPress: () => void;
}

export function HabitCard({ habit, onPress }: HabitCardProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Modifier ${habit.name}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <View style={styles.content}>
        <Text numberOfLines={2} style={[styles.name, { color: colors.text }]}>
          {habit.name}
        </Text>
        <Text numberOfLines={2} style={[styles.summary, { color: colors.textMuted }]}>
          {describeHabitSummary(habit)}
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
    gap: spacing.md,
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
  chevron: {
    fontSize: 26,
    fontWeight: '400',
  },
});
