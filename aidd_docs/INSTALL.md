# INSTALL.md - HabitLoop

Technical vision and installation guide.

## Vision

Suivre mes habitudes et tâches au quotidien.

HabitLoop est une application Android personnelle de suivi d'habitudes et de tâches, mono-utilisateur et 100 % hors-ligne. Elle combine habitudes récurrentes et tâches ponctuelles catégorisées, une visualisation façon heatmap GitHub, des vues liste et calendaire (jour / semaine / mois) et une couche de gamification (XP fixe, niveaux, streak globale de journée complète, streak par habitude sans manquement). La différence tient à l'exigence d'expérience : esthétique soignée, micro-interactions et transitions animées, sans dépendance réseau au runtime.

## Decisions

| Decision     | Choice                                                              | Why                                                                                                                |
| ------------ | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Architecture | Monolithe modulaire local-first (app Expo unique, modules métier)   | 1 utilisateur, pas de backend, pas de temps réel : un seul déployable, modules isolés par feature                   |
| Front-end    | Expo + React Native + TypeScript, expo-router, Reanimated           | TypeScript et React obligatoires ; Android-only ; gestes et animations fluides (60/120 fps)                        |
| Back-end     | Aucun (logique métier locale dans l'app)                            | Pas de cloud, pas de compte, aucune dépendance réseau au runtime, budget 0 €                                        |
| Database     | SQLite on-device via `expo-sqlite` + Drizzle ORM                    | Données relationnelles (habitudes, occurrences, catégories, stats), requêtes SQL pour heatmap / streaks, typage TS |
| Auth         | Aucune                                                              | Utilisateur unique, pas de multi-tenant, pas de compte en ligne                                                     |
| Hosting      | Aucun hébergement runtime ; APK perso via EAS Build (fallback Gradle) | Distribution personnelle Android 14+, budget 0 €, build autorisé avec compte Expo, runtime hors-ligne            |

## Stack summary

- **Front-end:** Expo (dernière SDK stable, dépendances épinglées via `npx expo install`) + React Native + TypeScript, `expo-router`, `react-native-reanimated` 4 (New Architecture + `react-native-worklets`), `react-native-gesture-handler`, `expo-haptics`, `expo-notifications`
- **Back-end:** aucun — logique métier locale dans `src/modules/*`
- **Database:** `expo-sqlite` + `drizzle-orm` (adaptateur `drizzle-orm/expo-sqlite`, `drizzle-kit` pour les migrations SQL), `enableChangeListener: true` pour `useLiveQuery`
- **Auth:** aucune
- **Hosting:** aucun runtime ; APK via EAS Build (free tier : quota mensuel et file d'attente à vérifier) ou build local `npx expo prebuild` + `./gradlew assembleRelease`
- **Key integrations:** aucune intégration externe ; notifications locales (`expo-notifications`), export JSON via `expo-file-system` / `expo-sharing`, état UI léger via Zustand 5
- **Permissions Android 14+:** `POST_NOTIFICATIONS` (exécution), `SCHEDULE_EXACT_ALARM` / `USE_EXACT_ALARM` (rappels à heure fixe, fallback rappel inexact)
- **Versions:** les numéros exacts (SDK Expo, Drizzle) sont à figer à l'installation ; les audits n'ont pas pu vérifier l'état des versions de décembre 2026

## Architecture

```mermaid
flowchart TB
  subgraph UI["UI — app/ (expo-router)"]
    Today["Aujourd'hui (liste)"]
    Calendar["Calendrier jour/semaine/mois"]
    StatsView["Stats (heatmap, niveau, streaks)"]
    Settings["Réglages (catégories, export)"]
  end

  subgraph Modules["src/modules (métier)"]
    Habits["habits — récurrences"]
    Tasks["tasks — ponctuelles"]
    Categories["categories"]
    Gamification["gamification — XP, niveaux, streaks"]
    StatsMod["stats — heatmap, agrégats"]
    Notifications["notifications — rappels locaux"]
    Export["export — JSON"]
  end

  subgraph Data["src/db"]
    Repos["repositories (requêtes typées)"]
    Drizzle["schema + migrations Drizzle"]
    SQLite[("expo-sqlite on-device")]
  end

  Today --> Habits
  Today --> Tasks
  Calendar --> Habits
  Calendar --> Tasks
  StatsView --> StatsMod
  StatsView --> Gamification
  Settings --> Categories
  Settings --> Export
  Habits --> Gamification
  Tasks --> Gamification
  Gamification --> Repos
  StatsMod --> Repos
  Habits --> Repos
  Tasks --> Repos
  Categories --> Repos
  Export --> Repos
  Habits --> Notifications
  Repos --> Drizzle
  Drizzle --> SQLite
```

Les écrans (`app/`) ne dépendent que des modules métier ; aucun écran n'accède directement à SQLite. Les modules passent exclusivement par `src/db/repositories`, couche de requêtes typées qui isole l'ORM (garde-fou anti-lock-in : un retour à SQL brut `expo-sqlite` ne touche pas aux écrans). `notifications` est le seul module en contact avec le système Android, et aucune flèche ne sort de l'appareil : le runtime est entièrement hors-ligne.

## Folder structure

```
habit-tracking/
├── app/                        # routes expo-router
│   ├── _layout.tsx
│   ├── (tabs)/
│   │   ├── _layout.tsx
│   │   ├── index.tsx           # Aujourd'hui — vue liste
│   │   ├── calendar.tsx        # vue calendaire jour / semaine / mois
│   │   ├── stats.tsx           # heatmap, niveau, streaks
│   │   └── settings.tsx        # catégories, export JSON, permissions rappels
│   ├── habit/[id].tsx          # création / édition d'une habitude
│   └── task/[id].tsx           # création / édition d'une tâche ponctuelle
├── src/
│   ├── db/
│   │   ├── client.ts           # openDatabaseSync(..., { enableChangeListener: true })
│   │   ├── schema.ts           # tables Drizzle (habits, tasks, completions, categories)
│   │   ├── migrations/         # migrations SQL bundlées via Metro
│   │   └── repositories/       # requêtes typées : habits, tasks, completions, categories, stats
│   ├── modules/
│   │   ├── habits/             # récurrences, planification (heure fixe ou journée)
│   │   ├── tasks/              # tâches ponctuelles
│   │   ├── categories/
│   │   ├── gamification/       # XP fixe, niveaux, streak globale, streak par habitude
│   │   ├── stats/              # agrégats heatmap + calendrier
│   │   ├── notifications/      # rappels locaux (expo-notifications, permissions Android 14+)
│   │   └── export/             # export JSON
│   ├── store/                  # état UI léger (Zustand)
│   ├── theme/                  # tokens couleurs / typo / spacing
│   └── components/             # primitives animées (Reanimated, haptics)
├── assets/
├── app.json
├── drizzle.config.ts
├── babel.config.js             # babel-plugin-inline-import pour les .sql
├── metro.config.js             # sourceExts += 'sql'
├── tsconfig.json
└── package.json
```

## Install steps

Manual install - the framework does not yet scaffold these automatically.

1. Installer les prérequis : Node.js LTS, JDK 17, Android Studio avec SDK Android (API 35+) et un appareil ou émulateur Android 14+.
2. Initialiser le dépôt git et créer le projet Expo TypeScript à la racine (gabarit vide), puis vérifier que `app.json` cible bien Android 14+.
3. Se connecter à Expo pour EAS Build (`npx eas-cli login`, compte autorisé à la construction) ; le build local Gradle reste le fallback sans compte.
4. Installer les dépendances avec `npx expo install` (expo-router, expo-sqlite, react-native-reanimated, react-native-gesture-handler, expo-notifications, expo-haptics, expo-file-system, expo-sharing), puis `drizzle-orm`, `drizzle-kit` et `zustand`.
5. Configurer Metro (`sourceExts` incluant `sql`), Babel (`babel-plugin-inline-import` pour les `.sql`) et `drizzle.config.ts` ; déclarer `POST_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM` et `USE_EXACT_ALARM` dans `app.json`.
6. Écrire le schéma Drizzle initial et générer la première migration SQL, exécutée au démarrage avant la première requête (avec `enableChangeListener: true`).
7. Produire un dev build puis l'APK (`npx eas build -p android --profile preview` ou `npx expo prebuild --platform android` + `./gradlew assembleRelease`) et l'installer sur le téléphone.

## Audit summary

Results of the multi-agent audit run during action 03:

| Candidate            | Verdict | Notes                          |
| -------------------- | ------- | ------------------------------ |
| `A. SQLite + Drizzle` | ⚠️ | Adaptateur first-party cohérent ; migrator/live-query Drizzle plus jeune, migrations à bundler via Metro, Reanimated 4 = New Architecture ; coût 0 € réaliste |
| `B. SQLite + WatermelonDB` | ⚠️ | Ne tourne pas sur `expo-sqlite` (couche native propre, prebuild + plugin), moteur de sync inutile ici, compat New Architecture à vérifier ; coût 0 € réaliste |
| `C. MMKV / AsyncStorage + Zustand` | ⚠️ | Pas de requêtes relationnelles (stats à la main), MMKV v3 = Nitro/New Arch incompatible Expo Go, AsyncStorage 6 Mo + blob unique non transactionnel ; coût 0 € réaliste |
