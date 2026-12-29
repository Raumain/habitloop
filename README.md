# HabitLoop

Application Android personnelle de suivi d’habitudes récurrentes et de tâches ponctuelles, 100 % hors-ligne, sans compte et sans réseau au runtime. Interface en français, thèmes clair et sombre.

## Prérequis

- Node.js LTS et npm
- Bun (tests unitaires)
- JDK 17, Android Studio avec SDK Android (API 35+) et un appareil ou émulateur Android 14+ pour un build natif
- Compte Expo ou build local Gradle (voir `aidd_docs/INSTALL.md`)

## Installation

```bash
npm install
```

## Commandes

```bash
npm start            # démarre le serveur de développement Expo
npm run android      # lance l’application sur un appareil/émulateur Android
npm run typecheck    # vérifie les types TypeScript (tsc --noEmit)
bun test             # exécute les tests unitaires (validation, récurrence, migration SQL)
npm run lint         # vérifie le code avec ESLint (config Expo)
npm run db:generate  # génère une migration Drizzle après modification du schéma
```

L’export d’un bundle Android peut être vérifié sans appareil :

```bash
npx expo export --platform android --output-dir dist
```

## Architecture

- `app/` — routes `expo-router` : liste des habitudes (`index.tsx`) et formulaire création/édition (`habit/[id].tsx`)
- `src/db/` — client `expo-sqlite` (`enableChangeListener: true`), schéma Drizzle, migrations SQL bundlées via Metro et repositories typés
- `src/modules/habits/` — types, validation, description française, calcul de récurrence (`isHabitDueOnDate`) et service de persistance
- `src/theme/` — tokens clair/sombre et préférence de thème persistée
- `src/components/` — primitives d’interface (boutons avec retour haptique, champs, cartes, bascule de thème)
- `drizzle/` — migrations SQL générées et `migrations.js` consommé par `useMigrations`

Les écrans ne dépendent que des modules métier ; aucune requête réseau n’est effectuée.

## Story #1 — Planifier une habitude récurrente

- Création et modification d’une habitude avec nom, récurrence (quotidienne, jours choisis de la semaine avec au moins un jour, ou mensuelle avec repli sur le dernier jour du mois) et créneau (heure fixe `HH:MM` ou sur la journée).
- Données conservées localement dans SQLite ; suppression logique (`deleted_at`) pour préserver l’historique.
- Limite de validation : l’émulateur Android n’est pas disponible dans l’environnement de la story ; les validations exécutées sont le typecheck, les tests unitaires, le lint et l’export du bundle Android.

## Story #2 — Gérer ses catégories

- Accès aux réglages depuis l’écran Habitudes (bouton ⚙︎), liste des catégories et formulaire de création / renommage / suppression (`app/settings.tsx`, `app/category/[id].tsx`).
- Données stockées localement dans la table SQLite `categories` (migration `drizzle/0001_categories.sql`) ; aucune requête réseau.
- Catégorie système « Non catégorisé » semée par la migration, non renommable et non supprimable ; suppression d’une catégorie utilisateur : les habitudes liées retombent sur « Non catégorisé ».
- Unicité des noms contrôlée sans tenir compte de la casse ni des espaces superflus, en plus d’un index unique SQL.
- Convention de données : « sans catégorie » est représenté par `category_id NULL` (catégorie système uniquement affichée) ; les habitudes supprimées logiquement conservent leur `category_id` d’origine pour leur historique.
- Limite de validation : l’émulateur Android n’est pas disponible dans l’environnement de la story ; validations exécutées : typecheck, tests unitaires, lint et export du bundle Android.

## Story #3 — Ajouter une tâche ponctuelle catégorisée

- Accès à la liste des tâches depuis l’écran Habitudes (bouton « Tâches »), création / modification / suppression dans `app/tasks.tsx` et `app/task/[id].tsx`.
- Une tâche porte un nom, une date d’échéance (`JJ/MM/AAAA` saisie, stockée en date locale `AAAA-MM-JJ` dans `tasks.due_date`), une criticité (`normal`, `important`, `urgent`) et une catégorie existante (sélection parmi les catégories ; « Non catégorisé » stocké comme `category_id NULL`, suppression d’une catégorie → tâches liées décatégorisées).
- Validation : date d’échéance obligatoire et jamais dans le passé (une tâche déjà en retard peut conserver sa date existante lors d’une modification) ; catégorie existante vérifiée.
- Migration `drizzle/0002_amusing_tyrannus.sql` (table `tasks` et index sur `due_date` et `category_id`), module `src/modules/tasks/`, repository `src/db/repositories/tasks.ts`.
- Données conservées localement dans SQLite, aucune requête réseau.
- Limite de validation : l’émulateur Android n’est pas disponible dans l’environnement de la story ; validations exécutées : typecheck, tests unitaires, lint et export du bundle Android.
