import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';

import {
  DELETE_ACTION_LABEL,
  SWIPE_ACTION_WIDTH,
  buildDeleteAccessibilityLabel,
  type DeletableKind,
} from '@/modules/deletion';
import { radius, typography } from '@/theme/tokens';
import { useTheme } from '@/theme/theme-provider';

interface SwipeToDeleteProps {
  kind: DeletableKind;
  itemName: string;
  onDelete: () => void;
  disabled?: boolean;
  children: ReactNode;
}

/**
 * Enveloppe une carte de tâche ou d'habitude : glisser vers la gauche révèle
 * un bouton Supprimer. Le geste fonctionne pour les éléments actifs comme
 * pour les éléments terminés, hors ligne.
 */
export function SwipeToDelete({
  kind,
  itemName,
  onDelete,
  disabled = false,
  children,
}: SwipeToDeleteProps) {
  const { colors } = useTheme();

  return (
    <ReanimatedSwipeable
      enabled={!disabled}
      friction={2}
      overshootRight={false}
      containerStyle={styles.container}
      renderRightActions={(_progress, _translation, swipeableMethods) => (
        <View style={[styles.actionHost, { width: SWIPE_ACTION_WIDTH }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={buildDeleteAccessibilityLabel(kind, itemName)}
            accessibilityState={{ disabled }}
            testID="swipe-delete-action"
            onPress={() => {
              swipeableMethods.close();
              void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
              onDelete();
            }}
            style={({ pressed }) => [
              styles.action,
              {
                backgroundColor: colors.danger,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
          >
            <Text style={[styles.actionLabel, { color: colors.background }]}>
              {DELETE_ACTION_LABEL}
            </Text>
          </Pressable>
        </View>
      )}
    >
      {children}
    </ReanimatedSwipeable>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: radius.lg,
  },
  actionHost: {
    justifyContent: 'center',
  },
  action: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
    paddingHorizontal: 8,
  },
  actionLabel: {
    fontSize: typography.small,
    fontWeight: '800',
  },
});
