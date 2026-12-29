export const APP_TABS = [
  { name: 'index', label: 'Accueil', href: '/', icon: '🏠' },
  { name: 'calendar', label: 'Calendrier', href: '/calendar', icon: '📅' },
  { name: 'stats', label: 'Stats', href: '/stats', icon: '📊' },
] as const;

export type AppTabDefinition = (typeof APP_TABS)[number];
export type AppTabName = AppTabDefinition['name'];

export function getTabDefinition(name: string): AppTabDefinition | undefined {
  return APP_TABS.find((tab) => tab.name === name);
}

export function isTabActive(name: string, activeName: string): boolean {
  return name === activeName;
}
