---
status: in-progress
---

# Instruction: Écran Aujourd'hui et navigation

## Architecture projection

```txt
.
├── ✏ app/index.tsx
├── ✅ app/habits.tsx
├── ✅ src/components/today-item-card.tsx
├── ✏ app/_layout.tsx
├── ✏ app/habit/[id].tsx
└── ✏ README.md
```

## Test Scope

| Scenario     | Action                  | Observable outcome   | Actor                           |
| ------------ | ----------------------- | -------------------- | ------------------------------- |
| Setup        | ouvrir l'application sur la route racine | l'écran « Aujourd'hui » liste les habitudes dues et les tâches échues du jour, triées par criticité | browser |
| Happy path   | cocher une entrée en un geste | la case et le style coché apparaissent immédiatement, l'entrée reste dans la liste et l'état est relu après retour sur l'écran | browser |
| Edge case    | décocher une entrée cochée par erreur | la case se vide immédiatement et l'état est retiré de la base locale | browser |
| Edge case    | ouvrir l'écran Habitudes depuis l'en-tête | la liste de gestion des habitudes s'affiche et reste modifiable | browser |
| Teardown     | revenir sur l'écran Aujourd'hui | la liste du jour est rechargée depuis SQLite au focus | browser |

## Wireframe

```txt
┌─────────────────────────────────────┐
│ (1) Header: Aujourd'hui · date       │
│     [Habitudes] [Tâches] [⚙] [☾]     │
├─────────────────────────────────────┤
│ (2) Avancement: 2 / 5 faites  ▓▓░░░  │
├─────────────────────────────────────┤
│ (3) Liste du jour                    │
│  ┌─────────────────────────────────┐ │
│  │ (4) [✓] Nom · méta · Urgent     │ │
│  └─────────────────────────────────┘ │
│  ┌─────────────────────────────────┐ │
│  │ (5) [ ] Nom · méta · Important  │ │
│  └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

1. Header : titre « Aujourd'hui », date locale en français, accès Habitudes, Tâches, Réglages et bascule de thème.
2. Avancement : compteur des entrées faites sur le total du jour et barre de progression.
3. Liste du jour : FlatList des entrées dues aujourd'hui, triées par criticité.
4. Entrée urgente : carte mise en évidence (bordure et badge urgents), case cochée.
5. Entrée normale : carte standard avec criticité et case à cocher en un geste.

## Tasks to do

### `1)` Carte d'entrée du jour

> Un composant accessible affiche une entrée du jour et coche/décoche en un geste.

1. Créer `src/components/today-item-card.tsx` : case accessible (role checkbox, état checked, libellé français), nom, type et résumé, badge de criticité, mise en évidence urgente/importante, style coché (barré et atténué), haptics et appui sur le contenu pour modifier.

### `2)` Écran Aujourd'hui, liste Habitudes et navigation

> La route racine affiche la liste Aujourd'hui et les écrans existants restent accessibles.

1. Réécrire `app/index.tsx` en écran Aujourd'hui (chargement via `listTodayItems` et `listCategories` au focus, en-tête et navigation, compteur et barre d'avancement, états vide/erreur, bascule de complétion immédiate avec retour visuel et persistance, navigation vers l'édition).
2. Déplacer la liste des habitudes dans `app/habits.tsx` (reprendre l'écran existant avec retour vers Aujourd'hui), déclarer la route dans `app/_layout.tsx` et ajuster le retour de secours de `app/habit/[id].tsx`.
3. Documenter la story #4 dans `README.md` puis valider typecheck, tests, lint et export du bundle Android.

## Test acceptance criteria

| Task | Acceptance criteria              |
| ---- | -------------------------------- |
| 1 | La carte expose une case à cocher accessible, reflète l'état coché et met en évidence la criticité urgente. |
| 2 | L'écran racine affiche les habitudes dues et tâches du jour triées par criticité, coche/décoche immédiatement avec persistance SQLite, et les écrans Habitudes/Tâches/Réglages restent accessibles. |
