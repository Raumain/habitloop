---
objective: "Afficher dans la liste Aujourd'hui les habitudes planifiées et les tâches échues le jour courant, triées par criticité, avec une complétion cochable/décochable persistée localement."
status: in-progress
---

# Plan: Suivre sa journée

Source: aidd_docs/backlog/stories/suivre-sa-journee.md

## Phases

| #   | Phase                          | File                         | Depends on |
| --- | ------------------------------ | ---------------------------- | ---------- |
| 1   | Complétions et logique du jour | [`phase-1.md`](./phase-1.md) | none       |
| 2   | Écran Aujourd'hui et navigation | [`phase-2.md`](./phase-2.md) | 1          |

## External sources

| URL   | What it settled   |
| ----- | ----------------- |
| none  | none              |

## Impact

| Category                                           | Verdict and evidence | Handled in         |
| -------------------------------------------------- | -------------------- | ------------------ |
| runtime | aucun service externe ; stockage SQLite local via `expo-sqlite` et Drizzle déjà en place, aucune requête réseau | phase 1 |
| regression | la liste des habitudes (`app/index.tsx`) devient l'écran Aujourd'hui et doit être déplacée vers `app/habits.tsx` ; les tests existants (validation, récurrence, tâches, migration) doivent rester verts, test de migration étendu aux complétions | phase 1, phase 2 |
| architecture | conforme à `aidd_docs/INSTALL.md` : nouvel écran `app/index.tsx` Aujourd'hui → module `src/modules/today/` → `src/db/repositories/completions.ts` → schéma Drizzle ; aucun écran n'accède directement à SQLite | phase 1, phase 2 |
| documentation | README à compléter avec la story #4 et le nouvel écran Aujourd'hui | phase 2 |

## Rules

| Rule   | Why it applies |
| ------ | -------------- |
| Les écrans ne dépendent que des modules métier, jamais de SQLite directement | règle d'architecture `aidd_docs/INSTALL.md` |
| Interface entièrement en français, thème clair/sombre | contrainte spec |
| Aucune requête réseau au runtime | contrainte spec |
| La journée est définie par le fuseau horaire local de l'appareil (date locale `AAAA-MM-JJ`) | contrainte spec |
| Une occurrence d'habitude ou de tâche ne peut être complétée qu'une seule fois par jour | contrainte spec |
| Logique pure sans dépendance native pour rester testable sous Bun | convention `src/modules/habits/validation.ts` et `tests/*.test.ts` |

## Decisions

| Decision   | Why   |
| ---------- | ----- |
| Table `completions` avec clé naturelle `id = itemType:itemId:dateLocale` et index unique `(item_type, item_id, completed_on)` | garantit une seule complétion par occurrence et par jour, sans dépendance native, et fournit l'historique attendu par les stories calendrier, heatmap, séries et export |
| L'écran Aujourd'hui devient la route racine `app/index.tsx` ; la gestion des habitudes est déplacée vers `app/habits.tsx` | la spec et le PRD placent la liste « Aujourd'hui » comme écran principal ; les capacités des stories #1 à #3 restent accessibles depuis l'en-tête |
| Tri de la liste du jour : criticité décroissante (urgent > important > normal), puis heure fixe croissante, puis nom (ordre français) | la spec impose le tri par criticité ; le créneau et le nom départagent les égalités de façon stable |
| La complétion ne réordonne pas la liste du jour | l'état coché reste visible sans faire sauter l'élément sous le doigt |
| Les habitudes sans criticité saisie restent en « normal » (saisie de criticité d'habitude hors périmètre de la story #4) | la story #4 porte sur la liste du jour et la complétion ; le tri gère néanmoins les trois niveaux pour les habitudes et les tâches |
| L'XP, les streaks, le calendrier et la heatmap ne sont pas calculés dans cette story | leurs stories dédiées (#6 à #9) dépendent explicitement de #4 ; la table `completions` persiste la source de vérité pour leurs mises à jour immédiates ultérieures |
