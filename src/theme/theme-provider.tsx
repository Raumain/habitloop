import { useCallback, useEffect } from 'react';
import { useColorScheme } from 'react-native';

import { getSetting, setSetting } from '@/db/repositories/settings';
import { useThemeStore, type ThemePreference } from '@/store/theme-store';
import { palettes, type ThemeColors, type ThemeMode } from './tokens';

export const THEME_SETTING_KEY = 'theme_preference';

function isThemePreference(value: string | null): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark';
}

export function ThemeHydrator() {
  const setPreference = useThemeStore((state) => state.setPreference);

  useEffect(() => {
    try {
      const stored = getSetting(THEME_SETTING_KEY);
      if (isThemePreference(stored)) {
        setPreference(stored);
      }
    } catch {
      // Le thème par défaut (système) reste appliqué si la préférence est illisible.
    }
  }, [setPreference]);

  return null;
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

  const systemMode: ThemeMode = systemScheme === 'dark' ? 'dark' : 'light';
  const mode: ThemeMode = preference === 'system' ? systemMode : preference;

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
