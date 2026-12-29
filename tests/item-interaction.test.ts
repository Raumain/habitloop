import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

import {
  ITEM_CARD_ACTIVATE_ACTION,
  ITEM_CARD_EDIT_ACTION,
  ITEM_CARD_EDIT_LABEL,
  ITEM_CARD_HINT,
  buildItemCardAccessibilityActions,
  buildItemToggleLabel,
  resolveItemCardAction,
} from '../src/modules/today/interaction';
import {
  buildHabitCompletionStates,
  buildTaskCompletionStates,
} from '../src/modules/today/build';

function readSource(relativePath: string): string {
  return readFileSync(new URL(`../${relativePath}`, import.meta.url), 'utf8');
}

function countOccurrences(source: string, needle: string): number {
  return source.split(needle).length - 1;
}

describe('interaction des cartes', () => {
  test('expose les actions d’accessibilité cocher/décocher et modifier', () => {
    expect(buildItemCardAccessibilityActions(false)).toEqual([
      { name: ITEM_CARD_ACTIVATE_ACTION, label: 'Cocher' },
      { name: ITEM_CARD_EDIT_ACTION, label: ITEM_CARD_EDIT_LABEL },
    ]);
    expect(buildItemCardAccessibilityActions(true)).toEqual([
      { name: ITEM_CARD_ACTIVATE_ACTION, label: 'Décocher' },
      { name: ITEM_CARD_EDIT_ACTION, label: 'Modifier' },
    ]);
  });

  test('résout les noms d’action connus et ignore les inconnus', () => {
    expect(resolveItemCardAction('activate')).toBe('toggle');
    expect(resolveItemCardAction('edit')).toBe('edit');
    expect(resolveItemCardAction('inconnu')).toBeNull();
  });

  test('construit un libellé de bascule coché ou décoché', () => {
    expect(buildItemToggleLabel('Boire de l’eau', false)).toBe(
      'Marquer Boire de l’eau comme fait',
    );
    expect(buildItemToggleLabel('Boire de l’eau', true)).toBe(
      'Retirer la marque de Boire de l’eau',
    );
  });

  test('fournit une indication d’utilisation non vide', () => {
    expect(ITEM_CARD_HINT.length).toBeGreaterThan(0);
  });
});

describe('états de complétion par élément', () => {
  test('filtre les habitudes par type et par date et dédoublonne', () => {
    const states = buildHabitCompletionStates(
      [
        { itemType: 'habit', itemId: 'h-1', completedOn: '2026-12-29' },
        { itemType: 'habit', itemId: 'h-1', completedOn: '2026-12-29' },
        { itemType: 'habit', itemId: 'h-2', completedOn: '2026-12-28' },
        { itemType: 'task', itemId: 'h-3', completedOn: '2026-12-29' },
      ],
      '2026-12-29',
    );
    expect(states).toEqual({ 'h-1': true });
  });

  test('associe chaque tâche à la complétion de sa date d’échéance', () => {
    const tasks = [
      { id: 't-1', dueDate: '2026-12-29' },
      { id: 't-2', dueDate: '2026-12-30' },
      { id: 't-3', dueDate: '2026-12-29' },
    ];
    const states = buildTaskCompletionStates(
      [
        { itemType: 'task', itemId: 't-1', completedOn: '2026-12-29' },
        { itemType: 'task', itemId: 't-2', completedOn: '2026-12-29' },
        { itemType: 'habit', itemId: 't-3', completedOn: '2026-12-29' },
      ],
      tasks,
    );
    expect(states).toEqual({ 't-1': true, 't-2': false, 't-3': false });
  });

  test('ignore une tâche complétée à une autre date que son échéance', () => {
    const states = buildTaskCompletionStates(
      [{ itemType: 'task', itemId: 't-1', completedOn: '2026-12-28' }],
      [{ id: 't-1', dueDate: '2026-12-29' }],
    );
    expect(states).toEqual({ 't-1': false });
  });
});

describe('gardes de structure des écrans', () => {
  const cardSources = [
    'src/components/today-item-card.tsx',
    'src/components/task-card.tsx',
    'src/components/habit-card.tsx',
  ];

  for (const cardSource of cardSources) {
    test(`${cardSource} : un seul Pressable racine avec tap, appui long et actions d’accessibilité`, () => {
      const source = readSource(cardSource);
      expect(countOccurrences(source, '<Pressable')).toBe(1);
      expect(source).toContain('onPress={handleToggle}');
      expect(source).toContain('onLongPress={handleEdit}');
      expect(source).toContain('delayLongPress={450}');
      expect(source).toContain('accessibilityActions');
      expect(source).toContain('onAccessibilityAction');
      expect(source).toContain('buildItemCardAccessibilityActions');
      expect(source).toContain('resolveItemCardAction');
      expect(source).not.toContain('onPress={onPress}');
    });
  }

  test('les écrans Tâches et Habitudes persistent la complétion via le module today', () => {
    for (const screenSource of ['app/tasks.tsx', 'app/habits.tsx']) {
      const source = readSource(screenSource);
      expect(source).toContain('toggleTodayItemCompleted');
      expect(source).toContain('onToggle=');
      expect(source).toContain('onEdit=');
      expect(source).toContain('completionStates');
    }
  });

  test('l’accueil ouvre l’édition par onEdit', () => {
    const source = readSource('app/(tabs)/index.tsx');
    expect(source).toContain('onEdit={');
    expect(source).not.toContain('onPress={() => openItem(');
  });
});
