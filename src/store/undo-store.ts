import { create } from 'zustand';

export interface UndoAction {
  /** Message affiché dans la snackbar, en français. */
  message: string;
  /** Annule la suppression et restaure l'élément, son XP et les données recalculées. */
  restore: () => void;
}

interface UndoState {
  pending: UndoAction | null;
  /** Incrémenté à chaque nouvelle action pour relancer le délai d'expiration. */
  nonce: number;
  /**
   * Signal de révision : incrémenté à chaque suppression annulable et à chaque
   * annulation, afin que les écrans affichés rechargent leurs données.
   */
  revision: number;
  offer: (action: UndoAction) => void;
  clear: (nonce?: number) => void;
  undo: () => void;
}

export const useUndoStore = create<UndoState>((set, get) => ({
  pending: null,
  nonce: 0,
  revision: 0,
  offer: (action) =>
    set((state) => ({
      pending: action,
      nonce: state.nonce + 1,
      revision: state.revision + 1,
    })),
  clear: (nonce) => {
    const state = get();
    if (nonce !== undefined && state.nonce !== nonce) {
      return;
    }
    set({ pending: null });
  },
  undo: () => {
    const action = get().pending;
    if (!action) {
      return;
    }
    set((state) => ({ pending: null, revision: state.revision + 1 }));
    action.restore();
  },
}));
