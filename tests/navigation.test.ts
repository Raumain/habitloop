import { describe, expect, test } from 'bun:test';

import { APP_TABS, getTabDefinition, isTabActive } from '../src/modules/navigation/tabs';

describe('navigation par onglets', () => {
  test('expose exactement trois onglets dans l’ordre Accueil, Calendrier, Stats', () => {
    expect(APP_TABS.map((tab) => tab.label)).toEqual(['Accueil', 'Calendrier', 'Stats']);
    expect(APP_TABS).toHaveLength(3);
  });

  test('associe chaque onglet à sa route', () => {
    expect(APP_TABS.map((tab) => tab.href)).toEqual(['/', '/calendar', '/stats']);
    expect(APP_TABS.map((tab) => tab.name)).toEqual(['index', 'calendar', 'stats']);
  });

  test('retrouve un onglet par nom et détecte l’onglet actif', () => {
    expect(getTabDefinition('calendar')).toMatchObject({ label: 'Calendrier' });
    expect(getTabDefinition('inconnu')).toBeUndefined();
    expect(isTabActive('stats', 'stats')).toBe(true);
    expect(isTabActive('stats', 'index')).toBe(false);
  });
});
