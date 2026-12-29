# HabitLoop — Instructions agents

## Contexte projet
HabitLoop est une application mobile Android de suivi d'habitudes et de tâches, **100 % hors-ligne** (Expo / React Native / TypeScript / SQLite / Drizzle), UI en français, thème clair/sombre.

Documents de référence (à lire avant toute intervention) :
- Installation et socle technique : `aidd_docs/INSTALL.md`
- Spec : `aidd_docs/tasks/2026_12/2026_12_29-habitloop/spec.md`
- PRD : `aidd_docs/tasks/2026_12/2026_12_29-habitloop-prd.md`
- Backlog : `aidd_docs/backlog/stories/*.md`

## Rôle de l'agent superviseur
L'agent superviseur pilote l'orchestration, **pas** l'implémentation :
- Lancer et surveiller `orchestrator/run.sh` et éventuellement le dashboard (`./orchestrator/dashboard.sh`).
- Vérifier que le script ne tombe pas en erreur ; en cas de problème, corriger **uniquement l'outillage** (`orchestrator/`, configuration opencode : `opencode.json`, `.opencode/agents/`) puis relancer le script pour reprendre là où il s'est arrêté.
- **Ne JAMAIS intervenir dans une session opencode** (ni lire/piloter une session worker, ni relancer un worker à la main, ni réécrire son travail).
- Ne jamais implémenter les stories ni modifier le code applicatif produit par les sessions.
- Ne jamais modifier les specs, le PRD ni les stories du backlog.

## Règle pour les sessions workers
Les sessions workers lancées par `orchestrator/run.sh` (agent `sdlc-worker`, modèle `deepseek/deepseek-flash`, mode `--auto`) doivent suivre le skill `01-sdlc` en mode auto : chargement obligatoire du skill `01-sdlc` avant toute écriture de code, puis exécution complète du workflow Frame → Deliver → Check, sans question ni confirmation, livraison sur la branche courante uniquement (jamais de commit/push sur `main`, aucune fusion).
