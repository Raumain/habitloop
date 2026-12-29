---
type: story
status: ready
source: aidd_docs/INSTALL.md
depends_on:
  - aidd_docs/backlog/stories/suivre-sa-journee.md
order: 8
---

# Story: Suivre ses séries

**En tant que** utilisateur de HabitLoop
**Je veux** voir ma série globale de journées complètes et la série de chaque habitude sans manquement
**Afin de** maintenir ma régularité

## Acceptance

- Une journée est complète lorsque toutes les habitudes planifiées ce jour-là et toutes les tâches à échéance ce jour-là sont cochées.
- La série globale progresse pour chaque journée complète.
- Une habitude ne compte que sur ses jours planifiés ; sa série progresse quand elle y est faite et s'interrompt en cas de manquement sur un jour planifié.
- Les séries sont visibles dans l'écran Stats et fonctionnent hors ligne.
