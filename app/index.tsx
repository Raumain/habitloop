import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { HabitCard } from '@/components/habit-card';
import { ThemeToggle } from '@/components/theme-toggle';
import { listHabits, type Habit } from '@/modules/habits';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme/theme-provider';

export default function HabitListScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  const reload = useCallback(() => {
    try {
      setHabits(listHabits());
      setLoadError(null);
    } catch {
      setLoadError('Impossible de charger les habitudes enregistrées.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  const openNewHabit = () => {
    router.push('/habit/new');
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={[styles.title, { color: colors.text }]}>Habitudes</Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            {habits.length === 0
              ? 'Planifiez vos habitudes récurrentes'
              : `${habits.length} habitude${habits.length > 1 ? 's' : ''} planifiée${habits.length > 1 ? 's' : ''}`}
          </Text>
        </View>
        <View style={styles.headerActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Voir les tâches"
            hitSlop={8}
            onPress={() => router.push('/tasks')}
            style={({ pressed }) => [
              styles.tasksButton,
              {
                backgroundColor: colors.surfaceMuted,
                borderColor: colors.border,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <Text style={[styles.tasksLabel, { color: colors.text }]}>Tâches</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Réglages"
            hitSlop={8}
            onPress={() => router.push('/settings')}
            style={({ pressed }) => [
              styles.settingsButton,
              {
                backgroundColor: colors.surfaceMuted,
                borderColor: colors.border,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <Text style={[styles.settingsIcon, { color: colors.text }]}>⚙︎</Text>
          </Pressable>
          <ThemeToggle />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Nouvelle habitude"
            onPress={openNewHabit}
            style={({ pressed }) => [
              styles.addButton,
              { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 },
            ]}
          >
            <Text style={[styles.addLabel, { color: colors.onPrimary }]}>+</Text>
          </Pressable>
        </View>
      </View>

      {loadError ? (
        <View style={[styles.messageCard, { backgroundColor: colors.dangerSoft }]}>
          <Text style={[styles.messageText, { color: colors.danger }]}>{loadError}</Text>
          <Button title="Réessayer" variant="secondary" onPress={reload} style={styles.retryButton} />
        </View>
      ) : null}

      {!loadError && habits.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>Aucune habitude pour le moment</Text>
          <Text style={[styles.emptyDetail, { color: colors.textMuted }]}>
            Créez votre première habitude récurrente et choisissez sa récurrence et son créneau.
          </Text>
          <Button title="Créer une habitude" onPress={openNewHabit} style={styles.emptyButton} />
        </View>
      ) : null}

      {!loadError && habits.length > 0 ? (
        <FlatList
          data={habits}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          renderItem={({ item }) => (
            <HabitCard
              habit={item}
              onPress={() => router.push({ pathname: '/habit/[id]', params: { id: item.id } })}
            />
          )}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  headerText: {
    flex: 1,
    gap: spacing.xs,
  },
  title: {
    fontSize: typography.title,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: typography.small,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  tasksButton: {
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tasksLabel: {
    fontSize: typography.small,
    fontWeight: '700',
  },
  settingsButton: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsIcon: {
    fontSize: 18,
    fontWeight: '600',
  },
  addButton: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addLabel: {
    fontSize: 24,
    lineHeight: 28,
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  separator: {
    height: spacing.md,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxxl,
    gap: spacing.md,
  },
  emptyTitle: {
    fontSize: typography.heading,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyDetail: {
    fontSize: typography.body,
    textAlign: 'center',
    lineHeight: 22,
  },
  emptyButton: {
    marginTop: spacing.sm,
    alignSelf: 'stretch',
  },
  messageCard: {
    marginHorizontal: spacing.xl,
    marginTop: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    gap: spacing.md,
  },
  messageText: {
    fontSize: typography.body,
    fontWeight: '600',
  },
  retryButton: {
    alignSelf: 'flex-start',
  },
});
