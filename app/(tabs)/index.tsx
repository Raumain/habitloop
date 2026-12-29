import * as Haptics from 'expo-haptics';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { QuickAddSheet } from '@/components/quick-add-sheet';
import { ThemeToggle } from '@/components/theme-toggle';
import { TodayItemCard } from '@/components/today-item-card';
import { listCategories, type Category } from '@/modules/categories';
import { buildDeleteErrorMessage, deleteItemWithUndo } from '@/modules/deletion';
import {
  NOTIFICATION_PERMISSION_ERROR_MESSAGE,
  getNotificationPermissionState,
  reconcileReminders,
  requestNotificationPermission,
} from '@/modules/notifications';
import { getQuickAddOption, type QuickAddKind } from '@/modules/quick-add';
import { toLocalIsoDate } from '@/modules/tasks';
import {
  countIncomplete,
  filterTodayItems,
  formatLongFrenchDate,
  groupTodayItems,
  listTodayItems,
  summarizeToday,
  toggleCompletionInList,
  toggleTodayItemCompleted,
  type TodayItem,
  type TodayItemKind,
} from '@/modules/today';
import { useUndoStore } from '@/store/undo-store';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme/theme-provider';

type ActiveTab = TodayItemKind;

export default function TodayScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [items, setItems] = useState<TodayItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [activeTab, setActiveTab] = useState<ActiveTab>('task');
  const [quickAddVisible, setQuickAddVisible] = useState(false);
  const [expandedCompleted, setExpandedCompleted] = useState<Record<string, boolean>>({});
  const [todayDate, setTodayDate] = useState(() => new Date());
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [permissionBusy, setPermissionBusy] = useState(false);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const displayedDayRef = useRef(toLocalIsoDate(new Date()));
  const undoRevision = useUndoStore((state) => state.revision);
  const todayLabel = formatLongFrenchDate(todayDate);

  const reload = useCallback(() => {
    try {
      const now = new Date();
      displayedDayRef.current = toLocalIsoDate(now);
      setTodayDate(now);
      setItems(listTodayItems(now));
      setCategories(listCategories());
      setExpandedCompleted({});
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
      // La dépendance à undoRevision recharge immédiatement la liste lorsqu'une
      // suppression est annulée pendant que l'écran est affiché.
      void undoRevision;
      reload();
      void refreshPermission();
      const timer = setInterval(() => {
        void refreshPermission();
        if (toLocalIsoDate(new Date()) !== displayedDayRef.current) {
          reload();
        }
      }, 30_000);
      return () => clearInterval(timer);
    }, [reload, refreshPermission, undoRevision]),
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
    if (item.completed) {
      const groupCategoryId =
        item.categoryId &&
        categories.some(
          (category) => category.id === item.categoryId && !category.isSystem,
        )
          ? item.categoryId
          : 'uncategorized';
      setExpandedCompleted((current) => ({
        ...current,
        [`${item.kind}:${groupCategoryId}`]: false,
      }));
    }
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

  const handleDelete = (item: TodayItem) => {
    setActionError(null);
    try {
      deleteItemWithUndo(item.kind, item.id);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      reload();
    } catch {
      setActionError(buildDeleteErrorMessage(item.kind));
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  };

  const toggleCompletedSection = (groupKey: string) => {
    setExpandedCompleted((current) => ({
      ...current,
      [groupKey]: !current[groupKey],
    }));
  };

  const openFullScreen = () => {
    if (activeTab === 'task') {
      router.push('/tasks');
    } else {
      router.push('/habits');
    }
  };

  const openCreateScreen = () => {
    router.push(getQuickAddOption(activeTab).href);
  };

  const openQuickAdd = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setQuickAddVisible(true);
  };

  const closeQuickAdd = () => {
    setQuickAddVisible(false);
  };

  const handleQuickAddSelect = (kind: QuickAddKind) => {
    setQuickAddVisible(false);
    const option = getQuickAddOption(kind);
    // Active l'onglet correspondant pour que l'élément créé soit visible au retour.
    setActiveTab(option.homeTab);
    router.push(option.href);
  };

  const isTaskTab = activeTab === 'task';
  const taskItems = filterTodayItems(items, 'task');
  const habitItems = filterTodayItems(items, 'habit');
  const taskIncomplete = countIncomplete(taskItems);
  const habitIncomplete = countIncomplete(habitItems);
  const activeItems = isTaskTab ? taskItems : habitItems;
  const groups = groupTodayItems(activeItems, categories);
  const openFullLabel = isTaskTab ? 'Ouvrir les tâches' : 'Ouvrir les habitudes';

  const progress = summarizeToday(activeItems);
  const ratio = progress.total === 0 ? 0 : progress.completed / progress.total;
  const percent = Math.round(ratio * 100);
  const progressLabel = `${progress.completed} sur ${progress.total} ${
    progress.total > 1 ? 'faites' : 'faite'
  }`;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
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
      </View>

      <View accessibilityRole="tablist" style={styles.tabBar}>
        <Pressable
          accessibilityRole="tab"
          accessibilityLabel={`Tâches, ${taskIncomplete} à faire`}
          accessibilityState={{ selected: isTaskTab }}
          hitSlop={8}
          onPress={() => setActiveTab('task')}
          style={({ pressed }) => [
            styles.tab,
            {
              backgroundColor: isTaskTab ? colors.primary : colors.surface,
              borderColor: isTaskTab ? colors.primary : colors.border,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <Text
            style={[
              styles.tabLabel,
              { color: isTaskTab ? colors.onPrimary : colors.text },
            ]}
          >
            Tâches
          </Text>
          <View
            style={[
              styles.tabBadge,
              {
                backgroundColor: isTaskTab ? colors.surface : colors.surfaceMuted,
              },
            ]}
          >
            <Text
              style={[
                styles.tabBadgeLabel,
                { color: isTaskTab ? colors.primary : colors.text },
              ]}
            >
              {taskIncomplete}
            </Text>
          </View>
        </Pressable>
        <Pressable
          accessibilityRole="tab"
          accessibilityLabel={`Habitudes, ${habitIncomplete} à faire`}
          accessibilityState={{ selected: !isTaskTab }}
          hitSlop={8}
          onPress={() => setActiveTab('habit')}
          style={({ pressed }) => [
            styles.tab,
            {
              backgroundColor: !isTaskTab ? colors.primary : colors.surface,
              borderColor: !isTaskTab ? colors.primary : colors.border,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <Text
            style={[
              styles.tabLabel,
              { color: !isTaskTab ? colors.onPrimary : colors.text },
            ]}
          >
            Habitudes
          </Text>
          <View
            style={[
              styles.tabBadge,
              {
                backgroundColor: !isTaskTab ? colors.surface : colors.surfaceMuted,
              },
            ]}
          >
            <Text
              style={[
                styles.tabBadgeLabel,
                { color: !isTaskTab ? colors.primary : colors.text },
              ]}
            >
              {habitIncomplete}
            </Text>
          </View>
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

      {!loadError && loaded && activeItems.length > 0 ? (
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

      {!loadError && loaded && activeItems.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            {isTaskTab ? 'Aucune tâche pour aujourd’hui' : 'Aucune habitude prévue aujourd’hui'}
          </Text>
          <Text style={[styles.emptyDetail, { color: colors.textMuted }]}>
            {isTaskTab
              ? 'Ajoutez une tâche pour suivre votre journée depuis cet écran.'
              : 'Ajoutez une habitude pour suivre votre journée depuis cet écran.'}
          </Text>
          <View style={styles.emptyActions}>
            <Button
              title={isTaskTab ? 'Nouvelle tâche' : 'Nouvelle habitude'}
              onPress={openCreateScreen}
            />
            <Button title={openFullLabel} variant="secondary" onPress={openFullScreen} />
          </View>
        </View>
      ) : null}

      {!loadError && activeItems.length > 0 ? (
        <ScrollView
          key={activeTab}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={openFullLabel}
            hitSlop={8}
            onPress={openFullScreen}
            style={({ pressed }) => [
              styles.openFullButton,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <Text style={[styles.openFullLabel, { color: colors.primary }]}>
              {openFullLabel} →
            </Text>
          </Pressable>

          {groups.map((group) => {
            const groupKey = `${activeTab}:${group.categoryId ?? 'uncategorized'}`;
            const expanded = expandedCompleted[groupKey] === true;
            return (
              <View key={groupKey} style={styles.group}>
                <Text style={[styles.groupTitle, { color: colors.text }]}>
                  {group.categoryName}
                </Text>
                {group.active.map((item) => (
                  <TodayItemCard
                    key={item.key}
                    item={item}
                    categoryName={null}
                    busy={pendingKey === item.key}
                    onToggle={() => handleToggle(item)}
                    onEdit={() => openItem(item)}
                    onDelete={() => handleDelete(item)}
                  />
                ))}
                {group.completed.length > 0 ? (
                  <View style={styles.completedSection}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${
                        expanded ? 'Replier' : 'Déplier'
                      } les éléments terminés de ${group.categoryName}`}
                      accessibilityState={{ expanded }}
                      hitSlop={8}
                      onPress={() => toggleCompletedSection(groupKey)}
                      style={({ pressed }) => [
                        styles.completedToggle,
                        {
                          backgroundColor: colors.surfaceMuted,
                          borderColor: colors.border,
                          opacity: pressed ? 0.75 : 1,
                        },
                      ]}
                    >
                      <Text style={[styles.completedToggleLabel, { color: colors.textMuted }]}>
                        {`${expanded ? '▾' : '▸'} Terminés (${group.completed.length})`}
                      </Text>
                    </Pressable>
                    {expanded
                      ? group.completed.map((item) => (
                          <TodayItemCard
                            key={item.key}
                            item={item}
                            categoryName={null}
                            busy={pendingKey === item.key}
                            onToggle={() => handleToggle(item)}
                            onEdit={() => openItem(item)}
                            onDelete={() => handleDelete(item)}
                          />
                        ))
                      : null}
                  </View>
                ) : null}
              </View>
            );
          })}
        </ScrollView>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Ajout rapide"
        accessibilityHint="Choisir entre ajouter une tâche ou une habitude"
        testID="quick-add-button"
        hitSlop={8}
        onPress={openQuickAdd}
        style={({ pressed }) => [
          styles.fab,
          {
            backgroundColor: colors.primary,
            opacity: pressed ? 0.85 : 1,
            transform: [{ scale: pressed ? 0.96 : 1 }],
          },
        ]}
      >
        <Text style={[styles.fabLabel, { color: colors.onPrimary }]}>+</Text>
      </Pressable>

      <QuickAddSheet
        visible={quickAddVisible}
        onClose={closeQuickAdd}
        onSelect={handleQuickAddSelect}
      />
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
  tabBar: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.sm,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 44,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
  },
  tabLabel: {
    fontSize: typography.body,
    fontWeight: '700',
  },
  tabBadge: {
    minWidth: 24,
    height: 24,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  tabBadgeLabel: {
    fontSize: typography.tiny,
    fontWeight: '800',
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
    paddingBottom: 96,
    gap: spacing.lg,
  },
  fab: {
    position: 'absolute',
    right: spacing.xl,
    bottom: spacing.xl,
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#000000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    zIndex: 10,
  },
  fabLabel: {
    fontSize: 30,
    lineHeight: 34,
    fontWeight: '600',
  },
  openFullButton: {
    alignSelf: 'flex-start',
    minHeight: 44,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  openFullLabel: {
    fontSize: typography.small,
    fontWeight: '700',
  },
  group: {
    gap: spacing.md,
  },
  groupTitle: {
    fontSize: typography.body,
    fontWeight: '800',
  },
  completedSection: {
    gap: spacing.md,
  },
  completedToggle: {
    alignSelf: 'flex-start',
    minHeight: 44,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  completedToggleLabel: {
    fontSize: typography.small,
    fontWeight: '700',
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
