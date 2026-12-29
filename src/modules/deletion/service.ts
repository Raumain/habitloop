import { deleteHabit, restoreHabit } from '@/modules/habits';
import { deleteTask, restoreTask } from '@/modules/tasks';
import { useUndoStore, type UndoAction } from '@/store/undo-store';

import { buildDeleteUndoMessage, type DeletableKind } from './messages';

/**
 * Construit l'action d'annulation d'une suppression : restaurer l'élément
 * rétablit ses complétions et déclenche le recalcul complet de l'XP, du
 * niveau, de la heatmap, des statistiques et des séries.
 */
export function createDeleteUndoAction(kind: DeletableKind, id: string): UndoAction {
  return {
    message: buildDeleteUndoMessage(kind),
    restore: () => {
      try {
        if (kind === 'habit') {
          restoreHabit(id);
        } else {
          restoreTask(id);
        }
      } catch {
        // L'élément a déjà été restauré ou n'existe plus.
      }
    },
  };
}

/**
 * Supprime logiquement une tâche ou une habitude puis propose l'annulation
 * dans la snackbar globale. Tout est local : aucune requête réseau n'est
 * effectuée.
 */
export function deleteItemWithUndo(kind: DeletableKind, id: string): void {
  if (kind === 'habit') {
    deleteHabit(id);
  } else {
    deleteTask(id);
  }
  useUndoStore.getState().offer(createDeleteUndoAction(kind, id));
}
