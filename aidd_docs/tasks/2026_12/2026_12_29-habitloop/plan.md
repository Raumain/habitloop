---
objective: "Permettre de créer, renommer et supprimer des catégories depuis les réglages, persistées localement en SQLite, avec noms uniques et catégorie système « Non catégorisé » protégée."
status: implemented
---

# Plan: Gérer ses catégories

Source: aidd_docs/backlog/stories/gerer-ses-categories.md

## Phases

| #   | Phase                      | File                         | Depends on |
| --- | -------------------------- | ---------------------------- | ---------- |
| 1   | Données et module métier   | [`phase-1.md`](./phase-1.md) | none       |
| 2   | Réglages et formulaire     | [`phase-2.md`](./phase-2.md) | 1          |

## External sources

| URL   | What it settled   |
| ----- | ----------------- |
| none  | none              |

## Impact

| Category                                           | Verdict and evidence | Handled in         |
| -------------------------------------------------- | -------------------- | ------------------ |
| architecture | conforme à `aidd_docs/INSTALL.md` (repository `src/db/repositories/categories.ts`, module `src/modules/categories/`) et à la structure réelle du dépôt (routes à plat `app/settings.tsx`, migrations sous `drizzle/`) | phase 1, phase 2 |
| regression | migration SQLite additionnelle ; test de migration existant à adapter pour appliquer toutes les migrations dans l'ordre | phase 1 |
| documentation | README à compléter avec la story #2 | phase 2 |

## Rules

| Rule   | Why it applies |
| ------ | -------------- |
| Les écrans ne dépendent que des modules métier, jamais de SQLite directement | règle d'architecture `aidd_docs/INSTALL.md` |
| Interface entièrement en français, thème clair/sombre | contrainte spec |
| Aucune requête réseau au runtime | contrainte spec |
| Validation et description sans dépendance native pour rester testables sous Bun | convention `src/modules/habits/validation.ts` |

## Decisions

| Decision   | Why   |
| ---------- | ----- |
| Catégorie système matérialisée par la ligne `system-uncategorized` semée par la migration | référence stable pour les entrées non catégorisées, export JSON et protection non renommable/non supprimable |
| Unicité des noms contrôlée en casse insensible (nom nettoyé) dans le module + index unique SQL sur `name` | « deux catégories ne peuvent pas porter le même nom » sans dépendre de la casse saisie |
| Suppression d'une catégorie : `habits.category_id` des habitudes actives remis à `null` puis suppression de la ligne dans une transaction | les entrées actives retombent dans « Non catégorisé » ; les habitudes supprimées gardent leur catégorie d'origine pour l'historique |
| « Sans catégorie » = `category_id NULL` ; la ligne système `system-uncategorized` sert d'affichage et de nom réservé | convention unique pour les stories suivantes (tâches, export) |
