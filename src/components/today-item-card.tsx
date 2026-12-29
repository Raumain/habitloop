import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SwipeToDelete } from '@/components/swipe-to-delete';
import { CRITICALITY_LABELS } from '@/modules/tasks/types';
import {
  ITEM_CARD_HINT,
  buildItemCardAccessibilityActions,
  buildItemToggleLabel,
  resolveItemCardAction,
  type TodayItem,
} from '@/modules/today';
import { radius, spacing, typography, type ThemeColors } from '@/theme/tokens';
import { useTheme } from '@/theme/theme-provider';

interface TodayItemCardProps {
  item: TodayItem;
  categoryName: string | null;
  busy?: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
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
  onEdit,
  onDelete,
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
    <SwipeToDelete kind={item.kind} itemName={item.name} disabled={busy} onDelete={onDelete}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={buildItemToggleLabel(item.name, item.completed)}
        accessibilityHint={ITEM_CARD_HINT}
        accessibilityState={{ checked: item.completed, disabled: busy }}
        accessibilityActions={buildItemCardAccessibilityActions(item.completed)}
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
            backgroundColor: urgent && !item.completed ? colors.dangerSoft : colors.surface,
            borderColor: urgent ? colors.danger : colors.border,
            borderWidth: urgent ? 2 : 1,
            opacity: busy ? 0.5 : pressed ? 0.85 : 1,
            transform: [{ scale: pressed ? 0.98 : 1 }],
          },
        ]}
      >
        <View
          style={[
            styles.statusDot,
            {
              borderColor: item.completed ? colors.primary : colors.border,
              backgroundColor: item.completed ? colors.primary : colors.surface,
            },
          ]}
        >
          {item.completed ? (
            <Text style={[styles.checkmark, { color: colors.onPrimary }]}>✓</Text>
          ) : null}
        </View>

        <View style={styles.content}>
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
        </View>
      </Pressable>
    </SwipeToDelete>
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
