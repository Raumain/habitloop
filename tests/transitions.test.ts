import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

import {
  buildNavigationColors,
  buildNavigationTheme,
  buildStackScreenOptions,
  resolveThemeMode,
} from '../src/theme/navigation';
import { darkColors, lightColors } from '../src/theme/tokens';

describe('transitions sans flash blanc', () => {
  test('aligne la palette de navigation sur le fond de l’application en thème clair', () => {
    const colors = buildNavigationColors(lightColors);
    expect(colors.background).toBe(lightColors.background);
    expect(colors.card).toBe(lightColors.background);
    expect(colors.background).not.toBe('#FFFFFF');
    expect(colors.card).not.toBe('#FFFFFF');
    expect(colors).toMatchObject({
      primary: lightColors.primary,
      text: lightColors.text,
      border: lightColors.border,
      notification: lightColors.danger,
    });
  });

  test('aligne la palette de navigation sur le fond sombre en thème sombre', () => {
    const colors = buildNavigationColors(darkColors);
    expect(colors.background).toBe(darkColors.background);
    expect(colors.card).toBe(darkColors.background);
    expect(colors.background).not.toBe('#FFFFFF');
  });

  test('décrit le thème de navigation clair et sombre', () => {
    expect(buildNavigationTheme('light', lightColors)).toMatchObject({
      dark: false,
      colors: { background: lightColors.background, card: lightColors.background },
    });
    expect(buildNavigationTheme('dark', darkColors)).toMatchObject({
      dark: true,
      colors: { background: darkColors.background, card: darkColors.background },
    });
  });

  test('configure la pile avec une transition fluide et un fond thémé pour toutes les routes', () => {
    for (const palette of [lightColors, darkColors]) {
      const options = buildStackScreenOptions(palette);
      expect(options.headerShown).toBe(false);
      expect(options.animation).toBe('slide_from_right');
      expect(options.contentStyle.backgroundColor).toBe(palette.background);
    }
  });

  test('résout la préférence de thème système ou explicite', () => {
    expect(resolveThemeMode('system', 'dark')).toBe('dark');
    expect(resolveThemeMode('system', 'light')).toBe('light');
    expect(resolveThemeMode('system', null)).toBe('light');
    expect(resolveThemeMode('dark', 'light')).toBe('dark');
    expect(resolveThemeMode('light', 'dark')).toBe('light');
  });

  test('déclare dans app.json le fond racine Android aligné sur le thème clair', () => {
    const config = JSON.parse(
      readFileSync(new URL('../app.json', import.meta.url), 'utf8'),
    ) as { expo: { backgroundColor?: string } };
    expect(config.expo.backgroundColor).toBe(lightColors.background);
  });
});
