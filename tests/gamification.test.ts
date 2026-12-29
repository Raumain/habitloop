import { describe, expect, test } from 'bun:test';

import {
  HABIT_COMPLETION_XP,
  TASK_COMPLETION_XP,
  computeGamificationSummary,
  computeTotalXp,
  countUniqueCompletions,
  levelForXp,
  xpForCompletion,
  xpThresholdForLevel,
} from '../src/modules/gamification/xp';
import type { XpCompletionSource } from '../src/modules/gamification/types';

function habitCompletion(id: string, completedOn = '2026-12-29'): XpCompletionSource {
  return { itemType: 'habit', itemId: id, completedOn, completedAt: 100 };
}

function taskCompletion(id: string, completedOn = '2026-12-29'): XpCompletionSource {
  return { itemType: 'task', itemId: id, completedOn, completedAt: 200 };
}

describe('règles d’XP', () => {
  test('attribue 10 XP par habitude et 5 XP par tâche', () => {
    expect(xpForCompletion('habit')).toBe(10);
    expect(xpForCompletion('task')).toBe(5);
    expect(HABIT_COMPLETION_XP).toBe(10);
    expect(TASK_COMPLETION_XP).toBe(5);
  });

  test('seuil cumulé du niveau n : 100 × (n − 1), niveau 1 à 0 XP', () => {
    expect(xpThresholdForLevel(1)).toBe(0);
    expect(xpThresholdForLevel(2)).toBe(100);
    expect(xpThresholdForLevel(3)).toBe(200);
    expect(xpThresholdForLevel(4)).toBe(300);
    expect(xpThresholdForLevel(5)).toBe(400);
    expect(xpThresholdForLevel(0)).toBe(0);
    expect(() => xpThresholdForLevel(Number.NaN)).toThrow(RangeError);
    expect(() => xpThresholdForLevel(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });

  test('déduit le niveau de l’XP cumulée', () => {
    expect(levelForXp(0)).toBe(1);
    expect(levelForXp(99)).toBe(1);
    expect(levelForXp(100)).toBe(2);
    expect(levelForXp(199)).toBe(2);
    expect(levelForXp(200)).toBe(3);
    expect(levelForXp(450)).toBe(5);
    expect(levelForXp(-10)).toBe(1);
  });
});

describe('calcul de l’XP cumulée', () => {
  test('retourne 0 XP sans complétion', () => {
    expect(computeTotalXp([])).toBe(0);
    expect(countUniqueCompletions([])).toEqual({ habitCompletions: 0, taskCompletions: 0 });
  });

  test('additionne les habitudes et les tâches complétées', () => {
    const completions = [
      habitCompletion('h1'),
      habitCompletion('h2', '2026-12-28'),
      taskCompletion('t1'),
    ];
    expect(computeTotalXp(completions)).toBe(25);
    expect(countUniqueCompletions(completions)).toEqual({
      habitCompletions: 2,
      taskCompletions: 1,
    });
  });

  test('n’accorde l’XP qu’une fois par occurrence et par jour', () => {
    const completions = [
      habitCompletion('h1', '2026-12-29'),
      habitCompletion('h1', '2026-12-29'),
      habitCompletion('h1', '2026-12-30'),
      taskCompletion('h1', '2026-12-29'),
    ];
    expect(computeTotalXp(completions)).toBe(10 + 10 + 5);
    expect(countUniqueCompletions(completions)).toEqual({
      habitCompletions: 2,
      taskCompletions: 1,
    });
  });
});

describe('résumé de progression', () => {
  test('démarre au niveau 1 sans complétion', () => {
    expect(computeGamificationSummary([])).toEqual({
      habitCompletions: 0,
      taskCompletions: 0,
      totalXp: 0,
      level: 1,
      currentLevelThreshold: 0,
      nextLevelThreshold: 100,
      xpIntoLevel: 0,
      xpForNextLevel: 100,
      xpRemainingForNextLevel: 100,
      progress: 0,
    });
  });

  test('reste niveau 1 en dessous de 100 XP', () => {
    const summary = computeGamificationSummary([
      habitCompletion('h1'),
      habitCompletion('h2'),
      habitCompletion('h3'),
      taskCompletion('t1'),
    ]);
    expect(summary).toEqual({
      habitCompletions: 3,
      taskCompletions: 1,
      totalXp: 35,
      level: 1,
      currentLevelThreshold: 0,
      nextLevelThreshold: 100,
      xpIntoLevel: 35,
      xpForNextLevel: 100,
      xpRemainingForNextLevel: 65,
      progress: 0.35,
    });
  });

  test('passe au niveau 2 à 100 XP cumulés', () => {
    const completions = [
      ...Array.from({ length: 9 }, (_, index) => habitCompletion(`h${index}`)),
      taskCompletion('t1'),
      taskCompletion('t2'),
    ];
    const summary = computeGamificationSummary(completions);
    expect(summary.totalXp).toBe(100);
    expect(summary.level).toBe(2);
    expect(summary.currentLevelThreshold).toBe(100);
    expect(summary.nextLevelThreshold).toBe(200);
    expect(summary.xpIntoLevel).toBe(0);
    expect(summary.xpForNextLevel).toBe(100);
    expect(summary.xpRemainingForNextLevel).toBe(100);
    expect(summary.progress).toBe(0);
  });

  test('progresse linéairement de 100 XP par niveau', () => {
    const completions = [
      ...Array.from({ length: 12 }, (_, index) => habitCompletion(`h${index}`)),
      ...Array.from({ length: 7 }, (_, index) => taskCompletion(`t${index}`)),
    ];
    // 12 × 10 + 7 × 5 = 155 XP → niveau 2, 55 XP dans le niveau.
    const summary = computeGamificationSummary(completions);
    expect(summary.totalXp).toBe(155);
    expect(summary.level).toBe(2);
    expect(summary.xpIntoLevel).toBe(55);
    expect(summary.xpRemainingForNextLevel).toBe(45);
    expect(summary.progress).toBeCloseTo(0.55, 5);

    // 45 habitudes × 10 = 450 XP → niveau 5 (seuil 400), pas niveau 3 comme
    // le voudrait une courbe croissante de +50 XP par niveau.
    const high = computeGamificationSummary(
      Array.from({ length: 45 }, (_, index) => habitCompletion(`x${index}`)),
    );
    expect(high.totalXp).toBe(450);
    expect(high.level).toBe(5);
    expect(high.currentLevelThreshold).toBe(400);
    expect(high.xpIntoLevel).toBe(50);
    expect(high.xpRemainingForNextLevel).toBe(50);
    expect(high.progress).toBeCloseTo(0.5, 5);
  });
});
