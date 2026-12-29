---
status: done
---

# Instruction: Socle Expo, SQLite et Drizzle

## Architecture projection

> Tree of the final files. ✅ create · ✏️ modify · ❌ delete

```txt
.
├── ✅ package.json
├── ✅ app.json
├── ✅ tsconfig.json
├── ✅ babel.config.js
├── ✅ metro.config.js
├── ✅ drizzle.config.ts
├── ✅ drizzle/
│   └── ✅ migrations.js
├── ✅ assets/
│   └── ✅ images/
├── ✅ src/
│   ├── ✅ db/
│   │   ├── ✅ client.ts
│   │   ├── ✅ schema.ts
│   │   ├── ✅ migrations.ts
│   │   └── ✅ repositories/
│   │       ├── ✅ habits.ts
│   │       └── ✅ settings.ts
│   └── ✅ modules/
│       └── ✅ habits/
│           ├── ✅ types.ts
│           ├── ✅ validation.ts
│           ├── ✅ describe.ts
│           ├── ✅ schedule.ts
│           ├── ✅ service.ts
│           └── ✅ index.ts
└── ✅ tests/
    ├── ✅ validation.test.ts
    └── ✅ schedule.test.ts
```

## Test Scope

| Scenario     | Action                  | Observable outcome   | Actor                           |
| ------------ | ----------------------- | -------------------- | ------------------------------- |
| Setup        | `bun install`           | Dépendances installées | cli |
| Happy path   | `bun test`              | Tests de validation, description et planification passent | cli |
| Edge case    | `bun run typecheck`     | Aucune erreur TypeScript | cli |
| Edge case    | Validation d'une récurrence hebdomadaire sans jour sélectionné | Message d'erreur en français, refus | cli |
| Edge case    | Validation d'une heure fixe invalide (`25:00`, `08:7`) | Message d'erreur en français, refus | cli |
| Edge case    | Occurrence mensuelle le 31 dans un mois de 30 jours | Due le dernier jour du mois | cli |
| Teardown     | Aucun changement d'état persistant | n/a | system |

## Tasks to do

### `1)` Initialiser le projet Expo TypeScript

> Le projet Expo SDK stable avec expo-router, Reanimated, SQLite et Drizzle est installé et configuré.

1. Créer `package.json` (nom `habitloop`, `main: expo-router/entry`, scripts `start`, `android`, `typecheck`, `test`, `lint`, `db:generate`) et installer les dépendances via `npm install` puis `npx expo install` pour les versions compatibles SDK.
2. Configurer `app.json` : nom HabitLoop, slug `habitloop`, package Android `com.habitloop.app`, `userInterfaceStyle: automatic`, plugin `expo-router`, plugin `expo-build-properties` avec `minSdkVersion: 34`, permissions `POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM`, `USE_EXACT_ALARM`.
3. Configurer `tsconfig.json` (strict, alias `@/*` vers `./src/*`, `@/assets/*`), `metro.config.js` (`sourceExts` avec `sql`) et `babel.config.js` (`babel-plugin-inline-import` pour `.sql`).
4. Copier les assets d'icône/splash nécessaires depuis le gabarit Expo dans `assets/images/`.

### `2)` Définir le schéma et les migrations SQLite Drizzle

> La table `habits` et `app_settings` existent dans une migration SQLite initiale, chargée au démarrage.

1. Écrire `src/db/schema.ts` : `habits` (`id`, `name`, `recurrence_type`, `weekdays`, `monthly_day`, `schedule_type`, `fixed_time`, `criticality`, `category_id`, `created_at`, `updated_at`, `deleted_at`) et `app_settings` (`key`, `value`).
2. Écrire `drizzle.config.ts` (dialect sqlite, driver expo, schema `./src/db/schema.ts`, out `./drizzle`) et générer la migration avec `npx drizzle-kit generate`, puis vérifier `drizzle/migrations.js`.
3. Écrire `src/db/client.ts` (`openDatabaseSync('habitloop.db', { enableChangeListener: true })` + `drizzle` avec schéma) et `src/db/migrations.ts` (import des migrations bundle).
4. Écrire `src/db/repositories/habits.ts` (`listHabits`, `getHabitById`, `createHabit`, `updateHabit`, `softDeleteHabit`) et `src/db/repositories/settings.ts` (`getSetting`, `setSetting`) ; aucune requête réseau.

### `3)` Implémenter le module métier habitudes

> Les règles de récurrence et de créneau sont validées, décrites en français et testées unitairement.

1. Écrire `src/modules/habits/types.ts` (`RecurrenceType`, `ScheduleType`, `Criticality`, `HabitInput`, `Habit`, constantes `WEEKDAYS`).
2. Écrire `src/modules/habits/validation.ts` : nom obligatoire (1–100 caractères), récurrence parmi `daily|weekly|monthly`, hebdomadaire avec au moins un jour 1–7, mensuelle avec jour 1–31, créneau `day|fixed_time`, heure fixe `HH:MM` valide (00:00–23:59), erreurs en français par champ.
3. Écrire `src/modules/habits/describe.ts` (libellés français de récurrence et de créneau) et `src/modules/habits/schedule.ts` (`isHabitDueOnDate` avec repli dernier jour du mois, `normalizeHabitInput`).
4. Écrire `src/modules/habits/service.ts` (façade création/mise à jour/lecture/liste/suppression appelant le repository et la validation) et `src/modules/habits/index.ts`.
5. Écrire `tests/validation.test.ts` et `tests/schedule.test.ts` (bun test) couvrant cas heureux et cas limites.

## Test acceptance criteria

| Task | Acceptance criteria              |
| ---- | -------------------------------- |
| 1 | `npm install` termine, `npx tsc --noEmit` passe sur la configuration générée, `app.json` déclare le package Android et les permissions. |
| 2 | `npx drizzle-kit generate` produit une migration SQL contenant `habits` et `app_settings` ; les repositories compilent sans accès réseau. |
| 3 | `bun test` passe : créations valides acceptées, récurrences et heures invalides rejetées avec messages français, occurrence mensuelle du 31 repliée au dernier jour, descriptions françaises correctes. |
