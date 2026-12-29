import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SYSTEM_CATEGORY_ID, SYSTEM_CATEGORY_NAME, isSystemCategory, type Category } from '@/modules/categories';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme/theme-provider';

interface CategoryPickerProps {
  categories: Category[];
  value: string | null;
  onChange: (value: string | null) => void;
  error?: string;
}

export function CategoryPicker({ categories, value, onChange, error }: CategoryPickerProps) {
  const { colors } = useTheme();
  const systemCategory =
    categories.find((category) => isSystemCategory(category)) ?? null;

  const options: { id: string | null; label: string; system: boolean }[] = [
    {
      id: null,
      label: systemCategory?.name ?? SYSTEM_CATEGORY_NAME,
      system: true,
    },
    ...categories
      .filter((category) => !isSystemCategory(category))
      .map((category) => ({ id: category.id, label: category.name, system: false })),
  ];

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.text }]}>Catégorie</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Catégorie" style={styles.chips}>
        {options.map((option) => {
          const selected = option.id === value;
          return (
            <Pressable
              key={option.id ?? SYSTEM_CATEGORY_ID}
              accessibilityRole="radio"
              accessibilityLabel={`Catégorie ${option.label}`}
              accessibilityState={{ selected }}
              onPress={() => onChange(option.id)}
              style={({ pressed }) => [
                styles.chip,
                {
                  backgroundColor: selected ? colors.primary : colors.surface,
                  borderColor: selected ? colors.primary : colors.border,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Text
                style={[
                  styles.chipLabel,
                  { color: selected ? colors.onPrimary : colors.text },
                ]}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {error ? (
        <Text accessibilityLiveRegion="polite" style={[styles.error, { color: colors.danger }]}>
          {error}
        </Text>
      ) : null}
    </View>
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
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  chip: {
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  chipLabel: {
    fontSize: typography.small,
    fontWeight: '600',
  },
  error: {
    fontSize: typography.small,
    marginTop: spacing.xs,
    fontWeight: '600',
  },
});
