export type CompletionItemType = 'habit' | 'task';

export interface XpCompletionSource {
  itemType: CompletionItemType;
  itemId: string;
  completedOn: string;
  completedAt?: number;
}

export interface XpCounts {
  habitCompletions: number;
  taskCompletions: number;
}

export interface GamificationSummary extends XpCounts {
  totalXp: number;
  level: number;
  currentLevelThreshold: number;
  nextLevelThreshold: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  xpRemainingForNextLevel: number;
  /** Progression dans le niveau courant, entre 0 et 1. */
  progress: number;
}
