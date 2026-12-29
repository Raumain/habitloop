export type DeletableKind = 'habit' | 'task';

export const DELETE_ACTION_LABEL = 'Supprimer';

/** Largeur du bouton révélé par le glissement vers la gauche (en points). */
export const SWIPE_ACTION_WIDTH = 96;

export function buildDeleteUndoMessage(kind: DeletableKind): string {
  return kind === 'habit'
    ? 'Habitude supprimée. Son XP et les statistiques ont été recalculés.'
    : 'Tâche supprimée. Son XP et les statistiques ont été recalculés.';
}

export function buildDeleteAccessibilityLabel(kind: DeletableKind, itemName: string): string {
  const article = kind === 'habit' ? 'l’habitude' : 'la tâche';
  return `${DELETE_ACTION_LABEL} ${article} ${itemName}`;
}

export function buildDeleteErrorMessage(kind: DeletableKind): string {
  return kind === 'habit'
    ? 'La suppression de l’habitude a échoué. Réessayez.'
    : 'La suppression de la tâche a échoué. Réessayez.';
}
