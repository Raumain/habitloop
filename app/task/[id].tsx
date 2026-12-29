import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { CategoryPicker } from '@/components/category-picker';
import { SegmentedControl, TextField } from '@/components/form-controls';
import { ReminderField } from '@/components/reminder-field';
import { ThemeToggle } from '@/components/theme-toggle';
import { listCategories, type Category } from '@/modules/categories';
import {
  DEFAULT_REMINDER_TIME,
  NOTIFICATION_PERMISSION_DENIED_HINT,
  requestNotificationPermission,
} from '@/modules/notifications';
import {
  CRITICALITY_LABELS,
  MAX_TASK_NAME_LENGTH,
  TASK_CRITICALITIES,
  TaskValidationError,
  createTask,
  createTaskFormDefaults,
  deleteTask,
  formatDateInput,
  formatFrenchDate,
  frenchDateToIso,
  getTaskById,
  restoreTask,
  todayIsoDate,
  updateTask,
  validateTaskInput,
  type TaskCriticality,
  type TaskDraft,
  type TaskFormErrors,
} from '@/modules/tasks';
import { useUndoStore } from '@/store/undo-store';
import { spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme/theme-provider';

const CRITICALITY_OPTIONS = TASK_CRITICALITIES.map((value) => ({
  value,
  label: CRITICALITY_LABELS[value],
})) satisfies readonly { value: TaskCriticality; label: string }[];

type InitialTaskState =
  | { status: 'new' }
  | { status: 'found'; task: NonNullable<ReturnType<typeof getTaskById>> }
  | { status: 'missing' }
  | { status: 'error' };

export default function TaskFormScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ id: string }>();
  const taskId = typeof params.id === 'string' ? params.id : '';
  const isNew = taskId === 'new';
  const cancelledRef = useRef(false);
  const offerUndo = useUndoStore((state) => state.offer);

  useEffect(
    () => () => {
      cancelledRef.current = true;
    },
    [],
  );

  const [initial] = useState<InitialTaskState>(() => {
    if (isNew) {
      return { status: 'new' };
    }
    try {
      const task = getTaskById(taskId);
      return task ? { status: 'found', task } : { status: 'missing' };
    } catch {
      return { status: 'error' };
    }
  });

  const foundTask = initial.status === 'found' ? initial.task : null;
  const [defaults] = useState(() => createTaskFormDefaults());

  const [categories] = useState<Category[]>(() => {
    try {
      return listCategories();
    } catch {
      return [];
    }
  });

  const [name, setName] = useState(foundTask?.name ?? defaults.name);
  const [dueDateInput, setDueDateInput] = useState(
    foundTask ? formatFrenchDate(foundTask.dueDate) : formatFrenchDate(defaults.dueDate),
  );
  const [criticality, setCriticality] = useState<TaskCriticality>(
    foundTask?.criticality ?? defaults.criticality,
  );
  const [categoryId, setCategoryId] = useState<string | null>(
    foundTask?.categoryId ?? defaults.categoryId,
  );
  const [reminderEnabled, setReminderEnabled] = useState(
    foundTask?.reminderEnabled ?? defaults.reminderEnabled,
  );
  const [reminderTime, setReminderTime] = useState(foundTask?.reminderTime ?? defaults.reminderTime);
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [errors, setErrors] = useState<TaskFormErrors>({});
  const [formError, setFormError] = useState<string | null>(
    initial.status === 'error' ? 'Impossible de charger cette tâche.' : null,
  );
  const [saving, setSaving] = useState(false);
  const notFound = initial.status === 'missing';
  const loadFailed = initial.status === 'error';

  const goBack = () => {
    cancelledRef.current = true;
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/tasks');
    }
  };

  const clearError = (field: keyof TaskFormErrors) => {
    setErrors((current) =>
      current[field] === undefined ? current : { ...current, [field]: undefined },
    );
  };

  const buildDraft = (): TaskDraft => {
    const parsed = frenchDateToIso(dueDateInput);
    return {
      name,
      dueDate: parsed ?? dueDateInput.trim(),
      criticality,
      categoryId,
      reminderEnabled,
      reminderTime,
    };
  };

  const handleReminderToggle = (enabled: boolean) => {
    setReminderEnabled(enabled);
    clearError('reminderTime');
    if (!enabled) {
      setPermissionError(null);
      return;
    }
    if (reminderTime.trim().length === 0) {
      setReminderTime(DEFAULT_REMINDER_TIME);
    }
    void requestNotificationPermission().then((state) => {
      setPermissionError(state.granted ? null : NOTIFICATION_PERMISSION_DENIED_HINT);
    });
  };

  const handleSave = () => {
    if (saving) {
      return;
    }
    setFormError(null);
    const draft = buildDraft();
    const result = validateTaskInput(draft, {
      existingCategoryIds: categories.map((category) => category.id),
      currentDueDate: foundTask?.dueDate ?? null,
    });
    setErrors(result.errors);
    if (!result.valid) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    setSaving(true);
    void (async () => {
      try {
        if (reminderEnabled) {
          const state = await requestNotificationPermission();
          if (!state.granted) {
            setPermissionError(NOTIFICATION_PERMISSION_DENIED_HINT);
          }
        }
        if (cancelledRef.current) {
          return;
        }
        if (isNew) {
          createTask(draft);
        } else {
          updateTask(taskId, draft);
        }
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        goBack();
      } catch (error) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        if (error instanceof TaskValidationError) {
          setErrors(error.errors);
        } else {
          setFormError("L’enregistrement de la tâche a échoué. Réessayez.");
        }
      } finally {
        setSaving(false);
      }
    })();
  };

  const handleDelete = () => {
    Alert.alert(
      'Supprimer la tâche',
      'La tâche sera retirée de votre liste. L’XP gagnée pour ses complétions est retirée et l’XP totale, le niveau, la heatmap, les statistiques et les séries sont recalculés.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () => {
            try {
              deleteTask(taskId);
              offerUndo({
                message: 'Tâche supprimée. Son XP et les statistiques ont été recalculés.',
                restore: () => {
                  try {
                    restoreTask(taskId);
                  } catch {
                    // La tâche a déjà été restaurée ou n'existe plus.
                  }
                },
              });
              void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              goBack();
            } catch {
              setFormError('La suppression de la tâche a échoué. Réessayez.');
            }
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retour"
          accessibilityState={{ disabled: saving }}
          disabled={saving}
          hitSlop={8}
          onPress={goBack}
          style={({ pressed }) => [
            styles.backButton,
            {
              backgroundColor: colors.surfaceMuted,
              borderColor: colors.border,
              opacity: pressed || saving ? 0.5 : 1,
            },
          ]}
        >
          <Text style={[styles.backIcon, { color: colors.text }]}>‹</Text>
        </Pressable>
        <Text numberOfLines={1} style={[styles.title, { color: colors.text }]}>
          {isNew ? 'Nouvelle tâche' : 'Modifier la tâche'}
        </Text>
        <ThemeToggle />
      </View>

      {notFound || loadFailed ? (
        <View style={styles.centered}>
          <Text style={[styles.notFoundTitle, { color: colors.text }]}>
            {loadFailed ? 'Impossible de charger la tâche' : 'Tâche introuvable'}
          </Text>
          <Text style={[styles.notFoundDetail, { color: colors.textMuted }]}>
            {loadFailed
              ? 'Une erreur est survenue lors de la lecture des données locales. Réessayez depuis la liste.'
              : 'Cette tâche n’existe plus ou a été supprimée.'}
          </Text>
          <Button title="Retour aux tâches" onPress={goBack} />
        </View>
      ) : (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.formContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {formError ? (
              <View style={[styles.formError, { backgroundColor: colors.dangerSoft }]}>
                <Text accessibilityLiveRegion="polite" style={{ color: colors.danger, fontWeight: '600' }}>
                  {formError}
                </Text>
              </View>
            ) : null}

            <TextField
              label="Nom de la tâche"
              value={name}
              onChangeText={(value) => {
                setName(value);
                clearError('name');
              }}
              placeholder="Ex. Prendre rendez-vous chez le dentiste"
              maxLength={MAX_TASK_NAME_LENGTH}
              error={errors.name}
              autoFocus={isNew}
            />

            <TextField
              label="Date d’échéance"
              value={dueDateInput}
              onChangeText={(value) => {
                setDueDateInput(formatDateInput(value));
                clearError('dueDate');
              }}
              placeholder="JJ/MM/AAAA"
              keyboardType="number-pad"
              maxLength={10}
              error={errors.dueDate}
              hint={
                foundTask && foundTask.dueDate < todayIsoDate()
                  ? 'Date passée d’une tâche en retard : conservez-la ou choisissez aujourd’hui ou plus tard.'
                  : 'Format JJ/MM/AAAA. La date ne peut pas être dans le passé.'
              }
            />

            <SegmentedControl
              label="Criticité"
              options={CRITICALITY_OPTIONS}
              value={criticality}
              onChange={(value) => {
                setCriticality(value);
                clearError('criticality');
              }}
              error={errors.criticality}
            />

            <CategoryPicker
              categories={categories}
              value={categoryId}
              onChange={(value) => {
                setCategoryId(value);
                clearError('categoryId');
              }}
              error={errors.categoryId}
            />

            <ReminderField
              enabled={reminderEnabled}
              onToggle={handleReminderToggle}
              time={reminderTime}
              onTimeChange={(value) => {
                setReminderTime(value);
                clearError('reminderTime');
              }}
              showTimeInput
              error={errors.reminderTime}
              hint="Le rappel est envoyé le jour de l’échéance, et jamais si la tâche est déjà complétée."
              permissionError={permissionError}
            />

            <Button
              title={isNew ? 'Enregistrer la tâche' : 'Enregistrer les modifications'}
              onPress={handleSave}
              disabled={saving}
            />

            {isNew ? (
              <Button
                title="Annuler"
                variant="secondary"
                onPress={goBack}
                disabled={saving}
                style={styles.cancelButton}
              />
            ) : null}

            {!isNew ? (
              <Button
                title="Supprimer la tâche"
                variant="danger"
                onPress={handleDelete}
                style={styles.deleteButton}
              />
            ) : null}
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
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
    borderRadius: 999,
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
  formContent: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxxl,
  },
  formError: {
    borderRadius: 12,
    padding: spacing.md,
    marginBottom: spacing.lg,
  },
  cancelButton: {
    marginTop: spacing.md,
  },
  deleteButton: {
    marginTop: spacing.md,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
    gap: spacing.md,
  },
  notFoundTitle: {
    fontSize: typography.heading,
    fontWeight: '700',
  },
  notFoundDetail: {
    fontSize: typography.body,
    textAlign: 'center',
  },
});
