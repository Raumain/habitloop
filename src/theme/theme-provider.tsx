import { useCallback } from 'react';
import { useColorScheme } from 'react-native';

import { getSetting, setSetting } from '@/db/repositories/settings';
import { useThemeStore, type ThemePreference } from '@/store/theme-store';
import { resolveThemeMode } from './navigation';
import { palettes, type ThemeColors, type ThemeMode } from './tokens';

export const THEME_SETTING_KEY = 'theme_preference';

function isThemePreference(value: string | null): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark';
}

let themePreferenceHydrated = false;

/**
 * Lit la préférence de thème stockée de façon synchrone au chargement du module,
 * avant le premier rendu de la navigation, afin que le fond et les transitions
 * utilisent la bonne palette dès la première image (sans flash du thème système).
 */
export function hydrateThemePreference(): void {
  if (themePreferenceHydrated) {
    return;
  }
  try {
    const stored = getSetting(THEME_SETTING_KEY);
    if (isThemePreference(stored)) {
      useThemeStore.getState().setPreference(stored);
    }
    themePreferenceHydrated = true;
  } catch {
    // Le thème par défaut (système) reste appliqué si la préférence est illisible.
  }
}

export interface ThemeContextValue {
  mode: ThemeMode;
  colors: ThemeColors;
  toggleTheme: () => void;
}

export function useTheme(): ThemeContextValue {
  const systemScheme = useColorScheme();
  const preference = useThemeStore((state) => state.preference);
  const setPreference = useThemeStore((state) => state.setPreference);

  const mode = resolveThemeMode(preference, systemScheme);

  const toggleTheme = useCallback(() => {
    const next: ThemeMode = mode === 'dark' ? 'light' : 'dark';
    setPreference(next);
    try {
      setSetting(THEME_SETTING_KEY, next);
    } catch {
      // Le thème s'applique quand même pour la session en cours.
    }
  }, [mode, setPreference]);

  return { mode, colors: palettes[mode], toggleTheme };
}
