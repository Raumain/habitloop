export const QUICK_ADD_KINDS = ['task', 'habit'] as const;
export type QuickAddKind = (typeof QUICK_ADD_KINDS)[number];

export type QuickAddHomeTab = QuickAddKind;

export interface QuickAddOption {
  kind: QuickAddKind;
  label: string;
  description: string;
  /** Route du formulaire complet de création déjà existant. */
  href: '/task/new' | '/habit/new';
  /** Onglet de l'accueil à activer pour voir l'élément créé au retour. */
  homeTab: QuickAddHomeTab;
}
