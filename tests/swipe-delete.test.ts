import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

import {
  DELETE_ACTION_LABEL,
  SWIPE_ACTION_WIDTH,
  buildDeleteAccessibilityLabel,
  buildDeleteErrorMessage,
  buildDeleteUndoMessage,
} from '../src/modules/deletion/messages';

function readSource(relativePath: string): string {
  return readFileSync(new URL(`../${relativePath}`, import.meta.url), 'utf8');
}

function countOccurrences(source: string, needle: string): number {
  return source.split(needle).length - 1;
}

describe('messages de suppression par glissement', () => {
  test('propose un libellé de bouton français et la largeur d’action', () => {
    expect(DELETE_ACTION_LABEL).toBe('Supprimer');
    expect(SWIPE_ACTION_WIDTH).toBeGreaterThan(0);
  });

  test('construit les messages d’annulation et d’erreur par type', () => {
    expect(buildDeleteUndoMessage('habit')).toContain('Habitude supprimée');
    expect(buildDeleteUndoMessage('habit')).toContain('Son XP et les statistiques ont été recalculés');
    expect(buildDeleteUndoMessage('task')).toContain('Tâche supprimée');
    expect(buildDeleteUndoMessage('task')).toContain('Son XP et les statistiques ont été recalculés');
    expect(buildDeleteErrorMessage('habit')).toContain('La suppression de l’habitude a échoué');
    expect(buildDeleteErrorMessage('task')).toContain('La suppression de la tâche a échoué');
  });

  test('construit un libellé accessible nommant l’élément supprimé', () => {
    expect(buildDeleteAccessibilityLabel('habit', 'Sport')).toBe('Supprimer l’habitude Sport');
    expect(buildDeleteAccessibilityLabel('task', 'Dentiste')).toBe('Supprimer la tâche Dentiste');
  });
});

describe('composant de glissement vers la gauche', () => {
  const source = readSource('src/components/swipe-to-delete.tsx');

  test('révèle l’action de droite avec un bouton Supprimer', () => {
    expect(source).toContain(
      "import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable'",
    );
    expect(source).toContain('renderRightActions');
    expect(source).toContain('overshootRight={false}');
    expect(source).toContain('DELETE_ACTION_LABEL');
    expect(source).toContain('accessibilityLabel');
    expect(source).toContain('onPress');
    expect(source).toContain('onDelete()');
    expect(source).toContain('swipeableMethods.close()');
    expect(source).toContain('Haptics.notificationAsync');
  });

  test('respecte l’état désactivé et reste local', () => {
    expect(source).toContain('enabled={!disabled}');
    expect(source).not.toContain('fetch(');
    expect(source).not.toContain('http://');
    expect(source).not.toContain('https://');
  });
});

describe('service de suppression avec annulation', () => {
  const source = readSource('src/modules/deletion/service.ts');

  test('supprime logiquement puis propose l’annulation qui restaure l’élément', () => {
    expect(source).toContain('deleteHabit(id)');
    expect(source).toContain('deleteTask(id)');
    expect(source).toContain('restoreHabit(id)');
    expect(source).toContain('restoreTask(id)');
    expect(source).toContain('useUndoStore.getState().offer(');
    expect(source).toContain('createDeleteUndoAction');
    expect(source).toContain('buildDeleteUndoMessage');
    expect(source).not.toContain('fetch(');
    expect(source).not.toContain('https://');
  });
});

describe('cartes et écrans portant le glissement', () => {
  const cardSources: [string, string][] = [
    ['src/components/today-item-card.tsx', 'kind={item.kind}'],
    ['src/components/task-card.tsx', 'kind="task"'],
    ['src/components/habit-card.tsx', 'kind="habit"'],
  ];

  for (const [cardSource, kindAttribute] of cardSources) {
    test(`${cardSource} : enveloppe la carte dans SwipeToDelete`, () => {
      const source = readSource(cardSource);
      expect(source).toContain("import { SwipeToDelete } from '@/components/swipe-to-delete'");
      expect(source).toContain('<SwipeToDelete');
      expect(source).toContain(kindAttribute);
      expect(source).toContain('itemName=');
      expect(source).toContain('onDelete={onDelete}');
      expect(source).toContain('disabled={busy}');
      // Le Pressable racine de la carte reste unique (tap et appui long).
      expect(countOccurrences(source, '<Pressable')).toBe(1);
    });
  }

  test('l’accueil supprime depuis les éléments actifs et terminés', () => {
    const source = readSource('app/(tabs)/index.tsx');
    expect(source).toContain("import { buildDeleteErrorMessage, deleteItemWithUndo } from '@/modules/deletion'");
    expect(source).toContain('deleteItemWithUndo(item.kind, item.id)');
    expect(source).toContain('const handleDelete = (item: TodayItem)');
    expect(source).toContain('onDelete={() => handleDelete(item)}');
    // Un pour les éléments actifs, un pour les éléments terminés repliés.
    expect(countOccurrences(source, 'onDelete={() => handleDelete(item)}')).toBe(2);
    expect(source).toContain('reload()');
  });

  test('les écrans complets Tâches et Habitudes suppriment par glissement', () => {
    const tasks = readSource('app/tasks.tsx');
    expect(tasks).toContain('deleteItemWithUndo(\'task\', task.id)');
    expect(tasks).toContain('onDelete={() => handleDelete(item)}');
    expect(tasks).toContain('reload()');

    const habits = readSource('app/habits.tsx');
    expect(habits).toContain('deleteItemWithUndo(\'habit\', habit.id)');
    expect(habits).toContain('onDelete={() => handleDelete(item)}');
    expect(habits).toContain('reload()');
  });

  test('la snackbar annule et recharge les écrans concernés', () => {
    const snackbar = readSource('src/components/undo-snackbar.tsx');
    expect(snackbar).toContain('undo()');
    expect(snackbar).toContain('UNDO_SNACKBAR_DURATION_MS');
    for (const screen of [
      'app/(tabs)/index.tsx',
      'app/tasks.tsx',
      'app/habits.tsx',
      'app/(tabs)/stats.tsx',
      'app/(tabs)/calendar.tsx',
    ]) {
      const source = readSource(screen);
      expect(source).toContain('undoRevision');
    }
  });
});
