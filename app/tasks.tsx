import * as Haptics from 'expo-haptics';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { TaskCard } from '@/components/task-card';
import { ThemeToggle } from '@/components/theme-toggle';
import {
  SYSTEM_CATEGORY_NAME,
  isSystemCategory,
  listCategories,
  type Category,
} from '@/modules/categories';
import { buildDeleteErrorMessage, deleteItemWithUndo } from '@/modules/deletion';
import { listTasks, type Task } from '@/modules/tasks';
import { listTaskCompletionStates, toggleTodayItemCompleted } from '@/modules/today';
import { useUndoStore } from '@/store/undo-store';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme/theme-provider';

export default function TaskListScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [completionStates, setCompletionStates] = useState<Record<string, boolean>>({});
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const undoRevision = useUndoStore((state) => state.revision);

  const reload = useCallback(() => {
    try {
      const loadedTasks = listTasks();
      setTasks(loadedTasks);
      setCompletionStates(listTaskCompletionStates(loadedTasks));
      setCategories(listCategories());
      setLoadError(null);
      setActionError(null);
      setLoaded(true);
    } catch {
      setLoadError('Impossible de charger les tâches enregistrées.');
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      // Recharge aussi après une annulation de suppression (signal undoRevision).
      void undoRevision;
      reload();
    }, [reload, undoRevision]),
  );

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const openNewTask = () => {
    router.push('/task/new');
  };

  const openEdit = (task: Task) => {
    router.push({ pathname: '/task/[id]', params: { id: task.id } });
  };

  const handleToggle = (task: Task) => {
    if (pendingId === task.id) {
      return;
    }
    const previousCompleted = completionStates[task.id] === true;
    const nextCompleted = !previousCompleted;
    setActionError(null);
    setPendingId(task.id);
    setCompletionStates((current) => ({ ...current, [task.id]: nextCompleted }));
    try {
      const persisted = toggleTodayItemCompleted('task', task.id, new Date());
      if (persisted !== nextCompleted) {
        setCompletionStates((current) => ({ ...current, [task.id]: persisted }));
      }
      void Haptics.notificationAsync(
        persisted
          ? Haptics.NotificationFeedbackType.Success
          : Haptics.NotificationFeedbackType.Warning,
      );
    } catch {
      setCompletionStates((current) => ({ ...current, [task.id]: previousCompleted }));
      setActionError('La mise à jour a échoué. Réessayez.');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setPendingId(null);
    }
  };

  const handleDelete = (task: Task) => {
    setActionError(null);
    try {
      deleteItemWithUndo('task', task.id);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      reload();
    } catch {
      setActionError(buildDeleteErrorMessage('task'));
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  };

  const categoryName = (categoryId: string | null): string => {
    if (!categoryId) {
      return SYSTEM_CATEGORY_NAME;
    }
    const match = categories.find((category) => category.id === categoryId && !isSystemCategory(category));
    return match?.name ?? SYSTEM_CATEGORY_NAME;
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retour"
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
            Tâches
          </Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            {tasks.length === 0
              ? 'Notez vos tâches ponctuelles'
              : `${tasks.length} tâche${tasks.length > 1 ? 's' : ''} enregistrée${tasks.length > 1 ? 's' : ''}`}
          </Text>
        </View>
        <ThemeToggle />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Nouvelle tâche"
          onPress={openNewTask}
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

      {!loadError && loaded && tasks.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>Aucune tâche pour le moment</Text>
          <Text style={[styles.emptyDetail, { color: colors.textMuted }]}>
            Créez votre première tâche ponctuelle, choisissez sa catégorie et sa date d’échéance.
          </Text>
          <Button title="Créer une tâche" onPress={openNewTask} style={styles.emptyButton} />
        </View>
      ) : null}

      {!loadError && tasks.length > 0 ? (
        <FlatList
          data={tasks}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          renderItem={({ item }) => (
            <TaskCard
              task={item}
              categoryName={categoryName(item.categoryId)}
              completed={completionStates[item.id] === true}
              busy={pendingId === item.id}
              onToggle={() => handleToggle(item)}
              onEdit={() => openEdit(item)}
              onDelete={() => handleDelete(item)}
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
