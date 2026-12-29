import type {
  CompletionItemType,
  GamificationSummary,
  XpCompletionSource,
  XpCounts,
} from './types';

/**
 * Règles de gamification (spec HabitLoop) :
 * - une habitude complétée rapporte 10 XP, une tâche complétée rapporte 5 XP ;
 * - le niveau 1 est à 0 XP, et pour atteindre le niveau n (n ≥ 2) il faut
 *   100 × (n − 1) XP cumulés (soit 100 XP par niveau, progression linéaire) ;
 * - l'XP n'est accordée qu'une fois par occurrence et par jour.
 */
export const HABIT_COMPLETION_XP = 10;
export const TASK_COMPLETION_XP = 5;
export const XP_PER_LEVEL = 100;

export function xpForCompletion(itemType: CompletionItemType): number {
  return itemType === 'habit' ? HABIT_COMPLETION_XP : TASK_COMPLETION_XP;
}

export function xpThresholdForLevel(level: number): number {
  if (!Number.isFinite(level)) {
    throw new RangeError('Le niveau doit être un nombre fini.');
  }
  const normalizedLevel = Math.max(1, Math.floor(level));
  return XP_PER_LEVEL * (normalizedLevel - 1);
}

export function levelForXp(totalXp: number): number {
  const normalizedXp = Number.isFinite(totalXp) ? Math.max(0, Math.floor(totalXp)) : 0;
  return Math.floor(normalizedXp / XP_PER_LEVEL) + 1;
}

function completionKey(completion: XpCompletionSource): string {
  return `${completion.itemType}:${completion.itemId}:${completion.completedOn}`;
}

export function countUniqueCompletions(
  completions: readonly XpCompletionSource[],
): XpCounts {
  const seen = new Set<string>();
  let habitCompletions = 0;
  let taskCompletions = 0;

  for (const completion of completions) {
    const key = completionKey(completion);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    if (completion.itemType === 'habit') {
      habitCompletions += 1;
    } else if (completion.itemType === 'task') {
      taskCompletions += 1;
    }
  }

  return { habitCompletions, taskCompletions };
}

function totalXpFromCounts(counts: XpCounts): number {
  return (
    counts.habitCompletions * xpForCompletion('habit') +
    counts.taskCompletions * xpForCompletion('task')
  );
}

export function computeTotalXp(completions: readonly XpCompletionSource[]): number {
  return totalXpFromCounts(countUniqueCompletions(completions));
}

export function computeGamificationSummary(
  completions: readonly XpCompletionSource[],
): GamificationSummary {
  const counts = countUniqueCompletions(completions);
  const totalXp = totalXpFromCounts(counts);
  const level = levelForXp(totalXp);
  const currentLevelThreshold = xpThresholdForLevel(level);
  const nextLevelThreshold = xpThresholdForLevel(level + 1);
  const xpIntoLevel = Math.max(0, totalXp - currentLevelThreshold);
  const xpForNextLevel = nextLevelThreshold - currentLevelThreshold;
  const xpRemainingForNextLevel = Math.max(0, nextLevelThreshold - totalXp);
  const progress =
    xpForNextLevel === 0
      ? 0
      : Math.min(1, Math.max(0, xpIntoLevel / xpForNextLevel));

  return {
    ...counts,
    totalXp,
    level,
    currentLevelThreshold,
    nextLevelThreshold,
    xpIntoLevel,
    xpForNextLevel,
    xpRemainingForNextLevel,
    progress,
  };
}
