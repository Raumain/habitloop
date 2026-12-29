---
status: done
---

# Instruction: Complétions et logique du jour

## Architecture projection

```txt
.
├── ✏ src/db/schema.ts
├── ✅ src/db/repositories/completions.ts
├── ✅ src/modules/today/types.ts
├── ✅ src/modules/today/build.ts
├── ✅ src/modules/today/service.ts
├── ✅ src/modules/today/index.ts
├── ✅ drizzle/0003_completions.sql
├── ✅ drizzle/meta/0003_snapshot.json
├── ✏ drizzle/meta/_journal.json
├── ✏ drizzle/migrations.js
└── ✅ tests/today.test.ts
```

## Test Scope

| Scenario     | Action                  | Observable outcome   | Actor                           |
| ------------ | ----------------------- | -------------------- | ------------------------------- |
| Setup        | appliquer toutes les migrations SQL en mémoire | table `completions` et index unique créés | cli |
| Happy path   | construire la liste du jour à partir d'habitudes dues, de tâches échues et de complétions | seules les entrées dues aujourd'hui apparaissent, triées urgent puis important puis normal, avec leur état coché | cli |
| Edge case    | insérer deux fois la complétion de la même occurrence le même jour | la seconde insertion est refusée par la contrainte unique | cli |
| Edge case    | habitude hebdomadaire non due aujourd'hui ou tâche d'une autre date | l'entrée est absente de la liste du jour | cli |
| Teardown     | fermer la base en mémoire | aucune donnée résiduelle | cli |

## Tasks to do

### `1)` Schéma, migration et repository des complétions

> La table `completions` persiste localement une complétion unique par occurrence et par jour.

1. Ajouter `completions` dans `src/db/schema.ts` (id, itemType habitude/tâche, itemId, completedOn date locale, completedAt, index unique occurrence+jour, index sur completedOn) et ses types de lignes.
2. Générer la migration `drizzle/0003_completions.sql` avec `npx drizzle-kit generate --name completions` puis mettre à jour `drizzle/migrations.js`.
3. Créer `src/db/repositories/completions.ts` (liste par date, liste complète, lecture, insertion idempotente, suppression par occurrence et jour).

### `2)` Module métier Aujourd'hui et tests

> Le module `today` compose la liste du jour, la trie et expose le basculement de complétion.

1. Créer `src/modules/today/types.ts` (`TodayItem`, `TodayItemKind`, clé d'élément) et `src/modules/today/build.ts` (fonction pure `buildTodayItems` filtrant habitudes dues et tâches à échéance du jour, appliquant les complétions et le tri criticité/heure/nom, plus `toggleCompletionInList` et le formatage français de la date).
2. Créer `src/modules/today/service.ts` (`listTodayItems`, `setTodayItemCompleted`, `toggleTodayItemCompleted` via les repositories habits, tasks, completions) et `src/modules/today/index.ts`.
3. Ajouter `tests/today.test.ts` (filtrage, tri, états cochés, bascule optimiste, format de date) et étendre `tests/migration.test.ts` (table `completions`, contrainte unique, persistance).

## Test acceptance criteria

| Task | Acceptance criteria              |
| ---- | -------------------------------- |
| 1 | La migration crée la table `completions` et l'index unique `(item_type, item_id, completed_on)`. |
| 2 | `buildTodayItems` n'inclut que les habitudes dues et les tâches à échéance du jour, triées urgent > important > normal avec leur état de complétion ; `bun test` passe. |
