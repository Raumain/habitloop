---
status: done
---

# Instruction: Écrans Réglages et formulaire de catégorie

## Architecture projection

```txt
.
├── ✅ app/settings.tsx
├── ✅ app/category/[id].tsx
├── ✅ app/_layout.tsx
├── ✅ app/index.tsx
└── ✅ README.md
```

## Test Scope

| Scenario     | Action                  | Observable outcome   | Actor                           |
| ------------ | ----------------------- | -------------------- | ------------------------------- |
| Setup        | ouvrir l'application     | l'écran Habitudes affiche un accès aux réglages | browser |
| Happy path   | créer une catégorie depuis Réglages puis revenir | la catégorie apparaît dans la liste des réglages | browser |
| Edge case    | ouvrir la catégorie système ou un nom dupliqué | catégorie système non modifiable, duplication refusée avec message | browser |
| Teardown     | supprimer une catégorie utilisateur | elle disparaît de la liste ; les habitudes retombent sur « Non catégorisé » | browser |

## Wireframe

```txt
┌─────────────────────────────────────┐
│ (1) Header: retour · Réglages · thème│
├─────────────────────────────────────┤
│ (2) Titre section Catégories   +    │
├─────────────────────────────────────┤
│ (3) Liste des catégories            │
│  ┌─────────────────────────────────┐│
│  │ Non catégorisé · Système        ││
│  └─────────────────────────────────┘│
│  ┌─────────────────────────────────┐│
│  │ Catégorie utilisateur        ›  ││
│  └─────────────────────────────────┘│
└─────────────────────────────────────┘
```

1. Header : retour, titre de la page, bascule de thème.
2. En-tête de section : titre « Catégories » et bouton d'ajout.
3. Liste : catégorie système non modifiable puis catégories utilisateur ouvrant le formulaire.

## Tasks to do

### `1)` Écran Réglages et navigation

> Depuis la liste des habitudes, on ouvre les réglages et la liste des catégories.

1. Créer `app/settings.tsx` (header retour, titre, `ThemeToggle`, liste des catégories, bouton `+`, états erreur/vide, accents via `useFocusEffect`).
2. Déclarer les routes `settings` et `category/[id]` dans `app/_layout.tsx` et ajouter un bouton Réglages dans l'en-tête d'`app/index.tsx`.

### `2)` Formulaire de catégorie et documentation

> Création, renommage et suppression d'une catégorie utilisateur depuis le formulaire.

1. Créer `app/category/[id].tsx` (mode nouveau/édition, `TextField`, erreurs de validation françaises, haptics, suppression avec confirmation, catégorie système en lecture seule).
2. Documenter la story #2 dans `README.md` et valider typecheck, tests, lint et export Android.

## Test acceptance criteria

| Task | Acceptance criteria              |
| ---- | -------------------------------- |
| 1 | Les réglages listent « Non catégorisé » et les catégories utilisateur, avec accès à la création et à l'édition. |
| 2 | Le formulaire crée et renomme une catégorie, refuse les doublons et le renommage de la catégorie système, et permet la suppression. |
