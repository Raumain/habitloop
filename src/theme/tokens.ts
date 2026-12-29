export type ThemeMode = 'light' | 'dark';

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceMuted: string;
  primary: string;
  primarySoft: string;
  onPrimary: string;
  text: string;
  textMuted: string;
  border: string;
  danger: string;
  dangerSoft: string;
  accent: string;
  overlay: string;
  /** Palette de la heatmap : niveau 0 (vide) à 4 (maximum). */
  heatmap: readonly [string, string, string, string, string];
}

export const lightColors: ThemeColors = {
  background: '#F5F7FA',
  surface: '#FFFFFF',
  surfaceMuted: '#EAF0F4',
  primary: '#0F766E',
  primarySoft: '#D7EFEC',
  onPrimary: '#FFFFFF',
  text: '#10202B',
  textMuted: '#5B6B78',
  border: '#DDE4EA',
  danger: '#B42318',
  dangerSoft: '#FDECEA',
  accent: '#D97706',
  overlay: 'rgba(16, 32, 43, 0.45)',
  heatmap: ['#EAF0F4', '#C9EDE8', '#8FD8CE', '#4CB8AA', '#0F766E'],
};

export const darkColors: ThemeColors = {
  background: '#0B1218',
  surface: '#131C24',
  surfaceMuted: '#1B2732',
  primary: '#2DD4BF',
  primarySoft: '#123B37',
  onPrimary: '#06211F',
  text: '#E8EEF4',
  textMuted: '#94A3B8',
  border: '#243240',
  danger: '#F87171',
  dangerSoft: '#3A1D1D',
  accent: '#FBBF24',
  overlay: 'rgba(0, 0, 0, 0.6)',
  heatmap: ['#1B2732', '#115E59', '#0F766E', '#14B8A6', '#5EEAD4'],
};

export const palettes: Record<ThemeMode, ThemeColors> = {
  light: lightColors,
  dark: darkColors,
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 999,
} as const;

export const typography = {
  title: 28,
  heading: 20,
  body: 16,
  small: 14,
  tiny: 12,
} as const;
