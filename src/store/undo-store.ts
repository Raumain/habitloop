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
  offer: (action: UndoAction) => void;
  clear: (nonce?: number) => void;
  undo: () => void;
}

export const useUndoStore = create<UndoState>((set, get) => ({
  pending: null,
  nonce: 0,
  offer: (action) => set((state) => ({ pending: action, nonce: state.nonce + 1 })),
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
    set({ pending: null });
    action.restore();
  },
}));
