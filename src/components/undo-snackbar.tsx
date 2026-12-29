import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useUndoStore } from '@/store/undo-store';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme/theme-provider';

export const UNDO_SNACKBAR_DURATION_MS = 6000;

/**
 * Snackbar globale d'annulation d'une suppression. Elle reste visible lors du
 * retour vers l'écran précédent et disparaît automatiquement au bout de
 * quelques secondes. Tout fonctionne localement, sans réseau.
 */
export function UndoSnackbar() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const pending = useUndoStore((state) => state.pending);
  const nonce = useUndoStore((state) => state.nonce);
  const clear = useUndoStore((state) => state.clear);
  const undo = useUndoStore((state) => state.undo);

  useEffect(() => {
    if (!pending) {
      return;
    }
    const timeout = setTimeout(() => clear(nonce), UNDO_SNACKBAR_DURATION_MS);
    return () => clearTimeout(timeout);
  }, [pending, nonce, clear]);

  if (!pending) {
    return null;
  }

  return (
    <View pointerEvents="box-none" style={[styles.host, { bottom: insets.bottom + 76 }]}>
      <View
        accessibilityLiveRegion="polite"
        style={[
          styles.snackbar,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text numberOfLines={2} style={[styles.message, { color: colors.text }]}>
          {pending.message}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Annuler la suppression"
          hitSlop={8}
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            undo();
          }}
          style={({ pressed }) => [
            styles.action,
            { backgroundColor: colors.primarySoft, opacity: pressed ? 0.75 : 1 },
          ]}
        >
          <Text style={[styles.actionLabel, { color: colors.primary }]}>Annuler</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingHorizontal: spacing.xl,
  },
  snackbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    paddingVertical: spacing.sm,
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  message: {
    flex: 1,
    fontSize: typography.small,
    fontWeight: '600',
  },
  action: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  actionLabel: {
    fontSize: typography.small,
    fontWeight: '800',
  },
});
