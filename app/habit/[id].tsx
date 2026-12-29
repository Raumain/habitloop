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
import {
  SegmentedControl,
  TextField,
  WeekdayPicker,
  formatTimeInput,
} from '@/components/form-controls';
import { ReminderField } from '@/components/reminder-field';
import { ThemeToggle } from '@/components/theme-toggle';
import {
  createHabit,
  createHabitFormDefaults,
  deleteHabit,
  getHabitById,
  restoreHabit,
  updateHabit,
  validateHabitInput,
  type HabitDraft,
  type HabitFormErrors,
  type RecurrenceType,
  type ScheduleType,
} from '@/modules/habits';
import {
  DEFAULT_REMINDER_TIME,
  NOTIFICATION_PERMISSION_DENIED_HINT,
  requestNotificationPermission,
} from '@/modules/notifications';
import { useUndoStore } from '@/store/undo-store';
import { spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme/theme-provider';

const RECURRENCE_OPTIONS = [
  { value: 'daily', label: 'Quotidienne' },
  { value: 'weekly', label: 'Jours choisis' },
  { value: 'monthly', label: 'Mensuelle' },
] as const satisfies readonly { value: RecurrenceType; label: string }[];

const SCHEDULE_OPTIONS = [
  { value: 'day', label: 'Sur la journée' },
  { value: 'fixed_time', label: 'Heure fixe' },
] as const satisfies readonly { value: ScheduleType; label: string }[];

type InitialHabitState =
  | { status: 'new' }
  | { status: 'found'; habit: NonNullable<ReturnType<typeof getHabitById>> }
  | { status: 'missing' }
  | { status: 'error' };

export default function HabitFormScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ id: string }>();
  const habitId = typeof params.id === 'string' ? params.id : '';
  const isNew = habitId === 'new';
  const cancelledRef = useRef(false);
  const offerUndo = useUndoStore((state) => state.offer);

  useEffect(
    () => () => {
      cancelledRef.current = true;
    },
    [],
  );

  const [initial] = useState<InitialHabitState>(() => {
    if (isNew) {
      return { status: 'new' };
    }
    try {
      const habit = getHabitById(habitId);
      return habit ? { status: 'found', habit } : { status: 'missing' };
    } catch {
      return { status: 'error' };
    }
  });

  const foundHabit = initial.status === 'found' ? initial.habit : null;
  const [defaults] = useState(() => createHabitFormDefaults());

  const [name, setName] = useState(foundHabit?.name ?? defaults.name);
  const [recurrenceType, setRecurrenceType] = useState<RecurrenceType>(
    foundHabit?.recurrenceType ?? defaults.recurrenceType,
  );
  const [weekdays, setWeekdays] = useState<number[]>(foundHabit?.weekdays ?? defaults.weekdays);
  const [monthlyDay, setMonthlyDay] = useState(
    foundHabit?.monthlyDay !== null && foundHabit?.monthlyDay !== undefined
      ? String(foundHabit.monthlyDay)
      : defaults.monthlyDay,
  );
  const [scheduleType, setScheduleType] = useState<ScheduleType>(
    foundHabit?.scheduleType ?? defaults.scheduleType,
  );
  const [fixedTime, setFixedTime] = useState(foundHabit?.fixedTime ?? defaults.fixedTime);
  const [reminderEnabled, setReminderEnabled] = useState(
    foundHabit?.reminderEnabled ?? defaults.reminderEnabled,
  );
  const [reminderTime, setReminderTime] = useState(foundHabit?.reminderTime ?? defaults.reminderTime);
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [errors, setErrors] = useState<HabitFormErrors>({});
  const [formError, setFormError] = useState<string | null>(
    initial.status === 'error' ? 'Impossible de charger cette habitude.' : null,
  );
  const [saving, setSaving] = useState(false);
  const notFound = initial.status === 'missing';

  const goBack = () => {
    cancelledRef.current = true;
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/habits');
    }
  };

  const clearError = (field: keyof HabitFormErrors) => {
    setErrors((current) =>
      current[field] === undefined ? current : { ...current, [field]: undefined },
    );
  };

  const toggleWeekday = (day: number) => {
    setWeekdays((current) =>
      current.includes(day)
        ? current.filter((value) => value !== day)
        : [...current, day].sort((a, b) => a - b),
    );
    clearError('weekdays');
  };

  const handleReminderToggle = (enabled: boolean) => {
    setReminderEnabled(enabled);
    clearError('reminderTime');
    if (!enabled) {
      setPermissionError(null);
      return;
    }
    if (scheduleType === 'day' && reminderTime.trim().length === 0) {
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
    const draft: HabitDraft = {
      name,
      recurrenceType,
      weekdays,
      monthlyDay,
      scheduleType,
      fixedTime,
      reminderEnabled,
      reminderTime: scheduleType === 'day' ? reminderTime : null,
    };
    const result = validateHabitInput(draft);
    setErrors(result.errors);
    if (!result.valid) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }

    setSaving(true);
    void (async () => {
      try {
        if (reminderEnabled) {
          // L'autorisation est redemandée si nécessaire ; en cas de refus,
          // l'habitude reste enregistrée et utilisable, sans rappel programmé.
          const state = await requestNotificationPermission();
          if (!state.granted) {
            setPermissionError(NOTIFICATION_PERMISSION_DENIED_HINT);
          }
        }
        if (cancelledRef.current) {
          return;
        }
        if (isNew) {
          createHabit(draft);
        } else {
          updateHabit(habitId, draft);
        }
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        goBack();
      } catch {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
        setFormError("L’enregistrement de l’habitude a échoué. Réessayez.");
      } finally {
        setSaving(false);
      }
    })();
  };

  const handleDelete = () => {
    Alert.alert(
      'Supprimer l’habitude',
      'L’habitude sera retirée de votre liste. L’XP gagnée pour ses complétions est retirée et l’XP totale, le niveau, la heatmap, les statistiques et les séries sont recalculés.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: () => {
            try {
              deleteHabit(habitId);
              offerUndo({
                message: 'Habitude supprimée. Son XP et les statistiques ont été recalculés.',
                restore: () => {
                  try {
                    restoreHabit(habitId);
                  } catch {
                    // L'habitude a déjà été restaurée ou n'existe plus.
                  }
                },
              });
              void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
              goBack();
            } catch {
              setFormError('La suppression de l’habitude a échoué. Réessayez.');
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
          {isNew ? 'Nouvelle habitude' : 'Modifier l’habitude'}
        </Text>
        <ThemeToggle />
      </View>

      {notFound ? (
        <View style={styles.centered}>
          <Text style={[styles.notFoundTitle, { color: colors.text }]}>Habitude introuvable</Text>
          <Text style={[styles.notFoundDetail, { color: colors.textMuted }]}>
            Cette habitude n’existe plus ou a été supprimée.
          </Text>
          <Button title="Retour à la liste" onPress={goBack} />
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
              label="Nom de l’habitude"
              value={name}
              onChangeText={(value) => {
                setName(value);
                clearError('name');
              }}
              placeholder="Ex. Boire de l’eau"
              maxLength={100}
              error={errors.name}
              autoFocus={isNew}
            />

            <SegmentedControl
              label="Récurrence"
              options={RECURRENCE_OPTIONS}
              value={recurrenceType}
              onChange={(value) => {
                setRecurrenceType(value);
                setErrors((current) => ({
                  ...current,
                  recurrenceType: undefined,
                  weekdays: undefined,
                  monthlyDay: undefined,
                }));
              }}
              error={errors.recurrenceType}
            />

            {recurrenceType === 'weekly' ? (
              <WeekdayPicker selected={weekdays} onToggle={toggleWeekday} error={errors.weekdays} />
            ) : null}

            {recurrenceType === 'monthly' ? (
              <TextField
                label="Jour du mois"
                value={monthlyDay}
                onChangeText={(value) => {
                  setMonthlyDay(value.replace(/\D/g, '').slice(0, 2));
                  clearError('monthlyDay');
                }}
                placeholder="1 à 31"
                keyboardType="number-pad"
                maxLength={2}
                error={errors.monthlyDay}
                hint="Si le jour n’existe pas dans le mois, l’habitude tombe le dernier jour du mois."
              />
            ) : null}

            <SegmentedControl
              label="Créneau"
              options={SCHEDULE_OPTIONS}
              value={scheduleType}
              onChange={(value) => {
                setScheduleType(value);
                setErrors((current) => ({
                  ...current,
                  scheduleType: undefined,
                  fixedTime: undefined,
                  reminderTime: undefined,
                }));
                if (value === 'day' && reminderEnabled && reminderTime.trim().length === 0) {
                  setReminderTime(DEFAULT_REMINDER_TIME);
                }
              }}
              error={errors.scheduleType}
            />

            {scheduleType === 'fixed_time' ? (
              <TextField
                label="Heure fixe"
                value={fixedTime}
                onChangeText={(value) => {
                  setFixedTime(formatTimeInput(value));
                  clearError('fixedTime');
                }}
                placeholder="08:00"
                keyboardType="number-pad"
                maxLength={5}
                error={errors.fixedTime}
                hint="Format 24 h, par exemple 07:30."
              />
            ) : null}

            <ReminderField
              enabled={reminderEnabled}
              onToggle={handleReminderToggle}
              time={reminderTime}
              onTimeChange={(value) => {
                setReminderTime(value);
                clearError('reminderTime');
              }}
              showTimeInput={scheduleType === 'day'}
              fixedTime={scheduleType === 'fixed_time' ? fixedTime : null}
              error={errors.reminderTime}
              hint="Le rappel est envoyé uniquement les jours où l’habitude est due, et jamais si elle est déjà complétée."
              permissionError={permissionError}
            />

            <Button
              title={isNew ? 'Enregistrer l’habitude' : 'Enregistrer les modifications'}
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
                title="Supprimer l’habitude"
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
