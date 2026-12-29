import { beforeEach, describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

import { useUndoStore } from '../src/store/undo-store';

function readSource(relativePath: string): string {
  return readFileSync(new URL(`../${relativePath}`, import.meta.url), 'utf8');
}

beforeEach(() => {
  useUndoStore.setState({ pending: null, nonce: 0, revision: 0 });
});

describe('annulation d’une suppression', () => {
  test('propose une action annulable puis restaure l’élément supprimé', () => {
    let restored = false;
    useUndoStore.getState().offer({
      message: 'Habitude supprimée.',
      restore: () => {
        restored = true;
      },
    });

    expect(useUndoStore.getState().pending?.message).toBe('Habitude supprimée.');
    expect(useUndoStore.getState().revision).toBe(1);
    expect(restored).toBe(false);

    useUndoStore.getState().undo();
    expect(restored).toBe(true);
    expect(useUndoStore.getState().pending).toBeNull();
    // La révision avertit les écrans de recharger leurs données.
    expect(useUndoStore.getState().revision).toBe(2);
  });

  test('ignore l’expiration d’une action remplacée par une plus récente', () => {
    useUndoStore.getState().offer({
      message: 'Première suppression',
      restore: () => undefined,
    });
    const firstNonce = useUndoStore.getState().nonce;

    useUndoStore.getState().offer({
      message: 'Seconde suppression',
      restore: () => undefined,
    });

    useUndoStore.getState().clear(firstNonce);
    expect(useUndoStore.getState().pending?.message).toBe('Seconde suppression');

    useUndoStore.getState().clear(useUndoStore.getState().nonce);
    expect(useUndoStore.getState().pending).toBeNull();
  });
});

describe('gardes de structure de l’annulation', () => {
  test('la snackbar est montée au niveau racine', () => {
    const layout = readSource('app/_layout.tsx');
    expect(layout).toContain('UndoSnackbar');
    expect(layout).toContain('<UndoSnackbar />');
  });

  test('la snackbar propose une action Annuler et expire automatiquement', () => {
    const snackbar = readSource('src/components/undo-snackbar.tsx');
    expect(snackbar).toContain('accessibilityLabel="Annuler la suppression"');
    expect(snackbar).toContain('>Annuler</Text>');
    expect(snackbar).toContain('UNDO_SNACKBAR_DURATION_MS');
    expect(snackbar).toContain('clearTimeout(timeout)');
  });

  test('les formulaires d’habitude et de tâche restaurent l’élément à l’annulation', () => {
    const habitScreen = readSource('app/habit/[id].tsx');
    expect(habitScreen).toContain('offerUndo({');
    expect(habitScreen).toContain('restoreHabit(habitId)');
    expect(habitScreen).toContain('Son XP et les statistiques ont été recalculés');

    const taskScreen = readSource('app/task/[id].tsx');
    expect(taskScreen).toContain('offerUndo({');
    expect(taskScreen).toContain('restoreTask(taskId)');
    expect(taskScreen).toContain('Son XP et les statistiques ont été recalculés');
  });

  test('les écrans de données écoutent la révision pour recharger après annulation', () => {
    for (const screen of [
      'app/(tabs)/index.tsx',
      'app/(tabs)/stats.tsx',
      'app/(tabs)/calendar.tsx',
      'app/habits.tsx',
      'app/tasks.tsx',
    ]) {
      const source = readSource(screen);
      expect(source).toContain('useUndoStore');
      expect(source).toContain('undoRevision');
      expect(source).toContain('reload()');
    }
  });
});
