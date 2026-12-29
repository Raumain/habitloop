---
type: story
status: ready
source: aidd_docs/INSTALL.md
depends_on:
  - aidd_docs/backlog/stories/planifier-une-habitude-recurrente.md
order: 5
---

# Story: Recevoir des rappels locaux

**En tant que** utilisateur de HabitLoop
**Je veux** activer des rappels locaux pour mes habitudes à heure fixe
**Afin de** ne pas oublier mes habitudes planifiées

## Acceptance

- L'application demande l'autorisation de notifications sur Android 14 et plus.
- Une habitude à heure fixe programme un rappel local à cette heure.
- Si l'alarme exacte n'est pas disponible, le rappel est programmé de façon inexacte.
- En cas de refus de l'autorisation, l'application reste utilisable et aucun rappel n'est programmé.
- Les rappels fonctionnent hors ligne.
