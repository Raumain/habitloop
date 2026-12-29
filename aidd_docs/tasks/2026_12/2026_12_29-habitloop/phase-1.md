---
status: done
---

# Instruction: Données et module métier des catégories

## Architecture projection

```txt
.
├── ✅ src/db/schema.ts
├── ✅ src/db/repositories/categories.ts
├── ✅ src/db/repositories/habits.ts
├── ✅ src/modules/categories/types.ts
├── ✅ src/modules/categories/validation.ts
├── ✅ src/modules/categories/service.ts
├── ✅ src/modules/categories/index.ts
├── ✅ drizzle/0001_categories.sql
├── ✅ drizzle/migrations.js
├── ✅ drizzle/meta/_journal.json
└── ✅ tests/categories.test.ts
```

## Test Scope

| Scenario     | Action                  | Observable outcome   | Actor                           |
| ------------ | ----------------------- | -------------------- | ------------------------------- |
| Setup        | appliquer toutes les migrations SQL en mémoire | tables `habits`, `categories`, `app_settings` créées et catégorie système « Non catégorisé » présente | cli |
| Happy path   | valider puis insérer une catégorie utilisateur | catégorie persistée et relue | cli |
| Edge case    | nom vide, trop long, dupliqué (casse différente) ou réservé | validation refusée avec message français | cli |
| Edge case    | suppression d'une catégorie référencée par une habitude | habitude rattachée à `null` et catégorie absente | cli |
| Teardown     | fermeture de la base en mémoire | aucune donnée résiduelle | cli |

## Tasks to do

### `1)` Schéma, migration et repository

> La table `categories` existe et les requêtes typées sont disponibles.

1. Ajouter `categories` dans `src/db/schema.ts` (id, name unique, isSystem, createdAt, updatedAt) et `habits.categoryId` déjà présent.
2. Générer la migration Drizzle `0001_categories.sql` puis y ajouter l'insertion de la catégorie système `system-uncategorized` / « Non catégorisé ».
3. Créer `src/db/repositories/categories.ts` (list, get, insert, update, delete) et ajouter `clearHabitCategory` dans `src/db/repositories/habits.ts`.

### `2)` Validation et module métier

> Le module `categories` expose validation, service et constantes.

1. Créer `types.ts`, `validation.ts` (nom obligatoire, 50 caractères max, unicité insensible à la casse, nom système réservé), `service.ts` (list, get, create, update, delete avec protection système et réassignation des habitudes), `index.ts`.
2. Ajouter les tests purs de validation et le test de migration SQL (toutes migrations dans l'ordre, catégorie système, unicité, suppression).

## Test acceptance criteria

| Task | Acceptance criteria              |
| ---- | -------------------------------- |
| 1 | La migration crée la table `categories`, l'index unique et la catégorie système « Non catégorisé ». |
| 2 | La validation refuse un nom vide, trop long, dupliqué ou réservé et accepte une catégorie valide ; `bun test` passe. |
