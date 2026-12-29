# Mission — HabitLoop, story #{{ORDER}} : « {{STORY_TITLE}} »

Tu es un agent worker autonome. Implémente **intégralement** la story #{{ORDER}} « {{STORY_TITLE}} » (source : `{{STORY_FILE}}`).

## Contexte du projet
- Contexte et installation : `aidd_docs/INSTALL.md`
- Spec : `aidd_docs/tasks/2026_12/2026_12_29-habitloop/spec.md`
- PRD : `aidd_docs/tasks/2026_12/2026_12_29-habitloop-prd.md`
- Backlog des stories : `aidd_docs/backlog/stories/`
- Branche courante : `{{BRANCH}}` (créée depuis `main`). Ne travaille **jamais** sur `main`.

## Règle obligatoire — workflow 01-sdlc
0. **Première action obligatoire** : charger le skill `01-sdlc` via l'outil `skill` (id exact `01-sdlc`), puis l'exécuter intégralement en mode auto : **01 Frame → 02 Deliver → 03 Check**, en chargeant les skills/agents référencés dès qu'il le demande. L'implémentation de la story passe obligatoirement par ce workflow.

## Autonomie totale
- N'utilise **jamais** l'outil `question`, ne demande aucune confirmation, ne t'arrête pas pour faire valider un plan.
- Si une décision manque, choisis l'option la plus raisonnable et documentée dans la spec/PRD, et signale-la dans ton récapitulatif.

## Socle applicatif
- Le dépôt ne contient pas encore de code applicatif. Si nécessaire, initialise le socle Expo / React Native / TypeScript / SQLite / Drizzle décrit dans `aidd_docs/INSTALL.md` dans le cadre de cette story, en respectant la spec : application 100 % hors-ligne, Android 14+, UI en français, thème clair/sombre, etc.

## Validation
- Si l'environnement ne permet pas de lancer un émulateur Android, exécute les validations disponibles (typecheck, tests unitaires, lint) et documente les limites.

## Périmètre
- Ne modifie pas `orchestrator/`, ni le backlog, la spec ou le PRD (sauf les artefacts explicitement produits par le workflow `01-sdlc`).
- Commit sur la branche courante `{{BRANCH}}`. Ne commit/push **jamais** sur `main`, ne fusionne rien.
- À la fin : pousse la branche (`git push -u origin {{BRANCH}}`) et ouvre une **draft PR** vers `main` comme demandé par `01-sdlc` (`origin` et `gh` sont configurés).

## Récapitulatif final attendu
Termine par un récapitulatif court : fichiers créés/modifiés, validations exécutées et résultats, URL de la PR, blocages éventuels.
