---
objective: "L'utilisateur peut créer et modifier une habitude récurrente (quotidienne, jours choisis ou mensuelle) avec son créneau (heure fixe ou journée), conservée localement en SQLite sans réseau."
status: implemented
---

# Plan: Planifier une habitude récurrente

Source: aidd_docs/backlog/stories/planifier-une-habitude-recurrente.md

## Phases

| #   | Phase        | File                         | Depends on |
| --- | ------------ | ---------------------------- | ---------- |
| 1   | socle-expo-sqlite-drizzle | [`phase-1.md`](./phase-1.md) | none |
| 2   | ecrans-habitudes | [`phase-2.md`](./phase-2.md) | 1 |

## External sources

| URL   | What it settled   |
| ----- | ----------------- |
| https://docs.expo.dev/versions/latest/sdk/sqlite/ | API `openDatabaseSync` avec `enableChangeListener` |
| https://orm.drizzle.team/docs/connect-expo-sqlite | Adaptateur Drizzle `expo-sqlite`, migrations bundle via Metro et `useMigrations` |

## Impact

| Category                                           | Verdict and evidence | Handled in         |
| -------------------------------------------------- | -------------------- | ------------------ |
| runtime | Aucun code applicatif n'existe encore : le socle Expo/React Native/TypeScript/SQLite/Drizzle doit être initialisé pour que la story soit exécutable ; aucune requête réseau au runtime. | phase 1 |
| regression | Aucun code existant à régresser : dépôt initial vide côté application. | none |
| architecture | Respecte `aidd_docs/INSTALL.md` : `app/` pour expo-router, `src/db` (client, schema, migrations, repositories), `src/modules/habits`, `src/theme`, `src/components` ; aucun écran n'accède directement à SQLite. | phase 1, phase 2 |
| documentation | Ajout d'un `README.md` à la racine avec les commandes d'installation, de validation et de lancement ; `INSTALL.md`, spec, PRD et backlog non modifiés. | phase 2 |

## Rules

| Rule   | Why it applies |
| ------ | -------------- |
| Application Android uniquement, 100 % hors-ligne, sans compte ni réseau au runtime | Contrainte dure de la spec |
| Interface entièrement en français | Contrainte dure de la spec |
| Une habitude : une seule récurrence parmi quotidienne, jours choisis (au moins un jour) ou mensuelle (repli dernier jour du mois), et un créneau heure fixe ou journée | Contrainte dure de la spec |
| Les écrans ne dépendent que des modules métier ; les modules passent par `src/db/repositories` | Architecture INSTALL.md |
| Tout passe par Docker / stack SQLite + Drizzle + expo-router | Décisions INSTALL.md |

## Decisions

| Decision   | Why   |
| ---------- | ----- |
| Schéma `habits` avec colonnes `criticality` (défaut `normal`) et `category_id` (nullable) dès la migration initiale | La spec impose criticité et catégorie sur les habitudes ; les stories suivantes les activeront sans migration destructive, la story #1 ne les expose pas dans le formulaire |
| Stockage des jours de semaine en JSON texte (`[1,3,5]`, lundi = 1 à dimanche = 7) et heure fixe en `HH:MM` texte | Simple, lisible, testable en SQLite et compatible export JSON |
| Suppression logique via `deleted_at` | La spec impose de conserver l'historique des habitudes supprimées pour les statistiques et l'export |
