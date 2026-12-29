export const ITEM_CARD_ACTIVATE_ACTION = 'activate';
export const ITEM_CARD_EDIT_ACTION = 'edit';
export const ITEM_CARD_EDIT_LABEL = 'Modifier';
export const ITEM_CARD_HINT = 'Tapez pour cocher ou décocher, appui long pour modifier';

export interface ItemCardAccessibilityAction {
  name: string;
  label: string;
}

export type ItemCardAction = 'toggle' | 'edit';

export function buildItemCardAccessibilityActions(
  completed: boolean,
): ItemCardAccessibilityAction[] {
  return [
    { name: ITEM_CARD_ACTIVATE_ACTION, label: completed ? 'Décocher' : 'Cocher' },
    { name: ITEM_CARD_EDIT_ACTION, label: ITEM_CARD_EDIT_LABEL },
  ];
}

export function resolveItemCardAction(actionName: string): ItemCardAction | null {
  if (actionName === ITEM_CARD_ACTIVATE_ACTION) return 'toggle';
  if (actionName === ITEM_CARD_EDIT_ACTION) return 'edit';
  return null;
}

export function buildItemToggleLabel(name: string, completed: boolean): string {
  return completed ? `Retirer la marque de ${name}` : `Marquer ${name} comme fait`;
}
