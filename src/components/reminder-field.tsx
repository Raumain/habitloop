import { StyleSheet, Switch, Text, View } from 'react-native';

import { formatTimeInput, TextField } from '@/components/form-controls';
import { spacing, radius, typography } from '@/theme/tokens';
import { useTheme } from '@/theme/theme-provider';

interface ReminderFieldProps {
  enabled: boolean;
  onToggle: (enabled: boolean) => void;
  time: string;
  onTimeChange: (value: string) => void;
  /** false pour une habitude à heure fixe : le rappel suit alors l'heure fixe. */
  showTimeInput: boolean;
  fixedTime?: string | null;
  hint?: string;
  error?: string;
  permissionError?: string | null;
}

export function ReminderField({
  enabled,
  onToggle,
  time,
  onTimeChange,
  showTimeInput,
  fixedTime,
  hint,
  error,
  permissionError,
}: ReminderFieldProps) {
  const { colors } = useTheme();
  const fixedTimeLabel = fixedTime && fixedTime.trim().length > 0 ? fixedTime.trim() : null;

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.toggleRow,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.toggleText}>
          <Text style={[styles.label, { color: colors.text }]}>Rappel local</Text>
          <Text style={[styles.hint, { color: colors.textMuted }]}>
            {showTimeInput
              ? 'Recevoir une notification à l’heure choisie.'
              : fixedTimeLabel
                ? `Recevoir une notification à ${fixedTimeLabel}, l’heure fixe de l’habitude.`
                : 'Recevoir une notification à l’heure fixe de l’habitude.'}
          </Text>
        </View>
        <Switch
          accessibilityLabel="Activer le rappel local"
          value={enabled}
          onValueChange={onToggle}
          trackColor={{ false: colors.border, true: colors.primary }}
          thumbColor={enabled ? colors.onPrimary : colors.surface}
        />
      </View>

      {enabled && showTimeInput ? (
        <View style={styles.timeField}>
          <TextField
            label="Heure du rappel"
            value={time}
            onChangeText={(value) => onTimeChange(formatTimeInput(value))}
            placeholder="09:00"
            keyboardType="number-pad"
            maxLength={5}
            error={error}
            hint={hint ?? 'Format 24 h, par exemple 09:00.'}
          />
        </View>
      ) : null}

      {enabled && !showTimeInput && hint ? (
        <Text style={[styles.hint, styles.fixedHint, { color: colors.textMuted }]}>{hint}</Text>
      ) : null}

      {permissionError ? (
        <View style={[styles.permissionError, { backgroundColor: colors.dangerSoft }]}>
          <Text accessibilityLiveRegion="polite" style={[styles.permissionText, { color: colors.danger }]}>
            {permissionError}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: spacing.lg,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
  },
  toggleText: {
    flex: 1,
    gap: spacing.xs,
  },
  label: {
    fontSize: typography.body,
    fontWeight: '700',
  },
  hint: {
    fontSize: typography.small,
    lineHeight: 18,
  },
  timeField: {
    marginTop: spacing.md,
  },
  fixedHint: {
    marginTop: spacing.sm,
  },
  permissionError: {
    marginTop: spacing.sm,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  permissionText: {
    fontSize: typography.small,
    fontWeight: '600',
    lineHeight: 18,
  },
});
