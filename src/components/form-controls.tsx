import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
} from 'react-native';

import { spacing, radius, typography } from '@/theme/tokens';
import { useTheme } from '@/theme/theme-provider';
import { WEEKDAYS } from '@/modules/habits/types';

export function formatTimeInput(raw: string): string {
  const colonIndex = raw.indexOf(':');
  if (colonIndex >= 0) {
    const head = raw.slice(0, colonIndex).replace(/\D/g, '').slice(0, 2);
    const tail = raw.slice(colonIndex + 1).replace(/\D/g, '').slice(0, 2);
    if (head.length === 0) {
      return tail;
    }
    return `${head.padStart(2, '0')}:${tail}`;
  }
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) {
    return digits;
  }
  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
}

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      {children}
      {error ? (
        <Text accessibilityLiveRegion="polite" style={[styles.error, { color: colors.danger }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

interface TextFieldProps {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  error?: string;
  keyboardType?: KeyboardTypeOptions;
  maxLength?: number;
  autoFocus?: boolean;
  hint?: string;
}

export function TextField({
  label,
  value,
  onChangeText,
  placeholder,
  error,
  keyboardType,
  maxLength,
  autoFocus,
  hint,
}: TextFieldProps) {
  const { colors } = useTheme();
  return (
    <Field label={label} error={error}>
      <TextInput
        accessibilityLabel={label}
        autoFocus={autoFocus}
        keyboardType={keyboardType}
        maxLength={maxLength}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        value={value}
        style={[
          styles.input,
          {
            backgroundColor: colors.surface,
            borderColor: error ? colors.danger : colors.border,
            color: colors.text,
          },
        ]}
      />
      {hint ? <Text style={[styles.hint, { color: colors.textMuted }]}>{hint}</Text> : null}
    </Field>
  );
}

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  label: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  error?: string;
}

export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  error,
}: SegmentedControlProps<T>) {
  const { colors } = useTheme();
  return (
    <Field label={label} error={error}>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        style={[styles.segmentRow, { backgroundColor: colors.surfaceMuted }]}
      >
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => onChange(option.value)}
              style={[
                styles.segment,
                {
                  backgroundColor: selected ? colors.primary : 'transparent',
                },
              ]}
            >
              <Text
                style={[
                  styles.segmentLabel,
                  { color: selected ? colors.onPrimary : colors.text },
                ]}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Field>
  );
}

interface WeekdayPickerProps {
  selected: number[];
  onToggle: (day: number) => void;
  error?: string;
}

export function WeekdayPicker({ selected, onToggle, error }: WeekdayPickerProps) {
  const { colors } = useTheme();
  return (
    <Field label="Jours de la semaine" error={error}>
      <View style={styles.weekdayRow}>
        {WEEKDAYS.map((day) => {
          const active = selected.includes(day.value);
          return (
            <Pressable
              key={day.value}
              accessibilityRole="button"
              accessibilityLabel={day.label}
              accessibilityState={{ selected: active }}
              onPress={() => onToggle(day.value)}
              style={[
                styles.weekday,
                {
                  backgroundColor: active ? colors.primary : colors.surface,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
            >
              <Text
                style={[
                  styles.weekdayLabel,
                  { color: active ? colors.onPrimary : colors.text },
                ]}
              >
                {day.shortLabel}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </Field>
  );
}

const styles = StyleSheet.create({
  field: {
    marginBottom: spacing.lg,
  },
  label: {
    fontSize: typography.small,
    fontWeight: '700',
    marginBottom: spacing.sm,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontSize: typography.body,
  },
  hint: {
    fontSize: typography.tiny,
    marginTop: spacing.xs,
  },
  error: {
    fontSize: typography.small,
    marginTop: spacing.xs,
    fontWeight: '600',
  },
  segmentRow: {
    flexDirection: 'row',
    padding: spacing.xs,
    borderRadius: radius.md,
    gap: spacing.xs,
  },
  segment: {
    flex: 1,
    minHeight: 42,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  segmentLabel: {
    fontSize: typography.small,
    fontWeight: '600',
    textAlign: 'center',
  },
  weekdayRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  weekday: {
    width: 42,
    height: 42,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekdayLabel: {
    fontSize: typography.small,
    fontWeight: '700',
  },
});
