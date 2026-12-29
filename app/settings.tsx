import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, FlatList, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { ThemeToggle } from '@/components/theme-toggle';
import { isSystemCategory, listCategories, type Category } from '@/modules/categories';
import {
  EXPORT_CANCELED_MESSAGE,
  EXPORT_SAVE_ERROR_MESSAGE,
  RESTORE_CANCELED_MESSAGE,
  RESTORE_SUCCESS_MESSAGE,
  RESTORE_WRITE_ERROR_MESSAGE,
  SHARE_CANCELED_MESSAGE,
  SHARE_ERROR_MESSAGE,
  SHARE_SUCCESS_MESSAGE,
  exportDataToDirectory,
  restoreFromFilePicker,
  shareExport,
} from '@/modules/export';
import {
  NOTIFICATION_PERMISSION_ERROR_MESSAGE,
  describeDeliveryMode,
  getReminderDiagnostics,
  reconcileReminders,
  requestExactAlarmPermission,
  requestNotificationPermission,
  type ReminderDiagnostics,
} from '@/modules/notifications';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme/theme-provider';

function CategoryRow({
  category,
  onPress,
}: {
  category: Category;
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  const system = isSystemCategory(category);
  const content = (
    <>
      <View style={styles.rowContent}>
        <View style={styles.rowTitleLine}>
          <Text numberOfLines={1} style={[styles.rowName, { color: colors.text }]}>
            {category.name}
          </Text>
          {system ? (
            <View style={[styles.badge, { backgroundColor: colors.surfaceMuted }]}>
              <Text style={[styles.badgeLabel, { color: colors.textMuted }]}>Système</Text>
            </View>
          ) : null}
        </View>
        {system ? (
          <Text style={[styles.rowHint, { color: colors.textMuted }]}>
            Regroupe les entrées sans catégorie ou dont la catégorie a été supprimée.
          </Text>
        ) : null}
      </View>
      {!system ? <Text style={[styles.chevron, { color: colors.textMuted }]}>›</Text> : null}
    </>
  );

  if (system) {
    return (
      <View
        accessible
        accessibilityRole="text"
        accessibilityLabel={`${category.name}, catégorie système. Regroupe les entrées sans catégorie ou dont la catégorie a été supprimée.`}
        style={[styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]}
      >
        {content}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Modifier ${category.name}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      {content}
    </Pressable>
  );
}

export default function SettingsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [categories, setCategories] = useState<Category[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [diagnostics, setDiagnostics] = useState<ReminderDiagnostics | null>(null);
  const [reminderBusy, setReminderBusy] = useState(false);
  const [reminderMessage, setReminderMessage] = useState<string | null>(null);
  const [dataBusy, setDataBusy] = useState(false);
  const [dataFeedback, setDataFeedback] = useState<{
    tone: 'success' | 'error' | 'info';
    message: string;
  } | null>(null);

  const reload = useCallback(() => {
    try {
      setCategories(listCategories());
      setLoadError(null);
      setLoaded(true);
    } catch {
      setLoadError('Impossible de charger les catégories enregistrées.');
    }
  }, []);

  const refreshDiagnostics = useCallback(async () => {
    try {
      setDiagnostics(await getReminderDiagnostics());
    } catch {
      setDiagnostics(null);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      reload();
      void refreshDiagnostics();
    }, [reload, refreshDiagnostics]),
  );

  const handleRequestPermission = async () => {
    setReminderBusy(true);
    try {
      const state = await requestNotificationPermission();
      if (state.granted) {
        await reconcileReminders();
        setReminderMessage(null);
      } else {
        setReminderMessage(NOTIFICATION_PERMISSION_ERROR_MESSAGE);
        if (!state.canAskAgain) {
          // Refus définitif : ouvrir les réglages système de l'application.
          await Linking.openSettings();
        }
      }
      await refreshDiagnostics();
    } finally {
      setReminderBusy(false);
    }
  };

  const handleRequestExactAlarm = async () => {
    setReminderBusy(true);
    try {
      await requestExactAlarmPermission();
      await reconcileReminders();
      await refreshDiagnostics();
    } finally {
      setReminderBusy(false);
    }
  };

  const handleReschedule = async () => {
    setReminderBusy(true);
    try {
      const result = await reconcileReminders();
      setReminderMessage(
        result.permissionGranted ? null : NOTIFICATION_PERMISSION_ERROR_MESSAGE,
      );
      await refreshDiagnostics();
    } finally {
      setReminderBusy(false);
    }
  };

  const handleExportData = async () => {
    setDataBusy(true);
    try {
      const outcome = await exportDataToDirectory();
      if (outcome.status === 'saved') {
        setDataFeedback({
          tone: 'success',
          message: `Export enregistré : ${outcome.fileName}`,
        });
      } else if (outcome.status === 'canceled') {
        setDataFeedback({ tone: 'info', message: EXPORT_CANCELED_MESSAGE });
      } else {
        setDataFeedback({ tone: 'error', message: outcome.message });
      }
    } catch {
      setDataFeedback({ tone: 'error', message: EXPORT_SAVE_ERROR_MESSAGE });
    } finally {
      setDataBusy(false);
    }
  };

  const handleShareExport = async () => {
    setDataBusy(true);
    try {
      const outcome = await shareExport();
      if (outcome.status === 'shared') {
        setDataFeedback({ tone: 'success', message: SHARE_SUCCESS_MESSAGE });
      } else if (outcome.status === 'canceled') {
        setDataFeedback({ tone: 'info', message: SHARE_CANCELED_MESSAGE });
      } else {
        setDataFeedback({ tone: 'error', message: outcome.message });
      }
    } catch {
      setDataFeedback({ tone: 'error', message: SHARE_ERROR_MESSAGE });
    } finally {
      setDataBusy(false);
    }
  };

  const runRestore = async () => {
    setDataBusy(true);
    try {
      const outcome = await restoreFromFilePicker();
      if (outcome.status === 'restored') {
        const { categories: categoryCount, habits, tasks, completions } = outcome.counts;
        setDataFeedback({
          tone: 'success',
          message: `${RESTORE_SUCCESS_MESSAGE} (${categoryCount} catégorie${categoryCount > 1 ? 's' : ''}, ${habits} habitude${habits > 1 ? 's' : ''}, ${tasks} tâche${tasks > 1 ? 's' : ''}, ${completions} complétion${completions > 1 ? 's' : ''})`,
        });
        reload();
      } else if (outcome.status === 'canceled') {
        setDataFeedback({ tone: 'info', message: RESTORE_CANCELED_MESSAGE });
      } else {
        setDataFeedback({ tone: 'error', message: outcome.message });
      }
    } catch {
      setDataFeedback({ tone: 'error', message: RESTORE_WRITE_ERROR_MESSAGE });
    } finally {
      setDataBusy(false);
    }
  };

  const handleRestore = () => {
    Alert.alert(
      'Restaurer les données ?',
      'Les données actuelles seront remplacées par celles du fichier choisi.',
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Restaurer', style: 'destructive', onPress: () => void runRestore() },
      ],
    );
  };

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };

  const openNewCategory = () => {
    router.push('/category/new');
  };

  const userCategoriesCount = categories.filter((category) => !isSystemCategory(category)).length;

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
        <Text numberOfLines={1} style={[styles.title, { color: colors.text }]}>
          Réglages
        </Text>
        <ThemeToggle />
      </View>

      <View
        style={[
          styles.remindersCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Rappels locaux</Text>
        {diagnostics ? (
          <>
            <Text
              style={[
                styles.reminderStatus,
                { color: diagnostics.permission.granted ? colors.primary : colors.danger },
              ]}
            >
              {diagnostics.permission.granted
                ? 'Notifications autorisées.'
                : 'Notifications refusées ou indisponibles.'}
            </Text>
            <Text style={[styles.reminderHint, { color: colors.textMuted }]}>
              {describeDeliveryMode(diagnostics.deliveryMode)}
            </Text>
            <Text style={[styles.reminderHint, { color: colors.textMuted }]}>
              {diagnostics.scheduledCount === 0
                ? 'Aucun rappel programmé.'
                : `${diagnostics.scheduledCount} rappel${diagnostics.scheduledCount > 1 ? 's' : ''} programmé${diagnostics.scheduledCount > 1 ? 's' : ''}.`}
            </Text>
            {!diagnostics.exactAlarmGranted ? (
              <Button
                title="Autoriser les alarmes exactes"
                variant="secondary"
                onPress={() => void handleRequestExactAlarm()}
                disabled={reminderBusy}
                style={styles.reminderButton}
              />
            ) : null}
          </>
        ) : (
          <Text style={[styles.reminderHint, { color: colors.textMuted }]}>
            État des rappels indisponible pour le moment.
          </Text>
        )}

        {diagnostics && !diagnostics.permission.granted ? (
          <View style={[styles.permissionError, { backgroundColor: colors.dangerSoft }]}>
            <Text
              accessibilityLiveRegion="polite"
              style={[styles.permissionErrorText, { color: colors.danger }]}
            >
              {NOTIFICATION_PERMISSION_ERROR_MESSAGE}
            </Text>
          </View>
        ) : null}

        {reminderMessage ? (
          <View style={[styles.permissionError, { backgroundColor: colors.dangerSoft }]}>
            <Text
              accessibilityLiveRegion="polite"
              style={[styles.permissionErrorText, { color: colors.danger }]}
            >
              {reminderMessage}
            </Text>
          </View>
        ) : null}

        {diagnostics && !diagnostics.permission.granted ? (
          <Button
            title="Autoriser les notifications"
            onPress={() => void handleRequestPermission()}
            disabled={reminderBusy}
            style={styles.reminderButton}
          />
        ) : null}

        <Button
          title="Replanifier les rappels"
          variant="secondary"
          onPress={() => void handleReschedule()}
          disabled={reminderBusy}
          style={styles.reminderButton}
        />
      </View>

      <View
        style={[
          styles.dataCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Données</Text>
        <Text style={[styles.reminderHint, { color: colors.textMuted }]}>
          Exportez votre suivi complet dans un fichier JSON local, sans réseau.
        </Text>
        <Button
          title="Exporter mes données (JSON)"
          onPress={() => void handleExportData()}
          disabled={dataBusy}
          style={styles.reminderButton}
        />
        <Button
          title="Partager l’export"
          variant="secondary"
          onPress={() => void handleShareExport()}
          disabled={dataBusy}
          style={styles.reminderButton}
        />
        <Button
          title="Restaurer depuis un fichier"
          variant="secondary"
          onPress={handleRestore}
          disabled={dataBusy}
          style={styles.reminderButton}
        />
        {dataFeedback ? (
          <View
            style={[
              styles.dataFeedback,
              dataFeedback.tone === 'error'
                ? { backgroundColor: colors.dangerSoft }
                : { backgroundColor: colors.primarySoft },
            ]}
          >
            <Text
              accessibilityLiveRegion="polite"
              style={[
                styles.dataFeedbackText,
                { color: dataFeedback.tone === 'error' ? colors.danger : colors.text },
              ]}
            >
              {dataFeedback.message}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.sectionHeader}>
        <View style={styles.sectionText}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Catégories</Text>
          <Text style={[styles.sectionSubtitle, { color: colors.textMuted }]}>
            {userCategoriesCount === 0
              ? 'Classez vos tâches ponctuelles par thème'
              : `${userCategoriesCount} catégorie${userCategoriesCount > 1 ? 's' : ''} personnelle${userCategoriesCount > 1 ? 's' : ''}`}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Nouvelle catégorie"
          onPress={openNewCategory}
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

      {!loadError && loaded ? (
        <FlatList
          data={categories}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          renderItem={({ item }) => (
            <CategoryRow
              category={item}
              onPress={() => router.push({ pathname: '/category/[id]', params: { id: item.id } })}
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
    gap: spacing.md,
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
  title: {
    flex: 1,
    fontSize: typography.heading,
    fontWeight: '800',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.md,
  },
  sectionText: {
    flex: 1,
    gap: spacing.xs,
  },
  sectionTitle: {
    fontSize: typography.title,
    fontWeight: '800',
  },
  sectionSubtitle: {
    fontSize: typography.small,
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
    paddingTop: spacing.xs,
    paddingBottom: spacing.xxl,
  },
  separator: {
    height: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  rowContent: {
    flex: 1,
    gap: spacing.xs,
  },
  rowTitleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  rowName: {
    flexShrink: 1,
    fontSize: typography.body,
    fontWeight: '700',
  },
  rowHint: {
    fontSize: typography.small,
  },
  badge: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  badgeLabel: {
    fontSize: typography.tiny,
    fontWeight: '700',
  },
  chevron: {
    fontSize: 26,
    fontWeight: '400',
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
  remindersCard: {
    marginHorizontal: spacing.xl,
    marginTop: spacing.sm,
    padding: spacing.lg,
    borderWidth: 1,
    borderRadius: radius.lg,
    gap: spacing.sm,
  },
  reminderStatus: {
    fontSize: typography.body,
    fontWeight: '700',
  },
  reminderHint: {
    fontSize: typography.small,
    lineHeight: 20,
  },
  reminderButton: {
    marginTop: spacing.xs,
  },
  permissionError: {
    marginTop: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  permissionErrorText: {
    fontSize: typography.small,
    fontWeight: '600',
    lineHeight: 20,
  },
  dataCard: {
    marginHorizontal: spacing.xl,
    marginTop: spacing.sm,
    padding: spacing.lg,
    borderWidth: 1,
    borderRadius: radius.lg,
    gap: spacing.sm,
  },
  dataFeedback: {
    marginTop: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  dataFeedbackText: {
    fontSize: typography.small,
    fontWeight: '600',
    lineHeight: 20,
  },
});
