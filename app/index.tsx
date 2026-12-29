import * as Haptics from 'expo-haptics';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { FlatList, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ThemeToggle } from '@/components/theme-toggle';
import { TodayItemCard } from '@/components/today-item-card';
import {
  SYSTEM_CATEGORY_NAME,
  isSystemCategory,
  listCategories,
  type Category,
} from '@/modules/categories';
import {
  NOTIFICATION_PERMISSION_ERROR_MESSAGE,
  getNotificationPermissionState,
  reconcileReminders,
  requestNotificationPermission,
} from '@/modules/notifications';
import { toLocalIsoDate } from '@/modules/tasks';
import {
  formatLongFrenchDate,
  listTodayItems,
  summarizeToday,
  toggleCompletionInList,
  toggleTodayItemCompleted,
  type TodayItem,
} from '@/modules/today';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme/theme-provider';

export default function TodayScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [items, setItems] = useState<TodayItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [todayDate, setTodayDate] = useState(() => new Date());
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [permissionBusy, setPermissionBusy] = useState(false);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const displayedDayRef = useRef(toLocalIsoDate(new Date()));
  const todayLabel = formatLongFrenchDate(todayDate);

  const reload = useCallback(() => {
    try {
      const now = new Date();
      displayedDayRef.current = toLocalIsoDate(now);
      setTodayDate(now);
      setItems(listTodayItems(now));
      setCategories(listCategories());
      setLoadError(null);
      setActionError(null);
      setLoaded(true);
    } catch {
      setLoadError('Impossible de charger la liste du jour.');
    }
  }, []);

  const refreshPermission = useCallback(async () => {
    const state = await getNotificationPermissionState();
    // « undetermined » correspond à la demande d'autorisation en cours au premier lancement.
    setPermissionDenied(state.status === 'denied');
  }, []);

  useFocusEffect(
    useCallback(() => {
      reload();
      void refreshPermission();
      const timer = setInterval(() => {
        void refreshPermission();
        if (toLocalIsoDate(new Date()) !== displayedDayRef.current) {
          reload();
        }
      }, 30_000);
      return () => clearInterval(timer);
    }, [reload, refreshPermission]),
  );

  const handleRequestPermission = async () => {
    setPermissionBusy(true);
    try {
      const state = await requestNotificationPermission();
      if (state.granted) {
        await reconcileReminders();
        setPermissionDenied(false);
      } else {
        setPermissionDenied(true);
        if (!state.canAskAgain) {
          // Refus définitif : seul le passage par les réglages système peut réautoriser.
          await Linking.openSettings();
        }
      }
    } finally {
      setPermissionBusy(false);
    }
  };

  const categoryName = (categoryId: string | null): string | null => {
    if (!categoryId) {
      return null;
    }
    const match = categories.find(
      (category) => category.id === categoryId && !isSystemCategory(category),
    );
    return match?.name ?? SYSTEM_CATEGORY_NAME;
  };

  const openItem = (item: TodayItem) => {
    if (item.kind === 'habit') {
      router.push({ pathname: '/habit/[id]', params: { id: item.id } });
    } else {
      router.push({ pathname: '/task/[id]', params: { id: item.id } });
    }
  };

  const handleToggle = (item: TodayItem) => {
    if (pendingKey === item.key) {
      return;
    }
    const nextCompleted = !item.completed;
    setActionError(null);
    setPendingKey(item.key);
    setItems((current) =>
      toggleCompletionInList(
        current,
        item.kind,
        item.id,
        nextCompleted,
        nextCompleted ? Date.now() : null,
      ),
    );
    try {
      const persisted = toggleTodayItemCompleted(item.kind, item.id, todayDate);
      if (persisted !== nextCompleted) {
        setItems((current) =>
          toggleCompletionInList(
            current,
            item.kind,
            item.id,
            persisted,
            persisted ? Date.now() : null,
          ),
        );
      }
      void Haptics.notificationAsync(
        persisted
          ? Haptics.NotificationFeedbackType.Success
          : Haptics.NotificationFeedbackType.Warning,
      );
    } catch {
      setItems((current) =>
        toggleCompletionInList(
          current,
          item.kind,
          item.id,
          item.completed,
          item.completedAt,
        ),
      );
      setActionError('La mise à jour a échoué. Réessayez.');
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setPendingKey(null);
    }
  };

  const progress = summarizeToday(items);
  const ratio = progress.total === 0 ? 0 : progress.completed / progress.total;
  const percent = Math.round(ratio * 100);
  const progressLabel = `${progress.completed} sur ${progress.total} ${
    progress.total > 1 ? 'faites' : 'faite'
  }`;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={styles.headerText}>
            <Text style={[styles.title, { color: colors.text }]}>Aujourd’hui</Text>
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>{todayLabel}</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Réglages"
            hitSlop={8}
            onPress={() => router.push('/settings')}
            style={({ pressed }) => [
              styles.iconButton,
              {
                backgroundColor: colors.surfaceMuted,
                borderColor: colors.border,
                opacity: pressed ? 0.7 : 1,
              },
            ]}
          >
            <Text style={[styles.icon, { color: colors.text }]}>⚙︎</Text>
          </Pressable>
          <ThemeToggle />
        </View>
        <View style={styles.navRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Consulter le calendrier"
            onPress={() => router.push('/calendar')}
            style={({ pressed }) => [
              styles.navButton,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <Text style={[styles.navLabel, { color: colors.text }]}>Calendrier</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Gérer les habitudes"
            onPress={() => router.push('/habits')}
            style={({ pressed }) => [
              styles.navButton,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <Text style={[styles.navLabel, { color: colors.text }]}>Habitudes</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Gérer les tâches"
            onPress={() => router.push('/tasks')}
            style={({ pressed }) => [
              styles.navButton,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <Text style={[styles.navLabel, { color: colors.text }]}>Tâches</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Voir les statistiques"
            onPress={() => router.push('/stats')}
            style={({ pressed }) => [
              styles.navButton,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <Text style={[styles.navLabel, { color: colors.text }]}>Stats</Text>
          </Pressable>
        </View>
      </View>

      {loadError ? (
        <View style={[styles.messageCard, { backgroundColor: colors.dangerSoft }]}>
          <Text style={[styles.messageText, { color: colors.danger }]}>{loadError}</Text>
          <Button title="Réessayer" variant="secondary" onPress={reload} style={styles.retryButton} />
        </View>
      ) : null}

      {actionError ? (
        <View style={[styles.messageCard, { backgroundColor: colors.dangerSoft }]}>
          <Text style={[styles.messageText, { color: colors.danger }]}>{actionError}</Text>
        </View>
      ) : null}

      {permissionDenied ? (
        <View style={[styles.messageCard, { backgroundColor: colors.dangerSoft }]}>
          <Text accessibilityLiveRegion="polite" style={[styles.messageText, { color: colors.danger }]}>
            {NOTIFICATION_PERMISSION_ERROR_MESSAGE}
          </Text>
          <Button
            title="Autoriser les notifications"
            variant="secondary"
            onPress={() => void handleRequestPermission()}
            disabled={permissionBusy}
            style={styles.retryButton}
          />
        </View>
      ) : null}

      {!loadError && loaded && items.length > 0 ? (
        <View style={[styles.progressCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.progressHeader}>
            <Text style={[styles.progressLabel, { color: colors.text }]}>{progressLabel}</Text>
            <Text style={[styles.progressPercent, { color: colors.textMuted }]}>{percent} %</Text>
          </View>
          <View
            accessibilityRole="progressbar"
            accessibilityLabel={progressLabel}
            accessibilityValue={{ min: 0, max: progress.total, now: progress.completed }}
            style={[styles.progressTrack, { backgroundColor: colors.surfaceMuted }]}
          >
            <View
              style={[
                styles.progressFill,
                { backgroundColor: colors.primary, width: `${percent}%` },
              ]}
            />
          </View>
        </View>
      ) : null}

      {!loadError && loaded && items.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            Rien de prévu aujourd’hui
          </Text>
          <Text style={[styles.emptyDetail, { color: colors.textMuted }]}>
            Ajoutez une habitude ou une tâche pour suivre votre journée depuis cet écran.
          </Text>
          <View style={styles.emptyActions}>
            <Button title="Voir les habitudes" variant="secondary" onPress={() => router.push('/habits')} />
            <Button title="Nouvelle tâche" onPress={() => router.push('/task/new')} />
          </View>
        </View>
      ) : null}

      {!loadError && items.length > 0 ? (
        <FlatList
          data={items}
          keyExtractor={(item) => item.key}
          extraData={pendingKey}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          renderItem={({ item }) => (
            <TodayItemCard
              item={item}
              categoryName={categoryName(item.categoryId)}
              busy={pendingKey === item.key}
              onToggle={() => handleToggle(item)}
              onPress={() => openItem(item)}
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
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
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
    fontWeight: '600',
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    fontSize: 18,
    fontWeight: '600',
  },
  navRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  navButton: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: 40,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  navLabel: {
    fontSize: typography.small,
    fontWeight: '700',
  },
  progressCard: {
    marginHorizontal: spacing.xl,
    marginBottom: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: spacing.sm,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressLabel: {
    fontSize: typography.small,
    fontWeight: '700',
  },
  progressPercent: {
    fontSize: typography.small,
    fontWeight: '600',
  },
  progressTrack: {
    height: 8,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.pill,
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
  emptyActions: {
    alignSelf: 'stretch',
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
  messageCard: {
    marginHorizontal: spacing.xl,
    marginTop: spacing.sm,
    marginBottom: spacing.sm,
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
