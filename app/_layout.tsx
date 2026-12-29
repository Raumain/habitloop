import { useMigrations } from 'drizzle-orm/expo-sqlite/migrator';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { db } from '@/db/client';
import migrations from '@/db/migrations';
import { bootstrapReminders, reconcileReminders } from '@/modules/notifications';
import { spacing, typography, palettes } from '@/theme/tokens';
import { ThemeHydrator, useTheme } from '@/theme/theme-provider';

void SplashScreen.preventAutoHideAsync().catch(() => {
  // Le splash peut déjà être masqué lors d'un rechargement rapide.
});

function ThemedStatusBar() {
  const { mode } = useTheme();
  return <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />;
}

export default function RootLayout() {
  const { success, error } = useMigrations(db, migrations);
  const scheme = useColorScheme();

  useEffect(() => {
    if (success || error) {
      void SplashScreen.hideAsync().catch(() => undefined);
    }
  }, [success, error]);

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

  return (
    <GestureHandlerRootView style={styles.root}>
      <ThemeHydrator />
      <ThemedStatusBar />
      <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="calendar" />
        <Stack.Screen name="habits" />
        <Stack.Screen name="stats" />
        <Stack.Screen name="habit/[id]" />
        <Stack.Screen name="tasks" />
        <Stack.Screen name="task/[id]" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="category/[id]" />
      </Stack>
    </GestureHandlerRootView>
  );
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
