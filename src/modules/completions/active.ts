export type CompletionItemKind = 'habit' | 'task';

export interface CompletionOwnership {
  itemType: CompletionItemKind;
  itemId: string;
}

export interface ItemLifetime {
  id: string;
  deletedAt: number | null;
}

export interface ActivityItems {
  habits: readonly ItemLifetime[];
  tasks: readonly ItemLifetime[];
}

/**
 * Ne conserve que les complétions rattachées à une entrée active (non
 * supprimée logiquement). Les complétions d'une entrée supprimée restent en
 * base pour l'export et l'historique, mais ne comptent plus dans l'XP, le
 * niveau, la heatmap, les statistiques ni les séries. Annuler la suppression
 * (restauration logique) les réactive automatiquement.
 */
export function filterActiveCompletions<T extends CompletionOwnership>(
  completions: readonly T[],
  items: ActivityItems,
): T[] {
  const activeHabits = new Set(
    items.habits.filter((habit) => habit.deletedAt === null).map((habit) => habit.id),
  );
  const activeTasks = new Set(
    items.tasks.filter((task) => task.deletedAt === null).map((task) => task.id),
  );

  return completions.filter((completion) =>
    completion.itemType === 'habit'
      ? activeHabits.has(completion.itemId)
      : activeTasks.has(completion.itemId),
  );
}
