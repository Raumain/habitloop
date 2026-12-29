import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useMemo, useRef } from 'react';
import { AppState, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { UndoSnackbar } from '@/components/undo-snackbar';
import { db } from '@/db/client';
import migrations from '@/db/migrations';
import { bootstrapReminders, reconcileReminders } from '@/modules/notifications';
import { buildNavigationTheme, buildStackScreenOptions } from '@/theme/navigation';
import { spacing, typography, palettes } from '@/theme/tokens';
import { hydrateThemePreference, useTheme } from '@/theme/theme-provider';

void SplashScreen.preventAutoHideAsync().catch(() => {
  // Le splash peut déjà être masqué lors d'un rechargement rapide.
});

// Hydrate la préférence de thème avant le montage de la navigation pour éviter
// d'exposer le fond par défaut du thème système pendant la première image.
hydrateThemePreference();

function ThemedStatusBar() {
  const { mode } = useTheme();
  return <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />;
}

function AppShell() {
  const { mode, colors } = useTheme();
  const pendingSplashHide = useRef(true);

  // Met à jour le fond de la vue racine Android (visible pendant les transitions
  // et les retours système) puis masque le splash uniquement une fois ce fond posé.
  useEffect(() => {
    let active = true;
    void SystemUI.setBackgroundColorAsync(colors.background)
      .catch(() => undefined)
      .finally(() => {
        if (active && pendingSplashHide.current) {
          pendingSplashHide.current = false;
          void SplashScreen.hideAsync().catch(() => undefined);
        }
      });
    return () => {
      active = false;
    };
  }, [colors.background]);

  const navigationTheme = useMemo(() => {
    const baseTheme = mode === 'dark' ? DarkTheme : DefaultTheme;
    return { ...baseTheme, ...buildNavigationTheme(mode, colors) };
  }, [mode, colors]);

  const screenOptions = useMemo(() => buildStackScreenOptions(colors), [colors]);

  return (
    <GestureHandlerRootView style={[styles.root, { backgroundColor: colors.background }]}>
      <ThemeProvider value={navigationTheme}>
        <ThemedStatusBar />
        <Stack screenOptions={screenOptions}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="habits" />
          <Stack.Screen name="habit/[id]" />
          <Stack.Screen name="tasks" />
          <Stack.Screen name="task/[id]" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="category/[id]" />
        </Stack>
      </ThemeProvider>
      <UndoSnackbar />
    </GestureHandlerRootView>
  );
}

export default function RootLayout() {
  const { success, error } = useMigrations(db, migrations);
  const scheme = useColorScheme();

  useEffect(() => {
    if (!error) {
      return;
    }
    const colors = palettes[scheme === 'dark' ? 'dark' : 'light'];
    let active = true;
    void SystemUI.setBackgroundColorAsync(colors.background)
      .catch(() => undefined)
      .finally(() => {
        if (active) {
          void SplashScreen.hideAsync().catch(() => undefined);
        }
      });
    return () => {
      active = false;
    };
  }, [error, scheme]);

  // Au lancement (après les migrations) : demande l'autorisation sur Android 14+
  // puis planifie les rappels. Au retour au premier plan : réconciliation idempotente.
  useEffect(() => {
    if (!success) {
      return;
    }
    void bootstrapReminders().catch(() => undefined);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void reconcileReminders().catch(() => undefined);
      }
    });
    return () => subscription.remove();
  }, [success]);

  if (error) {
    const colors = palettes[scheme === 'dark' ? 'dark' : 'light'];
    return (
      <View style={[styles.centered, { backgroundColor: colors.background }]}>
        <Text style={[styles.errorTitle, { color: colors.text }]}>
          Impossible d’initialiser la base de données locale.
        </Text>
        <Text style={[styles.errorDetail, { color: colors.textMuted }]}>
          Fermez puis rouvrez l’application. Si le problème persiste, vérifiez l’espace de stockage
          disponible sur l’appareil.
        </Text>
      </View>
    );
  }

  if (!success) {
    return null;
  }

  return <AppShell />;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
    gap: spacing.md,
  },
  errorTitle: {
    fontSize: typography.heading,
    fontWeight: '700',
    textAlign: 'center',
  },
  errorDetail: {
    fontSize: typography.body,
    textAlign: 'center',
  },
});
