import * as Haptics from 'expo-haptics';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  QUICK_ADD_CANCEL_LABEL,
  QUICK_ADD_OPTIONS,
  QUICK_ADD_PROMPT,
  QUICK_ADD_TITLE,
  type QuickAddKind,
} from '@/modules/quick-add';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme/theme-provider';

interface QuickAddSheetProps {
  visible: boolean;
  onClose: () => void;
  onSelect: (kind: QuickAddKind) => void;
}

export function QuickAddSheet({ visible, onClose, onSelect }: QuickAddSheetProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const handleSelect = (kind: QuickAddKind) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onSelect(kind);
  };

  return (
    <Modal
      animationType="fade"
      transparent
      visible={visible}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.root}>
        <Pressable
          accessible={false}
          importantForAccessibility="no"
          onPress={onClose}
          style={[styles.backdrop, { backgroundColor: colors.overlay }]}
        />
        <View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              paddingBottom: Math.max(insets.bottom, spacing.xl),
            },
          ]}
        >
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>
            {QUICK_ADD_TITLE}
          </Text>
          <Text style={[styles.prompt, { color: colors.textMuted }]}>{QUICK_ADD_PROMPT}</Text>

          <View style={styles.options}>
            {QUICK_ADD_OPTIONS.map((option) => (
              <Pressable
                key={option.kind}
                accessibilityRole="button"
                accessibilityLabel={option.label}
                accessibilityHint={option.description}
                testID={`quick-add-${option.kind}`}
                onPress={() => handleSelect(option.kind)}
                style={({ pressed }) => [
                  styles.option,
                  {
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.border,
                    opacity: pressed ? 0.8 : 1,
                    transform: [{ scale: pressed ? 0.98 : 1 }],
                  },
                ]}
              >
                <Text style={[styles.optionLabel, { color: colors.text }]}>{option.label}</Text>
                <Text style={[styles.optionDescription, { color: colors.textMuted }]}>
                  {option.description}
                </Text>
              </Pressable>
            ))}
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={QUICK_ADD_CANCEL_LABEL}
            testID="quick-add-cancel"
            onPress={onClose}
            style={({ pressed }) => [
              styles.cancel,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <Text style={[styles.cancelLabel, { color: colors.text }]}>
              {QUICK_ADD_CANCEL_LABEL}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  sheet: {
    borderTopWidth: 1,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl,
    gap: spacing.sm,
  },
  title: {
    fontSize: typography.heading,
    fontWeight: '800',
  },
  prompt: {
    fontSize: typography.small,
    fontWeight: '600',
    marginBottom: spacing.sm,
  },
  options: {
    gap: spacing.sm,
  },
  option: {
    minHeight: 64,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    justifyContent: 'center',
    gap: 2,
  },
  optionLabel: {
    fontSize: typography.body,
    fontWeight: '800',
  },
  optionDescription: {
    fontSize: typography.small,
  },
  cancel: {
    marginTop: spacing.sm,
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  cancelLabel: {
    fontSize: typography.body,
    fontWeight: '700',
  },
});
