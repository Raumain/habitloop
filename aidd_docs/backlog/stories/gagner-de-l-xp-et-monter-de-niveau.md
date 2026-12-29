---
type: story
status: ready
source: aidd_docs/INSTALL.md
depends_on:
  - aidd_docs/backlog/stories/suivre-sa-journee.md
order: 7
---

# Story: Gagner de l'XP et monter de niveau

**En tant que** utilisateur de HabitLoop
**Je veux** gagner une XP fixe à chaque complétion et voir mon niveau
**Afin de** mesurer ma progression

## Acceptance

- Chaque complétion attribue 10 XP.
- Mon XP cumulée est visible dans l'écran Stats.
- Le niveau 1 passe au niveau 2 à 100 XP cumulés, puis chaque niveau suivant coûte 50 XP de plus que le précédent.
- Mon niveau affiché évolue avec mon XP cumulée.
- Le calcul fonctionne hors ligne.
