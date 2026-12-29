import type { ThemeColors, ThemeMode } from './tokens';

export interface NavigationThemeColors {
  primary: string;
  background: string;
  card: string;
  text: string;
  border: string;
  notification: string;
}

export interface AppNavigationTheme {
  dark: boolean;
  colors: NavigationThemeColors;
}

export interface AppStackScreenOptions {
  headerShown: false;
  animation: 'slide_from_right';
  contentStyle: { backgroundColor: string };
}

/**
 * Aligne le thème React Navigation sur la palette de l'application.
 * Le fond et la carte reprennent le fond de l'écran courant afin qu'aucune
 * surface blanche native ne soit exposée pendant une transition ou un retour.
 */
export function buildNavigationColors(colors: ThemeColors): NavigationThemeColors {
  return {
    primary: colors.primary,
    background: colors.background,
    card: colors.background,
    text: colors.text,
    border: colors.border,
    notification: colors.danger,
  };
}

export function buildNavigationTheme(mode: ThemeMode, colors: ThemeColors): AppNavigationTheme {
  return {
    dark: mode === 'dark',
    colors: buildNavigationColors(colors),
  };
}

/** Options communes à toutes les routes de la pile : transition fluide et fond thémé. */
export function buildStackScreenOptions(colors: ThemeColors): AppStackScreenOptions {
  return {
    headerShown: false,
    animation: 'slide_from_right',
    contentStyle: { backgroundColor: colors.background },
  };
}

export function resolveThemeMode(
  preference: 'system' | 'light' | 'dark',
  systemScheme: string | null | undefined,
): ThemeMode {
  if (preference === 'system') {
    return systemScheme === 'dark' ? 'dark' : 'light';
  }
  return preference;
}
