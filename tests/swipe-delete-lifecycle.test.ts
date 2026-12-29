import { beforeEach, describe, expect, mock, test } from 'bun:test';

// Isole l'orchestration suppression → snackbar → annulation des services
// natifs (SQLite, notifications) : le recalcul XP/heatmap/séries par les
// repositories réels est couvert par tests/xp-lifecycle.test.ts.
const calls: string[] = [];
const activeHabits = new Set<string>();
const activeTasks = new Set<string>();

mock.module('../src/modules/habits', () => ({
  deleteHabit: (id: string) => {
    calls.push(`deleteHabit:${id}`);
    activeHabits.delete(id);
  },
  restoreHabit: (id: string) => {
    calls.push(`restoreHabit:${id}`);
    activeHabits.add(id);
  },
}));

mock.module('../src/modules/tasks', () => ({
  deleteTask: (id: string) => {
    calls.push(`deleteTask:${id}`);
    activeTasks.delete(id);
  },
  restoreTask: (id: string) => {
    calls.push(`restoreTask:${id}`);
    activeTasks.add(id);
  },
}));

const { createDeleteUndoAction, deleteItemWithUndo } = await import(
  '../src/modules/deletion/service'
);
const { useUndoStore } = await import('../src/store/undo-store');

beforeEach(() => {
  calls.length = 0;
  activeHabits.clear();
  activeTasks.clear();
  useUndoStore.setState({ pending: null, nonce: 0, revision: 0 });
});

describe('suppression par glissement puis annulation', () => {
  test('supprime une habitude, propose la snackbar, puis restaure à l’annulation', () => {
    activeHabits.add('h-1');

    deleteItemWithUndo('habit', 'h-1');
    expect(calls).toEqual(['deleteHabit:h-1']);
    expect(activeHabits.has('h-1')).toBe(false);
    expect(useUndoStore.getState().pending?.message).toBe(
      'Habitude supprimée. Son XP et les statistiques ont été recalculés.',
    );
    expect(useUndoStore.getState().revision).toBe(1);

    useUndoStore.getState().undo();
    expect(calls).toEqual(['deleteHabit:h-1', 'restoreHabit:h-1']);
    expect(activeHabits.has('h-1')).toBe(true);
    expect(useUndoStore.getState().pending).toBeNull();
    // La révision prévient les écrans de recharger leurs données recalculées.
    expect(useUndoStore.getState().revision).toBe(2);
  });

  test('supprime une tâche, propose la snackbar, puis restaure à l’annulation', () => {
    activeTasks.add('t-1');

    deleteItemWithUndo('task', 't-1');
    expect(calls).toEqual(['deleteTask:t-1']);
    expect(activeTasks.has('t-1')).toBe(false);
    expect(useUndoStore.getState().pending?.message).toBe(
      'Tâche supprimée. Son XP et les statistiques ont été recalculés.',
    );

    useUndoStore.getState().undo();
    expect(calls).toEqual(['deleteTask:t-1', 'restoreTask:t-1']);
    expect(activeTasks.has('t-1')).toBe(true);
  });

  test('ignore une restauration impossible sans faire échouer l’annulation', () => {
    const undoAction = createDeleteUndoAction('habit', 'h-absente');
    expect(() => undoAction.restore()).not.toThrow();
  });
});
