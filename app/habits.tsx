import * as Haptics from 'expo-haptics';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { HabitCard } from '@/components/habit-card';
import { ThemeToggle } from '@/components/theme-toggle';
import { isHabitDueOnDate, listHabits, type Habit } from '@/modules/habits';
import {
  checkHabitToggle,
  listCompletedHabitIds,
  toggleTodayItemCompleted,
} from '@/modules/today';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme/theme-provider';

export default function HabitListScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [completionStates, setCompletionStates] = useState<Record<string, boolean>>({});
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);

  const reload = useCallback(() => {
    try {
      setHabits(listHabits());
      setCompletionStates(listCompletedHabitIds());
      setLoadError(null);
      setActionError(null);
      setActionNotice(null);
      setLoaded(true);
    } catch {
      setLoadError('Impossible de charger les habitudes enregistrées.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const openNewHabit = () => {
    router.push('/habit/new');
  };

  const openEdit = (habit: Habit) => {
    router.push({ pathname: '/habit/[id]', params: { id: habit.id } });
  };

  const handleToggle = (habit: Habit) => {
    if (pendingId === habit.id) {
      return;
    }
    const check = checkHabitToggle(habit, new Date());
    if (!check.allowed) {
      setActionError(null);
      setActionNotice(check.message);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      return;
    }
    setActionNotice(null);
    const previousCompleted = completionStates[habit.id] === true;
    const nextCompleted = !previousCompleted;
    setActionError(null);
    setPendingId(habit.id);
    setCompletionStates((current) => ({ ...current, [habit.id]: nextCompleted }));
    try {
      const persisted = toggleTodayItemCompleted('habit', habit.id, new Date());
      if (persisted !== nextCompleted) {
        setCompletionStates((current) => ({ ...current, [habit.id]: persisted }));
      }
      void Haptics.notificationAsync(
        persisted
          ? Haptics.NotificationFeedbackType.Success
          : Haptics.NotificationFeedbackType.Warning,
      );
    } catch {
      setCompletionStates((current) => ({ ...current, [habit.id]: previousCompleted }));
      setActionError('La mise à jour a échoué. Réessayez.');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setPendingId(null);
    }
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retour à Aujourd’hui"
          hitSlop={8}
          onPress={goBack}
          style={({ pressed }) => [
            styles.backButton,
            { backgroundColor: colors.surfaceMuted, borderColor: colors.border, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Text style={[styles.backIcon, { color: colors.text }]}>‹</Text>
        </Pressable>
        <View style={styles.headerText}>
          <Text numberOfLines={1} style={[styles.title, { color: colors.text }]}>
            Habitudes
          </Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            {habits.length === 0
              ? 'Planifiez vos habitudes récurrentes'
              : `${habits.length} habitude${habits.length > 1 ? 's' : ''} planifiée${habits.length > 1 ? 's' : ''}`}
          </Text>
        </View>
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

      {loadError ? (
        <View style={[styles.messageCard, { backgroundColor: colors.dangerSoft }]}>
          <Text style={[styles.messageText, { color: colors.danger }]}>{loadError}</Text>
          <Button title="Réessayer" variant="secondary" onPress={reload} style={styles.retryButton} />
        </View>
      ) : null}

      {actionError ? (
        <View style={[styles.messageCard, { backgroundColor: colors.dangerSoft }]}>
          <Text accessibilityLiveRegion="polite" style={[styles.messageText, { color: colors.danger }]}>
            {actionError}
          </Text>
        </View>
      ) : null}

      {actionNotice ? (
        <View
          style={[
            styles.messageCard,
            { backgroundColor: colors.surfaceMuted, borderColor: colors.border, borderWidth: 1 },
          ]}
        >
          <Text accessibilityLiveRegion="polite" style={[styles.messageText, { color: colors.text }]}>
            {actionNotice}
          </Text>
        </View>
      ) : null}

      {!loadError && loaded && habits.length === 0 ? (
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
              completed={completionStates[item.id] === true && isHabitDueOnDate(item)}
              busy={pendingId === item.id}
              onToggle={() => handleToggle(item)}
              onEdit={() => openEdit(item)}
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
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backIcon: {
    fontSize: 26,
    lineHeight: 28,
    fontWeight: '500',
    marginTop: -2,
  },
  headerText: {
    flex: 1,
    gap: spacing.xs,
  },
  title: {
    fontSize: typography.heading,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: typography.tiny,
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
