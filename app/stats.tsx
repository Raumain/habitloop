import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ActivityHeatmap } from '@/components/activity-heatmap';
import { Button } from '@/components/button';
import { ThemeToggle } from '@/components/theme-toggle';
import {
  HABIT_COMPLETION_XP,
  TASK_COMPLETION_XP,
  XP_PER_LEVEL,
  getGamificationSummary,
  type GamificationSummary,
} from '@/modules/gamification';
import {
  getHeatmapSummary,
  type HeatmapMode,
  type HeatmapSummary,
} from '@/modules/stats';
import { getStreakSummary, type StreakSummary } from '@/modules/streaks';
import { radius, spacing, typography } from '@/theme/tokens';
import { useTheme } from '@/theme/theme-provider';

function formatDays(count: number): string {
  return `${count} ${count > 1 ? 'jours' : 'jour'}`;
}

export default function StatsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const [summary, setSummary] = useState<GamificationSummary | null>(() => {
    try {
      return getGamificationSummary();
    } catch {
      return null;
    }
  });
  const [streaks, setStreaks] = useState<StreakSummary | null>(() => {
    try {
      return getStreakSummary();
    } catch {
      return null;
    }
  });
  const [heatmap, setHeatmap] = useState<HeatmapSummary | null>(() => {
    try {
      return getHeatmapSummary({ mode: 'all' });
    } catch {
      return null;
    }
  });
  const [loadError, setLoadError] = useState<string | null>(null);

  const reload = useCallback(() => {
    try {
      setSummary(getGamificationSummary());
      setStreaks(getStreakSummary());
      // Le mode actif est porté par la heatmap elle-même : on le conserve au rechargement.
      setHeatmap((current) => getHeatmapSummary({ mode: current?.mode ?? 'all' }));
      setLoadError(null);
    } catch {
      setLoadError('Impossible de charger vos statistiques.');
    }
  }, []);

  const changeHeatmapMode = useCallback((next: HeatmapMode) => {
    try {
      setHeatmap(getHeatmapSummary({ mode: next }));
      setLoadError(null);
    } catch {
      setLoadError('Impossible de charger vos statistiques.');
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

  const percent = summary ? Math.round(summary.progress * 100) : 0;
  const nextLevel = summary ? summary.level + 1 : 2;
  const progressLabel = summary
    ? `${summary.xpIntoLevel} XP sur ${summary.xpForNextLevel} XP vers le niveau ${nextLevel}`
    : '';
  const globalStreak = streaks?.global ?? null;
  const todayStreakLabel = !globalStreak
    ? ''
    : !globalStreak.hasHistory
      ? 'Aucune activité enregistrée pour le moment.'
      : globalStreak.todayDue === 0
        ? 'Journée complète : rien de dû aujourd’hui.'
        : globalStreak.todayComplete
          ? `Journée complète (${globalStreak.todayCompleted}/${globalStreak.todayDue}).`
          : `Journée en cours — ${globalStreak.todayCompleted}/${globalStreak.todayDue} complétés.`;

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: colors.background }]}
      edges={['top', 'bottom']}
    >
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retour à Aujourd’hui"
          hitSlop={8}
          onPress={goBack}
          style={({ pressed }) => [
            styles.backButton,
            {
              backgroundColor: colors.surfaceMuted,
              borderColor: colors.border,
              opacity: pressed ? 0.7 : 1,
            },
          ]}
        >
          <Text style={[styles.backIcon, { color: colors.text }]}>‹</Text>
        </Pressable>
        <View style={styles.headerText}>
          <Text numberOfLines={1} style={[styles.title, { color: colors.text }]}>
            Statistiques
          </Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            Votre progression
          </Text>
        </View>
        <ThemeToggle />
      </View>

      {loadError ? (
        <View style={[styles.messageCard, { backgroundColor: colors.dangerSoft }]}>
          <Text style={[styles.messageText, { color: colors.danger }]}>{loadError}</Text>
          <Button title="Réessayer" variant="secondary" onPress={reload} style={styles.retryButton} />
        </View>
      ) : null}

      {!loadError && summary && streaks && globalStreak && heatmap ? (
        <ScrollView contentContainerStyle={styles.content}>
          <View
            style={[
              styles.levelCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.levelRow}>
              <View style={styles.levelText}>
                <Text style={[styles.levelEyebrow, { color: colors.textMuted }]}>Niveau actuel</Text>
                <Text
                  accessibilityLabel={`Niveau ${summary.level}`}
                  style={[styles.levelValue, { color: colors.text }]}
                >
                  Niveau {summary.level}
                </Text>
              </View>
              <View style={[styles.xpBadge, { backgroundColor: colors.primarySoft }]}>
                <Text
                  accessibilityLabel={`${summary.totalXp} XP cumulés`}
                  style={[styles.xpBadgeText, { color: colors.primary }]}
                >
                  {summary.totalXp} XP
                </Text>
              </View>
            </View>

            <View style={styles.progressBlock}>
              <View style={styles.progressHeader}>
                <Text style={[styles.progressLabel, { color: colors.text }]}>{progressLabel}</Text>
                <Text style={[styles.progressPercent, { color: colors.textMuted }]}>
                  {percent} %
                </Text>
              </View>
              <View
                accessibilityRole="progressbar"
                accessibilityLabel={progressLabel}
                accessibilityValue={{
                  min: 0,
                  max: summary.xpForNextLevel,
                  now: summary.xpIntoLevel,
                }}
                style={[styles.progressTrack, { backgroundColor: colors.surfaceMuted }]}
              >
                <View
                  style={[
                    styles.progressFill,
                    { backgroundColor: colors.primary, width: `${percent}%` },
                  ]}
                />
              </View>
              <Text style={[styles.progressHint, { color: colors.textMuted }]}>
                Encore {summary.xpRemainingForNextLevel} XP pour atteindre le niveau {nextLevel}.
              </Text>
            </View>
          </View>

          <ActivityHeatmap
            summary={heatmap}
            mode={heatmap.mode}
            onModeChange={changeHeatmapMode}
          />

          <View
            style={[
              styles.streakCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Série globale
            </Text>
            <View style={styles.globalStreakRow}>
              <Text
                accessibilityElementsHidden
                importantForAccessibility="no"
                style={styles.flameIcon}
              >
                🔥
              </Text>
              <View style={styles.globalStreakText}>
                <Text
                  accessibilityLabel={`Série globale actuelle : ${formatDays(globalStreak.current)}`}
                  style={[styles.globalStreakValue, { color: colors.text }]}
                >
                  {formatDays(globalStreak.current)}
                </Text>
                <Text style={[styles.globalStreakHint, { color: colors.textMuted }]}>
                  {globalStreak.hasHistory
                    ? 'jours consécutifs de journées complètes'
                    : 'aucune journée enregistrée'}
                </Text>
              </View>
            </View>
            <Text
              style={[
                styles.streakStatus,
                { color: globalStreak.todayComplete ? colors.primary : colors.textMuted },
              ]}
            >
              {todayStreakLabel}
            </Text>
            {globalStreak.hasHistory ? (
              <Text style={[styles.streakRecord, { color: colors.textMuted }]}>
                Record : {formatDays(globalStreak.best)}
              </Text>
            ) : null}
          </View>

          <View
            style={[
              styles.detailCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Séries par habitude
            </Text>
            {streaks.habits.length === 0 ? (
              <Text style={[styles.detailValue, { color: colors.textMuted }]}>
                Créez une habitude pour suivre sa série.
              </Text>
            ) : (
              streaks.habits.map((entry, index) => (
                <View key={entry.habitId} style={styles.habitStreakBlock}>
                  {index > 0 ? (
                    <View style={[styles.divider, { backgroundColor: colors.border }]} />
                  ) : null}
                  <View
                    accessible
                    accessibilityLabel={`${entry.habitName}${entry.deleted ? ' (supprimée)' : ''} : série de ${formatDays(entry.current)}, record de ${formatDays(entry.best)}`}
                    style={styles.habitStreakRow}
                  >
                    <View style={styles.habitStreakIdentity}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.detailLabel,
                          { color: entry.deleted ? colors.textMuted : colors.text },
                        ]}
                      >
                        {entry.habitName}
                      </Text>
                      {entry.deleted ? (
                        <Text style={[styles.deletedTag, { color: colors.textMuted }]}>
                          Supprimée
                        </Text>
                      ) : null}
                    </View>
                    <View style={styles.habitStreakRight}>
                      <View
                        style={[
                          styles.habitStreakBadge,
                          {
                            backgroundColor:
                              entry.current > 0 ? colors.primarySoft : colors.surfaceMuted,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.habitStreakBadgeText,
                            { color: entry.current > 0 ? colors.primary : colors.textMuted },
                          ]}
                        >
                          {formatDays(entry.current)}
                        </Text>
                      </View>
                      <Text style={[styles.habitStreakRecord, { color: colors.textMuted }]}>
                        Record : {formatDays(entry.best)}
                      </Text>
                    </View>
                  </View>
                </View>
              ))
            )}
          </View>

          <View
            style={[
              styles.detailCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              XP cumulée
            </Text>
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.text }]}>
                Habitudes complétées
              </Text>
              <Text style={[styles.detailValue, { color: colors.textMuted }]}>
                {summary.habitCompletions} · {summary.habitCompletions * HABIT_COMPLETION_XP} XP
              </Text>
            </View>
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.text }]}>
                Tâches complétées
              </Text>
              <Text style={[styles.detailValue, { color: colors.textMuted }]}>
                {summary.taskCompletions} · {summary.taskCompletions * TASK_COMPLETION_XP} XP
              </Text>
            </View>
          </View>

          <View style={[styles.noteCard, { backgroundColor: colors.surfaceMuted }]}>
            <Text style={[styles.noteText, { color: colors.textMuted }]}>
              {HABIT_COMPLETION_XP} XP par habitude complétée, {TASK_COMPLETION_XP} XP par tâche
              complétée. Chaque niveau suivant demande {XP_PER_LEVEL} XP cumulés de plus
              (niveau 1 à 0 XP, niveau 2 à 100 XP, niveau 3 à 200 XP…).
            </Text>
            <Text style={[styles.noteText, { color: colors.textMuted }]}>
              Une journée est complète lorsque toutes les habitudes planifiées et toutes les
              tâches à échéance ce jour-là sont cochées ; une journée sans rien de dû compte
              comme complète. Une habitude ne compte que sur ses jours planifiés, et un jour non
              planifié est neutre.
            </Text>
            <Text style={[styles.noteText, { color: colors.textMuted }]}>
              Le calcul est effectué localement sur l’appareil, sans réseau.
            </Text>
          </View>
        </ScrollView>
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
    fontSize: 22,
    fontWeight: '700',
    lineHeight: 24,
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
    fontSize: typography.small,
    fontWeight: '600',
  },
  content: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  levelCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.lg,
  },
  levelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  levelText: {
    flex: 1,
    gap: spacing.xs,
  },
  levelEyebrow: {
    fontSize: typography.tiny,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  levelValue: {
    fontSize: typography.title,
    fontWeight: '800',
  },
  xpBadge: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  xpBadgeText: {
    fontSize: typography.heading,
    fontWeight: '800',
  },
  progressBlock: {
    gap: spacing.sm,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  progressLabel: {
    flex: 1,
    fontSize: typography.small,
    fontWeight: '700',
  },
  progressPercent: {
    fontSize: typography.small,
    fontWeight: '600',
  },
  progressTrack: {
    height: 10,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radius.pill,
  },
  progressHint: {
    fontSize: typography.tiny,
    fontWeight: '600',
  },
  streakCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.md,
  },
  globalStreakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  flameIcon: {
    fontSize: 34,
    lineHeight: 40,
  },
  globalStreakText: {
    flex: 1,
    gap: spacing.xs,
  },
  globalStreakValue: {
    fontSize: typography.title,
    fontWeight: '800',
  },
  globalStreakHint: {
    fontSize: typography.small,
    fontWeight: '600',
  },
  streakStatus: {
    fontSize: typography.small,
    fontWeight: '700',
  },
  streakRecord: {
    fontSize: typography.tiny,
    fontWeight: '600',
  },
  detailCard: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.md,
  },
  habitStreakBlock: {
    gap: spacing.md,
  },
  habitStreakRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  habitStreakIdentity: {
    flex: 1,
    gap: 2,
  },
  deletedTag: {
    fontSize: typography.tiny,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  habitStreakRight: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  habitStreakBadge: {
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  habitStreakBadgeText: {
    fontSize: typography.small,
    fontWeight: '800',
  },
  habitStreakRecord: {
    fontSize: typography.tiny,
    fontWeight: '600',
  },
  sectionTitle: {
    fontSize: typography.body,
    fontWeight: '800',
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  detailLabel: {
    flex: 1,
    fontSize: typography.small,
    fontWeight: '600',
  },
  detailValue: {
    fontSize: typography.small,
    fontWeight: '700',
  },
  divider: {
    height: 1,
  },
  noteCard: {
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  noteText: {
    fontSize: typography.tiny,
    lineHeight: 18,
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
