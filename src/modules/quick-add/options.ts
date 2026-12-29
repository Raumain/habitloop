import type { QuickAddKind, QuickAddOption } from './types';

export const QUICK_ADD_TITLE = 'Ajouter';
export const QUICK_ADD_PROMPT = 'Que voulez-vous ajouter ?';
export const QUICK_ADD_CANCEL_LABEL = 'Annuler';

export const QUICK_ADD_OPTIONS = [
  {
    kind: 'task',
    label: 'Tâche',
    description: 'Une chose à faire, à une date donnée',
    href: '/task/new',
    homeTab: 'task',
  },
  {
    kind: 'habit',
    label: 'Habitude',
    description: 'Une habitude récurrente à suivre',
    href: '/habit/new',
    homeTab: 'habit',
  },
] as const satisfies readonly QuickAddOption[];

export function getQuickAddOption(kind: QuickAddKind): QuickAddOption {
  const option = QUICK_ADD_OPTIONS.find((item) => item.kind === kind);
  if (!option) {
    throw new Error(`Option d’ajout rapide inconnue : ${kind}`);
  }
  return option;
}
