---
type: story
status: ready
source: aidd_docs/INSTALL.md
depends_on:
  - aidd_docs/backlog/stories/suivre-sa-journee.md
  - aidd_docs/backlog/stories/planifier-une-habitude-recurrente.md
  - aidd_docs/backlog/stories/ajouter-une-tache-ponctuelle-categorisee.md
order: 14
---

# Story: Compléter au tap et modifier par appui long

**En tant que** utilisateur de HabitLoop
**Je veux** compléter un élément en tapant n'importe où sur sa carte et l'éditer par un appui long
**Afin de** manipuler mes entrées vite et sans erreur

## Acceptance

- Sur l'accueil, l'écran Tâches et l'écran Habitudes, un tap n'importe où sur la carte complète l'élément.
- Un retour visuel et haptique immédiat accompagne la complétion.
- Un re-tap sur la carte décoche l'élément.
- Un appui long sur la carte ouvre l'édition de l'élément sans le compléter.
- Aucune case dédiée n'est nécessaire : toute la carte est la cible.
- L'action Modifier reste accessible aux lecteurs d'écran via une action d'accessibilité dédiée.
- L'état reste local et hors ligne, cohérent avec le calendrier, la heatmap, les statistiques, l'XP et les séries.
