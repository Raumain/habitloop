import { Pressable, StyleSheet, Text } from 'react-native';

import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/theme-provider';

export function ThemeToggle() {
  const { mode, colors, toggleTheme } = useTheme();
  const label = mode === 'dark' ? 'Passer en thème clair' : 'Passer en thème sombre';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={toggleTheme}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: colors.surfaceMuted,
          borderColor: colors.border,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <Text style={[styles.icon, { color: colors.text }]}>{mode === 'dark' ? '☀︎' : '☾'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    fontSize: 18,
    fontWeight: '600',
  },
});
